// 리본 직원 시트 합성 — 새 사무실 시험 전용 (iso-preview.html?ribbon=1 · ?perf=1). 앱 본 화면은 이 파일을 쓰지 않는다 (2026-12-18)
// 그림: 슬림 시트 ribbon-slim/<부위>-<동작>.png (원본 docs/design-refresh/office-new/ribbon-pixellab/에서 scripts/office-new/slim-ribbon.mts로 변환)
//  - 안 쓰는 행(0·5~8)을 빼고 동작별 쪽 파일로 나눠, 필요한 부위 × 동작만 불러온다(ribbonLoad.ts). 칸 72·발 기준점 (36,57)은 원본과 같다
//  - 색 입히기 기준 색은 원본 전체 시트에서 잰 값(설명서 main)을 쓴다 — 변환 전과 픽셀 단위로 같다(scripts/ribbonSlim.test.mts)
// 설계: docs/office-new/tech-design.md 2-4절. 그림을 코드로 그리지 않는다 — 시트 칸을 잘라 겹치고, 색만 바꾼다.
// 브라우저 전용 불러오기(png → Cv)는 ribbonLoad.ts — 이 파일은 node 시험에서도 읽힌다
import { Cv } from './isoArt.ts'
import { cutFrame } from './pixelLabSprite.ts'
import { KIND_OF, recolorRibbon, type RibbonPart, type Rgb } from './ribbonRecolor.ts'
import manifest from './ribbon-slim/manifest.json' with { type: 'json' }

export type { RibbonPart } from './ribbonRecolor.ts'
export const RIBBON_DIRS = ['south-east', 'south-west', 'north-east', 'north-west'] as const
export type RibbonDir = (typeof RIBBON_DIRS)[number]
export const RIBBON_ACTIONS = ['idle', 'walk', 'sit', 'work', 'stand'] as const
export type RibbonAction = (typeof RIBBON_ACTIONS)[number]
/** 쪽 파일 = 동작 (stand는 sit 쪽 파일을 거꾸로 쓴다) */
export const RIBBON_SHEETS = ['idle', 'walk', 'sit', 'work'] as const
export type RibbonSheetName = (typeof RIBBON_SHEETS)[number]
export const RIBBON_PARTS = Object.keys(manifest.parts) as RibbonPart[]

interface SheetMeta {
  srcRows: Record<RibbonDir, number>
  srcColumns: number[]
  size: [number, number]
}
interface ActionMeta {
  sheet: RibbonSheetName
  /** n번째 장 = 쪽 파일의 이 열 */
  columns: number[]
  loop: boolean
}
const SHEETS = manifest.sheets as unknown as Record<RibbonSheetName, SheetMeta>
const ACTIONS = manifest.actions as Record<RibbonAction, ActionMeta>
const PARTS = manifest.parts as Record<RibbonPart, { files: Record<RibbonSheetName, string>; main: number[] | null }>
const SLIM_DIRS = manifest.dirs as RibbonDir[]

/** 칸 크기 (72) — 설명서 값 */
export const RIBBON_CELL = manifest.canvas[0]
/** 발 기준점 (36,57) — 바닥 칸에 붙이는 점. 칸 중앙 (36,36)이 아니다 (설계 2-4 staffFoot) */
export const RIBBON_FOOT = { x: manifest.anchor[0], y: manifest.anchor[1] }
/** 겹치는 순서 (아래 → 위) */
export const RIBBON_ORDER = manifest.drawOrder as RibbonPart[]
/** 모자 = 설명서 hatReplaces 자리(앞 리본 head)에 대신 그린다. 겹침 순서상 맨 위 칸이다 */
const HAT_SLOT = manifest.hatReplaces as RibbonPart
export const ribbonAction = (a: RibbonAction) => ACTIONS[a]
export const ribbonFrameCount = (a: RibbonAction) => ACTIONS[a].columns.length
export const ribbonSheetOf = (a: RibbonAction): RibbonSheetName => ACTIONS[a].sheet
/** 쪽 파일 이름 (불러오기용) */
export const ribbonFileOf = (part: RibbonPart, sheet: RibbonSheetName) => PARTS[part].files[sheet]
/** 쪽 파일 해독 크기 (가로×세로×4) */
export const ribbonSheetBytes = (sheet: RibbonSheetName) => SHEETS[sheet].size[0] * SHEETS[sheet].size[1] * 4

/** 한 동작·방향의 n번째 장이 원본 시트(21행×9열)의 어느 칸인지 — 장마다 발 기준점 표(style.footMeasured)는 원본 행·열로 찾는다 */
export function ribbonSrcCell(action: RibbonAction, dir: RibbonDir, n: number): { row: number; col: number } {
  const a = ACTIONS[action]
  const s = SHEETS[a.sheet]
  return { row: s.srcRows[dir], col: s.srcColumns[a.columns[n % a.columns.length]] }
}

