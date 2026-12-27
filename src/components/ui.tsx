import React from 'react'

export function Icon({ name, size = 18, className = '' }: { name: string; size?: number; className?: string }) {
  const common = {
    width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
    strokeWidth: 1.7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, className,
  }
  switch (name) {
    case 'home':
      return <svg {...common}><path d="M3.5 10.5 12 4l8.5 6.5" /><path d="M5.5 9.5V19a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V9.5" /><path d="M10 20v-5h4v5" /></svg>
    case 'lessons':
      return <svg {...common}><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M8.5 9h7M8.5 13h7M8.5 17h4" /></svg>
    case 'users':
      return <svg {...common}><circle cx="9" cy="8.5" r="3.2" /><path d="M3.5 19c.6-3 2.8-4.6 5.5-4.6s4.9 1.6 5.5 4.6" /><path d="M16 5.6a3 3 0 0 1 0 5.8M17.2 14.6c1.7.5 2.8 1.9 3.3 4.4" /></svg>
    case 'library':
      return <svg {...common}><path d="M4 7.5 12 4l8 3.5-8 3.5-8-3.5Z" /><path d="M4 12l8 3.5 8-3.5" /><path d="M4 16.5 12 20l8-3.5" /></svg>
    case 'review':
      return <svg {...common}><rect x="4" y="4" width="16" height="16" rx="4" /><path d="m8.5 12.2 2.4 2.4 4.6-5" /></svg>
    case 'pen':
      return <svg {...common}><path d="M4 20h4L19 9a2.2 2.2 0 0 0-3.1-3.1L5 17v3Z" /><path d="m14.5 7.5 2.6 2.6" /></svg>
    case 'settings':
      return <svg {...common}><circle cx="12" cy="12" r="3" /><path d="M12 3v2.2M12 18.8V21M4.6 7.2l1.9 1.1M17.5 15.7l1.9 1.1M4.6 16.8l1.9-1.1M17.5 8.3l1.9-1.1M3 12h2.2M18.8 12H21" /></svg>
    case 'search':
      return <svg {...common}><circle cx="11" cy="11" r="6.2" /><path d="m16 16 4.2 4.2" /></svg>
    case 'plus':
      return <svg {...common}><path d="M12 5v14M5 12h14" /></svg>
    case 'arrow-left':
      return <svg {...common}><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
    case 'arrow-right':
      return <svg {...common}><path d="M5 12h14M13 6l6 6-6 6" /></svg>
    case 'chevron-right':
      return <svg {...common}><path d="m9 5 7 7-7 7" /></svg>
    case 'sparkles':
      return <svg {...common}><path d="M12 3.5 13.6 8l4.4 1.6-4.4 1.6L12 15.7l-1.6-4.5L6 9.6 10.4 8 12 3.5Z" /><path d="M18.5 15.5 19.3 17.7 21.5 18.5l-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z" /></svg>
    case 'file':
      return <svg {...common}><path d="M7 3.5h7l4 4V19a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19V5A1.5 1.5 0 0 1 7.5 3.5Z" /><path d="M14 3.5V8h4" /></svg>
    case 'folder':
      return <svg {...common}><path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.2h7a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2V7.5Z" /></svg>
    case 'clock':
      return <svg {...common}><circle cx="12" cy="12" r="8.2" /><path d="M12 7.5V12l3 1.8" /></svg>
    case 'send':
      return <svg {...common}><path d="M4.5 12 20 5l-4.2 14.5-4.3-6-7-1.5Z" /><path d="m11.5 13.5 3.8-3.8" /></svg>
    case 'close':
      return <svg {...common}><path d="M6 6l12 12M18 6 6 18" /></svg>
    case 'check':
      return <svg {...common}><path d="m5 12.5 4.5 4.5L19 7" /></svg>
    case 'refresh':
      return <svg {...common}><path d="M20 11a8 8 0 0 0-14.5-4.3L4 8.5" /><path d="M4 4.5v4h4" /><path d="M4 13a8 8 0 0 0 14.5 4.3L20 15.5" /><path d="M20 19.5v-4h-4" /></svg>
    case 'ball':
      return <svg {...common}><circle cx="12" cy="12" r="8.5" /><path d="M4.2 9.6c4.6.9 8.1 4.4 9 9M19.8 9.6c-4.6.9-8.1 4.4-9 9" /></svg>
    case 'grid':
      return <svg {...common}><rect x="4" y="4" width="6.5" height="6.5" rx="1.8" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8" /></svg>
    case 'book':
      return <svg {...common}><path d="M5 5.5A2.5 2.5 0 0 1 7.5 3H19v15.5H7.5A2.5 2.5 0 0 0 5 21V5.5Z" /><path d="M5 18.5A2.5 2.5 0 0 1 7.5 16H19" /></svg>
    case 'video':
      return <svg {...common}><rect x="3" y="5" width="18" height="14" rx="3" /><path d="m10.3 9.2 4.7 2.8-4.7 2.8V9.2Z" /></svg>
    case 'target':
      return <svg {...common}><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3.6" /><circle cx="12" cy="12" r="0.6" fill="currentColor" /></svg>
    default:
      return <svg {...common}><circle cx="12" cy="12" r="8" /></svg>
  }
}

