import React, { useEffect, useMemo, useState } from 'react'
import {
  CardStatus, Lesson, Student, StudentStatus, cards as demoCards, categories, coachName, lessons as demoLessons,
  pendingReviewCount, studentById, students as demoStudents, vaultName, writingRules, cardById,
} from './data/demo'
import { Avatar, CourtArt, Icon, StatusPill, Tag, ToastStack } from './components/ui'
import LessonWorkspace from './components/LessonWorkspace'
import Review from './components/Review'
import HomeV2 from './components/HomeV2'

type Page = 'home' | 'lessons' | 'lesson' | 'students' | 'library' | 'review' | 'capture' | 'settings'

const wb = (window as unknown as { workbench?: any }).workbench

let toastSeq = 1

const NAV_MAIN: { key: Page; label: string; icon: string }[] = [
  { key: 'home', label: '首页', icon: 'home' },
  { key: 'lessons', label: '课次', icon: 'lessons' },
  { key: 'students', label: '学员', icon: 'users' },
  { key: 'library', label: '知识库', icon: 'library' },
]
const NAV_TOOLS: { key: Page; label: string; icon: string }[] = [
  { key: 'capture', label: '知识采集', icon: 'pen' },
  { key: 'settings', label: '设置', icon: 'settings' },
]

const PAGE_TITLES: Record<Page, string> = {
  home: '首页', lessons: '课次', lesson: '课次工作区', students: '学员', library: '知识库',
  review: '待复核', capture: '知识采集', settings: '设置',
}

export default function App() {
  // 独立窗口模式只在启动时判定一次：之后在应用内切到 #review（页内复核）不能变成独立窗口
  const [standalone] = useState(() => window.location.hash === '#review')
  const hashPage = window.location.hash.replace('#', '')
  const initialPage: Page = (['home', 'lessons', 'lesson', 'students', 'library', 'capture', 'settings'] as string[]).includes(hashPage)
    ? (hashPage as Page) : 'home'
  const [cards, setCards] = useState(demoCards)
  const [lessons, setLessons] = useState<Lesson[]>(demoLessons)
  const [page, setPage] = useState<Page>(standalone ? 'review' : initialPage)
  const [lessonId, setLessonId] = useState('l2')
  const [studentId, setStudentId] = useState('s1')
  const [libCardId, setLibCardId] = useState('k1')
  const [reviewSeed, setReviewSeed] = useState<string | undefined>(undefined)
  const [toasts, setToasts] = useState<{ id: number; text: string }[]>([])
  const [modalOpen, setModalOpen] = useState(false)

  const pendingIds = useMemo(() => cards.filter((c) => c.status === '待验证' || c.status === '待整理').map((c) => c.id), [cards])
  const pendingCount = pendingReviewCount(cards)

  const toast = (text: string) => {
    const id = toastSeq++
    setToasts((t) => [...t, { id, text }])
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3400)
  }

  const go = (p: Page) => {
    setPage(p)
    try { window.history.replaceState(null, '', `#${p}`) } catch { /* file:// 预览忽略 */ }
    window.scrollTo({ top: 0 })
  }

  const openLesson = (id: string) => {
    setLessonId(id)
    setPage('lesson')
    try { window.history.replaceState(null, '', '#lesson') } catch { /* ignore */ }
    window.scrollTo({ top: 0 })
  }

  const goReview = (cardId?: string) => {
    setReviewSeed(cardId)
    go('review')
  }

  const onCardChange = (id: string, status: CardStatus, basis: string) => {
    setCards((cs) =>
      cs.map((c) => {
        if (c.id !== id) return c
        const today = '2026-12-26'
        const line = status === '已验证'
          ? `${today} 验证状态 待验证→已验证；依据：教练确认有效「${basis}」`
          : status === '暂不适用'
            ? `${today} 验证状态 →暂不适用；${basis ? `依据：${basis}` : '教练标记不适用'}`
            : c.revised ?? ''
        return {
          ...c,
          status,
          updated: today,
          basis: status === '已验证' ? `${c.basis ?? ''} ｜ ${today} 教练确认有效：${basis}` : c.basis,
          effect: status === '已验证' ? `教练确认有效（${today}）：${basis}` : c.effect,
          revised: c.revised ? `${c.revised}；${line}` : line,
        }
      }),
    )
  }

  const onLessonStatus = (id: string, status: Lesson['status']) => {
    setLessons((ls) => ls.map((l) => (l.id === id ? { ...l, status } : l)))
  }

  const createLessons = (studentIds: string[], date: string, title: string) => {
    const isGroup = studentIds.length > 1
    const created: Lesson[] = studentIds.map((sid, i) => {
      const st = studentById(sid)
      return {
        id: `n-${Date.now()}-${i}`,
        date,
        studentId: sid,
        title,
        format: isGroup ? '团课' : '私教',
        duration: isGroup ? 90 : 60,
        status: '待确认',
        tags: ['新生成'],
        files: [
          { name: `${st.name}-${date}-原始素材.md`, kind: '素材', ok: true },
          { name: `${st.name}-${date}-教练版教案.md`, kind: '教练版', ok: true },
          { name: `${st.name}-${date}教案.json`, kind: '底稿', ok: true },
          { name: `${st.name}-${date}教案.docx`, kind: '学员版', ok: true },
        ],
        cardIds: [],
        compliance: ['R-001', 'R-003'],
        retrieved: ['k7'],
      }
    })
    setLessons((ls) => [...created, ...ls])
    setModalOpen(false)
    if (created.length) openLesson(created[0].id)
    toast(isGroup ? `已为 ${studentIds.length} 名学员各建一条课次（团课 · 同内容仅姓名不同）` : '已创建课次，正在生成全套（演示）')
  }

  const activeLesson = lessons.find((l) => l.id === lessonId) ?? lessons[0]
  const activeStudent = studentById(activeLesson?.studentId ?? 's1')

  const toastLayer = <ToastStack toasts={toasts} />

  const exitReviewWindow = () => {
    if (wb?.closeSelf) wb.closeSelf()
    else {
      try { window.location.hash = '#home' } catch { /* ignore */ }
      window.location.reload()
    }
  }

  if (standalone) {
    return (
      <div className="standalone-root">
        <Review cards={cards} pendingIds={pendingIds} onChange={onCardChange} toast={toast} standalone onExit={exitReviewWindow} />
        {toastLayer}
      </div>
    )
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark"><Icon name="ball" size={20} /></span>
          <div>
            <div className="brand-name">懒教练的工作台</div>
            <div className="brand-sub">教学 · 复盘 · 知识库</div>
          </div>
        </div>

        <nav className="nav">
          <div className="nav-label">教学工作流</div>
          {NAV_MAIN.map((n) => (
            <button
              key={n.key}
              className={`nav-item ${page === n.key || (page === 'lesson' && n.key === 'lessons') ? 'active' : ''}`}
              onClick={() => go(n.key)}
            >
              <Icon name={n.icon} size={17} />
              <span>{n.label}</span>
            </button>
          ))}
          <div className="nav-label second">工具</div>
          {NAV_TOOLS.map((n) => (
            <button key={n.key} className={`nav-item ${page === n.key ? 'active' : ''}`} onClick={() => go(n.key)}>
              <Icon name={n.icon} size={17} />
              <span>{n.label}</span>
            </button>
          ))}
        </nav>

        <div className="side-foot">
          <div className="vault-card">
            <div className="vault-top"><span className="live-dot" />本地 Obsidian 库</div>
            <div className="vault-name"><Icon name="folder" size={14} /> {vaultName}</div>
            <div className="vault-meta">已连接 · {lessons.length} 课次 · {cards.length} 卡片</div>
          </div>
          <div className="profile">
            <Avatar name={coachName} color="#1D1D1B" size={28} />
            <div>
              <div className="profile-name">{coachName}</div>
              <div className="profile-role">个人教练 · 唯一使用者</div>
            </div>
            <span className="profile-avatar-dot" />
          </div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div className="crumbs">
            <span className="crumb-root">工作台</span>
            <Icon name="chevron-right" size={13} />
            <span className="crumb-now">{PAGE_TITLES[page]}</span>
          </div>
          <div className="topbar-right">
            <div className="search-pill">
              <Icon name="search" size={15} />
              <span>搜索课次、学员、卡片…</span>
              <kbd>⌘K</kbd>
            </div>
            <button className="pending-pill" title="去知识库的「待复核」面板" onClick={() => go('library')}>
              <span className="pulse-dot" />待复核 {pendingCount} 张
            </button>
            <button className="top-reader" title="在独立窗口打开复核" onClick={() => { if (wb?.openReviewWindow) wb.openReviewWindow(); else go('review') }}>
              <Icon name="grid" size={16} />
            </button>
          </div>
        </header>

        <div className="content">
          {page === 'home' ? (
            <HomeV2
              cards={cards}
              lessons={lessons}
              pending={pendingCount}
              onNew={() => setModalOpen(true)}
              onGo={go}
              onOpenLesson={openLesson}
            />
          ) : null}

          {page === 'lessons' ? (
            <LessonsPage lessons={lessons} onOpen={openLesson} onNew={() => setModalOpen(true)} />
          ) : null}

          {page === 'lesson' && activeLesson ? (
            <LessonWorkspace
              lesson={activeLesson}
              student={activeStudent}
              cards={cards}
              onBack={() => go('lessons')}
              onStatusChange={onLessonStatus}
              toast={toast}
            />
          ) : null}

          {page === 'students' ? (
            <StudentsPage lessons={lessons} selectedId={studentId} onSelect={setStudentId} onOpenLesson={openLesson} />
          ) : null}

          {page === 'library' ? (
            <LibraryPage
              cards={cards}
              selectedId={libCardId}
              onSelect={setLibCardId}
              onReview={goReview}
              onStandaloneReview={() => { if (wb?.openReviewWindow) wb.openReviewWindow(); else goReview() }}
            />
          ) : null}

          {page === 'review' ? (
            <div className="page fade-in">
              <Review cards={cards} pendingIds={pendingIds} onChange={onCardChange} toast={toast} onExit={() => go('library')} initialId={reviewSeed} />
            </div>
          ) : null}

          {page === 'capture' ? <CapturePage toast={toast} onAdded={(c) => setCards((cs) => [c, ...cs])} /> : null}

          {page === 'settings' ? <SettingsPage toast={toast} /> : null}
        </div>
      </main>

      {modalOpen ? <NewLessonModal onClose={() => setModalOpen(false)} onCreate={createLessons} /> : null}
      {toastLayer}
    </div>
  )
}

