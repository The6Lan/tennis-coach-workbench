import React, { useState } from 'react'
import { Avatar, Icon, StatusPill } from './ui'
import { categories } from '../data/demo'
import type { KnowledgeCard, Lesson } from '../data/demo'
import { getDataset, getRules, getStudents, studentById } from '../data/store'

interface Props {
  cards: KnowledgeCard[]
  lessons: Lesson[]
  pending: number
  onNew: () => void
  onGo: (p: any) => void
  onOpenLesson: (id: string) => void
}

const REQUIRED: { kind: string; label: string }[] = [
  { kind: '素材', label: '原始素材' },
  { kind: '教练版', label: '教练版' },
  { kind: '底稿', label: '学员版 json' },
  { kind: '学员版', label: '学员版 docx' },
]

function missingOf(l: Lesson) {
  return REQUIRED.filter((r) => !l.files.some((f) => f.kind === r.kind && f.ok)).map((r) => r.label)
}

function shortDate(date: string) {
  const [, m, d] = date.split('-')
  return m && d ? `${m}-${d}` : date
}

export default function HomeV2({ cards, lessons, pending, onNew, onGo, onOpenLesson }: Props) {
  const dataset = getDataset()
  const rules = getRules()
  const students = getStudents()
  const [doneMap, setDoneMap] = useState<Record<string, boolean>>({})

  const active = students.filter((s) => s.status === '在训').length
  const locked = lessons.filter((l) => l.status === '已落盘').length
  const verified = cards.filter((c) => c.status === '已验证').length
  const recent = [...lessons].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 5)
  const byCat = categories.map((c) => ({ name: c, n: cards.filter((k) => k.category === c).length }))
  const maxCat = Math.max(1, ...byCat.map((x) => x.n))

  const latest = recent[0]
  const incomplete = [...lessons].sort((a, b) => (a.date < b.date ? 1 : -1)).find((l) => missingOf(l).length > 0)
  const todos: { id: string; text: string; meta: string }[] = []
  if (pending > 0) todos.push({ id: 'review', text: `复核 ${pending} 张待复核卡片`, meta: '知识库 · 复核面板' })
  if (incomplete) {
    const st = studentById(incomplete.studentId)
    todos.push({
      id: `fill-${incomplete.id}`,
      text: `补齐 ${st?.name ?? ''} ${shortDate(incomplete.date)}「${incomplete.title}」缺的 ${missingOf(incomplete).join('、')}`,
      meta: '教案 · 缺件',
    })
  }
  if (latest) {
    const st = studentById(latest.studentId)
    todos.push({ id: `recent-${latest.id}`, text: `回顾最近一节课：${st?.name ?? ''} ${shortDate(latest.date)}「${latest.title}」`, meta: '教案 · 已落盘' })
  }
  const done = todos.filter((t) => doneMap[t.id]).length
  const pct = todos.length ? Math.round((done / todos.length) * 100) : 0

  const now = new Date()
  const week = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][now.getDay()]
  const dateLabel = `${now.getFullYear()} 年 ${now.getMonth() + 1} 月 ${now.getDate()} 日 · ${week}`
  const h = now.getHours()
  const greet = h < 6 ? '夜深了' : h < 12 ? '上午好' : h < 14 ? '中午好' : h < 18 ? '下午好' : '晚上好'

  return (
    <div className="page hv-page fade-in">
      <div className="hv-head">
        <div>
          <div className="hv-date">{dateLabel}</div>
          <h1 className="hv-greet">{greet}，{dataset.coachName}</h1>
        </div>
        <div className="hv-head-right">
          <span className="hv-head-chip">
            <span className={`live-dot dark ${dataset.source === 'vault' ? '' : 'off'}`} />
            {dataset.source === 'vault' ? '本地库已连接 · 只读' : '演示数据（未接入库）'}
          </span>
        </div>
      </div>

      <section className="hero-card">
        <div className="hero-top">
          <span className="hero-ic"><Icon name="sparkles" size={17} /></span>
          <textarea
            rows={1}
            placeholder="今天想做点什么？比如：把最近一节课整理成教练版和学员版"
            onFocus={(e) => e.currentTarget.blur()}
            readOnly
          />
        </div>
        <div className="hero-foot">
          <div className="hero-chips">
            <button className="hero-chip" onClick={onNew}><Icon name="plus" size={13} />新建教案</button>
            <button className="hero-chip" onClick={() => onGo('library')}><Icon name="review" size={13} />复核 {pending} 张卡片</button>
            <button className="hero-chip" onClick={() => onGo('capture')}><Icon name="pen" size={13} />记一条知识</button>
          </div>
          <button className="hero-send" onClick={onNew}>开始整理 <Icon name="arrow-right" size={14} /></button>
        </div>
      </section>

      <section className="metric-bar">
        <div className="metric">
          <div className="metric-n">{active}</div>
          <div className="metric-l">在训学员</div>
        </div>
        <div className="metric">
          <div className="metric-n">{locked}<span className="metric-sub"> / {lessons.length}</span></div>
          <div className="metric-l">已落盘教案</div>
        </div>
        <div className="metric">
          <div className="metric-n">{cards.length}</div>
          <div className="metric-l">知识卡片 · 已验证 {verified}</div>
        </div>
        <button className="metric metric-btn" onClick={() => onGo('library')}>
          <div className="metric-n">{pending}<span className="metric-arrow"><Icon name="arrow-right" size={15} /></span></div>
          <div className="metric-l">待复核 · 待验证 / 待整理</div>
        </button>
      </section>

      <div className="home-cols">
        <section className="panel lessons-panel">
          <div className="panel-head">
            <h2>最近教案</h2>
            <button className="link-btn" onClick={() => onGo('lessons')}>全部教案 <Icon name="arrow-right" size={12} /></button>
          </div>
          <div className="htable">
            <div className="htable-head">
              <span>教案</span><span>学员</span><span>形式</span><span>产物</span><span>状态</span>
            </div>
            {recent.length === 0 ? <div className="empty-soft">库里还没有教案记录。</div> : null}
            {recent.map((l) => {
              const st = studentById(l.studentId)
              if (!st) return null
              return (
                <button className="htable-row" key={l.id} onClick={() => onOpenLesson(l.id)}>
                  <span className="ht-cell ht-title">
                    <b>{l.title}</b>
                    <em>{l.date} · {l.duration} 分钟</em>
                  </span>
                  <span className="ht-cell ht-student"><Avatar name={st.name} color={st.color} size={20} /><span>{st.name}</span></span>
                  <span className="ht-cell"><span className="fmt-badge">{l.format}</span></span>
                  <span className="ht-cell ht-files">{l.files.filter((f) => f.ok).length} 文件 · {l.cardIds.length} 卡</span>
                  <span className="ht-cell"><StatusPill status={l.status} /></span>
                </button>
              )
            })}
          </div>
        </section>

        <section className="panel plan-panel">
          <div className="panel-head">
            <h2>今天的重点</h2>
            <span className="panel-sub">{done} / {todos.length}</span>
          </div>
          <div className="ring-wrap">
            <div className="ring" style={{ background: `conic-gradient(#1D1D1B ${pct}%, #ECECE8 0)` }}>
              <div className="ring-in"><b>{done}/{todos.length}</b></div>
            </div>
            <p className="ring-text">给今天留一个重点：<br />复核、落盘、写下一份教案。</p>
          </div>
          <div className="plan-list">
            {todos.length === 0 ? <div className="empty-soft">今天没有待办：没有待复核卡片，也没有缺件教案。</div> : null}
            {todos.map((t) => (
              <button
                key={t.id}
                className={`plan-item ${doneMap[t.id] ? 'done' : ''}`}
                onClick={() => setDoneMap((m) => ({ ...m, [t.id]: !m[t.id] }))}
              >
                <span className="todo-check"><Icon name="check" size={11} /></span>
                <span className="plan-item-text">{t.text}</span>
                <span className="plan-item-meta">{t.meta}</span>
              </button>
            ))}
          </div>
          <button className="plan-add" onClick={() => onGo('lessons')}>＋ 从教案里挑一件来做</button>
        </section>
      </div>

      <div className="home-cols second">
        <section className="panel">
          <div className="panel-head">
            <h2>知识库分布</h2>
            <span className="panel-sub">{cards.length} 张 · 五类归档</span>
          </div>
          <div className="bars light">
            {byCat.map((b) => (
              <div className="bar-row" key={b.name}>
                <span className="bar-name">{b.name}</span>
                <span className="bar-track"><span className="bar-fill" style={{ width: `${Math.round((b.n / maxCat) * 100)}%` }} /></span>
                <span className="bar-n">{b.n}</span>
              </div>
            ))}
          </div>
        </section>
        <section className="panel">
          <div className="panel-head">
            <h2>写作规则</h2>
            <span className="panel-sub">生效 {rules.filter((r) => r.status === '生效').length} · 候选 {rules.filter((r) => r.status === '候选').length}</span>
          </div>
          <div className="rule-list light">
            {rules.length === 0 ? <div className="empty-soft">还没有写入写作规则。在 Obsidian 的 教练规则/写作规则.md 里按 R-### 格式添加。</div> : null}
            {rules.slice(0, 3).map((r) => (
              <div className="rule-row" key={r.id}>
                <span className="rule-id">{r.id}</span>
                <span className="rule-text">{r.text}</span>
              </div>
            ))}
          </div>
          <div className="rule-foot">生成前全部生效规则强制注入；候选不执行。</div>
        </section>
      </div>
    </div>
  )
}
