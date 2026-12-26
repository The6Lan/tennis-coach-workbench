import React, { useState } from 'react'
import { Avatar, Icon, StatusPill } from './ui'
import { cardById, categories, coachName, studentById, writingRules } from '../data/demo'
import type { KnowledgeCard, Lesson } from '../data/demo'

interface Props {
  cards: KnowledgeCard[]
  lessons: Lesson[]
  pending: number
  onNew: () => void
  onGo: (p: any) => void
  onOpenLesson: (id: string) => void
}

export default function HomeV2({ cards, lessons, pending, onNew, onGo, onOpenLesson }: Props) {
  const [todos, setTodos] = useState([
    { id: 1, text: '复核 3 张「待验证」卡片', meta: '复核窗口', done: false },
    { id: 2, text: '确认「反手引拍时机」学员版落盘', meta: '小林 · 12-24', done: false },
    { id: 3, text: '给阿哲写下一份教案：发球节奏衔接', meta: '课前 · 12-27', done: false },
  ])
  const active = 5
  const locked = lessons.filter((l) => l.status === '已落盘').length
  const verified = cards.filter((c) => c.status === '已验证').length
  const recent = [...lessons].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 5)
  const byCat = categories.map((c) => ({ name: c, n: cards.filter((k) => k.category === c).length }))
  const maxCat = Math.max(...byCat.map((x) => x.n))
  const done = todos.filter((t) => t.done).length
  const pct = Math.round((done / todos.length) * 100)

  return (
    <div className="page hv-page fade-in">
      <div className="hv-head">
        <div>
          <div className="hv-date">2026 年 12 月 26 日 · 周六</div>
          <h1 className="hv-greet">下午好，{coachName}</h1>
        </div>
        <div className="hv-head-right">
          <span className="hv-head-chip"><span className="live-dot dark" />本地库已连接</span>
        </div>
      </div>

      <section className="hero-card">
        <div className="hero-top">
          <span className="hero-ic"><Icon name="sparkles" size={17} /></span>
          <textarea
            rows={1}
            placeholder="今天想做点什么？比如：把 12-24 小林那节课整理成教练版和学员版"
            onFocus={(e) => e.currentTarget.blur()}
            readOnly
          />
        </div>
        <div className="hero-foot">
          <div className="hero-chips">
            <button className="hero-chip" onClick={onNew}><Icon name="plus" size={13} />新建课次</button>
            <button className="hero-chip" onClick={() => onGo('review')}><Icon name="review" size={13} />复核 {pending} 张卡片</button>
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
          <div className="metric-l">已落盘课次</div>
        </div>
        <div className="metric">
          <div className="metric-n">{cards.length}</div>
          <div className="metric-l">知识卡片 · 已验证 {verified}</div>
        </div>
        <button className="metric metric-btn" onClick={() => onGo('review')}>
          <div className="metric-n">{pending}<span className="metric-arrow"><Icon name="arrow-right" size={15} /></span></div>
          <div className="metric-l">待复核 · 待验证 / 待整理</div>
        </button>
      </section>

      <div className="home-cols">
        <section className="panel lessons-panel">
          <div className="panel-head">
            <h2>最近课次</h2>
            <button className="link-btn" onClick={() => onGo('lessons')}>全部课次 <Icon name="arrow-right" size={12} /></button>
          </div>
          <div className="htable">
            <div className="htable-head">
              <span>课次</span><span>学员</span><span>形式</span><span>产物</span><span>状态</span>
            </div>
            {recent.map((l) => {
              const st = studentById(l.studentId)
              return (
                <button className="htable-row" key={l.id} onClick={() => onOpenLesson(l.id)}>
                  <span className="ht-cell ht-title">
                    <b>{l.title}</b>
                    <em>{l.date} · {l.duration} 分钟</em>
                  </span>
                  <span className="ht-cell ht-student"><Avatar name={st.name} color={st.color} size={20} /><span>{st.name}</span></span>
                  <span className="ht-cell"><span className="fmt-badge">{l.format}</span></span>
                  <span className="ht-cell ht-files">{l.files.length} 文件 · {l.cardIds.length} 卡</span>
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
            {todos.map((t) => (
              <button
                key={t.id}
                className={`plan-item ${t.done ? 'done' : ''}`}
                onClick={() => setTodos((ts) => ts.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)))}
              >
                <span className="todo-check"><Icon name="check" size={11} /></span>
                <span className="plan-item-text">{t.text}</span>
                <span className="plan-item-meta">{t.meta}</span>
              </button>
            ))}
          </div>
          <button className="plan-add" onClick={() => onGo('lessons')}>＋ 从课次里挑一件来做</button>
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
            <span className="panel-sub">生效 {writingRules.filter((r) => r.status === '生效').length} · 候选 {writingRules.filter((r) => r.status === '候选').length}</span>
          </div>
          <div className="rule-list light">
            {writingRules.slice(0, 3).map((r) => (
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
