import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Icon, SourceTag, StatusPill, Tag, Avatar } from './ui'
import type { DocSection, KnowledgeCard, Lesson, Student, StudentDoc } from '../data/demo'

interface Props {
  lesson: Lesson
  student: Student
  cards: KnowledgeCard[]
  onBack: () => void
  onStatusChange: (id: string, status: Lesson['status']) => void
  toast: (text: string) => void
}

interface Msg { role: 'ai' | 'me'; text: string; foot?: string }

const quickPrompts = ['第 2 点改成…', '更短一点', '语气更温和', '加一个课后练习']

function fallbackCoachDoc(lesson: Lesson, student: Student): DocSection[] {
  return [
    { title: '一、教学目标', items: [
      { tag: '教练判断', text: `${student.name}：围绕「${lesson.title}」完成本课核心动作，先稳定再提速。` },
      { tag: '教练判断', text: '能在教练即时口令下自己调整，不需要每次提醒。' },
    ] },
    { title: '二、主要内容与延伸', items: [
      { tag: '教练观察', text: `本课以「${lesson.title}」为主线，记录素材见 原始素材.md。` },
      { tag: '最终教学决策', text: '先做分解练习，再合并到完整动作。' },
    ] },
    { title: '三、问题发现、解决与检验', items: [
      { tag: '教练判断', text: '主要问题：启动时机与动作顺序还不稳定。' },
      { tag: '教练观察', text: '检验标准：连续 10 球中 ≥7 球达到要求。' },
      { tag: 'AI 分析', text: '可能与准备姿势偏高有关（待验证，仅作参考）。' },
    ] },
    { title: '四、教学流程与时间记录', items: [
      { tag: '教练观察', text: '热身 10 分 → 分解练习 20 分 → 合并练习 20 分 → 检验与总结 10 分。' },
    ] },
    { title: '五、课后作业', items: [{ tag: '教练判断', text: '课后练习 2 项，附可判断的达标标准。' }] },
    { title: '六、下次课调整方向', items: [{ tag: '教练判断', text: '先检验本课动作是否保持，再加难度。' }] },
    { title: '七、教练知识库记录', items: [{ text: `本课生成 ${lesson.cardIds.length || 1} 张知识卡候选并同步索引。` }] },
  ]
}

function fallbackStudentDoc(lesson: Lesson, student: Student): StudentDoc {
  return {
    summary: `今天练「${lesson.title}」：先把动作顺序做对，再慢慢加速度。`,
    goals: [`掌握今天「${lesson.title}」的核心动作`, '能在慢速球中连续做到 7/10'],
    keyPoints: [
      { title: '先准备，再启动', points: ['看到球过网就先做准备', '球到身前再开始挥拍'] },
      { title: '动作做完整', points: ['挥拍到结束再收拍', '每一拍都停稳再回位'] },
    ],
    mistakes: [
      { wrong: '急着挥拍，动作没做完', fix: '口令：先转肩，再出手' },
      { wrong: '球来了才想起要动', fix: '球一过网就开始准备' },
    ],
    homework: [
      { title: '空挥找节奏 15 次', detail: '对着镜子或手机慢动作做完整动作。', standard: '连续 10 次动作顺序一致。' },
      { title: '慢速球 10 个', detail: '只要求动作做对，不追求球速。', standard: '10 个里 7 个做完整。' },
    ],
    closing: '下节课先看今天的动作有没有保持，再加一点速度和难度。',
  }
}

function openingMessage(lesson: Lesson): Msg {
  const ruleText = lesson.compliance.length
    ? `生效写作规则 ${lesson.compliance.length} 条（${lesson.compliance.join('、')}）`
    : '当前没有生效写作规则'
  const foot = `本次遵守：${lesson.compliance.join('、') || '无生效规则'} ｜ 参考卡片 ${lesson.retrieved.length} 张`
  if (lesson.status === '已落盘') {
    const have: string[] = []
    const miss: string[] = []
    const push = (ok: boolean, label: string) => (ok ? have.push(label) : miss.push(label))
    push(!!lesson.rawMaterial, '原始素材')
    push(!!lesson.coachDoc, '教练版教案')
    push(!!lesson.studentDoc, '学员版底稿')
    push(lesson.files.some((f) => f.kind === '学员版' && f.ok), '学员版 docx')
    return {
      role: 'ai',
      text: `这是库里已存档的一节课：读到 ${have.join('、') || '暂无文件'}${miss.length ? `；缺 ${miss.join('、')}` : ''}；关联 ${lesson.cardIds.length} 张知识卡；${ruleText}。想改哪里直接在下面说。`,
      foot,
    }
  }
  return {
    role: 'ai',
    text: `已读取「原始素材」与 ${lesson.compliance.length} 条生效写作规则（${lesson.compliance.join('、')}），检索到 ${lesson.retrieved.length} 张相关卡片。已生成教练版、学员版与 ${lesson.cardIds.length} 张知识卡候选，等你确认后落盘。`,
    foot,
  }
}

