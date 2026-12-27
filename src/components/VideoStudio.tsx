import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { marked } from 'marked'
import { Icon } from './ui'

marked.setOptions({ gfm: true, breaks: false })

const wb = (window as unknown as { workbench?: any }).workbench

const CATEGORIES = ['技术知识研究', '教学问题与解释', '教学经验与方法', '待解决问题与探索', '教学体系与创新']
const ARCHIVE_DIR_LABEL = '网球知识收集/视频知识提取/'
const QUICK_PROMPTS = ['更短一点', '第 2 章压缩成一段', '语气更口语', '把要点整理成表格']

interface Props {
  toast: (text: string) => void
  onVaultChanged: () => Promise<boolean>
}

interface CardDraft {
  title: string
  category: string
  question: string
  tags: string[]
  desc: string[]
  method?: string
  condition?: string
  basis?: string
  checked?: boolean
}

interface ChatMsg { role: 'me' | 'ai'; text: string; foot?: string }

const STATUS_TEXT: Record<string, string> = { queued: '排队中', running: '处理中', done: '已完成', failed: '失败' }

function fmtDur(sec?: number) {
  if (!sec) return ''
  const m = Math.floor(sec / 60)
  const s = Math.round(sec % 60)
  return `${m} 分 ${s} 秒`
}

function fmtTime(ms?: number) {
  if (!ms) return ''
  const d = new Date(ms)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

function platformOf(url?: string) {
  const u = String(url || '').toLowerCase()
  if (u.includes('bilibili') || u.includes('b23.tv')) return 'B站'
  if (u.includes('youtube') || u.includes('youtu.be')) return 'YouTube'
  if (u.includes('douyin') || u.includes('iesdouyin')) return '抖音'
  if (u.includes('xiaohongshu') || u.includes('xhslink')) return '小红书'
  return '视频'
}

/** 预览用：把截图引用换成占位文字（图片文件不在前端可访问路径里） */
function mdForPreview(md: string) {
  let t = String(md || '').replace(/\r\n/g, '\n')
  if (t.startsWith('---\n')) {
    const end = t.indexOf('\n---', 3)
    if (end > 0) t = t.slice(end + 4).replace(/^\n+/, '')
  }
  t = t.replace(/!\[([^\]]*)\]\(([^)]*)\)/g, (_m, alt) => `<span class="vp-imgph">〔截图 ${alt || ''}〕</span>`)
  return t
}

function renderMd(md: string) {
  try {
    return marked.parse(mdForPreview(md)) as string
  } catch {
    return `<pre>${String(md).replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c] as string))}</pre>`
  }
}

/* ============================== 外层：列表 / 工作区切换 ============================== */

