// 리본 직원 색 입히기 — 새 사무실 시험 전용. ribbonSheet.ts(불러오기·합성)와 슬림 시트 변환 스크립트가 같이 쓴다 (2026-12-18)
// 기존 앱 규칙(pixelLabSprite RECOLOR_PICK)은 그대로 두고 리본 시트에 맞춘 고르기만 따로 둔다 (기존 직원 그림이 바뀌지 않게)
// 시트 내용(12-18 실측): body = 피부·눈·홍조·입·속옷, hair = 갈색 머리 + 뒤쪽 리본, head = 앞쪽 파란 리본만, shoes = 흰 신발 + 회색 밑창
import { Cv } from './isoArt.ts'
import { RECOLOR_PICK } from './pixelLabSprite.ts'

export type RibbonPart = 'body' | 'bottoms' | 'shoes' | 'top' | 'hair' | 'head' | 'hat'
type Px = Uint8ClampedArray
export type Rgb = readonly [number, number, number]
const lum = (p: Px, j: number) => 0.299 * p[j] + 0.587 * p[j + 1] + 0.114 * p[j + 2]
export type RecolorKind = 'skin' | 'hair' | 'cloth' | 'shoes'
const PICK: Record<RecolorKind, (p: Px, j: number, main?: Rgb) => boolean> = {
  /** 살구빛만 — 홍조(밝고 초록·파랑이 비슷)·입(초록이 아주 낮음)은 남긴다 */
  skin: (p, j) => {
    if (!RECOLOR_PICK.skin(p, j)) return false
    const [r, g, b] = [p[j], p[j + 1], p[j + 2]]
    const blush = g - b < 0.1 * r && g < 0.6 * r && lum(p, j) >= 120
    return !blush && g >= 0.36 * r
  },
  /** 머리카락만 — 파란 리본(파랑이 빨강보다 뚜렷이 큼)은 남긴다 */
  hair: (p, j) => RECOLOR_PICK.hair(p, j) && !(p[j + 2] > p[j] + 16),
  cloth: (p, j, main) => RECOLOR_PICK.cloth(p, j, main),
  shoes: (p, j, main) => RECOLOR_PICK.cloth(p, j, main),
}
/** 어느 부위를 어떤 규칙으로 — head(앞 리본)는 색을 바꾸지 않는다. hat 시트에는 모자 옆·뒤로 보이는 머리카락이 함께 그려져 있어 머리 규칙(파란 모자는 남김)을 쓴다 */
export const KIND_OF: Partial<Record<RibbonPart, RecolorKind>> = { body: 'skin', hair: 'hair', hat: 'hair', top: 'cloth', bottoms: 'cloth', shoes: 'shoes' }

/**
 * 시트의 주된 색 = 고를 픽셀 중 가장 많은 색. 신발은 짙은 무채색(외곽선·밑창)을 건너뛴다 — 안 그러면 밑창만 칠해진다.
 * 반드시 원본 전체 시트(21행)로 잰다: 슬림 시트(동작별 쪽 파일)로 재면 값이 달라질 수 있어, 변환 스크립트가 원본에서 재서 슬림 설명서 main에 적어 둔다
 */
export function mainColorOf(sheet: Cv, kind: RecolorKind): Rgb {
  const count = new Map<number, number>()
  const p = sheet.px
  for (let j = 0; j < p.length; j += 4) {
    if (!p[j + 3] || !PICK[kind](p, j)) continue
    if (kind === 'shoes' && lum(p, j) < 80 && Math.max(p[j], p[j + 1], p[j + 2]) - Math.min(p[j], p[j + 1], p[j + 2]) < 24) continue
    const key = (p[j] << 16) | (p[j + 1] << 8) | p[j + 2]
    count.set(key, (count.get(key) ?? 0) + 1)
  }
  let best = -1
  let most = 0
  for (const [k, n] of count) if (n > most) [best, most] = [k, n]
  return best < 0 ? [128, 128, 128] : [best >> 16, (best >> 8) & 255, best & 255]
}

/** 기준 밝기(주된 색)보다 어두우면 고른 색을 그 비율만큼 어둡게, 밝으면 차이만큼 더한다 — 그늘·광택 유지 (pixelLabSprite.recolor와 같은 계산) */
export function recolorRibbon(cv: Cv, main: Rgb, kind: RecolorKind, hex: string): Cv {
  const ref = 0.299 * main[0] + 0.587 * main[1] + 0.114 * main[2]
  const t = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  const out = new Cv(cv.w, cv.h)
  out.px.set(cv.px)
  const p = out.px
  for (let j = 0; j < p.length; j += 4) {
    if (!p[j + 3] || !PICK[kind](cv.px, j, kind === 'cloth' || kind === 'shoes' ? main : undefined)) continue
    const l = lum(cv.px, j)
    for (let c = 0; c < 3; c++) p[j + c] = l <= ref ? (t[c] * l) / ref : t[c] + (l - ref) * 0.8
  }
  return out
}