/** 바꿀 수 있는 부위 — 옷 3종은 입기/벗기와 색, 머리카락·피부는 색, 모자는 쓰기/벗기(쓰면 앞 리본 대신) */
export type ClothPart = 'top' | 'bottoms' | 'shoes'
export interface RibbonLook {
  hair: string | null
  skin: string | null
  cloth: Record<ClothPart, { on: boolean; color: string | null }>
  hat: boolean
}
export const DEFAULT_LOOK: RibbonLook = {
  hair: null,
  skin: null,
  cloth: { top: { on: true, color: null }, bottoms: { on: true, color: null }, shoes: { on: true, color: null } },
  hat: false,
}
export const lookKey = (l: RibbonLook) =>
  [l.hair ?? '-', l.skin ?? '-', ...(['top', 'bottoms', 'shoes'] as const).map((p) => (l.cloth[p].on ? (l.cloth[p].color ?? 'o') : 'x')), l.hat ? 'h' : '-'].join('.')

const isCloth = (p: RibbonPart): p is ClothPart => p === 'top' || p === 'bottoms' || p === 'shoes'

/** 그 부위에 입힐 색 (없으면 원본 그대로) */
function colorOf(look: RibbonLook, part: RibbonPart): string | null {
  if (part === 'body') return look.skin
  if (part === 'hair' || part === 'hat') return look.hair
  return isCloth(part) ? look.cloth[part].color : null
}

/** 그 생김새가 실제로 그리는 부위 (벗은 옷 빼고, 모자를 쓰면 앞 리본 대신 모자) — 불러올 쪽 파일 고르기에도 쓴다 */
export function ribbonPartsOf(look: RibbonLook): RibbonPart[] {
  return RIBBON_ORDER.filter((p) => !(isCloth(p) && !look.cloth[p].on)).map((p) => (look.hat && p === HAT_SLOT ? 'hat' : p))
}

/** 불러온 쪽 파일 — 부위 → 동작 → 그림. 필요한 것만 들어 있다 */
export type RibbonSheets = Partial<Record<RibbonPart, Partial<Record<RibbonSheetName, Cv>>>>

/** 쪽 파일 한 칸(방향 행·열)을 부위 순서대로 겹친다. 시트 4방향이 모두 그려져 있어 좌우 반전은 쓰지 않는다 */
export function composeCell(sheets: RibbonSheets, look: RibbonLook, sheet: RibbonSheetName, dir: RibbonDir, col: number): Cv {
  const out = new Cv(RIBBON_CELL, RIBBON_CELL)
  const row = SLIM_DIRS.indexOf(dir)
  for (const src of ribbonPartsOf(look)) {
    const cv = sheets[src]?.[sheet]
    if (!cv) throw new Error(`리본 쪽 파일 안 불러옴: ${src}-${sheet}`)
    let cell = cutFrame(cv, row, col, false)
    const hex = colorOf(look, src)
    const kind = KIND_OF[src]
    const main = PARTS[src].main
    if (hex && kind && main) cell = recolorRibbon(cell, main as unknown as Rgb, kind, hex)
    out.blit(cell, 0, 0)
  }
  return out
}

/** 한 동작·방향의 n번째 장 = 쪽 파일의 열 (일어서기 = 앉기 쪽 파일을 8→0) */
export const columnOf = (action: RibbonAction, n: number) => ACTIONS[action].columns[n % ACTIONS[action].columns.length]
export const composeRibbon = (sheets: RibbonSheets, look: RibbonLook, action: RibbonAction, dir: RibbonDir, n: number) =>
  composeCell(sheets, look, ACTIONS[action].sheet, dir, columnOf(action, n))

/**
 * 합성 결과 보관 — 생김새 × 쪽 파일(동작) × 방향 한 줄씩. 같은 쪽 파일을 쓰는 동작(앉기·일어서기)은 한 줄을 같이 쓴다.
 * 필요할 때 만들고 오래 안 쓴 줄부터 버린다(설계 2-4, 상한 15MB). bytes()로 지금 쓰는 양을 잰다
 */
export class RibbonCache {
  private strips = new Map<string, Cv[]>()
  private sheets: RibbonSheets
  readonly limitBytes: number
  // 매개변수 속성 축약을 쓰지 않는다 — node 시험(타입 지우기만 함)이 이 파일을 바로 읽는다
  constructor(sheets: RibbonSheets, limitBytes = 15 * 1024 * 1024) {
    this.sheets = sheets
    this.limitBytes = limitBytes
  }

  frame(look: RibbonLook, action: RibbonAction, dir: RibbonDir, n: number): Cv {
    const sheet = ACTIONS[action].sheet
    const key = `${lookKey(look)}|${sheet}|${dir}`
    let strip = this.strips.get(key)
    if (strip) this.strips.delete(key) // 맨 뒤로 (최근 사용)
    else strip = SHEETS[sheet].srcColumns.map((_, col) => composeCell(this.sheets, look, sheet, dir, col))
    this.strips.set(key, strip)
    while (this.bytes() > this.limitBytes && this.strips.size > 1) this.strips.delete(this.strips.keys().next().value!)
    return strip[columnOf(action, n)]
  }

  bytes() {
    let b = 0
    for (const s of this.strips.values()) for (const c of s) b += c.px.byteLength
    return b
  }

  get count() {
    return this.strips.size
  }
}

/** Cv → 캔버스 (화면에 올릴 때) */
export function cvToCanvas(cv: Cv): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = cv.w
  c.height = cv.h
  const ctx = c.getContext('2d')!
  const img = ctx.createImageData(cv.w, cv.h)
  img.data.set(cv.px)
  ctx.putImageData(img, 0, 0)
  return c
}
