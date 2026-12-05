// 바깥 UI(창·메뉴·카드)의 화면 모드. 사무실 그림(Settings.theme·dayNight)과는 따로다.
// 색 값은 renderer/index.css의 [data-mode] 토큰이 기준

export type UiMode = 'system' | 'light' | 'dark'
export type ResolvedMode = 'light' | 'dark'

export const DEFAULT_UI_MODE: UiMode = 'system'
export const UI_MODES: UiMode[] = ['system', 'light', 'dark']

/**
 * 다크 색 준비 스위치 — 2026-12-04 다크 시안(이디자) 대표 승인으로 true.
 * false로 돌리면 무엇을 골라도 실제로 칠하는 모드(html data-mode·colorScheme·창 바탕·nativeTheme)는 라이트(저장된 uiMode는 그대로).
 * index.html·remote.html 첫 페인트 스크립트의 `var DARK_READY = true`도 같이 바꾼다 (scripts/uiTheme.test.mts가 맞는지 본다)
 */
export const DARK_COLORS_READY: boolean = true

/** 실제로 칠할 모드 — 'system'이면 기기 설정, 다크 색이 아직 없으면 늘 라이트 */
export const resolveMode = (mode: UiMode, prefersDark: boolean): ResolvedMode => {
  if (!DARK_COLORS_READY) return 'light'
  return mode === 'system' ? (prefersDark ? 'dark' : 'light') : mode
}

/** 메인 nativeTheme.themeSource에 넣을 값 — 다크 색이 아직 없으면 늘 라이트 */
export const effectiveMode = (mode: UiMode): UiMode => (DARK_COLORS_READY ? mode : 'light')

/** 저장값·캐시에서 읽은 값을 알 수 있는 값으로 (모르면 기본값). 옛 색 테마(uiTheme) 값은 읽지 않고 버린다 */
export function sanitizeUi(raw: { uiMode?: unknown } | null | undefined): { uiMode: UiMode } {
  return { uiMode: UI_MODES.includes(raw?.uiMode as UiMode) ? (raw!.uiMode as UiMode) : DEFAULT_UI_MODE }
}

/** 첫 페인트 전에 index.html 인라인 스크립트가 읽는 캐시 키 — 값: { mode } */
export const UI_THEME_CACHE_KEY = 'office.uiTheme'

/** 맥 신호등 자리 — 창 맨 위 44px 줄(App.tsx, 12-06 2단계 나안 두 줄 머리)의 세로 가운데에 오게 (단추 지름 약 14) */
export const MAC_TRAFFIC_LIGHTS = { x: 16, y: 15 }

/** 창 배경색(첫 페인트 전 깜빡임 방지·윈도우 제목 표시줄) — index.css 토큰의 --page·--text와 같은 값.
 *  다크는 시안(dark-tokens.md) 바탕 #111216·글자 #F2F3F7 */
export const WINDOW_BG: Record<ResolvedMode, { background: string; symbol: string }> = {
  light: { background: '#F2F2F7', symbol: '#1C1C1E' },
  dark: { background: '#111216', symbol: '#F2F3F7' },
}