/* ------------------------------- 首页 ------------------------------- */

function HomePage({ cards, lessons, pending, onNew, onGo, onOpenLesson }: {
  cards: typeof demoCards
  lessons: Lesson[]
  pending: number
  onNew: () => void
  onGo: (p: Page) => void
  onOpenLesson: (id: string) => void
}) {
  const [todos, setTodos] = useState([
    { id: 1, text: '复核 3 张「待验证」卡片', meta: '复核窗口', done: false },
    { id: 2, text: '确认「反手引拍时机」学员版落盘', meta: '课次 · 小林', done: false },
    { id: 3, text: '给阿哲写下一份教案：发球节奏衔接', meta: '课前 · 12-27', done: false },
  ])
  const active = demoStudents.filter((s) => s.status === '在训').length
  const locked = lessons.filter((l) => l.status === '已落盘').length
  const verified = cards.filter((c) => c.status === '已验证').length
  const recent = [...lessons].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 4)
  const byCat = categories.map((c) => ({ name: c, n: cards.filter((k) => k.category === c).length }))
  const maxCat = Math.max(...byCat.map((x) => x.n))

  return (
    <div className="page fade-in">
      <div className="home-head">
        <div>
          <div className="eyebrow">2026 年 12 月 26 日 · 周六</div>
          <h1 className="h-serif home-title">下午好，{coachName}</h1>
          <p className="sub">今天有 1 节私教课；{pending} 张知识卡等你复核，确认有效前先写一句依据。</p>
        </div>
        <div className="home-actions">
          <button className="btn ghost" onClick={() => onGo('review')}>进入复核 <Icon name="arrow-right" size={14} /></button>
          <button className="btn primary" onClick={onNew}><Icon name="plus" size={15} />新建课次</button>
        </div>
      </div>

      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-ic"><Icon name="users" size={17} /></div>
          <div className="stat-label">在训学员</div>
          <div className="stat-num">{active}<span className="stat-unit"> 位</span></div>
          <div className="stat-foot">停课 1 位 · 本月 +1 位</div>
        </div>
        <div className="stat-card">
          <div className="stat-ic"><Icon name="lessons" size={17} /></div>
          <div className="stat-label">已落盘课次</div>
          <div className="stat-num">{locked}<span className="stat-unit"> / {lessons.length}</span></div>
          <div className="stat-foot">1 条待确认 · 本周 3 节</div>
        </div>
        <div className="stat-card">
          <div className="stat-ic"><Icon name="library" size={17} /></div>
          <div className="stat-label">知识卡片</div>
          <div className="stat-num">{cards.length}<span className="stat-unit"> 张</span></div>
          <div className="stat-foot">已验证 {verified} 张 · 五类归档</div>
        </div>
        <div className="stat-card accent">
          <div className="stat-ic"><Icon name="review" size={17} /></div>
          <div className="stat-label">待复核</div>
          <div className="stat-num">{pending}<span className="stat-unit"> 张</span></div>
          <div className="stat-foot">待验证 / 待整理 · 最早 12-17</div>
          <span className="stat-arrow" onClick={() => onGo('review')}><Icon name="arrow-right" size={15} /></span>
        </div>
      </div>

      <div className="home-grid">
        <div className="home-main">
          <div className="sec-head">
            <h2 className="h-serif h2">最近课次</h2>
            <button className="link-btn" onClick={() => onGo('lessons')}>全部课次 <Icon name="arrow-right" size={13} /></button>
          </div>
          <div className="lesson-grid">
            {recent.map((l, i) => {
              const st = studentById(l.studentId)
              return (
                <button className="lesson-card" key={l.id} onClick={() => onOpenLesson(l.id)}>
                  <div className="lesson-cover">
                    <CourtArt tone={i} label={l.date.slice(5).replace('-', '.')} />
                    <span className="lesson-format">{l.format}</span>
                  </div>
                  <div className="lesson-body">
                    <div className="lesson-meta">
                      <Avatar name={st.name} color={st.color} size={20} />
                      <span>{st.name}</span><span className="dot-sep">·</span><span>{l.duration} 分钟</span>
                    </div>
                    <div className="lesson-title">{l.title}</div>
                    <div className="tags">{l.tags.slice(0, 3).map((t) => <Tag key={t} text={t} />)}</div>
                    <div className="lesson-foot">
                      <span className="muted small">{l.files.length} 个文件 · {l.cardIds.length} 张卡</span>
                      <StatusPill status={l.status} />
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        <div className="home-rail">
          <div className="card focus-card">
            <div className="card-head">
              <span className="card-title">今天的重点</span>
              <span className="muted small">{todos.filter((t) => t.done).length}/{todos.length}</span>
            </div>
            {todos.map((t) => (
              <button
                key={t.id}
                className={`todo ${t.done ? 'done' : ''}`}
                onClick={() => setTodos((ts) => ts.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)))}
              >
                <span className="todo-check"><Icon name="check" size={12} /></span>
                <span className="todo-text">{t.text}</span>
                <span className="todo-meta">{t.meta}</span>
              </button>
            ))}
            <button className="todo-add" onClick={() => onGo('lessons')}>＋ 从课次里挑一件来做</button>
          </div>

          <div className="card">
            <div className="card-head">
              <span className="card-title">知识库分布</span>
              <span className="muted small">{cards.length} 张</span>
            </div>
            <div className="bars">
              {byCat.map((b) => (
                <div className="bar-row" key={b.name}>
                  <span className="bar-name">{b.name.replace('与', '·')}</span>
                  <span className="bar-track"><span className="bar-fill" style={{ width: `${Math.round((b.n / maxCat) * 100)}%` }} /></span>
                  <span className="bar-n">{b.n}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <span className="card-title">写作规则</span>
              <span className="muted small">生效 {writingRules.filter((r) => r.status === '生效').length} · 候选 {writingRules.filter((r) => r.status === '候选').length}</span>
            </div>
            <div className="rule-list">
              {writingRules.slice(0, 3).map((r) => (
                <div className="rule-row" key={r.id}>
                  <span className="rule-id">{r.id}</span>
                  <span className="rule-text">{r.text}</span>
                </div>
              ))}
            </div>
            <div className="rule-foot">生成前全部生效规则强制注入；候选不执行。</div>
          </div>
        </div>
      </div>
    </div>
  )
}

/* ------------------------------- 课次列表 ------------------------------- */

const REQUIRED_KINDS = ['素材', '教练版', '底稿', '学员版'] as const
const KIND_LABEL: Record<string, string> = { '素材': '原始素材', '教练版': '教练版教案', '底稿': '学员版 json', '学员版': '学员版 docx' }
const missingKinds = (l: Lesson) => REQUIRED_KINDS.filter((k) => !l.files.some((f) => f.kind === k && f.ok))

type ViewMode = 'student' | 'time' | 'complete' | 'knowledge'
const VIEW_MODES: { key: ViewMode; label: string; title: string }[] = [
  { key: 'student', label: '按学员', title: '按学员分组：每位学员下面列他上过的每节课' },
  { key: 'time', label: '按时间', title: '按日期倒序平铺' },
  { key: 'complete', label: '按完整度', title: '按资料完整度分组：完整 / 缺件待补' },
  { key: 'knowledge', label: '按知识产出', title: '按知识产出分组：有知识卡 / 暂无' },
]

function LessonsPage({ lessons, onOpen, onNew }: { lessons: Lesson[]; onOpen: (id: string) => void; onNew: () => void }) {
  const qView = new URLSearchParams(window.location.search).get('view') as ViewMode | null
  const [view, setView] = useState<ViewMode>(qView && VIEW_MODES.some((v) => v.key === qView) ? qView : 'student')
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})

  const shown = lessons
  const byTime = [...shown].sort((a, b) => (a.date < b.date ? 1 : -1))
  const groups = demoStudents
    .map((st) => ({ st, items: byTime.filter((l) => l.studentId === st.id) }))
    .sort((a, b) => {
      const da = a.items[0]?.date ?? ''
      const db = b.items[0]?.date ?? ''
      return da < db ? 1 : da > db ? -1 : 0
    })

  const switchView = (v: ViewMode) => {
    setView(v)
    try {
      const url = new URL(window.location.href)
      if (v === 'student') url.searchParams.delete('view'); else url.searchParams.set('view', v)
      window.history.replaceState(null, '', url.pathname + url.search + url.hash)
    } catch { /* file:// */ }
  }

  const cardSummary = (l: Lesson) => {
    const cs = l.cardIds.map((id) => cardById(id)).filter(Boolean) as { status: string }[]
    if (!cs.length) return <span className="sg-miss">暂无</span>
    const pend = cs.filter((c) => c.status === '待验证' || c.status === '待整理').length
    const ok = cs.filter((c) => c.status === '已验证').length
    const parts = [`${cs.length} 张卡`]
    if (pend) parts.push(`待复核 ${pend}`)
    if (ok) parts.push(`已验证 ${ok}`)
    return <span>{parts.join(' · ')}</span>
  }

  const completeGroups = [
    {
      key: 'partial', title: '缺件 · 待补', tone: 'warn', icon: 'file', col4: '缺哪件',
      sub: '缺哪一件在列里标出，点进去可以补（反馈记录按需，不算缺件）',
      cell4: (l: Lesson) => <span className="sg-miss">缺 {missingKinds(l).map((k) => KIND_LABEL[k]).join('、')}</span>,
      items: byTime.filter((l) => missingKinds(l).length > 0),
    },
    {
      key: 'full', title: '资料完整', tone: 'ok', icon: 'check', col4: '资料完整度',
      sub: '原始素材 · 教练版教案 · 学员版 json · 学员版 docx 四件齐全',
      cell4: () => <span className="sg-okmark"><Icon name="check" size={11} />四件齐全</span>,
      items: byTime.filter((l) => missingKinds(l).length === 0),
    },
  ]

  const knowledgeGroups = [
    {
      key: 'none', title: '暂无知识卡', tone: 'gray', icon: 'book', col4: '知识产出',
      sub: '这节课还没沉淀出卡片，点进去可以补一张（进入复核窗口处理）',
      cell4: cardSummary,
      items: byTime.filter((l) => l.cardIds.length === 0),
    },
    {
      key: 'has', title: '已产出知识卡', tone: 'cool', icon: 'library', col4: '知识产出',
      sub: '这节课沉淀出了知识卡候选或已入库卡片；还能看到有几张还在待复核',
      cell4: cardSummary,
      items: byTime.filter((l) => l.cardIds.length > 0),
    },
  ]

  const renderGenericGroups = (prefix: string, gs: typeof completeGroups) => (
    <div className="sg-list">
      {gs.filter((g) => g.items.length > 0).map((g) => {
        const ck = `${prefix}:${g.key}`
        const isOpen = !collapsed[ck]
        return (
          <section className={`sg-card ${isOpen ? 'open' : ''}`} key={ck}>
            <button className="sg-head" onClick={() => setCollapsed((c) => ({ ...c, [ck]: isOpen }))}>
              <span className={`sg-ic ${g.tone}`}><Icon name={g.icon} size={15} /></span>
              <div className="sg-name-wrap">
                <div className="sg-name">{g.title}<span className="sg-level">{g.items.length} 节</span></div>
                <div className="sg-sub">{g.sub}</div>
              </div>
              <span className="sg-count"><b>{g.items.length}</b> 节课</span>
              <span className={`sg-chev ${isOpen ? 'up' : ''}`}><Icon name="chevron-right" size={16} /></span>
            </button>
            {isOpen ? (
              <div className="sg-body">
                <div className="sg-col-head">
                  <span>日期</span><span>课次主题（每节不同）</span><span>形式</span><span>{g.col4}</span><span>状态</span><span />
                </div>
                {g.items.map((l) => {
                  const [, m, d] = l.date.split('-')
                  return (
                    <button className="sg-lesson" key={l.id} onClick={() => onOpen(l.id)}>
                      <span className="sg-date"><b>{d}</b><em>{m} 月 · 2026</em></span>
                      <span className="sg-ltitle"><b>{l.title}</b><em>{l.date} · {l.duration} 分钟 · {l.tags.join(' / ')}</em></span>
                      <span><span className="lr-format">{l.format}</span></span>
                      <span className="sg-files">{g.cell4(l)}</span>
                      <span><StatusPill status={l.status} /></span>
                      <span className="sg-arrow"><Icon name="chevron-right" size={15} /></span>
                    </button>
                  )
                })}
              </div>
            ) : null}
          </section>
        )
      })}
      {gs.every((g) => g.items.length === 0) ? <div className="empty-soft">没有符合条件的课次。</div> : null}
    </div>
  )

  return (
    <div className="page fade-in">
      <div className="home-head">
        <div>
          <div className="eyebrow">教学工作流</div>
          <h1 className="h-serif home-title">课次</h1>
          <p className="sub">
            一个课次一个目录 <span className="mono">学员教案/&lt;学员&gt;/&lt;日期&gt;/</span>；右上可切<strong>按学员 / 按时间 / 按完整度 / 按知识产出</strong>四种看法。
            行里的标题是<strong>那节课的教学主题</strong>（每节不同），点进去看这节课的记录、教案与知识卡。
          </p>
        </div>
        <div className="home-actions">
          <button className="btn primary" onClick={onNew}><Icon name="plus" size={15} />新建课次</button>
        </div>
      </div>

      <div className="view-bar">
        <span className="muted small">{shown.length} 节课</span>
        <div className="view-toggle" role="tablist" aria-label="课次视图">
          {VIEW_MODES.map((v) => (
            <button key={v.key} title={v.title} className={view === v.key ? 'on' : ''} onClick={() => switchView(v.key)}>{v.label}</button>
          ))}
        </div>
      </div>

      {view === 'complete' ? (
        <div className="view-hint">按资料完整度：每节课应有 4 件——原始素材、教练版教案、学员版 json（底稿）、学员版 docx；缺哪件点进去可补。</div>
      ) : null}
      {view === 'knowledge' ? (
        <div className="view-hint">按知识产出：看这节课有没有沉淀出知识卡；「待复核」= 还在待验证 / 待整理里的卡片数。</div>
      ) : null}

      {view === 'student' ? (
        <div className="sg-list">
          {groups.map(({ st, items }) => {
            const isOpen = !collapsed[st.id]
            const last = items[0]?.date
            return (
              <section className={`sg-card ${isOpen ? 'open' : ''}`} key={st.id}>
                <button className="sg-head" onClick={() => setCollapsed((c) => ({ ...c, [st.id]: isOpen }))}>
                  <Avatar name={st.name} color={st.color} size={32} />
                  <div className="sg-name-wrap">
                    <div className="sg-name">
                      {st.name}
                      <span className="sg-level">{st.level}</span>
                      <StatusPill status={st.status} />
                    </div>
                    <div className="sg-sub">
                      {last ? `最近一次课 ${last}` : '还没有课次记录'}
                      {items.length ? ` · 共 ${items.length} 节` : ''}
                    </div>
                  </div>
                  <span className="sg-count"><b>{items.length}</b> 节课</span>
                  <span className={`sg-chev ${isOpen ? 'up' : ''}`}><Icon name="chevron-right" size={16} /></span>
                </button>
                {isOpen && items.length ? (
                  <div className="sg-body">
                    <div className="sg-col-head">
                      <span>日期</span><span>课次主题（每节不同）</span><span>形式</span><span>产物</span><span>状态</span><span />
                    </div>
                    {items.map((l) => {
                      const [, m, d] = l.date.split('-')
                      return (
                        <button className="sg-lesson" key={l.id} onClick={() => onOpen(l.id)}>
                          <span className="sg-date"><b>{d}</b><em>{m} 月 · 2026</em></span>
                          <span className="sg-ltitle"><b>{l.title}</b><em>{l.date} · {l.duration} 分钟 · {l.tags.join(' / ')}</em></span>
                          <span><span className="lr-format">{l.format}</span></span>
                          <span className="sg-files">{l.files.length} 文件 · {l.cardIds.length} 卡</span>
                          <span><StatusPill status={l.status} /></span>
                          <span className="sg-arrow"><Icon name="chevron-right" size={15} /></span>
                        </button>
                      )
                    })}
                  </div>
                ) : null}
                {isOpen && !items.length ? (
                  <div className="sg-empty">这位学员还没有课次；点右上角「新建课次」开始。</div>
                ) : null}
              </section>
            )
          })}
        </div>
      ) : null}

      {view === 'complete' ? renderGenericGroups('complete', completeGroups) : null}
      {view === 'knowledge' ? renderGenericGroups('knowledge', knowledgeGroups) : null}

      {view === 'time' ? (
        <div className="lesson-list">
          {byTime.map((l) => {
            const st = studentById(l.studentId)
            const [y, m, d] = l.date.split('-')
            return (
              <button className="lesson-row" key={l.id} onClick={() => onOpen(l.id)}>
                <div className="lr-date"><span className="lr-day">{d}</span><span className="lr-ym">{m} 月 · {y}</span></div>
                <div className="lr-main">
                  <div className="lr-title">{l.title} <span className="lr-format">{l.format}</span></div>
                  <div className="lr-meta">
                    <Avatar name={st.name} color={st.color} size={18} /><span>{st.name}</span>
                    <span className="dot-sep">·</span><span>{l.duration} 分钟</span>
                    <span className="dot-sep">·</span><span>{l.files.length} 个文件</span>
                    {l.cardIds.length ? <><span className="dot-sep">·</span><span>{l.cardIds.length} 张卡</span></> : null}
                  </div>
                </div>
                <div className="lr-tags">{l.tags.slice(0, 2).map((t) => <Tag key={t} text={t} />)}</div>
                <StatusPill status={l.status} />
                <span className="lr-arrow"><Icon name="chevron-right" size={16} /></span>
              </button>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}

/* ------------------------------- 学员 ------------------------------- */

function StudentsPage({ lessons, selectedId, onSelect, onOpenLesson }: {
  lessons: Lesson[]
  selectedId: string
  onSelect: (id: string) => void
  onOpenLesson: (id: string) => void
}) {
  const sel = studentById(selectedId)
  const selLessons = lessons.filter((l) => l.studentId === sel.id).sort((a, b) => (a.date < b.date ? 1 : -1))
  return (
    <div className="page fade-in">
      <div className="home-head">
        <div>
          <div className="eyebrow">学员台账</div>
          <h1 className="h-serif home-title">学员</h1>
          <p className="sub">累计次数 = 已落盘课次数（私教 + 团课都算）；水平与状态由你手填，其余自动统计。</p>
        </div>
      </div>
      <div className="students-grid">
        <div className="card table-card">
          <table className="tbl">
            <thead>
              <tr><th>学员</th><th>水平</th><th>初学起点</th><th>状态</th><th className="num">累计次数</th><th>最近一次课</th><th>首次上课</th></tr>
            </thead>
            <tbody>
              {demoStudents.map((s) => (
                <tr key={s.id} className={s.id === selectedId ? 'selected' : ''} onClick={() => onSelect(s.id)}>
                  <td><span className="cell-user"><Avatar name={s.name} color={s.color} size={26} /><span className="cell-name">{s.name}</span></span></td>
                  <td>{s.level}</td>
                  <td className="muted">{s.startPoint}</td>
                  <td><StatusPill status={s.status} /></td>
                  <td className="num">{s.count}</td>
                  <td>{s.lastLesson}</td>
                  <td className="muted">{s.firstLesson}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <aside className="card student-side">
          <div className="ss-head">
            <Avatar name={sel.name} color={sel.color} size={48} />
            <div>
              <div className="ss-name">{sel.name}</div>
              <div className="ss-sub">{sel.level} · {sel.status} · 累计 {sel.count} 次</div>
            </div>
          </div>
          <div className="ss-goal"><span>目标</span>{sel.goal}</div>
          <div className="ss-fields">
            <div><span>初学起点</span><b>{sel.startPoint}</b></div>
            <div><span>首次上课</span><b>{sel.firstLesson}</b></div>
            <div><span>最近一次课</span><b>{sel.lastLesson}</b></div>
            <div><span>累计次数</span><b>{sel.count} 次</b></div>
          </div>
          <div className="ss-lessons">
            <div className="mini-label">课次时间线</div>
            {selLessons.length ? selLessons.map((l) => (
              <button className="ss-lesson" key={l.id} onClick={() => onOpenLesson(l.id)}>
                <span className="dot" /><span className="ss-date">{l.date}</span><span className="ss-title">{l.title}</span>
                <StatusPill status={l.status} />
              </button>
            )) : <div className="empty-soft">还没有课次记录。</div>}
          </div>
          <div className="ss-edit">手工字段 · 水平 / 初学起点 / 状态 <span className="link-dis">编辑（演示）</span></div>
        </aside>
      </div>
    </div>
  )
}

/* ------------------------------- 知识库 ------------------------------- */

function LibraryPage({ cards, selectedId, onSelect, onReview, onStandaloneReview }: {
  cards: typeof demoCards
  selectedId: string
  onSelect: (id: string) => void
  onReview: (cardId?: string) => void
  onStandaloneReview: () => void
}) {
  const [cat, setCat] = useState<string>('全部')
  const [st, setSt] = useState<string>('全部')
  const shown = cards.filter((c) => (cat === '全部' || c.category === cat) && (st === '全部' || c.status === st))
  const sel = cards.find((c) => c.id === selectedId) ?? cards[0]

  const pending = cards.filter((c) => c.status === '待验证' || c.status === '待整理')
  const pendVerify = pending.filter((c) => c.status === '待验证').length
  const pendSort = pending.filter((c) => c.status === '待整理').length
  const doneCount = cards.length - pending.length

  return (
    <div className="page fade-in">
      <div className="home-head">
        <div>
          <div className="eyebrow">教练知识库</div>
          <h1 className="h-serif home-title">知识库</h1>
          <p className="sub">一卡一知识点，五类归档，五态验证。生成教案时会自动检索相关卡片，引用会列在回执里。</p>
        </div>
      </div>

      {/* ---------- 待复核面板（从独立导航项移入知识库） ---------- */}
      {pending.length > 0 ? (
        <section className="review-banner" aria-label="待复核">
          <div className="rb-glow" aria-hidden="true" />
          <div className="rb-left">
            <div className="rb-eyebrow"><span className="rb-dot" /> 待复核</div>
            <div className="rb-num">{pending.length}<span className="rb-unit">张卡片</span></div>
            <div className="rb-split">
              <span><i className="rb-k verify" />待验证 {pendVerify}</span>
              <span><i className="rb-k sort" />待整理 {pendSort}</span>
              <span className="rb-done">已处理 {doneCount} / {cards.length}</span>
            </div>
          </div>

          <div className="rb-mid">
            <div className="rb-segs" role="group" aria-label="点任意一段直接跳到那张卡片">
              {pending.map((c, i) => (
                <button
                  key={c.id}
                  className={`rb-seg ${c.status === '待整理' ? 'sort' : 'verify'}`}
                  title={`第 ${i + 1} 张：${c.title}`}
                  aria-label={`跳到第 ${i + 1} 张：${c.title}`}
                  onClick={() => onReview(c.id)}
                />
              ))}
            </div>
            <div className="rb-hint">确认有效前先写一句依据（填完自动写入依据 / 修订记录 / 更新日期 / 索引）；「待验证」的卡不会被 AI 自动升级。</div>
            <div className="rb-jumps">
              <span className="rb-jumps-k">跳着看</span>
              {pending.slice(0, 3).map((c) => (
                <button key={c.id} className="rb-jump" title={c.title} onClick={() => onReview(c.id)}>
                  {c.title.length > 14 ? `${c.title.slice(0, 14)}…` : c.title}
                </button>
              ))}
              {pending.length > 3 ? <span className="rb-more">+{pending.length - 3}</span> : null}
            </div>
          </div>

          <div className="rb-right">
            <button className="rb-cta" onClick={() => onReview()}><Icon name="review" size={15} />开始复核</button>
            <button className="rb-ghost" onClick={onStandaloneReview}><Icon name="grid" size={14} />独立窗口</button>
          </div>
        </section>
      ) : (
        <section className="review-banner is-clear" aria-label="待复核">
          <div className="rb-left">
            <div className="rb-eyebrow"><span className="rb-check"><Icon name="check" size={12} /></span> 待复核</div>
            <div className="rb-num">{cards.length}<span className="rb-unit">张卡片已处理完</span></div>
            <div className="rb-split"><span className="rb-done">目前没有「待验证 / 待整理」的卡片</span></div>
          </div>
          <div className="rb-mid">
            <div className="rb-hint">日常采集或教案里新沉淀的卡片会默认回到「待验证」，下次就会出现在这里。</div>
          </div>
        </section>
      )}

      <div className="filter-row lib-filters">
        {['全部', ...categories].map((c) => (
          <button key={c} className={`chip-filter ${cat === c ? 'active' : ''}`} onClick={() => setCat(c)}>{c}</button>
        ))}
      </div>
      <div className="filter-row sub-filter">
        {['全部', '待验证', '待整理', '已验证'].map((s) => (
          <button key={s} className={`chip-small ${st === s ? 'active' : ''}`} onClick={() => setSt(s)}>{s}</button>
        ))}
      </div>
      <div className="lib-grid">
        <div className="card lib-list">
          {shown.length === 0 ? <div className="empty-soft">没有符合条件的卡片。</div> : null}
          {shown.map((c) => (
            <button key={c.id} className={`lib-row ${c.id === sel?.id ? 'active' : ''}`} onClick={() => onSelect(c.id)}>
              <div className="lib-row-main">
                <div className="lib-row-title">{c.title}</div>
                <div className="lib-row-q">{c.question}</div>
                <div className="lib-row-meta"><span className="chip-soft">{c.category}</span><StatusPill status={c.status} /><span className="muted small">{c.updated}</span></div>
              </div>
            </button>
          ))}
        </div>
        {sel ? (
          <article className="card lib-detail">
            <div className="ld-top">
              <span className="chip-soft">{sel.category}</span>
              <StatusPill status={sel.status} />
              <span className="muted small mono">{sel.id.toUpperCase()}</span>
            </div>
            <h2 className="h-serif ld-title">{sel.title}</h2>
            <div className="ld-question"><span className="rc-k">核心问题</span>{sel.question}</div>
            <div className="tags">{sel.tags.map((t) => <Tag key={t} text={t} />)}</div>
            <div className="ld-fields">
              <div><span>来源</span><p>{sel.source.join(' ／ ')}</p></div>
              <div><span>出现记录</span><p>{sel.occurrences.join(' ／ ')}</p></div>
              <div><span>最后更新</span><p>{sel.updated}</p></div>
            </div>
            <div className="ld-section"><span className="rc-k">内容说明</span><p>{sel.desc}</p></div>
            {sel.method ? <div className="ld-section"><span className="rc-k">教学方法</span><p>{sel.method}</p></div> : null}
            {sel.condition ? <div className="ld-section"><span className="rc-k">适用条件</span><p>{sel.condition}</p></div> : null}
            {sel.basis ? <div className="ld-section"><span className="rc-k">判断依据</span><p>{sel.basis}</p></div> : null}
            <div className="ld-section"><span className="rc-k">实际效果</span><p>{sel.effect ?? '待反馈'}</p></div>
            {(sel.status === '待验证' || sel.status === '待整理') ? (
              <div className="ld-foot"><button className="btn primary" onClick={() => onReview(sel.id)}><Icon name="review" size={15} />复核这张</button></div>
            ) : null}
          </article>
        ) : null}
      </div>
    </div>
  )
}

/* ------------------------------- 知识采集 ------------------------------- */

function CapturePage({ toast, onAdded }: { toast: (t: string) => void; onAdded: (c: any) => void }) {
  const [text, setText] = useState('')
  const [source, setSource] = useState('')
  const [draft, setDraft] = useState(false)
  const channels = ['抖音', 'B站', 'YouTube', '和球友聊天', '自己领悟']
  const [recent, setRecent] = useState([
    { id: 'r1', title: '发球抛球：先把落点练稳，再加挥拍', source: '和球友聊天', status: '待验证', date: '2026-12-26' },
    { id: 'r2', title: '切削球在初学阶段是否该教', source: '自己领悟', status: '待整理', date: '2026-12-18' },
    { id: 'r3', title: '青少年专注力：每 8 分钟换一次任务', source: 'YouTube', status: '待验证', date: '2026-12-23' },
  ])
  const pickChannel = (c: string) => setSource((cur) => (cur === c ? '' : c))

  const confirmAdd = () => {
    const src = source || '其他'
    onAdded({
      id: `k-${Date.now()}`, title: '发球抛球：先把落点练稳，再加挥拍', category: '教学经验与方法',
      question: '发球抛球还不稳时，应该先练什么？', tags: ['发球', '抛球', '练习顺序'], status: '待验证',
      source: [`${src}（2026-12-26 日常采集）`], occurrences: ['2026-12-26 日常采集'],
      updated: '2026-12-26', desc: '【外部知识】先把抛球练到每次都落在右脚前外侧同一小块区域，稳定后再加入挥拍。', effect: '待反馈',
    })
    setRecent((r) => [{ id: `r-${Date.now()}`, title: '发球抛球：先把落点练稳，再加挥拍', source: src, status: '待验证', date: '2026-12-26' }, ...r].slice(0, 5))
    setDraft(false); setText(''); setSource('')
    toast('已入库到「教学经验与方法」，索引已同步（演示）')
  }

  return (
    <div className="page fade-in capture-page">
      <div className="home-head">
        <div>
          <div className="eyebrow">日常知识采集</div>
          <h1 className="h-serif home-title">知识采集</h1>
          <p className="sub">视频、书摘、聊天、自己练球的感悟 → 同格式知识点卡片 → 进同一个知识库与索引（默认「待验证」）。</p>
        </div>
      </div>

      <div className="capture-grid">
        <div className="card capture-form">
          <div className="card-head"><span className="card-title"><Icon name="pen" size={15} /> 来源与素材</span><span className="muted small">1 贴素材 · 2 出初稿</span></div>
          <div className="field">
            <label>来源渠道 <span className="hint">点一个常用渠道，或自己填</span></label>
            <div className="channel-row">
              {channels.map((c) => (
                <button key={c} type="button" className={`channel-chip ${source === c ? 'on' : ''}`} onClick={() => pickChannel(c)}>{c}</button>
              ))}
            </div>
            <input value={source} onChange={(e) => setSource(e.target.value)} placeholder="也可以直接打字：抖音 / B站 / YouTube / 和球友聊天 / 自己领悟" />
          </div>
          <div className="field">
            <label>素材原文（粘一段就行）</label>
            <textarea
              rows={6}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={'把看到的、听到的那段话贴进来，例如：\n“发球的时候先别急着加挥拍，把抛球练到每次都落在同一个位置，再开始挥。”'}
            />
          </div>
          <div className="form-actions">
            <button className="btn ghost" onClick={() => { setText('发球先别急着加挥拍。先把抛球练到每次都落在同一个位置，球落在右脚前外侧一小块地方，再加挥拍就顺了。'); setSource('和球友聊天'); toast('已填入示例素材') }}>填入示例</button>
            <button className="btn primary" onClick={() => { if (!text.trim()) { toast('先粘一段素材'); return } setDraft(true); toast('已生成卡片初稿，等你确认入库') }}><Icon name="sparkles" size={15} />生成初稿</button>
          </div>
          <div className="capture-note"><Icon name="check" size={12} /> 入库后默认「待验证」；只有你明确说「试过有效」，状态才会变成「已验证」。</div>
        </div>

        <div className="card capture-preview">
          <div className="card-head"><span className="card-title"><Icon name="library" size={15} /> 卡片初稿</span><span className="muted small">{draft ? '入库前先审一遍' : '写盘前，先在这里看一遍'}</span></div>
          {draft ? (
            <div className="capture-draft">
              <div className="mini-card static">
                <div className="mini-card-top"><span className="chip-soft">教学经验与方法</span><StatusPill status="待验证" /></div>
                <h3 className="mini-card-title">发球抛球：先把落点练稳，再加挥拍</h3>
                <div className="rc-question"><span className="rc-k">核心问题</span>发球抛球还不稳时，应该先练什么？</div>
                <p className="mini-card-body">【外部知识】先把抛球练到每次都落在右脚前外侧同一小块区域，稳定后再加入挥拍。</p>
                <p className="mini-card-body"><span className="k">来源渠道</span>{source || '其他'}　<span className="k">验证状态</span>待验证（只有你明确说「试过有效」才会升级）</p>
              </div>
              <div className="form-actions">
                <button className="btn primary" onClick={confirmAdd}><Icon name="check" size={15} />确认入库</button>
                <button className="btn ghost" onClick={() => setDraft(false)}>继续修改</button>
              </div>
            </div>
          ) : (
            <div className="capture-empty">
              <svg className="ce-art" viewBox="0 0 260 150" aria-hidden="true">
                <rect x="58" y="24" width="128" height="86" rx="10" transform="rotate(-7 122 67)" fill="#F1F1EC" stroke="#E3E3DC" />
                <rect x="74" y="20" width="128" height="86" rx="10" transform="rotate(4 138 63)" fill="#F8F8F5" stroke="#E5E5DE" />
                <rect x="66" y="30" width="140" height="92" rx="11" fill="#FFFFFF" stroke="#DDDDD5" />
                <rect x="70" y="34" width="52" height="10" rx="5" fill="#EAF2EC" />
                <rect x="70" y="56" width="112" height="6" rx="3" fill="#ECECE7" />
                <rect x="70" y="70" width="94" height="6" rx="3" fill="#ECECE7" />
                <rect x="70" y="84" width="104" height="6" rx="3" fill="#F1F1ED" />
                <rect x="70" y="102" width="34" height="9" rx="4.5" fill="#F3F3EF" />
                <rect x="110" y="102" width="34" height="9" rx="4.5" fill="#F3F3EF" />
                <circle cx="206" cy="104" r="17" fill="#F6F6F2" stroke="#DEDED6" />
                <path d="M192 97c9 2 16 8 19 18M220 104c-9 2-16 8-19 17" stroke="#C9C9C0" strokeWidth="1.6" fill="none" strokeLinecap="round" />
                <path d="M52 46l5-1M214 36l4-3M226 58l5 1" stroke="#D8D8D0" strokeWidth="2" strokeLinecap="round" />
              </svg>
              <div className="ce-title">右侧会在这里生成卡片初稿</div>
              <div className="ce-sub">贴好素材后点「生成初稿」，会先出一张这样格式的卡片，由你确认后才写入知识库。</div>
              <div className="ce-steps">
                <span><b>1</b>粘贴素材</span><i>→</i><span><b>2</b>生成初稿</span><i>→</i><span><b>3</b>确认入库</span>
              </div>
            </div>
          )}
        </div>
      </div>

      <section className="panel recent-cap">
        <div className="panel-head"><h2>最近采集</h2><span className="panel-sub">来自日常渠道 · 已进入知识库</span></div>
        <div className="rc-list">
          {recent.map((r) => (
            <div className="rc-row" key={r.id}>
              <span className="rc-src" title={r.source}>{r.source}</span>
              <span className="rc-title">{r.title}</span>
              <StatusPill status={r.status} />
              <span className="rc-date">{r.date}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

/* ------------------------------- 设置 ------------------------------- */

function SettingsPage({ toast }: { toast: (t: string) => void }) {
  const [vaultPath, setVaultPath] = useState('~/Documents/Obsidian/网球🎾教学')
  const [baseUrl, setBaseUrl] = useState('')
  const [model, setModel] = useState('')
  const [key, setKey] = useState('')
  useEffect(() => {
    wb?.info?.().then((i: any) => { if (i?.vaultPath) setVaultPath(i.vaultPath) }).catch(() => {})
  }, [])
  return (
    <div className="page fade-in">
      <div className="home-head">
        <div>
          <div className="eyebrow">连接与设置</div>
          <h1 className="h-serif home-title">设置</h1>
          <p className="sub">Obsidian 库是唯一真源；模型与技能包都在这里换，不改业务代码。</p>
        </div>
      </div>
      <div className="settings-grid">
        <div className="card set-card span2">
          <div className="card-head"><span className="card-title"><Icon name="folder" size={15} /> Obsidian 库（唯一数据源）</span><span className="conn-ok"><span className="live-dot" />已连接</span></div>
          <div className="path-row"><input readOnly value={vaultPath} /><button className="btn ghost" onClick={() => wb?.openVault?.()}>打开目录</button><button className="btn ghost" onClick={() => wb?.chooseVault?.().then((r: any) => { if (r?.ok) setVaultPath(r.vaultPath); else if (!wb) toast('浏览器预览模式下不可选目录') })}>更换…</button></div>
          <div className="field-hint">App 直接读写该目录；课次在 <span className="mono">学员教案/&lt;学员&gt;/&lt;日期&gt;/</span>，卡片与规则在 <span className="mono">教学分析与改进/</span>。</div>
        </div>

        <div className="card set-card">
          <div className="card-head"><span className="card-title"><Icon name="sparkles" size={15} /> 模型 Provider</span><span className="muted small">Key 存钥匙串</span></div>
          <div className="field"><label>Base URL</label><input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="https://…/v1（OpenAI 兼容）" /></div>
          <div className="field two"><div><label>模型名</label><input value={model} onChange={(e) => setModel(e.target.value)} placeholder="例如 gpt-4.1 / deepseek-chat" /></div><div><label>API Key</label><input type="password" value={key} onChange={(e) => setKey(e.target.value)} placeholder="只存 macOS Keychain" /></div></div>
          <div className="form-actions"><button className="btn primary" onClick={() => toast('已保存模型设置（演示）')}>保存</button><span className="field-hint inline">不写入任何文件与日志</span></div>
        </div>

        <div className="card set-card">
          <div className="card-head"><span className="card-title"><Icon name="library" size={15} /> 内置技能包</span><span className="muted small">skills/</span></div>
          {[
            ['教练版教案', '七节教学记录 + 卡片候选', 'v1 · 已启用'],
            ['学员版教案', '五大块 docx · json 底稿', 'v1 · 已启用'],
            ['反馈路由', '写作规则 / 知识库 / 正向案例', 'v1 · 已启用'],
            ['知识采集', '非课堂素材 → 同格式卡片', 'v1 · 已启用'],
            ['Video-Studio', '视频 / 小红书图文 → 文档', 'v2 再议'],
          ].map(([n, d, s]) => (
            <div className="skill-row" key={n}>
              <span className="skill-ic"><Icon name="book" size={15} /></span>
              <div><div className="skill-name">{n}</div><div className="skill-desc">{d}</div></div>
              <span className={`skill-state ${s.includes('已启用') ? 'on' : 'off'}`}>{s}</span>
            </div>
          ))}
        </div>

        <div className="card set-card">
          <div className="card-head"><span className="card-title"><Icon name="clock" size={15} /> 版本与备份</span><span className="muted small">版本：v1.0.0（演示数据）</span></div>
          <div className="kv"><span>App 仓库</span><b className="mono">github.com/The6Lan/tennis-coach-workbench</b></div>
          <div className="kv"><span>Obsidian 库仓库</span><b className="mono">github.com/The6Lan/tennis-teaching-vault（私有）</b></div>
          <div className="kv"><span>版本规则</span><b>不存 vN 快照 · 只留最终 json + docx</b></div>
          <div className="form-actions"><button className="btn ghost" onClick={() => toast('演示版：备份与迁移工具在 S1 阶段接入')}>备份 / 迁移工具</button></div>
        </div>
      </div>
    </div>
  )
}

/* ------------------------------- 新建课次 ------------------------------- */

function NewLessonModal({ onClose, onCreate }: {
  onClose: () => void
  onCreate: (studentIds: string[], date: string, title: string) => void
}) {
  const [picked, setPicked] = useState<string[]>([])
  const [date, setDate] = useState('2026-12-27')
  const [title, setTitle] = useState('')
  const [material, setMaterial] = useState('')
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  const can = picked.length > 0 && title.trim().length > 0
  return (
    <div className="modal-mask" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div><div className="eyebrow">新建课次</div><h2 className="h-serif modal-title">贴素材，一键出全套</h2></div>
          <button className="icon-btn" onClick={onClose}><Icon name="close" size={18} /></button>
        </div>
        <div className="modal-body">
          <div className="field">
            <label>学员 <span className="hint">选 2 名及以上按团课处理：为每人各建一条独立课次，学员版仅姓名不同</span></label>
            <div className="pick-row">
              {demoStudents.filter((s) => s.status === '在训').map((s) => (
                <button key={s.id} className={`pick-chip ${picked.includes(s.id) ? 'on' : ''}`} onClick={() => toggle(s.id)}>
                  <Avatar name={s.name} color={s.color} size={20} />{s.name}
                </button>
              ))}
            </div>
          </div>
          <div className="field two">
            <div><label>日期</label><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
            <div><label>主题</label><input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="例如：正手击球点找前方" /></div>
          </div>
          <div className="field">
            <label>原始素材（口述或粘贴）</label>
            <textarea rows={4} value={material} onChange={(e) => setMaterial(e.target.value)} placeholder="今天练了什么、学员的表现、你的判断…（演示版只会保存到课次状态里）" />
          </div>
        </div>
        <div className="modal-foot">
          <span className="field-hint inline">生成前会强制读取生效写作规则 R-001…，并检索相关卡片</span>
          <div className="modal-foot-btns">
            <button className="btn ghost" onClick={onClose}>取消</button>
            <button className="btn primary" disabled={!can} onClick={() => onCreate(picked, date, title.trim())}><Icon name="sparkles" size={15} />生成全套</button>
          </div>
        </div>
      </div>
    </div>
  )
}
