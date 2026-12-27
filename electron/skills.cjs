// 内置技能包状态：读 sidecars/skills/manifest.json，并运行各 Skill 的 check_environment.py
// 只读操作，不写任何文件。
const fs = require('fs')
const path = require('path')
const { execFile } = require('child_process')

const SKILLS_DIR = path.join(__dirname, '..', 'sidecars', 'skills')
const PY = process.env.WB_PYTHON || '/usr/bin/python3'

function readManifest() {
  try {
    return JSON.parse(fs.readFileSync(path.join(SKILLS_DIR, 'manifest.json'), 'utf8'))
  } catch {
    return { skills: [] }
  }
}

function runEnvCheck(skillDir) {
  const script = path.join(skillDir, 'scripts', 'check_environment.py')
  if (!fs.existsSync(script)) return Promise.resolve({ state: 'unknown', detail: '没有 check_environment.py' })
  return new Promise((resolve) => {
    const env = { ...process.env, PYTHONPATH: '', PYTHONSTARTUP: '' }
    execFile(PY, [script], { env, timeout: 15000 }, (err, stdout, stderr) => {
      const out = String(stdout || '').trim()
      const code = err ? (typeof err.code === 'number' ? err.code : 1) : 0
      // 学员版脚本输出 JSON（{status: ready|partial|needs_setup|unavailable}）；教练版输出文字（结论：ready/partial）
      let state = ''
      let detail = ''
      try {
        const j = JSON.parse(out)
        if (j && j.status) {
          state = String(j.status)
          detail = String(j.next_action || '')
        }
      } catch { /* not json */ }
      if (!state) {
        const m = out.match(/结论：(ready|partial|needs_setup|unavailable)/) || (String(stderr || '').match(/\b(ready|partial|needs_setup|unavailable)\b/))
        if (m) state = m[1]
      }
      if (!state) state = code === 0 ? 'ready' : 'partial'
      resolve({ state, detail: detail || out.split('\n').slice(-1)[0].slice(0, 120) })
    })
  })
}

async function status() {
  const manifest = readManifest()
  const skills = []
  for (const s of manifest.skills || []) {
    const dir = path.join(SKILLS_DIR, s.dir || s.id)
    let frontVersion = ''
    try {
      const md = fs.readFileSync(path.join(dir, 'SKILL.md'), 'utf8')
      const m = md.match(/^version:\s*(.+)$/m)
      if (m) frontVersion = m[1].trim()
    } catch { /* ignore */ }
    const env = fs.existsSync(dir) ? await runEnvCheck(dir) : { state: 'missing', detail: '目录不存在' }
    skills.push({
      id: s.id,
      name: s.name || s.id,
      dir: s.dir || s.id,
      version: frontVersion || s.version || '',
      manifestVersion: s.version || '',
      repo: s.repo || '',
      commit: s.commit || '',
      commitDate: s.commitDate || '',
      commitSubject: s.commitSubject || '',
      bundled: fs.existsSync(dir),
      env,
    })
  }
  return { ok: true, syncedAt: manifest.syncedAt || '', skills }
}

module.exports = { status, SKILLS_DIR }
