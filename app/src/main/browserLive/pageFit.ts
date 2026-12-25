import { DEVICE_SIZE, type BrowserDevice, type PaneSize } from '../../shared/browserView.ts'

// 보는 칸 크기 + 고른 화면 크기·배율 → 페이지를 그릴 크기와 중계 그림 크기

/** 페이지가 이보다 좁게 그려지면 휴대폰 모양으로 바뀌는 사이트가 많아, 좁은 칸에서는 줄여서 보여 준다 */
const MIN_PAGE_WIDTH = 960
/** 휴대폰에는 이 배율까지만 또렷하게 (데이터 아끼기) */
const PHONE_MAX_SCALE = 2
/** 크롬을 켤 때 정한 그림 배율 (chrome.ts --force-device-scale-factor) */
const BASE_DENSITY = 2

export interface PageLook {
  /** null이면 보는 곳에 맞춘다: PC는 데스크톱, 직접 조작하는 휴대폰은 그 휴대폰 너비 */
  device: BrowserDevice | null
  zoom: number
}

export interface PageFit {
  metrics: { width: number; height: number; deviceScaleFactor: number; mobile: false }
  castWidth: number
  castHeight: number
}

/** 태블릿·모바일처럼 크기가 정해진 화면인지 — 그러면 칸 모양과 상관없이 그 크기로 그린다 */
export const fixedSize = (device: BrowserDevice | null) => (device && device !== 'desktop' ? DEVICE_SIZE[device] : null)

/** 화면을 크게 볼수록 페이지는 좁게 배치된다 (보통 브라우저와 같다). 그리는 점 수는 그대로라 무거워지지 않는다 */
export function pageMetrics(base: { width: number; height: number }, zoom: number): PageFit['metrics'] {
  return { width: Math.round(base.width / zoom), height: Math.round(base.height / zoom), deviceScaleFactor: zoom === 1 ? 0 : BASE_DENSITY * zoom, mobile: false }
}

/** isTouching: 휴대폰에서 직접 조작 중 — 글자가 읽히게 휴대폰 너비로. 보기만 할 때는 직원이 보던 넓은 모양 그대로 */
export function pageFit({ width, height, scale }: PaneSize, look: PageLook, isPhone: boolean, isTouching: boolean): PageFit {
  const fixed = fixedSize(look.device)
  const baseWidth = Math.round(isPhone && isTouching && !look.device ? width : Math.max(width, MIN_PAGE_WIDTH))
  const base = fixed ?? { width: baseWidth, height: Math.round((height * baseWidth) / width) }
  /** 칸에 맞춰 줄거나 커지는 정도 */
  const shown = Math.min(width / base.width, height / base.height)
  const density = isPhone ? shown * Math.min(scale, PHONE_MAX_SCALE) : fixed ? shown * scale : scale
  return { metrics: pageMetrics(base, look.zoom), castWidth: Math.round(base.width * density), castHeight: Math.round(base.height * density) }
}
