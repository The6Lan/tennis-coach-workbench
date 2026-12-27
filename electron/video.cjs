// 视频转文档模块的本地后端：
//   1) 管理 Video-Studio 的 Python 服务（sidecar，http://127.0.0.1:8765）
//   2) 代理任务 API（创建 / 列表 / 详情 / 预览 / 重试）
//   3) 用 LLM 改稿 + 抽知识卡候选
//   4) 确认归档：写 Obsidian（文稿 + 知识卡 + 索引），可重建 docx
// 说明：只有 archiveVideo / saveDraft 会写盘；写库仅在用户点「确认归档」时发生。
const fs = require('fs')
const os = require('os')
const path = require('path')
const http = require('http')
const { spawn, execFile } = require('child_process')
const llm = require('./llm.cjs')

const PORT = Number(process.env.STUDIO_PORT || 8765)
const HOST = '127.0.0.1'
const HOME = os.homedir()
const OUT_DIR = path.join(HOME, 'Documents', 'video-digests')
const STUDIO_STATE = path.join(HOME, '.local', 'share', 'video-to-doc', 'studio')
const WORK_DIR = path.join(STUDIO_STATE, 'work')
const DRAFT_DIR = path.join(HOME, '.tennis-workbench', 'video')

const CATEGORIES = ['技术知识研究', '教学问题与解释', '教学经验与方法', '待解决问题与探索', '教学体系与创新']
const VIDEO_SUBDIR = path.join('网球知识收集', '视频知识提取')

/* ------------------------------ 基础工具 ------------------------------ */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

function todayStr() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

