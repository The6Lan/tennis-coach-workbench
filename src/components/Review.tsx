import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Icon, StatusPill, Tag } from './ui'
import type { CardStatus, KnowledgeCard } from '../data/demo'

interface Props {
  cards: KnowledgeCard[]
  pendingIds: string[]
  onChange: (id: string, status: CardStatus, basis: string) => void
  toast: (text: string) => void
  standalone?: boolean
  onExit?: () => void
  initialId?: string
}

type Decision = 'ok' | 'na'

const RECOMMENDED_BASIS = '阿哲试了两节课，抛球落点明显稳定；学员能自己复述这个要点'

export default function Review({ cards, pendingIds, onChange, toast, standalone = false, onExit, initialId }: Props) {
  const [sessionIds] = useState<string[]>(pendingIds)
  const [queue, setQueue] = useState<string[]>(() =>
    initialId && pendingIds.includes(initialId) ? [initialId, ...pendingIds.filter((x) => x !== initialId)] : pendingIds)
  const [basis, setBasis] = useState('')
  const [decisions, setDecisions] = useState<Record<string, Decision>>({})
  const [nudge, setNudge] = useState(false)
  const inputRef = useRef<HTMLTextAreaElement | null>(null)

  const currentId = queue[0]
  const current = useMemo(() => cards.find((c) => c.id === currentId), [cards, currentId])
  const total = sessionIds.length
  const solved = total - queue.length

  useEffect(() => { setBasis(''); inputRef.current?.focus() }, [currentId])

  const jumpTo = (id: string) => {
    if (decisions[id]) return
    setQueue((q) => (q.includes(id) ? [id, ...q.filter((x) => x !== id)] : q))
  }

  const fillRecommended = () => {
    setBasis(RECOMMENDED_BASIS)
    inputRef.current?.focus()
  }

  const confirm = () => {
    if (!current) return
    if (!basis.trim()) {
      setNudge(true)
      window.setTimeout(() => setNudge(false), 600)
      inputRef.current?.focus()
      return
    }
    onChange(current.id, '已验证', basis.trim())
    setDecisions((d) => ({ ...d, [current.id]: 'ok' }))
    setQueue((q) => q.slice(1))
    toast('已确认有效：判断依据、修订记录、更新日期、索引已同步')
  }

  const later = () => {
    if (queue.length <= 1) {
      toast('只剩这一张了，先写一句依据或标记不适用')
      return
    }
    setQueue((q) => [...q.slice(1), q[0]])
  }

  const notApplicable = () => {
    if (!current) return
    onChange(current.id, '暂不适用', basis.trim())
    setDecisions((d) => ({ ...d, [current.id]: 'na' }))
    setQueue((q) => q.slice(1))
    toast('已标记「暂不适用」，卡片保留并写入修订记录')
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'TEXTAREA' || tag === 'INPUT') return
      if (e.key === '1') confirm()
      if (e.key === '2') later()
      if (e.key === '3') notApplicable()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const okCount = Object.values(decisions).filter((v) => v === 'ok').length
  const naCount = Object.values(decisions).filter((v) => v === 'na').length

  const body = (
    <div className={`review-page ${standalone ? 'standalone' : ''}`}>
      {standalone ? (
        <div className="dragbar">
          <span className="drag-dot" />待复核 · 独立窗口
        </div>
      ) : null}
      <div className="review-head">
        <div>
          <button className="btn ghost review-back" onClick={() => onExit?.()}>
            <Icon name="arrow-left" size={14} />{standalone ? '返回工作台' : '返回知识库'}
          </button>
          <span className="eyebrow">复核窗口</span>
          <h1 className="h-serif">把「待验证」一张张过一遍</h1>
          <p className="sub">只列 <strong>待验证 / 待整理</strong> 的卡片；确认有效前，先写一句依据。处理完的状态与索引会立刻同步。</p>
        </div>
        <div className="review-count">
          <div className="big-num">{queue.length}</div>
          <div className="small muted">待处理 / 共 {total} 张</div>
        </div>
      </div>

      <div className="review-progress">
        <div className="dots">
          {sessionIds.map((id, i) => {
            const d = decisions[id]
            const c = cards.find((x) => x.id === id)
            return (
              <button
                key={id}
                type="button"
                className={`prog-dot ${d === 'ok' ? 'ok' : d === 'na' ? 'na' : ''} ${id === currentId ? 'now' : ''}`}
                disabled={!!d}
                title={`第 ${i + 1} 张：${c?.title ?? id}${d ? '（已处理）' : ' · 点击跳转'}`}
                aria-label={`第 ${i + 1} 张：${c?.title ?? id}`}
                onClick={() => jumpTo(id)}
              />
            )
          })}
        </div>
        <span className="muted small">已处理 {solved} / {total}</span>
      </div>
      <div className="review-jump-hint">点击上面任意一段进度条，可直接跳到那张卡片；已处理的段灰显不可点。</div>

      {current ? (
        <div className="review-layout">
          <article className={`review-card ${nudge ? 'shake' : ''}`}>
            <div className="rc-top">
              <div className="rc-top-left">
                <span className="chip-soft">{current.category}</span>
                <StatusPill status={current.status} />
              </div>
              <span className="muted small mono">#{current.id.toUpperCase()} · 更新于 {current.updated}</span>
            </div>
            <h2 className="rc-title">{current.title}</h2>
            <div className="rc-question"><span className="rc-k">核心问题</span>{current.question}</div>
            <div className="tags rc-tags">{current.tags.map((t) => <Tag key={t} text={t} />)}</div>

            <div className="rc-body">
              <div className="rc-field">
                <span className="rc-k">内容说明</span>
                <p>{current.desc}</p>
              </div>
              {current.method ? (
                <div className="rc-field">
                  <span className="rc-k">教学方法</span>
                  <p>{current.method}</p>
                </div>
              ) : null}
              {current.condition ? (
                <div className="rc-field">
                  <span className="rc-k">适用条件</span>
                  <p>{current.condition}</p>
                </div>
              ) : null}
              {current.basis ? (
                <div className="rc-field">
                  <span className="rc-k">判断依据</span>
                  <p>{current.basis}</p>
                </div>
              ) : null}
              <div className="rc-field-row">
                <div><span className="rc-k">出现记录</span><p className="small">{current.occurrences.join(' ／ ')}</p></div>
                <div><span className="rc-k">实际效果</span><p className="small">{current.effect ?? '待反馈'}</p></div>
              </div>
              {current.revised ? (
                <div className="rc-field">
                  <span className="rc-k">修订记录</span>
                  <p className="small">{current.revised}</p>
                </div>
              ) : null}
            </div>

            <div className="rc-basis">
              <label htmlFor="basis">
                确认依据 <span className="req">确认有效时必填一句</span>
                <button type="button" className="basis-fill" onClick={fillRecommended} title="按 Tab 键也可填入">
                  <span className="kbd">Tab</span> 填入推荐那句话
                </button>
              </label>
              <textarea
                id="basis"
                ref={inputRef}
                rows={2}
                value={basis}
                placeholder="例：阿哲试了两节课，抛球落点明显稳定；或「学员能自己复述这个要点」（按 Tab 一键填入）"
                onChange={(e) => setBasis(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Tab' && !e.shiftKey) {
                    e.preventDefault()
                    if (!basis.trim()) fillRecommended()
                    return
                  }
                  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); confirm() }
                }}
              />
              <div className="basis-hint">
                <Icon name="check" size={13} />
                会写入：<span>判断依据</span>（含日期与你的原话）· <span>修订记录</span> · <span>更新日期</span> · <span>索引</span>
              </div>
            </div>

            <div className="rc-actions">
              <button className={`btn primary ${!basis.trim() ? 'is-soft' : ''}`} onClick={confirm}>
                <Icon name="check" size={15} />确认有效<span className="kbd">1</span>
              </button>
              <button className="btn ghost" onClick={later}>
                还不确定<span className="kbd">2</span>
              </button>
              <button className="btn ghost danger" onClick={notApplicable}>
                不适用<span className="kbd">3</span>
              </button>
            </div>
          </article>

          <aside className="review-aside">
            <div className="aside-card">
              <div className="aside-title">这一步会发生什么</div>
              <ul className="aside-list">
                <li><b>确认有效</b><span>状态改「已验证」；写入判断依据、修订记录、更新日期，并重跑索引同步。</span></li>
                <li><b>还不确定</b><span>留在待验证，排到队尾，下次再看。</span></li>
                <li><b>不适用</b><span>状态改「暂不适用」，卡片保留不删，写修订记录。</span></li>
              </ul>
            </div>
            <div className="aside-card soft">
              <div className="aside-title">为什么必须写一句依据</div>
              <p className="small">只有你明确说「试过有效 / 确认有效」的卡片才能升级；AI 不能自己升级。写一句依据，是给未来的自己留证据。</p>
            </div>
          </aside>
        </div>
      ) : (
        <div className="review-done">
          <span className="done-ic"><Icon name="check" size={26} /></span>
          <h2 className="h-serif">这一轮复核完了</h2>
          <p className="sub">共处理 {total} 张：确认有效 {okCount} 张 · 不适用 {naCount} 张 · 其余留在待验证。</p>
          <div className="done-summary">
            <span><Icon name="check" size={13} /> 已验证卡已写入依据与修订记录</span>
            <span><Icon name="library" size={13} /> 索引已同步</span>
          </div>
          <button className="btn primary" onClick={() => (standalone ? window.close() : onExit?.())}>
            {standalone ? '关闭复核窗口' : '回到工作台'}
          </button>
        </div>
      )}
    </div>
  )

  return body
}