export default function LessonWorkspace({ lesson, student, cards, onBack, onStatusChange, toast }: Props) {
  const [tab, setTab] = useState<'coach' | 'student' | 'cards'>('student')
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [messages, setMessages] = useState<Msg[]>(() => [openingMessage(lesson)])
  const chatEndRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    setTab('student')
    setMessages([openingMessage(lesson)])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson.id])

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, sending])

  const coachDoc = useMemo(() => lesson.coachDoc ?? fallbackCoachDoc(lesson, student), [lesson, student])
  const studentDoc = useMemo(() => lesson.studentDoc ?? fallbackStudentDoc(lesson, student), [lesson, student])
  const lessonCards = useMemo(() => lesson.cardIds.map((id) => cards.find((c) => c.id === id)).filter(Boolean) as KnowledgeCard[], [lesson, cards])
  const locked = lesson.status === '已落盘'

  const send = (raw?: string) => {
    const text = (raw ?? input).trim()
    if (!text || sending) return
    setMessages((m) => [...m, { role: 'me', text }])
    setInput('')
    setSending(true)
    window.setTimeout(() => {
      setSending(false)
      setMessages((m) => [
        ...m,
        {
          role: 'ai',
          text: '已按你的要求修改对应段落，其余内容保持不变；预览已刷新，仍未落盘。',
          foot: `本次遵守：${lesson.compliance.join('、')}`,
        },
      ])
    }, 650)
  }

  const regenerate = () => {
    setSending(true)
    window.setTimeout(() => {
      setSending(false)
      setMessages((m) => [
        ...m,
        {
          role: 'ai',
          text: '已重新生成一版草稿（覆盖当前预览），未落盘。只保留最终版 json 与 docx，不生成 vN 快照。',
          foot: `本次遵守：${lesson.compliance.join('、')} ｜ 参考卡片 ${lesson.retrieved.length} 张`,
        },
      ])
      toast('已重新生成草稿，等你确认后落盘')
    }, 700)
  }

  const lock = () => {
    if (locked) return
    onStatusChange(lesson.id, '已落盘')
    toast(`已落盘：${lesson.files.length} 个文件 + 知识卡索引 + 学员台账已更新`)
  }

  return (
    <div className="page lesson-ws fade-in">
      <div className="ws-head">
        <button className="icon-btn" onClick={onBack} aria-label="返回课次列表"><Icon name="arrow-left" /></button>
        <div className="ws-head-main">
          <div className="eyebrow-row">
            <span className="eyebrow">课次工作区</span>
            <StatusPill status={lesson.status} />
            <span className="ws-path">学员教案/{student.name}/{lesson.date}/</span>
          </div>
          <h1 className="h-serif ws-title">{lesson.title}</h1>
          <div className="meta-row">
            <Avatar name={student.name} color={student.color} size={22} />
            <span>{student.name}</span>
            <span className="dot-sep">·</span><span>{lesson.date}</span>
            <span className="dot-sep">·</span><span>{lesson.format} {lesson.duration} 分钟</span>
            {lesson.tags.map((t) => <Tag key={t} text={t} />)}
          </div>
        </div>
        <div className="ws-actions">
          <button className="btn ghost" onClick={regenerate}><Icon name="refresh" size={15} />重新生成</button>
          <button className={`btn primary ${locked ? 'is-locked' : ''}`} onClick={lock}>
            <Icon name={locked ? 'check' : 'check'} size={15} />{locked ? '已落盘' : '确认落盘'}
          </button>
        </div>
      </div>

      <div className="ws-grid">
        <aside className="card ws-files">
          <div className="card-head"><span className="card-title">素材与产物</span><span className="muted small">{lesson.files.length} 个文件</span></div>
          <div className="mini-block">
            <div className="mini-label">原始素材{lesson.rawMaterial ? ' · 摘录' : ''}</div>
            {lesson.rawMaterial ? (
              <p className="mini-text raw-excerpt">{lesson.rawMaterial}</p>
            ) : (
              <p className="mini-text muted">库里这一节没有 原始素材.md（{lesson.files.some((f) => f.kind === '素材' && f.ok) ? '文件存在但为空' : '未找到文件'}）。</p>
            )}
          </div>
          <div className="file-list">
            {lesson.files.map((f) => (
              <div className="file-item" key={f.name}>
                <span className={`file-ic ${f.ok ? 'ok' : 'off'}`}><Icon name="file" size={15} /></span>
                <div className="file-meta">
                  <div className="file-name">{f.name}</div>
                  <div className="file-kind">{f.kind}</div>
                </div>
                <span className={`file-state ${f.ok ? 'ok' : 'off'}`}>{f.ok ? '已生成' : '缺失'}</span>
              </div>
            ))}
          </div>
          {lesson.feedback?.length ? (
            <div className="mini-block feedback">
              <div className="mini-label">反馈记录 · {lesson.feedback.length} 条</div>
              {lesson.feedback.map((f) => (
                <p className="mini-text" key={f.id}><span className="mono small">{f.id}</span><br />{f.text}</p>
              ))}
            </div>
          ) : null}
          <div className="ws-tip">
            <Icon name="library" size={15} />
            <span>卡片与规则写在 <span className="mono">教学分析与改进/</span>，不随课次搬动。</span>
          </div>
        </aside>

        <section className="card ws-chat">
          <div className="card-head">
            <span className="card-title"><Icon name="sparkles" size={15} /> 对话改稿</span>
            <span className="muted small">同一课次 · 不新开会话</span>
          </div>
          <div className="chat-scroll">
            {messages.map((m, i) => (
              <div key={i} className={`msg ${m.role === 'me' ? 'msg-me' : 'msg-ai'}`}>
                {m.role === 'ai' ? <span className="msg-avatar"><Icon name="sparkles" size={13} /></span> : null}
                <div className="bubble">
                  <div className="bubble-text">{m.text}</div>
                  {m.foot ? <div className="bubble-foot">{m.foot}</div> : null}
                </div>
              </div>
            ))}
            {sending ? (
              <div className="msg msg-ai">
                <span className="msg-avatar"><Icon name="sparkles" size={13} /></span>
                <div className="bubble"><span className="typing"><i /><i /><i /></span></div>
              </div>
            ) : null}
            <div ref={chatEndRef} />
          </div>
          <div className="chat-quick">
            {quickPrompts.map((q) => (
              <button key={q} className="chip-btn" onClick={() => (q.includes('…') ? setInput(q.replace('…', '')) : send(q))}>{q}</button>
            ))}
          </div>
          <div className="chat-input">
            <textarea
              rows={2}
              value={input}
              placeholder="说一句怎么改，例如：第 2 点改成「先转肩，再带拍」"
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() }
              }}
            />
            <button className="send-btn" onClick={() => send()} disabled={!input.trim() || sending} aria-label="发送">
              <Icon name="send" size={17} />
            </button>
          </div>
        </section>

        <section className="card ws-preview">
          <div className="card-head preview-head">
            <div className="seg">
              {([['student', '学员版'], ['coach', '教练版'], ['cards', '知识卡']] as const).map(([k, label]) => (
                <button key={k} className={`seg-btn ${tab === k ? 'active' : ''}`} onClick={() => setTab(k)}>
                  {label}{k === 'cards' && lesson.cardIds.length ? <span className="seg-count">{lesson.cardIds.length}</span> : null}
                </button>
              ))}
            </div>
            <span className="muted small">预览 · 未落盘内容不写文件</span>
          </div>

          <div className="preview-body">
            {tab === 'student' ? (
              <article className="doc student-doc">
                <h2 className="doc-title">{lesson.title}</h2>
                <div className="doc-sub">{lesson.date} ｜ 学员：{student.name} ｜ 教练：懒教练</div>
                <div className="hl-box">
                  <span className="hl-label">今天练什么</span>
                  <p>{studentDoc.summary}</p>
                </div>
                <div className="doc-block">
                  <h3>一、今天的目标</h3>
                  <ol>{studentDoc.goals.map((g, i) => <li key={i}>{g}</li>)}</ol>
                </div>
                <div className="doc-block">
                  <h3>二、动作要点</h3>
                  {studentDoc.keyPoints.map((kp, i) => (
                    <div className="kp" key={i}>
                      <h4>{i + 1}. {kp.title}</h4>
                      {kp.points.length ? <ul>{kp.points.map((p, j) => <li key={j}>{p}</li>)}</ul> : null}
                      {kp.table ? (
                        <table className="doc-table kp-table">
                          <thead><tr>{kp.table.headers.map((h, hi) => <th key={hi}>{h}</th>)}</tr></thead>
                          <tbody>
                            {kp.table.rows.map((row, ri) => (
                              <tr key={ri}>{row.map((cell, ci) => <td key={ci}>{cell}</td>)}</tr>
                            ))}
                          </tbody>
                        </table>
                      ) : null}
                      {kp.note ? <p className="kp-note">{kp.note}</p> : null}
                    </div>
                  ))}
                </div>
                <div className="doc-block">
                  <h3>三、常见错误提醒</h3>
                  <table className="doc-table">
                    <thead><tr><th>错误表现</th><th>怎么改</th></tr></thead>
                    <tbody>{studentDoc.mistakes.map((m, i) => <tr key={i}><td>{m.wrong}</td><td>{m.fix}</td></tr>)}</tbody>
                  </table>
                </div>
                <div className="doc-block">
                  <h3>四、课后练习清单</h3>
                  <table className="doc-table">
                    <thead><tr><th>完成 □</th><th>练什么</th><th>达标标准</th></tr></thead>
                    <tbody>
                      {studentDoc.homework.map((h, i) => (
                        <tr key={i}><td className="box-cell">□</td><td><strong>{h.title}</strong>：{h.detail}</td><td>{h.standard}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="hl-box closing">
                  <span className="hl-label">下节课检验什么</span>
                  <p>{studentDoc.closing}</p>
                </div>
              </article>
            ) : null}

            {tab === 'coach' ? (
              <article className="doc coach-doc">
                <div className="coach-meta">
                  <div><span>主题</span>{lesson.title}</div>
                  <div><span>日期</span>{lesson.date}</div>
                  <div><span>学员</span>{student.name}</div>
                  <div><span>初学起点</span>{student.startPoint}</div>
                  <div><span>授课形式</span>{lesson.format} · {lesson.duration} 分钟</div>
                  <div><span>标签</span>{lesson.tags.join('、')}</div>
                </div>
                <div className="feedback-pointer">反馈记录：{lesson.feedback?.length ? `${lesson.feedback.length} 条（见 反馈记录.md）` : '本课无反馈记录'}</div>
                {coachDoc.map((sec) => (
                  <div className="doc-block" key={sec.title}>
                    <h3>{sec.title}</h3>
                    {sec.items.length ? (
                      <ul className="coach-list">
                        {sec.items.map((it, i) => (
                          it.heading
                            ? <li key={i} className="coach-sub-h">{it.text}</li>
                            : <li key={i}>{it.tag ? <SourceTag kind={it.tag} /> : null}<span>{it.text}</span></li>
                        ))}
                      </ul>
                    ) : null}
                    {(sec.tables || []).map((t, ti) => (
                      <div className="doc-table-wrap" key={ti}>
                        <table className="doc-table coach-table">
                          <thead><tr>{t.headers.map((h, hi) => <th key={hi}>{h}</th>)}</tr></thead>
                          <tbody>
                            {t.rows.map((row, ri) => (
                              <tr key={ri}>{row.map((cell, ci) => <td key={ci}>{cell || '—'}</td>)}</tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ))}
                  </div>
                ))}
              </article>
            ) : null}

            {tab === 'cards' ? (
              <div className="card-previews">
                {lessonCards.length === 0 ? <div className="empty-soft">本课没有新建知识卡候选。</div> : null}
                {lessonCards.map((c) => (
                  <article className="mini-card" key={c.id}>
                    <div className="mini-card-top">
                      <span className="chip-soft">{c.category}</span>
                      <StatusPill status={c.status} />
                    </div>
                    <h3 className="mini-card-title">{c.title}</h3>
                    <p className="mini-card-q">核心问题：{c.question}</p>
                    <p className="mini-card-body">{c.desc}</p>
                    {c.method ? <p className="mini-card-body"><span className="k">教学方法</span>{c.method}</p> : null}
                    <div className="mini-card-foot">
                      <div className="tags">{c.tags.map((t) => <Tag key={t} text={t} />)}</div>
                      <span className="muted small">{c.status === '待验证' ? '入库后进入复核窗口' : '已标记状态'}</span>
                    </div>
                  </article>
                ))}
              </div>
            ) : null}
          </div>

          <div className="preview-foot">
            <span><Icon name="check" size={13} /> 本次遵守：{lesson.compliance.join('、') || '无生效规则'}</span>
            <span><Icon name="book" size={13} /> 参考卡片：{lesson.retrieved.length} 张{lesson.retrieved.length ? `（${lesson.retrieved.map((id) => cards.find((c) => c.id === id)?.title.slice(0, 8) + '…').join('、')}）` : ''}</span>
          </div>
        </section>
      </div>
    </div>
  )
}