function sanitizeName(input, max = 48) {
  let t = String(input || '')
    .replace(/[\\/:*?"<>|\r\n\t]/g, ' ')
    .replace(/[#^[\]{}]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.。\s]+$/g, '')
  if (t.length > max) t = t.slice(0, max).trim()
  return t || '未命名'
}

function uniquePath(dir, base, ext) {
  let p = path.join(dir, base + ext)
  let i = 2
  while (fs.existsSync(p)) {
    p = path.join(dir, `${base}-${i}${ext}`)
    i += 1
  }
  return p
}

function readJsonSafe(p) {
  try { return JSON.parse(fs.readFileSync(p, 'utf8')) } catch { return null }
}

function videoPlatform(url) {
  const u = String(url || '').toLowerCase()
  if (u.includes('bilibili.com') || u.includes('b23.tv')) return 'B站'
  if (u.includes('youtube.com') || u.includes('youtu.be')) return 'YouTube'
  if (u.includes('douyin.com') || u.includes('iesdouyin')) return '抖音'
  if (u.includes('xiaohongshu.com') || u.includes('xhslink.com')) return '小红书'
  if (u && fs.existsSync(url)) return '本地文件'
  return '其他'
}

/* ------------------------------ sidecar 服务 ------------------------------ */

let child = null
let ensurePromise = null
let serverLog = []

function studioDir() {
  const cands = [
    process.env.WB_VIDEO_STUDIO,
    path.join(__dirname, '..', 'sidecars', 'video-studio', 'studio'),
    process.resourcesPath ? path.join(process.resourcesPath, 'sidecars', 'video-studio', 'studio') : null,
  ].filter(Boolean)
  for (const c of cands) {
    if (fs.existsSync(path.join(c, 'server.py'))) return c
  }
  return null
}

function pythonBin() {
  if (process.env.WB_PYTHON) return process.env.WB_PYTHON
  return fs.existsSync('/usr/bin/python3') ? '/usr/bin/python3' : 'python3'
}

function cleanEnv() {
  const env = { ...process.env }
  // 清掉可能从宿主注入的 Python 启动钩子 / 额外路径，避免干扰脚本
  delete env.PYTHONPATH
  delete env.PYTHONSTARTUP
  const extra = [
    path.join(HOME, 'Library', 'Python', '3.9', 'bin'),
    path.join(HOME, '.local', 'bin'),
    path.join(HOME, 'bin'),
    '/opt/homebrew/bin',
    '/usr/local/bin',
    '/usr/bin',
    '/bin',
    '/usr/sbin',
    '/sbin',
  ]
  env.PATH = [env.PATH || '', ...extra].filter(Boolean).join(':')
  env.PYTHONUNBUFFERED = '1'
  env.STUDIO_PARENT_WATCH = '1'
  return env
}

function httpReq(method, urlPath, body, timeoutMs = 30000) {
  return new Promise((resolve, reject) => {
    const payload = body == null ? null : Buffer.from(JSON.stringify(body), 'utf8')
    const req = http.request({
      host: HOST, port: PORT, path: urlPath, method,
      headers: payload ? { 'Content-Type': 'application/json', 'Content-Length': payload.length } : {},
      timeout: timeoutMs,
    }, (res) => {
      const chunks = []
      res.on('data', (c) => chunks.push(c))
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8')
        resolve({ status: res.statusCode || 0, text, headers: res.headers })
      })
    })
    req.on('timeout', () => req.destroy(new Error('请求视频服务超时')))
    req.on('error', reject)
    if (payload) req.write(payload)
    req.end()
  })
}

async function apiJson(method, urlPath, body, timeoutMs) {
  const r = await httpReq(method, urlPath, body, timeoutMs)
  let data = null
  try { data = JSON.parse(r.text) } catch { /* ignore */ }
  if (r.status < 200 || r.status >= 300) {
    const msg = (data && (data.error || data.message)) || `HTTP ${r.status}`
    throw new Error(String(msg))
  }
  return data
}

async function probe() {
  try {
    const r = await httpReq('GET', '/api/version', null, 900)
    return r.status === 200
  } catch {
    return false
  }
}

function pushLog(s) {
  for (const line of String(s || '').split(/\r?\n/)) {
    if (line.trim()) serverLog.push(line.trim())
  }
  if (serverLog.length > 160) serverLog = serverLog.slice(-160)
}

function startChild() {
  const dir = studioDir()
  if (!dir) throw new Error('找不到视频服务脚本 sidecars/video-studio/studio/server.py')
  const script = path.join(dir, 'server.py')
  child = spawn(pythonBin(), ['-u', script], { cwd: dir, env: cleanEnv(), stdio: ['ignore', 'pipe', 'pipe'] })
  child.stdout.on('data', (d) => pushLog(d))
  child.stderr.on('data', (d) => pushLog(d))
  child.on('exit', (code, sig) => {
    pushLog(`[视频服务退出 code=${code} signal=${sig || ''}]`)
    child = null
  })
  child.on('error', (e) => pushLog('[启动失败] ' + e.message))
}

async function waitProbe(totalMs) {
  const deadline = Date.now() + totalMs
  while (Date.now() < deadline) {
    if (await probe()) return true
    await sleep(250)
  }
  return false
}

async function ensureServer() {
  if (await probe()) return { ok: true, owned: !!child }
  if (ensurePromise) return ensurePromise
  ensurePromise = (async () => {
    try {
      if (!child) startChild()
      if (await waitProbe(12000)) return { ok: true, owned: true }
      return { ok: false, error: '视频服务启动超时：' + serverLog.slice(-5).join(' ｜ ').slice(0, 300) }
    } catch (e) {
      return { ok: false, error: String((e && e.message) || e) }
    } finally {
      ensurePromise = null
    }
  })()
  return ensurePromise
}

function stopServer() {
  if (child) {
    try { child.kill('SIGTERM') } catch { /* ignore */ }
    child = null
  }
}

/* ------------------------------ 任务读取（含元信息） ------------------------------ */

function enrichJob(job) {
  if (!job || !job.id) return job
  const out = { ...job }
  // 结果里的 name 即标题（流水线按 yt-dlp 标题生成）
  if (job.result && job.result.name) out.title = job.result.name
  const manifest = readJsonSafe(path.join(WORK_DIR, job.id, 'manifest.json'))
  const meta = (manifest && manifest.meta) || {}
  if (meta.title && !out.title) out.title = meta.title
  if (meta.uploader) out.author = meta.uploader
  if (meta.duration) out.durationSec = Math.round(Number(meta.duration) || 0)
  if (meta.webpage_url && (!out.url || out.url.startsWith('/'))) out.url = meta.webpage_url
  out.platform = videoPlatform(job.url)
  return out
}

async function listJobs() {
  const arr = await apiJson('GET', '/api/jobs')
  return Array.isArray(arr) ? arr.map(enrichJob) : []
}

async function getJob(id) {
  const j = await apiJson('GET', `/api/jobs/${encodeURIComponent(id)}`)
  return enrichJob(j)
}

async function createJobs(text) {
  const urls = String(text || '').split(/\n+/).map((s) => s.trim()).filter(Boolean)
  if (!urls.length) throw new Error('请粘贴视频链接（B站 / YouTube / 抖音 / 小红书）')
  const r = await apiJson('POST', '/api/jobs', { url: urls.join('\n') })
  return r
}

async function retryJob(id) {
  return apiJson('POST', '/api/retry', { id })
}

/* ------------------------------ 草稿（改稿后的 md 与候选卡） ------------------------------ */

function draftPath(id) { return path.join(DRAFT_DIR, `${id}.md`) }
function candPath(id) { return path.join(DRAFT_DIR, `${id}.candidates.json`) }

function readOriginalMd(job) {
  const p = job && job.result && job.result.md
  if (p && fs.existsSync(p)) return fs.readFileSync(p, 'utf8')
  return ''
}

function saveDraft(id, mdText) {
  fs.mkdirSync(DRAFT_DIR, { recursive: true })
  fs.writeFileSync(draftPath(id), String(mdText || ''), 'utf8')
  return draftPath(id)
}

function loadDraft(id) {
  try { return fs.existsSync(draftPath(id)) ? fs.readFileSync(draftPath(id), 'utf8') : null } catch { return null }
}

function saveCandidates(id, cards) {
  fs.mkdirSync(DRAFT_DIR, { recursive: true })
  fs.writeFileSync(candPath(id), JSON.stringify(cards || [], null, 2), 'utf8')
}

function loadCandidates(id) {
  const v = readJsonSafe(candPath(id))
  return Array.isArray(v) ? v : null
}

async function previewJob(id) {
  const job = await getJob(id)
  const draft = loadDraft(id)
  const original = readOriginalMd(job)
  if (draft != null) return { ok: true, text: draft, original, source: 'draft', job }
  return { ok: true, text: original, original, source: 'job', job }
}

/* ------------------------------ LLM：抽知识卡候选 ------------------------------ */

const CANDIDATE_SYSTEM = `你是「网球教练知识库」的编辑助手。用户会给你一份视频/图文学习笔记（Markdown），请从中提炼 3—5 个值得沉淀为知识卡的知识点。

只输出一个 JSON 数组，不要任何解释，不要 markdown 代码块。每个元素格式：
{
  "title": "知识点标题，不超过 20 个字，不要标点结尾，不能含 / : * ? \\" < > | 等符号",
  "category": "只能从这五类里选一个：技术知识研究 / 教学问题与解释 / 教学经验与方法 / 待解决问题与探索 / 教学体系与创新",
  "question": "这张卡回答的核心问题（一句问句）",
  "tags": ["2-4 个短标签"],
  "desc": ["内容说明，2-4 条；每条以【外部知识】或【AI 分析】开头"],
  "method": "具体做法；没有就空字符串",
  "condition": "适用条件；没有就空字符串",
  "basis": "判断依据；没有就空字符串"
}

要求：忠于原文，不编造原文没有的内容；选对网球教练真正有用的（技术原理、教学方法、常见学员问题、练习设计）；优先覆盖不同主题，不要把同一主题拆成多张。`

function normalizeCandidate(raw) {
  if (!raw || typeof raw !== 'object') return null
  const arr = (v) => (Array.isArray(v) ? v.map((x) => String(x).trim()).filter(Boolean) : (v ? [String(v).trim()] : []))
  const title = String(raw.title || raw['标题'] || '').trim().replace(/[.。!！]+$/g, '')
  if (!title) return null
  let category = String(raw.category || raw['类别'] || '').trim()
  if (!CATEGORIES.includes(category)) category = '待解决问题与探索'
  const q = String(raw.question || raw['核心问题'] || '').trim()
  if (!q) return null
  const tags = arr(raw.tags || raw['标签']).slice(0, 6)
  let desc = arr(raw.desc || raw['内容说明'])
  if (!desc.length) desc = ['【外部知识】' + (String(raw.summary || raw.desc || '').trim() || title)]
  const opt = (v) => {
    const s = String(v == null ? '' : v).trim()
    return s || undefined
  }
  return {
    title,
    category,
    question: q,
    tags: tags.length ? tags : ['视频笔记'],
    desc,
    method: opt(raw.method),
    condition: opt(raw.condition),
    basis: opt(raw.basis),
    checked: true,
  }
}

function parseCandidatesJson(text) {
  let t = llm.stripFence(text)
  let a = t.indexOf('[')
  let b = t.lastIndexOf(']')
  if (a >= 0 && b > a) t = t.slice(a, b + 1)
  let arr
  try { arr = JSON.parse(t) } catch {
    const m = t.match(/\[[\s\S]*\]/)
    if (!m) throw new Error('模型没有返回可解析的 JSON')
    arr = JSON.parse(m[0])
  }
  if (!Array.isArray(arr)) throw new Error('模型返回的不是数组')
  return arr.map(normalizeCandidate).filter(Boolean).slice(0, 5)
}

async function generateCandidates({ id, mdText, title, url }) {
  const text = String(mdText || '')
  if (!text.trim()) throw new Error('没有可分析的文稿内容')
  const clipped = text.length > 14000 ? text.slice(0, 14000) + '\n\n（后文略，已截断）' : text
  const userMsg = `笔记标题：${title || ''}\n来源链接：${url || ''}\n\n----\n${clipped}`
  const r = await llm.chat([
    { role: 'system', content: CANDIDATE_SYSTEM },
    { role: 'user', content: userMsg },
  ], { maxTokens: 8000, temperature: 0.2 })
  let cards
  try {
    cards = parseCandidatesJson(r.text)
  } catch (e) {
    if (r.finishReason === 'length') throw new Error('模型输出被截断（推理太长），请点重试一次')
    throw new Error('模型返回格式不对，请重试（' + String((e && e.message) || e).slice(0, 60) + '）')
  }
  if (!cards.length) throw new Error('模型没有给出有效候选，请重试')
  if (id) saveCandidates(id, cards)
  return { ok: true, cards, usage: r.usage, model: r.model }
}

/* ------------------------------ LLM：对话改稿 ------------------------------ */

const EDIT_SYSTEM = `你是中文文档编辑，帮用户修改一份 Markdown 学习笔记（由视频/图文整理而来）。
用户会给你「修改要求」和「原文」。请只按修改要求修改，然后输出修改后的完整 Markdown 全文。
规则：
- 只输出 Markdown 正文，不要解释、不要寒暄、不要用代码块包裹；
- 保持原有结构：标题层级、以「## 【mm:ss–mm:ss】」开头的章节标题（不要改时间码）、表格、图片引用和链接都保留，除非用户明确要求删改；
- 没有被要求改动的部分逐字保留，不要顺手润色、压缩或扩写。`

async function editDraft({ id, mdText, instruction }) {
  const req = String(instruction || '').trim()
  const src = String(mdText || '')
  if (!req) throw new Error('请写修改要求')
  if (!src.trim()) throw new Error('没有文稿内容可改')
  const r = await llm.chat([
    { role: 'system', content: EDIT_SYSTEM },
    { role: 'user', content: `修改要求：${req}\n\n----\n原文：\n${src}` },
  ], { maxTokens: 16000, temperature: 0.25, timeoutMs: 240000 })
  let text = llm.stripFence(r.text)
  if (!text.trim()) throw new Error('模型返回了空内容')
  if (!text.endsWith('\n')) text += '\n'
  if (id) saveDraft(id, text)
  return { ok: true, text, usage: r.usage, model: r.model }
}

/* ------------------------------ 确认归档（唯一写库的地方） ------------------------------ */

function stripFrontmatter(md) {
  const t = String(md || '').replace(/\r\n/g, '\n')
  if (!t.startsWith('---\n')) return t
  const end = t.indexOf('\n---', 3)
  if (end < 0) return t
  return t.slice(end + 4).replace(/^\n+/, '')
}

/** 处理正文里的截图引用：带图则改写路径，不带图则删掉图片与「画面」说明行 */
function processBodyForVault(md, { keepFrames, origStem, newBase }) {
  let lines = String(md || '').replace(/\r\n/g, '\n').split('\n')
  if (keepFrames) {
    if (origStem && origStem !== newBase) {
      lines = lines.map((l) => l.split(`${origStem}_frames/`).join(`${newBase}_frames/`))
    }
  } else {
    lines = lines.filter((l) => {
      const t = l.trim()
      if (!t) return true
      if (/^!\[[^\]]*\]\([^)]*\)\s*$/.test(t)) return false
      if (/^\*〔[^*]+〕画面\*\s*$/.test(t)) return false
      return true
    })
  }
  let out = lines.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n'
  return out
}