export default function VideoStudio({ toast, onVaultChanged }: Props) {
  const [jobs, setJobs] = useState<any[]>([])
  const [server, setServer] = useState<'checking' | 'ready' | 'error' | 'unsupported'>('checking')
  const [serverErr, setServerErr] = useState('')
  const [activeId, setActiveId] = useState<string | null>(() => {
    const m = window.location.hash.match(/^#video\/(.+)$/)
    return m ? decodeURIComponent(m[1]) : null
  })
  const [createText, setCreateText] = useState('')
  const [creating, setCreating] = useState(false)

  const refresh = useCallback(async () => {
    if (!wb?.videoList) return
    const r = await wb.videoList()
    if (r?.ok) {
      setJobs(r.jobs || [])
      setServer('ready')
      setServerErr('')
    } else {
      setServer('error')
      setServerErr(r?.error || '视频服务不可用')
    }
  }, [])

  useEffect(() => {
    if (!wb?.videoStart) {
      setServer('unsupported')
      return
    }
    let alive = true
    ;(async () => {
      const s = await wb.videoStart()
      if (!alive) return
      if (!s?.ok) {
        setServer('error')
        setServerErr(s?.error || '视频服务启动失败')
        return
      }
      await refresh()
    })()
    const timer = window.setInterval(() => { if (alive) refresh() }, 2500)
    return () => { alive = false; window.clearInterval(timer) }
  }, [refresh])

  const create = async () => {
    const text = createText.trim()
    if (!text) { toast('先粘贴视频链接（一行一个）'); return }
    if (creating) return
    setCreating(true)
    const r = await wb.videoCreate(text)
    setCreating(false)
    if (r?.ok && (r.ids || []).length) {
      setCreateText('')
      toast(`已开始转化 ${r.ids.length} 个链接，完成后点进任务审核改稿`)
      await refresh()
    } else {
      toast(`创建失败：${r?.error || '未知错误'}`)
    }
  }

  if (activeId) {
    return (
      <VideoWorkspace
        jobId={activeId}
        onBack={() => {
          setActiveId(null)
          try { window.history.replaceState(null, '', '#video') } catch { /* ignore */ }
          refresh()
        }}
        toast={toast}
        onVaultChanged={onVaultChanged}
        refreshList={refresh}
      />
    )
  }

  return (
    <div className="page fade-in vp-page">
      <div className="home-head">
        <div>
          <div className="eyebrow">知识来源</div>
          <h1 className="h-serif home-title">视频转化</h1>
          <p className="sub">
            贴一个视频 / 图文链接（B站、YouTube、抖音、小红书）→ 下载转写 → 生成中文文稿 → 你审改 → 确认后归档进
            Obsidian「{ARCHIVE_DIR_LABEL}」，并抽出知识卡候选进知识库复核队列。
          </p>
        </div>
      </div>

      {server === 'unsupported' ? (
        <div className="card vp-unsupported">
          <Icon name="video" size={20} />
          <div>
            <div className="vp-uns-title">视频转化需要在桌面 App 里使用</div>
            <div className="vp-uns-sub">浏览器预览没有本地服务通道；请用 <span className="mono">npm run electron</span>（或打开网球教练工作台 App）再来这里。</div>
          </div>
        </div>
      ) : null}

      {server === 'error' ? (
        <div className="card vp-error">
          <div className="vp-err-title">视频服务没起来</div>
          <div className="vp-err-sub">{serverErr || '请稍后重试'}</div>
          <button className="btn ghost" onClick={async () => { const s = await wb?.videoStart?.(); if (s?.ok) { await refresh() } else { setServerErr(s?.error || '仍启动失败') } }}>重试启动</button>
        </div>
      ) : null}

      <section className="card vp-compose">
        <div className="vp-compose-head">
          <span className="card-title"><Icon name="plus" size={15} /> 新建转化任务</span>
          <span className="muted small">支持 B站 / YouTube / 抖音 / 小红书，一行一个链接</span>
        </div>
        <textarea
          rows={2}
          value={createText}
          onChange={(e) => setCreateText(e.target.value)}
          placeholder={'粘贴链接，例如：\nhttps://www.bilibili.com/video/BV…  ｜  https://www.xiaohongshu.com/explore/…'}
          disabled={server !== 'ready'}
        />
        <div className="vp-compose-foot">
          <span className="field-hint inline">处理要 1–5 分钟（本地 whisper 转写免费；写稿走 DeepSeek，一篇约 ¥0.05–0.1）。完成后在下面点进任务审核。</span>
          <button className="btn primary" onClick={create} disabled={creating || server !== 'ready'}>
            <Icon name="sparkles" size={15} />{creating ? '提交中…' : '开始转化'}
          </button>
        </div>
      </section>

      <section className="panel vp-jobs">
        <div className="panel-head">
          <h2>任务列表</h2>
          <span className="panel-sub">
            {server === 'ready' ? `${jobs.length} 个任务 · 每 2.5 秒自动刷新` : '正在连接视频服务…'}
          </span>
        </div>
        {jobs.length === 0 && server === 'ready' ? (
          <div className="empty-soft">还没有任务。上面贴一个链接开始第一次转化。</div>
        ) : null}
        <div className="vp-job-list">
          {jobs.map((j) => {
            const steps = j.steps || []
            const doneSteps = steps.filter((s: any) => s.state === 'done').length
            const running = j.status === 'running' || j.status === 'queued'
            return (
              <button key={j.id} className="vp-job" onClick={() => { setActiveId(j.id); try { window.history.replaceState(null, '', `#video/${j.id}`) } catch { /* ignore */ } }}>
                <span className="vp-job-plat">{j.platform || platformOf(j.url)}</span>
                <span className="vp-job-main">
                  <b>{j.title || j.url}</b>
                  <em>
                    {j.author ? `${j.author} · ` : ''}
                    {j.durationSec ? `${fmtDur(j.durationSec)} · ` : ''}
                    {steps.length ? `步骤 ${doneSteps}/${steps.length} · ` : ''}
                    {j.order ? `${fmtTime(j.order)} · ` : ''}
                    {j.status === 'done' && j.cost_cny ? `约 ¥${Number(j.cost_cny).toFixed(2)}` : j.id}
                  </em>
                </span>
                <span className={`vp-status s-${j.status}`}>
                  {running ? <i className="vp-spin" /> : null}
                  {STATUS_TEXT[j.status] || j.status}
                </span>
                <span className="vp-job-arrow"><Icon name="chevron-right" size={16} /></span>
              </button>
            )
          })}
        </div>
      </section>
    </div>
  )
}

/* ============================== 工作区：审核改稿 + 归档 ============================== */

function VideoWorkspace({ jobId, onBack, toast, onVaultChanged, refreshList }: {
  jobId: string
  onBack: () => void
  toast: (text: string) => void
  onVaultChanged: () => Promise<boolean>
  refreshList: () => Promise<void>
}) {
  const [job, setJob] = useState<any>(null)
  const [docText, setDocText] = useState('')
  const [original, setOriginal] = useState('')
  const [docLoaded, setDocLoaded] = useState(false)
  const [docSource, setDocSource] = useState<'job' | 'draft' | ''>('')
  const [tab, setTab] = useState<'doc' | 'cards'>('doc')
  const [cards, setCards] = useState<CardDraft[] | null>(null)
  const [cardsStale, setCardsStale] = useState(false)
  const [genState, setGenState] = useState<'idle' | 'loading' | 'error'>('idle')
  const [genErr, setGenErr] = useState('')
  const [chat, setChat] = useState<ChatMsg[]>([])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [docxOpt, setDocxOpt] = useState(false)
  const [framesOpt, setFramesOpt] = useState(false)
  const [archiving, setArchiving] = useState(false)
  const [receipt, setReceipt] = useState<any>(null)
  const [err, setErr] = useState('')
  const chatEndRef = useRef<HTMLDivElement | null>(null)
  const autoGenRef = useRef(false)
  const saveTimer = useRef<number | null>(null)
  const cardsRef = useRef<CardDraft[] | null>(null)
  cardsRef.current = cards

  /* 轮询任务详情 */
  useEffect(() => {
    let alive = true
    const pull = async () => {
      const r = await wb.videoJob(jobId)
      if (!alive) return
      if (r?.ok) setJob(r.job)
      else if (r?.error) setErr(r.error)
    }
    pull()
    const t = window.setInterval(pull, 1600)
    return () => { alive = false; window.clearInterval(t) }
  }, [jobId])

  /* 文稿 + 候选卡 载入 */
  const generateCards = useCallback(async (mdText: string, title: string, url: string) => {
    setGenState('loading')
    setGenErr('')
    const r = await wb.videoCandidates({ id: jobId, mdText, title, url })
    if (r?.ok) {
      setCards(r.cards || [])
      setCardsStale(false)
      setGenState('idle')
    } else {
      setGenState('error')
      setGenErr(r?.error || '生成失败')
    }
  }, [jobId])

  const docInitRef = useRef(false)
  useEffect(() => {
    if (!job || job.status !== 'done' || docInitRef.current) return
    docInitRef.current = true
    ;(async () => {
      const r = await wb.videoPreview(jobId)
      const text = (r && r.ok && r.text) || ''
      setDocText(text)
      setOriginal((r && r.original) || '')
      setDocSource((r && r.source) || 'job')
      setDocLoaded(true)
      const cr = await wb.videoLoadCandidates(jobId)
      if (cr?.ok && Array.isArray(cr.cards) && cr.cards.length) {
        setCards(cr.cards)
      } else if (!autoGenRef.current && text) {
        autoGenRef.current = true
        // 首次打开已完成的任务：自动抽一轮候选卡（3–5 张）
        await generateCards(text, job.title || '', job.url || '')
      }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job && job.status])

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ block: 'end' })
  }, [chat, sending])

  /* 候选卡变化时自动存草稿（防抖） */
  const persistCards = useCallback((next: CardDraft[]) => {
    if (saveTimer.current) window.clearTimeout(saveTimer.current)
    saveTimer.current = window.setTimeout(() => {
      wb?.videoSaveCandidates?.({ id: jobId, cards: next })
    }, 450)
  }, [jobId])

  useEffect(() => () => { if (saveTimer.current) window.clearTimeout(saveTimer.current) }, [])

  const patchCard = (idx: number, patch: Partial<CardDraft>) => {
    setCards((cs) => {
      if (!cs) return cs
      const next = cs.map((c, i) => (i === idx ? { ...c, ...patch } : c))
      persistCards(next)
      return next
    })
  }

  const removeCard = (idx: number) => {
    setCards((cs) => {
      if (!cs) return cs
      const next = cs.filter((_, i) => i !== idx)
      persistCards(next)
      return next
    })
  }

  const sendEdit = async (raw?: string) => {
    const instruction = (raw ?? input).trim()
    if (!instruction || sending || !docText) return
    setChat((c) => [...c, { role: 'me', text: instruction }])
    setInput('')
    setSending(true)
    const r = await wb.videoEdit({ id: jobId, mdText: docText, instruction })
    setSending(false)
    if (r?.ok) {
      setDocText(r.text)
      setDocSource('draft')
      setCardsStale(true)
      const usage = r.usage || {}
      const tk = usage.total_tokens ? ` · tokens ${usage.total_tokens}` : ''
      setChat((c) => [...c, { role: 'ai', text: '已按你的要求修改，右侧预览已刷新（草稿已保存；点「确认归档」才会写进 Obsidian）。', foot: `改稿只动被要求的部分 · 建议检查后再归档${tk}` }])
    } else {
      setChat((c) => [...c, { role: 'ai', text: `改稿失败：${r?.error || '未知错误'}` }])
    }
  }

  const regenerateCards = async () => {
    if (!docText) { toast('文稿还没加载好'); return }
    await generateCards(docText, job?.title || '', job?.url || '')
  }

  const archive = async () => {
    if (!docText.trim()) { toast('没有可归档的文稿'); return }
    if (archiving) return
    if (job && job.status !== 'done') { toast('任务还没完成，完成后才能归档'); return }
    setArchiving(true)
    setReceipt(null)
    const payload = {
      id: jobId,
      mdText: docText,
      docx: docxOpt,
      frames: framesOpt,
      cards: (cards || []).map((c) => ({ ...c })),
    }
    const r = await wb.videoArchive(payload)
    setArchiving(false)
    if (r?.ok && r.receipt) {
      setReceipt(r.receipt)
      await onVaultChanged()
      await refreshList()
      const n = r.receipt.cards?.length || 0
      toast(`已归档：文稿进「${ARCHIVE_DIR_LABEL}」，${n} 张知识卡已进知识库（待验证）`)
    } else {
      toast(`归档失败：${r?.error || '未知错误'}`)
      setErr(r?.error || '归档失败')
    }
  }

  const done = job && job.status === 'done'
  const steps: any[] = (job && job.steps) || []
  const logs: any[] = (job && job.logs) || []
  const checkedCount = (cards || []).filter((c) => c.checked !== false).length
  const previewHtml = useMemo(() => (docText ? renderMd(docText) : ''), [docText])
  const title = (job && job.title) || '视频任务'
  const platform = (job && (job.platform || platformOf(job.url))) || '视频'
  const edited = docLoaded && original && docText.trim() !== original.trim()

  return (
    <div className="page fade-in vp-page">
      <div className="home-head">
        <div>
          <button className="btn ghost review-back" onClick={onBack}><Icon name="arrow-left" size={14} />返回任务列表</button>
          <div className="eyebrow">视频转化 · 审核改稿</div>
          <h1 className="h-serif home-title vp-title">{title}</h1>
          <p className="sub">
            <span className="vp-plat">{platform}</span>
            {job?.author ? <span> · {job.author}</span> : null}
            {job?.durationSec ? <span> · {fmtDur(job.durationSec)}</span> : null}
            {job?.url ? <span> · <a href={job.url} target="_blank" rel="noreferrer" className="vp-link">{String(job.url).slice(0, 58)}{String(job.url).length > 58 ? '…' : ''}</a></span> : null}
          </p>
        </div>
        <div className="home-actions">
          <span className={`vp-status big s-${job?.status || 'queued'}`}>
            {job?.status === 'running' || job?.status === 'queued' ? <i className="vp-spin" /> : null}
            {STATUS_TEXT[job?.status] || '加载中'}{edited ? ' · 草稿已改' : docSource === 'draft' ? ' · 草稿' : ''}
          </span>
        </div>
      </div>

      {err ? <div className="vp-inline-err">{err}</div> : null}

      <div className="ws-grid vp-grid">
        {/* 左：来源 + 步骤 + 产物 */}
        <aside className="card ws-files">
          <div className="card-head"><span className="card-title">任务进度</span><span className="muted small">{(job && job.elapsed ? `${job.elapsed} 秒` : '')}</span></div>
          <div className="vp-steps">
            {steps.length === 0 ? <div className="vp-step pending"><i className="vp-dot" /><span>排队中，等待开始…</span></div> : null}
            {steps.map((s) => (
              <div key={s.key} className={`vp-step ${s.state}`}>
                {s.state === 'done' ? <span className="vp-step-ic done"><Icon name="check" size={11} /></span>
                  : s.state === 'running' ? <span className="vp-step-ic run"><i className="vp-spin" /></span>
                  : s.state === 'failed' ? <span className="vp-step-ic fail"><Icon name="close" size={11} /></span>
                  : <span className="vp-step-ic pending"><i className="vp-dot" /></span>}
                <span>{s.label}</span>
              </div>
            ))}
          </div>
          {job && job.error ? <div className="vp-job-err">失败原因：{job.error}</div> : null}
          {job && job.status === 'failed' ? (
            <button className="btn ghost vp-retry" onClick={async () => { const r = await wb.videoRetry(jobId); if (r?.ok) toast('已重新排队，从断点继续'); else toast('重试失败：' + (r?.error || '')) }}><Icon name="refresh" size={14} />重试任务</button>
          ) : null}

          {logs.length ? (
            <div className="mini-block">
              <div className="mini-label">运行日志（最近几条）</div>
              <div className="vp-logs">
                {logs.slice(-5).map((l: any, i: number) => (
                  <p key={i}><span className="mono">{l.t != null ? `+${l.t}s` : ''}</span> {l.m}</p>
                ))}
              </div>
            </div>
          ) : null}

          {done && job?.result ? (
            <div className="mini-block">
              <div className="mini-label">流水线产物</div>
              <div className="file-list">
                <div className="file-item">
                  <span className="file-ic ok"><Icon name="file" size={15} /></span>
                  <div className="file-meta"><div className="file-name">{job.result.name}.md</div><div className="file-kind">Markdown 文稿</div></div>
                  <button className="vp-mini-btn" onClick={() => wb.openPath(job.result.md)}>打开</button>
                </div>
                <div className="file-item">
                  <span className="file-ic ok"><Icon name="file" size={15} /></span>
                  <div className="file-meta"><div className="file-name">{job.result.name}.docx</div><div className="file-kind">Word 文档</div></div>
                  <button className="vp-mini-btn" onClick={() => wb.openPath(job.result.docx)}>打开</button>
                </div>
              </div>
              {job.cost_cny ? <div className="vp-cost">本次花费约 ¥{Number(job.cost_cny).toFixed(3)}（DeepSeek；转写为本地免费）</div> : null}
            </div>
          ) : null}

          <div className="ws-tip">
            <Icon name="library" size={15} />
            <span>确认归档会写入 <span className="mono">{ARCHIVE_DIR_LABEL}</span> 与知识库；不点不写。</span>
          </div>
        </aside>

        {/* 中：对话改稿 */}
        <section className="card ws-chat">
          <div className="card-head">
            <span className="card-title"><Icon name="sparkles" size={15} /> 对话改稿</span>
            <span className="muted small">{done ? '改的是草稿，不写库' : '完成后可改稿'}</span>
          </div>
          <div className="chat-scroll">
            <div className="msg msg-ai">
              <span className="msg-avatar"><Icon name="sparkles" size={13} /></span>
              <div className="bubble">
                <div className="bubble-text">
                  {done
                    ? `已读取文稿${docText ? `（${docText.length} 字）` : ''}。想改哪里直接说，例如「第 2 章压缩成一段」「把要点整理成表格」；改完点「确认归档」才会写进 Obsidian。`
                    : '任务还在跑，完成后可以在这里对话改稿；也可以先看左边步骤进度。'}
                </div>
              </div>
            </div>
            {chat.map((m, i) => (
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
            {QUICK_PROMPTS.map((q) => (
              <button key={q} className="chip-btn" disabled={!done || sending} onClick={() => sendEdit(q)}>{q}</button>
            ))}
          </div>
          <div className="chat-input">
            <textarea
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={done ? '说一句怎么改，例如：第 2 章压缩成一段，把「…」改成「…」' : '任务完成后可输入修改要求'}
              disabled={!done || sending}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendEdit() } }}
            />
            <button className="send-btn" disabled={!done || sending || !input.trim()} onClick={() => sendEdit()} aria-label="发送"><Icon name="send" size={17} /></button>
          </div>
        </section>

        {/* 右：预览 */}
        <section className="card ws-preview">
          <div className="card-head preview-head">
            <div className="seg">
              <button className={`seg-btn ${tab === 'doc' ? 'active' : ''}`} onClick={() => setTab('doc')}>文稿</button>
              <button className={`seg-btn ${tab === 'cards' ? 'active' : ''}`} onClick={() => setTab('cards')}>
                知识卡候选{cards ? <span className="seg-count">{checkedCount}</span> : null}
              </button>
            </div>
            <span className="muted small">预览 · 未归档不写库</span>
          </div>

          {receipt ? (
            <div className="vp-receipt">
              <div className="vp-receipt-head"><Icon name="check" size={15} /> 已归档成功</div>
              <div className="vp-receipt-list">
                <div><span>文稿</span><code>{String(receipt.mdPath || '').split('/').slice(-1)[0]}</code></div>
                {receipt.docxPath ? <div><span>docx</span><code>{String(receipt.docxPath).split('/').slice(-1)[0]}</code></div> : null}
                {receipt.framesDir ? <div><span>抽帧图</span><code>{String(receipt.framesDir).split('/').slice(-1)[0]}/</code></div> : null}
                {(receipt.cards || []).map((c: any) => (
                  <div key={c.path}><span>知识卡</span><code>{c.category} / {c.title}.md</code>{c.indexSynced ? <em>索引已同步</em> : <em className="warn">索引未同步</em>}</div>
                ))}
              </div>
              {receipt.warnings && receipt.warnings.length ? (
                <div className="vp-receipt-warn">{receipt.warnings.map((w: string, i: number) => <div key={i}>⚠️ {w}</div>)}</div>
              ) : null}
              <div className="vp-receipt-actions">
                <button className="btn ghost" onClick={() => wb.revealPath(receipt.mdPath)}>在访达中显示</button>
                <span className="field-hint inline">{receipt.cards?.length ? '卡片已进入知识库「待验证」，可在复核面板逐张确认' : '未选知识卡，只归档了文稿'}</span>
              </div>
            </div>
          ) : null}

          <div className="preview-body vp-preview-body">
            {tab === 'doc' ? (
              !done ? (
                <div className="vp-waiting">
                  <div className="vp-wait-ic"><i className="vp-spin dark" /></div>
                  <div className="vp-wait-title">文稿生成中…</div>
                  <div className="vp-wait-sub">下载 / 转写 / 写稿 / 排版 / 自查，完成后会自动出现在这里。你可以先在左边看步骤进度。</div>
                </div>
              ) : !docLoaded ? (
                <div className="empty-soft">正在读取文稿…</div>
              ) : (
                <article className="doc vp-md" dangerouslySetInnerHTML={{ __html: previewHtml }} />
              )
            ) : null}

            {tab === 'cards' ? (
              <div className="vp-cards">
                <div className="vp-cards-head">
                  <span className="muted small">
                    {cards ? `共 ${cards.length} 张候选 · 已勾 ${checkedCount} 张` : genState === 'loading' ? '正在生成候选…' : '暂无候选'}
                  </span>
                  <button className="btn ghost vp-mini-btn" disabled={genState === 'loading' || !done} onClick={regenerateCards}>
                    <Icon name="refresh" size={13} />{genState === 'loading' ? '生成中…' : cards ? '重新生成' : '生成知识卡候选'}
                  </button>
                </div>
                {cardsStale ? <div className="vp-stale">文稿改过了；候选卡可能和最新文稿不完全一致，建议点「重新生成」。</div> : null}
                {genState === 'error' ? (
                  <div className="vp-gen-err">生成失败：{genErr} <button className="vp-linkbtn" onClick={regenerateCards}>重试</button></div>
                ) : null}
                {genState === 'loading' && !cards ? (
                  <div className="vp-waiting small">
                    <div className="vp-wait-ic"><i className="vp-spin dark" /></div>
                    <div className="vp-wait-title">正在从文稿里提炼知识点…</div>
                    <div className="vp-wait-sub">大约 30–90 秒（DeepSeek 推理模型）。每张卡你都可以勾选 / 改 / 删。</div>
                  </div>
                ) : null}
                {(cards || []).map((c, i) => (
                  <div className={`vp-card ${c.checked === false ? 'off' : ''}`} key={i}>
                    <div className="vp-card-top">
                      <label className="vp-check">
                        <input type="checkbox" checked={c.checked !== false} onChange={(e) => patchCard(i, { checked: e.target.checked })} />
                        <span>入库</span>
                      </label>
                      <select value={c.category} onChange={(e) => patchCard(i, { category: e.target.value })}>
                        {CATEGORIES.map((x) => <option key={x} value={x}>{x}</option>)}
                      </select>
                      <button className="vp-del" title="删掉这张候选" onClick={() => removeCard(i)}><Icon name="close" size={13} /></button>
                    </div>
                    <input className="vp-input title" value={c.title} onChange={(e) => patchCard(i, { title: e.target.value })} placeholder="知识点标题（也是文件名）" />
                    <input className="vp-input" value={c.question} onChange={(e) => patchCard(i, { question: e.target.value })} placeholder="核心问题" />
                    <input className="vp-input small" value={(c.tags || []).join('，')} onChange={(e) => patchCard(i, { tags: e.target.value.split(/[，,、]/).map((x) => x.trim()).filter(Boolean) })} placeholder="标签（逗号分隔，2–4 个）" />
                    <textarea className="vp-input desc" rows={Math.min(7, Math.max(2, (c.desc || []).length + 1))} value={(c.desc || []).join('\n')} onChange={(e) => patchCard(i, { desc: e.target.value.split('\n').filter((x) => x.trim()) })} placeholder="内容说明（一行一条）" />
                    <div className="vp-card-opts">
                      <input className="vp-input small" value={c.method || ''} onChange={(e) => patchCard(i, { method: e.target.value })} placeholder="教学方法（可选）" />
                      <input className="vp-input small" value={c.condition || ''} onChange={(e) => patchCard(i, { condition: e.target.value })} placeholder="适用条件（可选）" />
                      <input className="vp-input small" value={c.basis || ''} onChange={(e) => patchCard(i, { basis: e.target.value })} placeholder="判断依据（可选）" />
                    </div>
                  </div>
                ))}
                {cards && cards.length === 0 && genState !== 'loading' ? (
                  <div className="empty-soft">候选已清空；可点「重新生成」，或只归档文稿。</div>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="preview-foot vp-archive-bar">
            <div className="vp-archive-opts">
              <label className="vp-check"><input type="checkbox" checked={docxOpt} onChange={(e) => setDocxOpt(e.target.checked)} /><span>另存 docx</span></label>
              <label className="vp-check"><input type="checkbox" checked={framesOpt} onChange={(e) => setFramesOpt(e.target.checked)} /><span>带上抽帧图</span></label>
              <span className="vp-archive-target">→ {ARCHIVE_DIR_LABEL} {checkedCount > 0 ? `+ ${checkedCount} 张知识卡` : ''}</span>
            </div>
            <button className="btn primary" disabled={!done || !docLoaded || archiving || !docText.trim()} onClick={archive}>
              <Icon name="check" size={15} />{archiving ? '归档中…' : '确认归档'}
            </button>
          </div>
        </section>
      </div>
    </div>
  )
}
