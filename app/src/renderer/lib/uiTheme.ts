import { resolveMode, UI_THEME_CACHE_KEY, type UiMode } from '@shared/uiTheme'

// 바깥 UI 화면 모드를 <html data-mode>에 반영한다 (색 값은 index.css 토큰).
// shared/uiTheme.ts DARK_COLORS_READY가 false면 무엇을 골라도 라이트로 칠한다(2026-12-04부터 true — 다크 칠함).
// 첫 페인트는 index.html 인라인 스크립트가 같은 캐시로 먼저 칠한다

const DARK_QUERY = '(prefers-color-scheme: dark)'
let current: UiMode | null = null

const prefersDark = () => window.matchMedia(DARK_QUERY).matches

function paint() {
  if (!current) return
  const root = document.documentElement
  const mode = resolveMode(current, prefersDark())
  if (root.dataset.mode === mode) return
  root.dataset.mode = mode
  root.style.colorScheme = mode
}

export function applyUiTheme(next: { uiMode: UiMode }) {
  if (current === next.uiMode) return
  current = next.uiMode
  paint()
  try {
    localStorage.setItem(UI_THEME_CACHE_KEY, JSON.stringify({ mode: next.uiMode }))
  } catch {
    // 저장소를 못 쓰면 다음 첫 페인트만 기본값으로 시작한다
  }
}

/** 'system'일 때 기기의 라이트·다크 변경을 바로 따라간다 (main이 nativeTheme.themeSource를 uiMode에 맞춘다). 한 번만 부른다 */
export function watchSystemMode() {
  const mq = window.matchMedia(DARK_QUERY)
  mq.addEventListener('change', paint)
  return () => mq.removeEventListener('change', paint)
}
