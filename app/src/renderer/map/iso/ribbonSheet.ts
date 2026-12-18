// 리본 직원 PixelLab 시트 불러오기 — 새 사무실 0단계 시험 전용 (iso-preview.html?ribbon=1). 앱 본 화면은 이 파일을 쓰지 않는다 (2026-12-18)
// 그림 원본: docs/design-refresh/office-new/ribbon-pixellab/ (이디자, PixelLab) · 설계: docs/office-new/tech-design.md 2-4절
// 기존 선례(pixelLabSprite.ts)의 자르기 cutFrame과 같은 색 입히기 계산(원본 명암 비율 유지)을 쓰고, 새 설명서(actions·columns·anchor)를 읽는 변환 한 겹만 둔다.
// 그림을 코드로 그리지 않는다 — 시트 칸을 잘라 겹치고, 색만 바꾼다.
import { Cv } from './isoArt.ts'
import { cutFrame, RECOLOR_PICK } from './pixelLabSprite.ts'
import manifest from '../../../../../docs/design-refresh/office-new/ribbon-pixellab/manifest.json' with { type: 'json' }

export const RIBBON_DIRS = ['south-east', 'south-west', 'north-east', 'north-west'] as const
export type RibbonDir = (typeof RIBBON_DIRS)[number]
export const RIBBON_ACTIONS = ['idle', 'walk', 'sit', 'work', 'stand'] as const
export type RibbonAction = (typeof RIBBON_ACTIONS)[number]
export type RibbonPart = 'body' | 'bottoms' | 'shoes' | 'top' | 'hair' | 'head' | 'hat'

interface ActionMeta {
  rows: Record<RibbonDir, number>
  frameCount: number
  columns: number[]
  loop: boolean
}

/** 칸 크기 (72) — 설명서 값 */
export const RIBBON_CELL = manifest.canvas[0]
/** 발 기준점 (36,57) — 바닥 칸에 붙이는 점. 칸 중앙 (36,36)이 아니다 (설계 2-4 staffFoot) */
export const RIBBON_FOOT = { x: manifest.anchor[0], y: manifest.anchor[1] }
/** 겹치는 순서 (아래 → 위) */
export const RIBBON_ORDER = manifest.drawOrder as RibbonPart[]
/** 모자 = 설명서 parts.hat.replaces 자리(앞 리본 head)에 대신 그린다. 겹침 순서상 맨 위 칸이다 */
const HAT_SLOT = manifest.parts.hat.replaces as RibbonPart
const ACTIONS = manifest.actions as Record<RibbonAction, ActionMeta>
export const ribbonAction = (a: RibbonAction) => ACTIONS[a]
export const ribbonFrameCount = (a: RibbonAction) => ACTIONS[a].columns.length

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

