import { useSyncExternalStore } from 'react'
import { resolveMode, UI_THEME_CACHE_KEY, type UiMode, type UiSkin } from '@shared/uiTheme'

// 바깥 UI 화면 모드를 <html data-mode>에, 투명도 줄이기를 <html data-solid>에 반영한다 (색 값은 index.css 토큰).
// shared/uiTheme.ts DARK_COLORS_READY가 false면 무엇을 골라도 라이트로 칠한다(2026-12-04부터 true — 다크 칠함).
// 첫 페인트는 index.html 인라인 스크립트가 같은 캐시로 먼저 칠한다

const DARK_QUERY = '(prefers-color-scheme: dark)'
let current: { uiMode: UiMode; uiSkin: UiSkin } | null = null

const prefersDark = () => window.matchMedia(DARK_QUERY).matches

function paint() {
  paintSolid()
  if (!current) return
  const root = document.documentElement
  // 도트 게임 테마는 설정에서 뺐다(114절, 12-11 대표 지시) — 예전에 골랐거나 옛 PC가 보내도 기존 모양으로 칠한다
  delete root.dataset.skin
  const mode = resolveMode(current.uiMode, prefersDark())
  if (root.dataset.mode === mode) return
  root.dataset.mode = mode
  root.style.colorScheme = mode
}

export function applyUiTheme(next: { uiMode: UiMode; uiSkin: UiSkin }) {
  if (current?.uiMode === next.uiMode && current.uiSkin === next.uiSkin) return
  current = { uiMode: next.uiMode, uiSkin: next.uiSkin }
  paint()
  try {
    localStorage.setItem(UI_THEME_CACHE_KEY, JSON.stringify({ mode: next.uiMode, skin: next.uiSkin }))
  } catch {
    // 저장소를 못 쓰면 다음 첫 페인트만 기본값으로 시작한다
  }
}

/** 'system'일 때 기기의 라이트·다크 변경을 바로 따라간다 (main이 nativeTheme.themeSource를 uiMode에 맞춘다).
 *  기기의 투명도 줄이기·대비 높이기도 같이 따라간다. 한 번만 부른다 */
export function watchSystemMode() {
  const queries = [DARK_QUERY, ...SOLID_QUERIES].map((q) => window.matchMedia(q))
  for (const mq of queries) mq.addEventListener('change', paint)
  // 다른 창(앱 설정)에서 '투명도 줄이기'를 바꾸면 이 창(바탕화면 비서 펼침 창 등)도 바로 따라간다 — 같은 저장소라 storage 이벤트가 온다
  const onStorage = (e: StorageEvent) => {
    if (e.key !== REDUCE_TRANSPARENCY_KEY) return
    paintSolid()
    solidListeners.forEach((fn) => fn())
  }
  window.addEventListener('storage', onStorage)
  paintSolid()
  return () => {
    queries.forEach((mq) => mq.removeEventListener('change', paint))
    window.removeEventListener('storage', onStorage)
  }
}

// ── 투명도 줄이기 (114절, 12-11 대표 지시 "리퀴드 글래스·투명 블러를 없애고 평면 단색으로") ──
// 설정 '투명도 줄이기'를 켰거나 기기가 투명도 줄이기·대비 높이기면 <html data-solid> — index.css가 유리·흐림을 불투명 단색으로 칠하고
// 굴절 유리(lib/liquidGlass)도 끈다. 화면 겉모양이라 이 기기(PC·휴대폰 따로)에만 저장한다. 첫 페인트는 index.html 인라인 스크립트가 같은 키로
export const REDUCE_TRANSPARENCY_KEY = 'office.reduceTransparency'
const SOLID_QUERIES = ['(prefers-reduced-transparency: reduce)', '(prefers-contrast: more)']
const solidListeners = new Set<() => void>()

function readReduceTransparency(): boolean {
  try {
    return localStorage.getItem(REDUCE_TRANSPARENCY_KEY) === '1'
  } catch {
    return false
  }
}

function paintSolid() {
  const isSolid = readReduceTransparency() || SOLID_QUERIES.some((q) => window.matchMedia(q).matches)
  document.documentElement.toggleAttribute('data-solid', isSolid)
}

export function setReduceTransparency(isOn: boolean) {
  try {
    if (isOn) localStorage.setItem(REDUCE_TRANSPARENCY_KEY, '1')
    else localStorage.removeItem(REDUCE_TRANSPARENCY_KEY)
  } catch {
    // 저장소를 못 쓰면 이번 실행 동안만 — 아래에서 바로 칠한다
  }
  paintSolid()
  solidListeners.forEach((fn) => fn())
}

/** 설정 '투명도 줄이기' 스위치 값 (기기 설정으로 켜진 것은 포함하지 않는다) */
export function useReduceTransparency(): boolean {
  return useSyncExternalStore(
    (fn) => (solidListeners.add(fn), () => solidListeners.delete(fn)),
    readReduceTransparency,
  )
}
