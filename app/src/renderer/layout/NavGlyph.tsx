// 폰 아래 탭 아이콘 (시안 kit.js NAV_IC: 24칸·선 1.8). 고른 탭은 꽉 찬 모양이라 색이 아닌 모양으로도 구분된다
export type NavGlyphName = 'home' | 'chat' | 'board' | 'inbox' | 'memo' | 'office' | 'more'

const OUTLINE: Record<NavGlyphName, React.ReactNode> = {
  home: <path d="M3.5 10.6 12 3.6l8.5 7V20.5h-5.6v-6.2H9.1v6.2H3.5z" />,
  chat: <path d="M12 4c4.7 0 8.5 3.1 8.5 7s-3.8 7-8.5 7c-1 0-2-.1-2.9-.4L4.6 19.6l1.6-3.8C4.5 14.5 3.5 12.8 3.5 11c0-3.9 3.8-7 8.5-7z" />,
  board: (
    <>
      <rect x="3.5" y="3.5" width="6.5" height="6.5" rx="2" />
      <rect x="14" y="3.5" width="6.5" height="6.5" rx="2" />
      <rect x="3.5" y="14" width="6.5" height="6.5" rx="2" />
      <rect x="14" y="14" width="6.5" height="6.5" rx="2" />
    </>
  ),
  inbox: (
    <>
      <path d="M3.5 13.5 6 5.5h12l2.5 8v5.5a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1z" />
      <path d="M3.5 13.5h5l1 2.5h5l1-2.5h5" />
    </>
  ),
  memo: (
    <>
      <path d="M13 20.5H6.5a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2V13z" />
      <path d="M19.5 13H15a2 2 0 0 0-2 2v5.5M8.5 8h7M8.5 11.5h4" />
    </>
  ),
  office: (
    <>
      <path d="M4.5 20.5V5a1.5 1.5 0 0 1 1.5-1.5h7A1.5 1.5 0 0 1 14.5 5v15.5M14.5 9.5H18a1.5 1.5 0 0 1 1.5 1.5v9.5M3 20.5h18" />
      <path d="M8 7.5h3M8 11h3M8 14.5h3" />
    </>
  ),
  more: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="8" cy="12" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="16" cy="12" r="1.2" fill="currentColor" stroke="none" />
    </>
  ),
}

const FILLED: Record<NavGlyphName, React.ReactNode> = {
  home: <path fill="currentColor" d="M3.5 10.6 12 3.6l8.5 7V20.5h-5.6v-6.2H9.1v6.2H3.5z" />,
  chat: <path fill="currentColor" d="M12 4c4.7 0 8.5 3.1 8.5 7s-3.8 7-8.5 7c-1 0-2-.1-2.9-.4L4.6 19.6l1.6-3.8C4.5 14.5 3.5 12.8 3.5 11c0-3.9 3.8-7 8.5-7z" />,
  board: (
    <g fill="currentColor" stroke="none">
      <rect x="2.6" y="2.6" width="8.3" height="8.3" rx="2.6" />
      <rect x="13.1" y="2.6" width="8.3" height="8.3" rx="2.6" />
      <rect x="2.6" y="13.1" width="8.3" height="8.3" rx="2.6" />
      <rect x="13.1" y="13.1" width="8.3" height="8.3" rx="2.6" />
    </g>
  ),
  inbox: (
    <>
      <path fill="currentColor" d="M3.5 13.5 6 5.5h12l2.5 8v5.5a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1z" />
      <path style={{ stroke: 'var(--surface)' }} d="M5.5 13.5h3l1 2.5h5l1-2.5h3" />
    </>
  ),
  memo: (
    <>
      <path fill="currentColor" d="M13 20.5H6.5a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2V13z" />
      <path style={{ stroke: 'var(--surface)' }} d="M19 13.4h-3.8a1.8 1.8 0 0 0-1.8 1.8V20M8.5 8h7M8.5 11.5h4" />
    </>
  ),
  office: (
    <>
      <path fill="currentColor" d="M4.5 20.5V5a1.5 1.5 0 0 1 1.5-1.5h7A1.5 1.5 0 0 1 14.5 5v4.5H18a1.5 1.5 0 0 1 1.5 1.5v9.5zM3 20.5h18" />
      <path style={{ stroke: 'var(--surface)' }} d="M8 7.5h3M8 11h3M8 14.5h3" />
    </>
  ),
  more: (
    <>
      <circle fill="currentColor" cx="12" cy="12" r="8.5" />
      <circle cx="8" cy="12" r="1.2" style={{ fill: 'var(--surface)' }} stroke="none" />
      <circle cx="12" cy="12" r="1.2" style={{ fill: 'var(--surface)' }} stroke="none" />
      <circle cx="16" cy="12" r="1.2" style={{ fill: 'var(--surface)' }} stroke="none" />
    </>
  ),
}

export function NavGlyph({ name, isFilled = false, size = 24 }: { name: NavGlyphName; isFilled?: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
      {isFilled ? FILLED[name] : OUTLINE[name]}
    </svg>
  )
}