// ── 색 입히기: 기존 앱 규칙(RECOLOR_PICK)은 그대로 두고 리본 시트에 맞춘 고르기만 따로 둔다 (기존 직원 그림이 바뀌지 않게) ──
// 시트 내용(12-18 실측): body = 피부·눈·홍조·입·속옷, hair = 갈색 머리 + 뒤쪽 리본, head = 앞쪽 파란 리본만, shoes = 흰 신발 + 회색 밑창
type Px = Uint8ClampedArray
type Rgb = readonly [number, number, number]
const lum = (p: Px, j: number) => 0.299 * p[j] + 0.587 * p[j + 1] + 0.114 * p[j + 2]
type Kind = 'skin' | 'hair' | 'cloth' | 'shoes'
const PICK: Record<Kind, (p: Px, j: number, main?: Rgb) => boolean> = {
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
const KIND_OF: Partial<Record<RibbonPart, Kind>> = { body: 'skin', hair: 'hair', hat: 'hair', top: 'cloth', bottoms: 'cloth', shoes: 'shoes' }

/** 시트의 주된 색 = 고를 픽셀 중 가장 많은 색. 신발은 짙은 무채색(외곽선·밑창)을 건너뛴다 — 안 그러면 밑창만 칠해진다 */
const mainMemo = new WeakMap<Cv, Partial<Record<Kind, Rgb>>>()
function mainOf(sheet: Cv, kind: Kind): Rgb {
  const memo = mainMemo.get(sheet) ?? {}
  if (!memo[kind]) {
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
    memo[kind] = best < 0 ? [128, 128, 128] : [best >> 16, (best >> 8) & 255, best & 255]
    mainMemo.set(sheet, memo)
  }
  return memo[kind]!
}

/** 기준 밝기(주된 색)보다 어두우면 고른 색을 그 비율만큼 어둡게, 밝으면 차이만큼 더한다 — 그늘·광택 유지 (pixelLabSprite.recolor와 같은 계산) */
function recolorRibbon(cv: Cv, sheet: Cv, kind: Kind, hex: string): Cv {
  const main = mainOf(sheet, kind)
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

const isCloth = (p: RibbonPart): p is ClothPart => p === 'top' || p === 'bottoms' || p === 'shoes'

/** 그 부위에 입힐 색 (없으면 원본 그대로) */
function colorOf(look: RibbonLook, part: RibbonPart): string | null {
  if (part === 'body') return look.skin
  if (part === 'hair' || part === 'hat') return look.hair
  return isCloth(part) ? look.cloth[part].color : null
}

/** 시트의 한 칸(행·열)을 부위 순서대로 겹친다. 시트 4방향이 모두 그려져 있어 좌우 반전은 쓰지 않는다 */
export function composeCell(sheets: Record<RibbonPart, Cv>, look: RibbonLook, row: number, col: number): Cv {
  const out = new Cv(RIBBON_CELL, RIBBON_CELL)
  for (const part of RIBBON_ORDER) {
    if (isCloth(part) && !look.cloth[part].on) continue
    const src = look.hat && part === HAT_SLOT ? 'hat' : part
    const sheet = sheets[src]
    let cell = cutFrame(sheet, row, col, false)
    const hex = colorOf(look, src)
    const kind = KIND_OF[src]
    if (hex && kind) cell = recolorRibbon(cell, sheet, kind, hex)
    out.blit(cell, 0, 0)
  }
  return out
}

/** 한 동작·방향의 n번째 장 = 설명서 columns의 n번째 열 (일어서기 = 앉기 행을 8→0) */
export const columnOf = (action: RibbonAction, n: number) => ACTIONS[action].columns[n % ACTIONS[action].columns.length]
export const composeRibbon = (sheets: Record<RibbonPart, Cv>, look: RibbonLook, action: RibbonAction, dir: RibbonDir, n: number) =>
  composeCell(sheets, look, ACTIONS[action].rows[dir], columnOf(action, n))

/**
 * 합성 결과 보관 — 생김새 × 시트 행(동작·방향) 한 줄(열 9칸)씩. 같은 행을 쓰는 동작(앉기·일어서기)은 한 줄을 같이 쓴다.
 * 필요할 때 만들고 오래 안 쓴 줄부터 버린다(설계 2-4, 상한 15MB). bytes()로 지금 쓰는 양을 잰다
 */
export class RibbonCache {
  private strips = new Map<string, Cv[]>()
  constructor(
    private sheets: Record<RibbonPart, Cv>,
    readonly limitBytes = 15 * 1024 * 1024,
  ) {}

  frame(look: RibbonLook, action: RibbonAction, dir: RibbonDir, n: number): Cv {
    const row = ACTIONS[action].rows[dir]
    const key = `${lookKey(look)}|${row}`
    let strip = this.strips.get(key)
    if (strip) this.strips.delete(key) // 맨 뒤로 (최근 사용)
    else strip = Array.from({ length: manifest.spritesheet.columns }, (_, col) => composeCell(this.sheets, look, row, col))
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

// ── 브라우저 전용: 시트 png → Cv ──
const urls = import.meta.glob<string>('../../../../../docs/design-refresh/office-new/ribbon-pixellab/*.png', { eager: true, query: '?url', import: 'default' })

export async function loadRibbonSheets(): Promise<Record<RibbonPart, Cv>> {
  const parts = manifest.parts as Record<RibbonPart, { file: string }>
  const entries = await Promise.all(
    [...RIBBON_ORDER, 'hat' as const].map(async (part) => {
      const url = Object.entries(urls).find(([path]) => path.endsWith(`/${parts[part].file}`))?.[1]
      if (!url) throw new Error(`리본 시트 없음: ${parts[part].file}`)
      return [part, await imageToCv(url)] as const
    }),
  )
  return Object.fromEntries(entries) as Record<RibbonPart, Cv>
}

async function imageToCv(url: string): Promise<Cv> {
  const img = new Image()
  img.src = url
  await img.decode()
  const c = document.createElement('canvas')
  c.width = img.naturalWidth
  c.height = img.naturalHeight
  const ctx = c.getContext('2d')!
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(img, 0, 0)
  const cv = new Cv(c.width, c.height)
  cv.px.set(ctx.getImageData(0, 0, c.width, c.height).data)
  return cv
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