function buildVideoFrontmatter({ title, url, platform, author, durationSec, date, archivedBase }) {
  const q = (s) => JSON.stringify(String(s == null ? '' : s))
  const lines = ['---', '类型: 视频知识', `标题: ${q(title)}`]
  if (url) lines.push(`来源链接: ${q(url)}`)
  lines.push(`平台: ${q(platform)}`)
  if (author) lines.push(`作者: ${q(author)}`)
  if (durationSec) lines.push(`时长秒: ${durationSec}`)
  lines.push(`收录日期: ${date}`)
  lines.push(`归档文件: ${q(archivedBase)}`)
  lines.push('---', '')
  return lines.join('\n')
}

function yamlScalar(s) {
  return String(s == null ? '' : s).replace(/\r?\n/g, ' ').trim()
}

function cardFileContent(card, ctx) {
  const title = card.title
  const sources = [`视频知识提取/${ctx.archivedBase}.md${ctx.url ? `（${ctx.platform}：${ctx.url}）` : ''}`]
  const occ = [`${ctx.date} 视频知识提取｜${ctx.videoTitle}`]
  const fm = [
    '---',
    `类别: ${card.category}`,
    `核心问题: ${yamlScalar(card.question)}`,
    `标签: ${JSON.stringify(card.tags)}`,
    '信息来源类型: 外部知识；AI 分析',
    '验证状态: 待验证',
    `来源: ${JSON.stringify(sources)}`,
    `出现记录: ${JSON.stringify(occ)}`,
    `更新日期: ${ctx.date}`,
    '---',
    '',
    `# ${title}`,
    '',
    '- 内容说明：',
    ...card.desc.map((d) => `  - ${d}`),
  ]
  if (card.method) fm.push(`- 教学方法：${yamlScalar(card.method)}`)
  if (card.condition) fm.push(`- 适用条件：${yamlScalar(card.condition)}`)
  if (card.basis) fm.push(`- 判断依据：${yamlScalar(card.basis)}`)
  fm.push('- 实际效果：待反馈', '- 修订记录：无', '')
  return fm.join('\n')
}

