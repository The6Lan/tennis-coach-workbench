// 只读读取 Obsidian 教学库「网球🎾教学」→ 返回给渲染进程的数据集（M1）。
// 约定：本文件只做 fs 读取，绝不写入 / 重命名 / 删除任何库内文件。
const fs = require('fs')
const path = require('path')

const CATEGORIES = ['技术知识研究', '教学问题与解释', '教学经验与方法', '待解决问题与探索', '教学体系与创新']
const CARD_STATUSES = ['待验证', '待整理', '已验证', '已修正', '暂不适用']
const AVATAR_COLORS = ['#2E6B4F', '#B96A3E', '#4D6E8A', '#8A6C4A', '#6E5B8A', '#7B8A7A', '#946A1C', '#A54533']

function readText(p) {
  try {
    return fs.existsSync(p) ? fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '') : null
  } catch {
    return null
  }
}

function listDir(p) {
  try {
    return fs.readdirSync(p, { withFileTypes: true }).filter((d) => !d.name.startsWith('.')).sort((a, b) => a.name.localeCompare(b.name, 'zh'))
  } catch {
    return []
  }
}

/** 行内 markdown 清理：去粗体/反引号、wikilink 取别名、<br> 转换、转义竖线还原 */
function cleanInline(input) {
  if (!input) return ''
  let s = String(input)
  s = s.replace(/<br\s*\/?>/gi, ' ／ ')
  s = s.replace(/\\\[/g, '[').replace(/\\\]/g, ']')
  s = s.replace(/\[\[([^\]]+)\]\]/g, (_m, inner) => {
    const parts = inner.split(/\\?\|/)
    const label = parts[1] != null ? parts[1] : parts[0].split('/').map((x) => x.trim()).filter(Boolean).pop()
    return String(label || '').trim()
  })
  s = s.replace(/\\\|/g, '｜')
  s = s.replace(/\*\*|__/g, '')
  s = s.replace(/`([^`]+)`/g, '$1')
  s = s.replace(/[ \t]+/g, ' ')
  return s.trim()
}

/** 解析 YAML 风格的 frontmatter（只支持本库用到的简单写法：标量、行内数组） */
/** 行内数组：优先按引号切分（元素里可能含顿号，如「第 2、6 行」），否则按逗号/顿号切 */
function parseInlineArray(inner) {
  if (!inner) return []
  const quoted = []
  const re = /"([^"]*)"|'([^']*)'/g
  let m
  while ((m = re.exec(inner))) quoted.push((m[1] != null ? m[1] : m[2]).trim())
  if (quoted.length) return quoted
  return inner.split(/[，,、]/).map((x) => x.trim()).filter(Boolean)
}

function parseFrontmatter(md) {
  const text = md.replace(/\r\n/g, '\n')
  // 本库两种元信息块：--- ... ---（YAML frontmatter）或 *** ... ***（部分卡片 / 教练版教案）
  let fence = null
  if (text.startsWith('---\n') || text.startsWith('---\n')) fence = '---'
  else if (text.startsWith('***\n') || text.startsWith('***\r\n') || text.startsWith('***\n')) fence = '***'
  if (!fence) return { data: {}, body: text }
  const head = text.slice(fence.length).replace(/^\n/, '')
  const m = head.match(new RegExp(`(^|\\n)${fence === '***' ? '\\*\\*\\*' : '---'}\\s*(\\n|$)`))
  if (!m) return { data: {}, body: text }
  const idx = m.index
  const metaText = head.slice(0, idx)
  const body = head.slice(idx + m[0].length).replace(/^\n/, '')
  const data = {}
  for (const raw of metaText.split('\n')) {
    const line = raw.trimEnd()
    if (!line.trim() || line.startsWith('#')) continue
    const cidx = line.search(/[:：]/)
    if (cidx < 0) continue
    const key = line.slice(0, cidx).trim()
    let val = line.slice(cidx + 1).trim()
    val = val.replace(/^\\\[/, '[')
    // 行内数组 [a, b, c]（允许中文逗号 / 顿号；转义过的 \[..] 也按数组处理）
    if (/^\[.*\]$/.test(val)) {
      val = parseInlineArray(val.slice(1, -1).trim())
    } else {
      val = val.replace(/^["']|["']$/g, '')
    }
    data[key] = val
  }
  return { data, body }
}

function asArray(v) {
  if (Array.isArray(v)) return v
  if (v == null || v === '') return []
  return [String(v)]
}

/* ------------------------------ 知识卡片 ------------------------------ */

function parseCardBody(body) {
  const lines = body.replace(/\r\n/g, '\n').split('\n')
  let title = ''
  const fields = {}
  let currentKey = null
  for (const raw of lines) {
    const line = raw.trimEnd()
    if (!title && /^#\s+/.test(line)) {
      title = cleanInline(line.replace(/^#\s+/, ''))
      continue
    }
    if (/^[-*]\s+/.test(line)) {
      const content = line.replace(/^[-*]\s+/, '').trim()
      const kv = content.match(/^([^：:]{1,12})[：:]\s*(.*)$/)
      if (kv) {
        currentKey = kv[1].trim()
        fields[currentKey] = kv[2].trim() ? [cleanInline(kv[2].trim())] : []
      } else {
        if (!currentKey) currentKey = '_'
        if (!fields[currentKey]) fields[currentKey] = []
        fields[currentKey].push(cleanInline(content))
      }
      continue
    }
    const sub = line.match(/^\s+[-*]\s+(.*)$/)
    if (sub && currentKey) {
      fields[currentKey] = fields[currentKey] || []
      fields[currentKey].push(cleanInline(sub[1]))
      continue
    }
    if (/^\s+\S/.test(line) && currentKey && fields[currentKey] && fields[currentKey].length) {
      // 续行
      const last = fields[currentKey].length - 1
      fields[currentKey][last] = `${fields[currentKey][last]} ${cleanInline(line)}`.trim()
    }
  }
  return { title, fields }
}

function readCards(vaultPath) {
  const kbDir = path.join(vaultPath, '教学分析与改进', '教练知识库')
  const cards = []
  const dirOrder = [...CATEGORIES]
  for (const d of listDir(kbDir)) {
    if (!d.isDirectory()) continue
    const cat = d.name
    if (!dirOrder.includes(cat)) dirOrder.push(cat)
  }
  for (const cat of dirOrder) {
    const dir = path.join(kbDir, cat)
    if (!fs.existsSync(dir)) continue
    for (const f of listDir(dir)) {
      if (!f.isFile() || !f.name.endsWith('.md')) continue
      const text = readText(path.join(dir, f.name))
      if (!text) continue
      const { data, body } = parseFrontmatter(text)
      const { title, fields } = parseCardBody(body)
      const rawStatus = asArray(data['验证状态'])[0] || '待验证'
      const status = CARD_STATUSES.includes(rawStatus) ? rawStatus : '待验证'
      const first = (k) => (fields[k] && fields[k].length ? fields[k].join(' ') : undefined)
      const descLines = fields['内容说明'] && fields['内容说明'].length ? fields['内容说明'] : []
      cards.push({
        id: `k${cards.length + 1}`,
        title: title || f.name.replace(/\.md$/, ''),
        category: asArray(data['类别'])[0] || cat,
        question: asArray(data['核心问题'])[0] || '',
        tags: asArray(data['标签']).map(String),
        status,
        source: asArray(data['来源']).map(String),
        occurrences: asArray(data['出现记录']).map(String),
        updated: asArray(data['更新日期'])[0] || '',
        desc: descLines.join('\n'),
        method: first('教学方法'),
        condition: first('适用条件'),
        basis: first('判断依据'),
        effect: first('实际效果'),
        revised: first('修订记录') && first('修订记录') !== '无' ? first('修订记录') : undefined,
        // 额外：供检索/溯源（当前 UI 暂不展示）
        decision: first('教学决策'),
        related: first('关联条目'),
        file: `${cat}/${f.name}`,
      })
    }
  }
  return cards
}

/* ------------------------------ 写作规则 ------------------------------ */

function readRules(vaultPath) {
  const file = path.join(vaultPath, '教学分析与改进', '教练规则', '写作规则.md')
  const raw = readText(file)
  if (!raw) return []
  // 去掉文档里的示例代码块（``` … ```），避免把格式示例当成真规则
  const text = raw.replace(/\r\n/g, '\n').replace(/```[\s\S]*?```/g, '')
  const chunks = text.split(/\n(?=##\s+R-)/)
  const rules = []
  for (const chunk of chunks) {
    const head = chunk.match(/^##\s+(R-\d+)\s*·\s*(.+)$/m)
    if (!head) continue
    const pick = (label) => {
      const m = chunk.match(new RegExp(`^-\\s*${label}[：:]\\s*(.+)$`, 'm'))
      return m ? cleanInline(m[1]) : ''
    }
    const status = pick('状态') || '候选'
    rules.push({
      id: head[1].trim(),
      text: pick('规则') || cleanInline(head[2]),
      status: ['生效', '候选', '停用'].includes(status) ? status : '候选',
      scope: pick('适用') || '都适用',
    })
  }
  return rules
}

/* ------------------------------ 教练版教案 ------------------------------ */

function splitTableRow(line) {
  let s = line.trim()
  s = s.replace(/^\|/, '').replace(/\|$/, '')
  const cells = []
  let cur = ''
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]
    if (ch === '|' && s[i - 1] !== '\\') {
      cells.push(cur)
      cur = ''
      continue
    }
    cur += ch
  }
  cells.push(cur)
  return cells.map((c) => cleanInline(c))
}

function parseCoachMeta(md) {
  const meta = {}
  const text = md.replace(/\r\n/g, '\n')
  const headBlock = text.split(/^##\s/m)[0] || ''
  for (const raw of headBlock.split('\n')) {
    const line = raw.trim()
    if (!line || line === '***') continue
    const m = line.match(/^([^：:]{1,10})[：:]\s*(.*)$/)
    if (!m) continue
    const key = m[1].trim()
    let val = m[2].trim()
    if (val.startsWith('\\[') || val.startsWith('[')) {
      val = val.replace(/^\\?\[/, '').replace(/\\?\]$/, '')
      meta[key] = val.split(/[，,、;；]/).map((x) => cleanInline(x)).filter(Boolean)
    } else {
      meta[key] = cleanInline(val)
    }
  }
  return meta
}

function parseCoachDoc(md) {
  const lines = md.replace(/\r\n/g, '\n').split('\n')
  const sections = []
  let sec = null
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const h2 = line.match(/^##\s+(.*)$/)
    if (h2) {
      sec = { title: cleanInline(h2[1]), items: [], tables: [] }
      sections.push(sec)
      continue
    }
    if (!sec) continue
    const h3 = line.match(/^###\s+(.*)$/)
    if (h3) {
      sec.items.push({ text: cleanInline(h3[1]), heading: true })
      continue
    }
    // markdown 表格：当前行是表头，下一行是 |----|----|
    if (/^\s*\|/.test(line) && /^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1] || '')) {
      const headers = splitTableRow(line)
      i += 2
      const rows = []
      while (i < lines.length && /^\s*\|/.test(lines[i])) {
        if (!/^\s*\|[\s:|-]+\|\s*$/.test(lines[i])) rows.push(splitTableRow(lines[i]))
        i++
      }
      i--
      sec.tables.push({ headers, rows })
      continue
    }
    const bullet = line.match(/^\s*[-*]\s+(.*)$/)
    if (bullet) {
      const content = bullet[1].trim()
      const tagm = content.match(/^【([^】]{1,12})】\s*(.*)$/)
      sec.items.push(tagm ? { tag: tagm[1], text: cleanInline(tagm[2]) } : { text: cleanInline(content) })
    }
  }
  return sections.filter((s) => s.items.length || (s.tables && s.tables.length))
}

/* ------------------------------ 反馈记录 ------------------------------ */

function parseFeedback(md) {
  const text = md.replace(/\r\n/g, '\n')
  const blocks = text.split(/\n(?=##\s+FB-)/)
  const out = []
  for (const block of blocks) {
    const head = block.match(/^##\s+(FB-[^\s·]+)\s*·\s*(.+)$/m)
    if (!head) continue
    const typeM = block.match(/^-\s*记录类型[：:]\s*(.+)$/m)
    const type = typeM ? cleanInline(typeM[1]) : ''
    out.push({ id: head[1].trim(), text: `${cleanInline(head[2])}${type ? `（${type}）` : ''}` })
  }
  return out
}

/* ------------------------------ 学员版底稿 json ------------------------------ */

function readStudentDoc(jsonPath) {
  const text = readText(jsonPath)
  if (!text) return null
  try {
    const d = JSON.parse(text)
    return {
      title: d.title || '',
      date: d.date || '',
      student: d.student || '',
      coach: d.coach || '',
      doc: {
        summary: d.summary || '',
        goals: Array.isArray(d.goals) ? d.goals : [],
        keyPoints: (Array.isArray(d.key_points) ? d.key_points : []).map((k) => ({
          title: k.title || '',
          points: Array.isArray(k.bullets) ? k.bullets : [],
          table: k.table && Array.isArray(k.table.headers) ? { headers: k.table.headers, rows: k.table.rows || [] } : undefined,
          note: k.note || undefined,
        })),
        mistakes: (Array.isArray(d.mistakes) ? d.mistakes : []).map((m) =>
          Array.isArray(m) ? { wrong: m[0] || '', fix: m[1] || '' } : { wrong: m?.wrong || '', fix: m?.fix || '' },
        ),
        homework: (Array.isArray(d.homework) ? d.homework : []).map((h) => ({
          title: h.title || '',
          detail: h.detail || '',
          standard: h.standard || '',
        })),
        closing: d.closing || '',
      },
    }
  } catch {
    return null
  }
}

function rawExcerpt(md) {
  if (!md) return ''
  const lines = md.replace(/\r\n/g, '\n').split('\n').map((l) => l.trim()).filter(Boolean)
  const body = lines.filter((l) => !/^#/.test(l) && !/^---+$/.test(l) && !/^(学员|日期|用途)[：:]/.test(l));
  // 跳过「教练原始输入」标题行与时间戳行，从正文第一段开始
  const startIdx = body.findIndex((l) => !/^##\s/.test(l) && !/^\d{4}-\d{2}-\d{2}/.test(l) && !/^原始课堂信息|^教练原始输入/.test(l))
  const picked = body.slice(startIdx < 0 ? 0 : startIdx)
  let text = picked.join(' ')
  text = cleanInline(text)
  return text.length > 190 ? `${text.slice(0, 190)}…` : text
}

/* ------------------------------ 学员与课次 ------------------------------ */

function pad(n) {
  return String(n).padStart(2, '0')
}

function seqOrder(seq) {
  if (!seq) return 0
  const t = String(seq).replace(/[（）()]/g, '').trim()
  if (/^\d+$/.test(t)) return Number(t)
  const map = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 }
  if (map[t] != null) return map[t]
  if (t.length === 2 && t[0] === '十') return 10 + (map[t[1]] || 0)
  if (t.length === 2 && t[1] === '十') return (map[t[0]] || 0) * 10
  return 99
}

function readStudentsAndLessons(vaultPath) {
  const lessonsRoot = path.join(vaultPath, '学员教案')
  const coachDir = path.join(vaultPath, '教学分析与改进', '教练版教案')
  const archiveDir = path.join(vaultPath, '学员档案')
  const students = []
  const lessons = []
  let coachName = ''

  const studentNames = []
  const dirsFromLessons = listDir(lessonsRoot).filter((d) => d.isDirectory())
  const dirsFromArchive = listDir(archiveDir).filter((d) => d.isFile() && d.name.endsWith('.md'))
  for (const d of dirsFromLessons) if (!d.name.startsWith('群')) studentNames.push(d.name)
  for (const f of dirsFromArchive) {
    const name = f.name.replace(/\.md$/, '')
    if (!studentNames.includes(name)) studentNames.push(name)
  }

  // 同一学员同一天可能有多节课：第 2 节起文件名带序号（二）（三）…（学员版 Skill 1.1.2 规则）
  // 例：Sam-2026-12-17教案（二）.json / Sam-2026-12-17教案（二）.docx / Sam-2026-12-17-原始素材（二）.md
  const SEQ = '(（[一二三四五六七八九十]+）|\\(\\d+\\))?'

  studentNames.forEach((name, si) => {
    const dir = path.join(lessonsRoot, name)
    const fileNames = fs.existsSync(dir) ? fs.readdirSync(dir) : []
    const coachNames = fs.existsSync(coachDir) ? fs.readdirSync(coachDir) : []
    const esc = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

    const seqByDate = {}
    const addSeq = (date, seq) => {
      if (!seqByDate[date]) seqByDate[date] = new Set()
      seqByDate[date].add(seq || '')
    }
    const scan = (names, re) => {
      for (const f of names) {
        const m = f.match(re)
        if (m) addSeq(m[1], m[2] || '')
      }
    }
    // 学员目录：教案 json / docx / 原始素材（.vN.json 快照不匹配，自动忽略）
    scan(fileNames, new RegExp(`^${esc}-(\\d{4}-\\d{2}-\\d{2})教案${SEQ}\\.json$`))
    scan(fileNames, new RegExp(`^${esc}-(\\d{4}-\\d{2}-\\d{2})教案${SEQ}\\.docx$`))
    scan(fileNames, new RegExp(`^${esc}-(\\d{4}-\\d{2}-\\d{2})-原始素材${SEQ}\\.md$`))
    // 教学分析与改进/教练版教案：教练版 / 反馈记录
    scan(coachNames, new RegExp(`^${esc}-(\\d{4}-\\d{2}-\\d{2})-教练版教案${SEQ}\\.md$`))
    scan(coachNames, new RegExp(`^${esc}-(\\d{4}-\\d{2}-\\d{2})-反馈记录${SEQ}\\.md$`))

    const archiveText = readText(path.join(archiveDir, `${name}.md`))
    const archive = archiveText ? parseFrontmatter(archiveText).data : {}

    const student = {
      id: `s${si + 1}`,
      name,
      level: asArray(archive['水平'])[0] || '待标注',
      startPoint: asArray(archive['初学起点'])[0] || '待补充',
      status: asArray(archive['状态'])[0] === '停课' ? '停课' : '在训',
      count: 0,
      lastLesson: '',
      firstLesson: '',
      goal: asArray(archive['目标'])[0] || '待补充',
      color: AVATAR_COLORS[si % AVATAR_COLORS.length],
    }

    const sortedDates = Object.keys(seqByDate).sort()
    for (const date of sortedDates) {
      const seqs = [...seqByDate[date]].sort((a, b) => seqOrder(a) - seqOrder(b))
      for (const seq of seqs) {
        const sfx = seq || ''
        const jsonPath = path.join(dir, `${name}-${date}教案${sfx}.json`)
        const docxPath = path.join(dir, `${name}-${date}教案${sfx}.docx`)
        const rawPath = path.join(dir, `${name}-${date}-原始素材${sfx}.md`)
        const coachPath = path.join(coachDir, `${name}-${date}-教练版教案${sfx}.md`)
        const fbPath = path.join(coachDir, `${name}-${date}-反馈记录${sfx}.md`)

        const sd = readStudentDoc(jsonPath)
        const coachText = readText(coachPath)
        const coachMeta = coachText ? parseCoachMeta(coachText) : {}
        const rawText = readText(rawPath)
        const fbText = readText(fbPath)
        const hasJson = !!sd
        const hasDocx = fs.existsSync(docxPath)
        const hasRaw = !!rawText
        const hasCoach = !!coachText
        if (!hasJson && !hasDocx && !hasRaw && !hasCoach && !fbText) continue

        const title = (sd && sd.title) || (typeof coachMeta['主题'] === 'string' && coachMeta['主题']) || `${date} 教案${sfx}`
        const fmtRaw = typeof coachMeta['授课形式'] === 'string' ? coachMeta['授课形式'] : ''
        const format = /团/.test(fmtRaw) ? '团课' : '私教'
        const durM = String(coachMeta['时长'] || '').match(/(\d+)/)
        const duration = durM ? Number(durM[1]) : 60
        const tags = Array.isArray(coachMeta['标签']) ? coachMeta['标签'] : []
        if (typeof coachMeta['初学起点'] === 'string' && coachMeta['初学起点'] && student.startPoint === '待补充') {
          student.startPoint = coachMeta['初学起点']
        }
        if (sd && sd.coach) coachName = sd.coach

        const files = [
          { name: `${name}-${date}-原始素材${sfx}.md`, kind: '素材', ok: hasRaw },
          { name: `${name}-${date}-教练版教案${sfx}.md`, kind: '教练版', ok: hasCoach },
          { name: `${name}-${date}教案${sfx}.json`, kind: '底稿', ok: hasJson },
          { name: `${name}-${date}教案${sfx}.docx`, kind: '学员版', ok: hasDocx },
        ]
        if (fbText) files.push({ name: `${name}-${date}-反馈记录${sfx}.md`, kind: '反馈', ok: true })
        // 反馈记录文件存在但为空时也把文件名列出来（按需文件，不算缺件）
        if (!fbText && fs.existsSync(fbPath)) files.push({ name: `${name}-${date}-反馈记录${sfx}.md`, kind: '反馈', ok: true })

        const id = `l${lessons.length + 1}`
        lessons.push({
          id,
          date,
          seq: sfx,
          studentId: student.id,
          title,
          format,
          duration,
          status: hasJson && hasDocx ? '已落盘' : '待确认',
          tags,
          files,
          coachDoc: coachText ? parseCoachDoc(coachText) : undefined,
          studentDoc: sd ? sd.doc : undefined,
          rawMaterial: rawExcerpt(rawText),
          cardIds: [], // 下面按卡片来源/出现记录回填
          compliance: [],
          retrieved: [],
          feedback: fbText ? parseFeedback(fbText) : undefined,
          _studentName: name,
        })
        student.count += 1
        if (!student.firstLesson || date < student.firstLesson) student.firstLesson = date
        if (!student.lastLesson || date > student.lastLesson) student.lastLesson = date
      }
    }
    students.push(student)
  })

  // 回填 cardIds：卡片来源 / 出现记录里提到该课次（含 <学员>-<日期> 或 出现记录里同时有日期与学员名）
  for (const l of lessons) {
    const key = `${l._studentName}-${l.date}`
    l.cardIds = cardIdsMatch(cardsGlobal, key, l.date, l._studentName)
  }
  return { students, lessons, coachName }
}

// 说明：cardsGlobal 在 readVault 里赋值，避免层层传参
let cardsGlobal = []

function cardIdsMatch(cards, key, date, name) {
  const hit = []
  for (const c of cards) {
    const hay = `${(c.source || []).join(' ')} ${(c.occurrences || []).join(' ')}`
    if (hay.includes(key) || (hay.includes(date) && hay.includes(name))) hit.push(c.id)
  }
  return hit
}

function readVault(vaultPath) {
  const cards = readCards(vaultPath)
  cardsGlobal = cards
  const { students, lessons, coachName } = readStudentsAndLessons(vaultPath)
  const rules = readRules(vaultPath)
  for (const l of lessons) delete l._studentName
  const totalCards = cards.length
  const pendingCards = cards.filter((c) => c.status === '待验证' || c.status === '待整理').length
  return {
    source: 'vault',
    vaultPath,
    vaultName: path.basename(vaultPath),
    coachName: coachName || '懒教练',
    loadedAt: new Date().toISOString(),
    students,
    lessons,
    cards,
    rules,
    stats: {
      students: students.length,
      lessons: lessons.length,
      cards: totalCards,
      pendingCards,
      rules: rules.length,
    },
  }
}

module.exports = { readVault, parseFrontmatter, cleanInline, parseCoachDoc, parseCoachMeta, readCards, readRules }

// 直接运行：node electron/vault.cjs [vaultPath] 打印摘要（dry read，便于排查）
if (require.main === module) {
  const os = require('os')
  const target = process.argv[2] || path.join(os.homedir(), 'Documents/Obsidian/网球🎾教学')
  const ds = readVault(target)
  console.log(JSON.stringify(ds.stats))
  console.log('students:', ds.students.map((s) => `${s.name}(${s.count}节, ${s.firstLesson}~${s.lastLesson})`).join(' | '))
  console.log('lessons:', ds.lessons.map((l) => `${l.id} ${l.date} ${l.title} [${l.format}/${l.duration}分钟/${l.status}] files:${l.files.filter((f) => f.ok).length}/${l.files.length} coach:${l.coachDoc ? l.coachDoc.length : 0} 卡:${l.cardIds.join(',')} fb:${l.feedback ? l.feedback.length : 0} raw:${l.rawMaterial ? l.rawMaterial.length : 0}`).join('\n  '))
  console.log('cards:', ds.cards.map((c) => `${c.id} [${c.category}/${c.status}] ${c.title} → 卡${c.id} src:${c.source.length} occ:${c.occurrences.length}`).join('\n  '))
}