export function Avatar({ name, color = '#2E6B4F', size = 28 }: { name: string; color?: string; size?: number }) {
  const ch = name.trim().slice(0, 1)
  return (
    <span className="avatar" style={{ width: size, height: size, background: color, fontSize: size * 0.44 }}>
      {ch}
    </span>
  )
}

export function StatusPill({ status }: { status: string }) {
  const cls =
    status === '已验证' ? 'ok' :
    status === '待验证' ? 'warn' :
    status === '待整理' ? 'neutral' :
    status === '已落盘' ? 'ok' :
    status === '待确认' ? 'warn' :
    status === '停课' ? 'neutral' :
    status === '在训' ? 'ok' : 'neutral'
  return <span className={`pill pill-${cls}`}>{status}</span>
}

export function Tag({ text }: { text: string }) {
  return <span className="tag">{text}</span>
}

export function SourceTag({ kind }: { kind: string }) {
  const tone =
    kind.includes('教练观察') ? 'obs' :
    kind.includes('教练判断') ? 'judge' :
    kind.includes('AI') ? 'ai' :
    kind.includes('决策') ? 'decide' :
    kind.includes('争议') ? 'dispute' : 'obs'
  return <span className={`src-tag src-${tone}`}>{kind}</span>
}

export function CourtArt({ tone = 0, label }: { tone?: number; label?: string }) {
  const palettes = [
    ['#2E6B4F', '#4F8F6B', '#D6F26B'],
    ['#B96A3E', '#D08A5B', '#F3D9A4'],
    ['#395C7A', '#5B82A3', '#CFE3F0'],
    ['#5F5178', '#8673A6', '#E6DBF4'],
  ]
  const [c1, c2, c3] = palettes[tone % palettes.length]
  return (
    <div className="court-art" style={{ background: `linear-gradient(135deg, ${c1}, ${c2})` }}>
      <svg viewBox="0 0 240 96" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <g stroke="rgba(255,255,255,.55)" strokeWidth="1.4" fill="none">
          <rect x="42" y="12" width="156" height="72" rx="2" />
          <path d="M42 48h156M64 12v72M176 12v72M64 30h112M64 66h112M120 30v36" />
        </g>
        <circle cx="205" cy="18" r="5" fill={c3} opacity="0.9" />
        <path d="M40 86c22-8 42-12 62-12" stroke={c3} strokeWidth="2.4" fill="none" strokeLinecap="round" opacity="0.7" />
      </svg>
      {label ? <span className="court-label">{label}</span> : null}
    </div>
  )
}

export function ToastStack({ toasts }: { toasts: { id: number; text: string }[] }) {
  return (
    <div className="toasts">
      {toasts.map((t) => (
        <div className="toast" key={t.id}>
          <span className="toast-check"><Icon name="check" size={14} /></span>
          {t.text}
        </div>
      ))}
    </div>
  )
}