function runPython(args, timeoutMs = 300000) {
  return new Promise((resolve) => {
    execFile(pythonBin(), args, { env: cleanEnv(), timeout: timeoutMs, maxBuffer: 8 * 1024 * 1024 }, (err, stdout, stderr) => {
      resolve({ code: err ? (typeof err.code === 'number' ? err.code : 1) : 0, stdout: String(stdout || ''), stderr: String(stderr || ''), error: err ? String(err.message || err) : '' })
    })
  })
}

function syncIndexScript() {
  const cands = [
    path.join(__dirname, '..', 'sidecars', 'knowledge', 'sync_index.py'),
    process.resourcesPath ? path.join(process.resourcesPath, 'sidecars', 'knowledge', 'sync_index.py') : null,
  ].filter(Boolean)
  return cands.find((p) => fs.existsSync(p)) || null
}

async function archiveVideo(payload) {
  const {
    id, vaultPath, mdText, docx = false, frames = false, cards = [],
  } = payload || {}
  if (!vaultPath || !fs.existsSync(vaultPath)) throw new Error('找不到 Obsidian 库目录：' + vaultPath)
  if (!mdText || !String(mdText).trim()) throw new Error('没有可归档的文稿')
  const job = enrichJob(await getJob(id))
  const date = todayStr()
  const platform = job.platform || videoPlatform(job.url)

  // 标题：结果名 → 文稿一级标题 → 兜底
  let title = job.title || ''
  if (!title) {
    const m = String(mdText).match(/^#\s+(.+)$/m)
    title = m ? m[1] : '未命名视频笔记'
  }
  title = sanitizeName(title, 48)

  const archiveDir = path.join(vaultPath, VIDEO_SUBDIR)
  fs.mkdirSync(archiveDir, { recursive: true })
  const mdPath = uniquePath(archiveDir, `${date}-${title}`, '.md')
  const archivedBase = path.basename(mdPath, '.md')

  const holdFrames = !!frames
  const body = processBodyForVault(stripFrontmatter(mdText), {
    keepFrames: holdFrames,
    origStem: job.title || '',
    newBase: archivedBase,
  })
  const fm = buildVideoFrontmatter({
    title, url: job.url, platform, author: job.author, durationSec: job.durationSec, date, archivedBase,
  })
  fs.writeFileSync(mdPath, fm + body, 'utf8')
  const created = [mdPath]
  const warnings = []

  // 抽帧图（可选）
  let framesDir = null
  if (holdFrames) {
    const srcFrames = path.join(OUT_DIR, `${job.title || ''}_frames`)
    if (job.title && fs.existsSync(srcFrames)) {
      framesDir = path.join(archiveDir, `${archivedBase}_frames`)
      fs.cpSync(srcFrames, framesDir, { recursive: true })
      created.push(framesDir)
    } else {
      warnings.push('没找到抽帧图目录，文稿里的图片链接可能失效')
    }
  }

  // docx（可选）
  let docxPath = null
  if (docx) {
    const orig = readOriginalMd(job)
    const unchanged = orig && String(mdText).replace(/\r\n/g, '\n').trim() === String(orig).replace(/\r\n/g, '\n').trim()
    const srcDocx = job.result && job.result.docx
    let copied = false
    if (unchanged && srcDocx && fs.existsSync(srcDocx)) {
      docxPath = path.join(archiveDir, `${archivedBase}.docx`)
      fs.copyFileSync(srcDocx, docxPath)
      copied = true
    }
    if (!copied) {
      // 改过稿：用 vd.py build 从改后的 md 重新排版（较慢，约 30–60 秒）
      const studio = studioDir()
      const workdir = path.join(WORK_DIR, job.id)
      const vd = studio ? path.join(studio, 'scripts', 'vd.py') : null
      if (vd && fs.existsSync(vd) && fs.existsSync(path.join(workdir, 'summary.md'))) {
        const tmpDir = path.join(DRAFT_DIR, 'build-tmp', `${id}-${Date.now()}`)
        fs.mkdirSync(tmpDir, { recursive: true })
        const tmpMd = path.join(tmpDir, 'summary.md')
        fs.writeFileSync(tmpMd, String(mdText).replace(/\r\n/g, '\n'), 'utf8')
        const r = await runPython(['-u', vd, 'build', workdir, '--md', tmpMd, '--output', tmpDir, '--name', archivedBase], 300000)
        const outDocx = path.join(tmpDir, `${archivedBase}.docx`)
        if (r.code === 0 && fs.existsSync(outDocx)) {
          docxPath = path.join(archiveDir, `${archivedBase}.docx`)
          fs.copyFileSync(outDocx, docxPath)
          copied = true
        } else {
          warnings.push('按改后文稿重排 docx 失败：' + (r.stderr || r.stdout || r.error || '').slice(-200))
        }
        try { fs.rmSync(tmpDir, { recursive: true, force: true }) } catch { /* ignore */ }
      }
      if (!copied && srcDocx && fs.existsSync(srcDocx)) {
        docxPath = path.join(archiveDir, `${archivedBase}.docx`)
        fs.copyFileSync(srcDocx, docxPath)
        warnings.push('docx 为流水线原排版（改稿内容只落在 md 里）')
      }
    }
    if (docxPath) created.push(docxPath)
  }

  // 知识卡候选（勾选的）
  const kbDir = path.join(vaultPath, '教学分析与改进', '教练知识库')
  const syncScript = syncIndexScript()
  const writtenCards = []
  for (const raw of (Array.isArray(cards) ? cards : [])) {
    if (!raw || raw.checked === false) continue
    const card = normalizeCandidate({ ...raw, checked: true })
    if (!card) continue
    const cat = CATEGORIES.includes(card.category) ? card.category : '待解决问题与探索'
    const catDir = path.join(kbDir, cat)
    fs.mkdirSync(catDir, { recursive: true })
    let cardTitle = sanitizeName(card.title, 30)
    // 唯一文件名（同名卡片已存在时加 -2）
    let cardPath = path.join(catDir, `${cardTitle}.md`)
    let n = 2
    while (fs.existsSync(cardPath)) {
      cardTitle = `${sanitizeName(card.title, 26)}-${n}`
      cardPath = path.join(catDir, `${cardTitle}.md`)
      n += 1
    }
    const content = cardFileContent({ ...card, title: cardTitle, category: cat }, {
      date, archivedBase, url: job.url, platform, videoTitle: title,
    })
    fs.writeFileSync(cardPath, content, 'utf8')
    created.push(cardPath)
    let syncOk = false
    let syncMsg = ''
    if (syncScript) {
      const r = await runPython([syncScript, cardPath, '--dir', path.join(vaultPath, '教学分析与改进')], 60000)
      syncOk = r.code === 0
      syncMsg = (r.stdout || r.stderr || r.error || '').trim().split('\n').slice(-2).join(' ')
      if (!syncOk) warnings.push(`索引同步失败（${cardTitle}）：${syncMsg.slice(0, 160)}`)
    } else {
      warnings.push('未找到 sync_index.py，索引未同步')
    }
    writtenCards.push({ title: cardTitle, category: cat, path: cardPath, indexSynced: syncOk })
  }

  // 归档完清理草稿（保留候选卡缓存没关系；清掉 md 草稿便于重新从归档结果继续）
  try { fs.rmSync(draftPath(id), { force: true }) } catch { /* ignore */ }

  return {
    ok: true,
    receipt: {
      date,
      archivedBase,
      mdPath,
      docxPath,
      framesDir,
      cards: writtenCards,
      created,
      warnings,
      archiveDir,
    },
  }
}

function dispose() {
  stopServer()
}

module.exports = {
  ensureServer, stopServer, dispose, listJobs, getJob, createJobs, retryJob,
  previewJob, saveDraft, loadDraft, saveCandidates, loadCandidates,
  generateCandidates, editDraft, archiveVideo,
  _internals: { sanitizeName, processBodyForVault, CATEGORIES },
}
