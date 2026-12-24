// 하보식 직원 스프라이트 시트 — png 칸 자르기 · 지정색 → 직원 팔레트 · 부위 레이어 겹치기. 사무실 장면·UI 아바타·발표장이 쓴다 (8단계 머리, 2026-12-07)
// 규격: docs/design-refresh/v5-sd/sheet/habbo-sheet.md · 적용 계획: docs/design-refresh/v5-sd/apply-plan.md
// 칸 32×48, 발 앵커 (16,44). 행 0 = SE · 1 = NE. SW·NW는 SE·NE를 좌우 반전하고 오른쪽으로 1칸 옮긴다(반전 앵커 x15 → x16).
// 계산은 DOM 없이 Cv로 하고(단위 시험), png를 Cv로 읽는 loadSheetLayer만 브라우저 전용이다.
import { decodeLook, HAIR_COLORS, PANTS, SKINS, TOP_COLORS, type Look } from '../../../shared/look.ts'
import { Cv, type PersonDir } from './isoArt.ts'
import type { FigurePose } from './personArt.ts'

export const CELL_W = 32
export const CELL_H = 48
export const ANCHOR = { x: 16, y: 44 } as const

/** 시트 열 순서 (apply-plan.md "이디자에게" 4번) — 모든 레이어 시트가 같은 열을 쓴다 */
export const SHEET_POSES = [
  'stand', 'walk1', 'walk2', 'walk3', 'walk4', 'type1', 'type2',
  'carry', 'carryWalk1', 'carryWalk2', 'carryWalk3', 'carryWalk4', 'handOver', 'peek',
  'highFive1', 'highFive2', 'clap1', 'clap2',
  'cup', 'cupWalk1', 'cupWalk2', 'cupWalk3', 'cupWalk4', 'cupPut', 'wave1', 'wave2',
] as const
export type SheetPose = (typeof SHEET_POSES)[number]
export type SheetDir = 'SE' | 'NE' | 'SW' | 'NW'

const ROW: Record<SheetDir, number> = { SE: 0, NE: 1, SW: 0, NW: 1 }
const isFlipped = (dir: SheetDir) => dir === 'SW' || dir === 'NW'

/** 겹치는 순서: 몸 → 윗옷 → 머리 → 얼굴 → 장식. 등 뒤로 가는 머리는 몸이 없는 칸에만 그려 머리 파일에 같이 있다 */
export const LAYER_ORDER = ['body', 'top', 'hair', 'face', 'head'] as const
export type LayerKind = (typeof LAYER_ORDER)[number]

/** 이 생김새에 필요한 레이어 파일 (겹치는 순서대로). 얼굴·장식 0 = 없음이라 파일도 없다 */
export function layerFiles(look: Look): { kind: LayerKind; file: string }[] {
  const files: Record<LayerKind, string | null> = {
    body: 'habbo-sheet.png',
    top: `habbo-top-${look.top}.png`,
    hair: `habbo-hair-${look.hairStyle}.png`,
    face: look.face > 0 ? `habbo-face-${look.face}.png` : null,
    head: look.head > 0 ? `habbo-head-${look.head}.png` : null,
  }
  return LAYER_ORDER.flatMap((kind) => (files[kind] ? [{ kind, file: files[kind] }] : []))
}

/**
 * 시트에서 한 칸을 잘라 32×48 Cv로. SW·NW는 좌우 반전 후 오른쪽 1칸 이동 — 앵커가 다시 (16,44)에 온다.
 * (반전하면 원래 맨 왼쪽 열 x0은 칸 밖으로 밀려나므로 그림은 x1~31 안에 둔다)
 * 시트에 이 열이 아직 없으면(그림 덜 옴) null
 */
export function cutCell(sheet: Cv, pose: SheetPose, dir: SheetDir): Cv | null {
  const col = SHEET_POSES.indexOf(pose)
  const row = ROW[dir]
  if ((col + 1) * CELL_W > sheet.w || (row + 1) * CELL_H > sheet.h) return null
  const out = new Cv(CELL_W, CELL_H)
  const flip = isFlipped(dir)
  for (let y = 0; y < CELL_H; y++)
    for (let x = 0; x < CELL_W; x++) {
      const i = (row * CELL_H + y) * sheet.w + col * CELL_W + x
      if (!sheet.has(i)) continue
      const dx = flip ? CELL_W - x : x
      if (dx < CELL_W) out.write(y * CELL_W + dx, sheet.read(i))
    }
  return out
}

// ── 지정색 → 직원 팔레트 (apply-plan.md "이디자에게" 1번) ──
/** 부위 × 밝음·기본·그림자. 이 12색만 바뀌고 나머지(외곽선·눈·신발·소품)는 그대로 */
export const KEY_COLORS = {
  hair: ['#ffff80', '#ffff00', '#c0c000'],
  skin: ['#ff8080', '#ff0000', '#c00000'],
  top: ['#80ff80', '#00ff00', '#00c000'],
  pants: ['#8080ff', '#0000ff', '#0000c0'],
} as const

// 톤 계산은 personArt.ts colors()와 같은 비율 (그늘 = 남보라 쪽으로 섞기)
const SH = '#4a4f80'
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const mixRgb = (a: string, b: string, t: number) => {
  const x = rgb(a)
  const y = rgb(b)
  return x.map((v, i) => Math.round(v + (y[i] - v) * t))
}
const lite = (c: string, t: number) => mixRgb(c, '#ffffff', t)
const shade = (c: string, t: number) => mixRgb(c, SH, t)

/** 지정색(0xRRGGBB) → 바꿀 색 [r,g,b] */
export function paletteOf(look: Look): Map<number, number[]> {
  const [hair, hairLt] = HAIR_COLORS[look.hairColor]
  const skin = SKINS[look.skin]
  const [top, topSh] = TOP_COLORS[look.topColor]
  const pants = PANTS[look.pants]
  const tones: Record<keyof typeof KEY_COLORS, number[][]> = {
    hair: [rgb(hairLt), rgb(hair), shade(hair, 0.38)],
    skin: [lite(skin, 0.4), rgb(skin), shade(skin, 0.26)],
    top: [lite(top, 0.28), rgb(top), rgb(topSh)],
    pants: [lite(pants, 0.16), rgb(pants), shade(pants, 0.38)],
  }
  const map = new Map<number, number[]>()
  for (const part of Object.keys(KEY_COLORS) as (keyof typeof KEY_COLORS)[])
    KEY_COLORS[part].forEach((key, i) => map.set(parseInt(key.slice(1), 16), tones[part][i]))
  return map
}

/** 지정색 픽셀만 팔레트 색으로 바꾼 새 Cv (알파는 그대로) */
export function recolor(cv: Cv, palette: Map<number, number[]>): Cv {
  const out = new Cv(cv.w, cv.h)
  out.px.set(cv.px)
  const p = out.px
  for (let j = 0; j < p.length; j += 4) {
    if (p[j + 3] === 0) continue
    const to = palette.get((p[j] << 16) | (p[j + 1] << 8) | p[j + 2])
    if (to) [p[j], p[j + 1], p[j + 2]] = to
  }
  return out
}

/** 머리를 덮는 장식: 2 모자 · 3 비니 · 5 베레모 (1 헤드셋 · 4 머리핀은 그냥 겹침) */
export const COVERING_HEADS: readonly number[] = [2, 3, 5]

/**
 * 덮는 모자 밖으로 삐져나온 머리 칸을 지운다 (habbo-sheet.md "모자가 머리를 덮는 규칙", gen4.mjs protrude()와 같은 판정).
 * 모자 맨 아래 줄 − 1보다 위에서, 그 줄의 모자 좌우 끝 밖이거나 그 열의 모자 꼭대기보다 위인 머리 칸
 */
export function hideUnderHat(hair: Cv, hat: Cv): Cv {
  const out = new Cv(hair.w, hair.h)
  out.px.set(hair.px)
  const at = (x: number, y: number) => y * hat.w + x
  let bottom = 0
  for (let y = 0; y < hat.h; y++) for (let x = 0; x < hat.w; x++) if (hat.has(at(x, y))) bottom = y
  for (let y = 0; y < bottom - 1; y++) {
    let l = Infinity
    let r = -1
    for (let x = 0; x < hat.w; x++) if (hat.has(at(x, y))) [l, r] = [Math.min(l, x), x]
    for (let x = 0; x < hair.w; x++) {
      const i = at(x, y)
      if (!hair.has(i) || hat.has(i)) continue
      let top = Infinity
      for (let yy = 0; yy < hat.h; yy++) if (hat.has(at(x, yy))) { top = yy; break }
      if (x < l || x > r || y < top) out.px.fill(0, i * 4, i * 4 + 4)
    }
  }
  return out
}

/** 레이어 시트(layerFiles 순서대로, 없는 파일 = null)에서 한 칸을 잘라 겹치고 색을 바꾼다. 몸 칸이 없으면 null */
export function composeCell(layers: readonly (Cv | null)[], pose: SheetPose, dir: SheetDir, look: Look): Cv | null {
  const cells = layers.map((sheet) => (sheet ? cutCell(sheet, pose, dir) : null))
  if (!cells[0]) return null
  // 몸·윗옷·머리는 늘 있어 머리는 2번, 장식은 있으면 맨 끝
  const HAIR = LAYER_ORDER.indexOf('hair')
  const hat = COVERING_HEADS.includes(look.head) ? cells[cells.length - 1] : null
  if (hat && cells[HAIR]) cells[HAIR] = hideUnderHat(cells[HAIR], hat)
  const out = new Cv(CELL_W, CELL_H)
  for (const cell of cells) if (cell) out.blit(cell, 0, 0)
  return recolor(out, paletteOf(look))
}

/** 텍스처 캐시 키 — avatar 번호 대신 보이는 값만 넣어 같은 모습인 직원끼리 공유한다. 쓰는 조합만 그때그때 만든다 */
export function sheetKey(pose: SheetPose, dir: SheetDir, avatar: number) {
  const k = decodeLook(avatar)
  return `hb-${pose}-${dir}-${k.hairStyle}.${k.hairColor}.${k.skin}.${k.top}.${k.topColor}.${k.pants}.${k.face}.${k.head}`
}

// ── 장면 자세 → 시트 칸 ──
/** 장면 방향(front ↙ · frontRight ↘ · back ↖ · backRight ↗) → 시트 방향 */
export const SHEET_DIR_OF: Record<PersonDir, SheetDir> = { front: 'SW', frontRight: 'SE', back: 'NW', backRight: 'NE' }

/**
 * 장면 자세(personArt FigurePose, 걷기 2장 체계) → 시트 칸. 걷기류는 4장(step 0~3), 타자는 2장(typeFrame 0~1)을 번갈아.
 * 앉기는 타자 1번 칸(시트에 따로 없음)
 */
export function sheetPoseOf(pose: FigurePose, step: number, typeFrame: number): SheetPose {
  const n = (step % 4) + 1
  if (pose === 'walk1' || pose === 'walk2') return `walk${n}` as SheetPose
  if (pose === 'carryWalk1' || pose === 'carryWalk2') return `carryWalk${n}` as SheetPose
  if (pose === 'cupWalk1' || pose === 'cupWalk2') return `cupWalk${n}` as SheetPose
  if (pose === 'type') return typeFrame % 2 ? 'type2' : 'type1'
  if (pose === 'sit') return 'type1'
  return pose
}

/** 내용이 있는 맨 윗줄 (빈 칸이면 h) — 이름표·말풍선을 머리 위에 붙일 때 쓴다 */
export function contentTop(cv: Cv) {
  for (let y = 0; y < cv.h; y++) for (let x = 0; x < cv.w; x++) if (cv.has(y * cv.w + x)) return y
  return cv.h
}

/** UI 아바타 흉상: 내용 맨 윗줄부터 rows줄, 좌우는 내용 폭만 (서기 칸 기준) */
export function bustOf(cell: Cv, rows: number) {
  const top = contentTop(cell)
  let l = cell.w
  let r = -1
  for (let y = top; y < Math.min(cell.h, top + rows); y++) for (let x = 0; x < cell.w; x++) if (cell.has(y * cell.w + x)) [l, r] = [Math.min(l, x), Math.max(r, x)]
  const out = new Cv(Math.max(1, r - l + 1), Math.min(rows, cell.h - top))
  for (let y = 0; y < out.h; y++) for (let x = 0; x < out.w; x++) {
    const i = (top + y) * cell.w + l + x
    if (cell.has(i)) out.write(y * out.w + x, cell.read(i))
  }
  return out
}

// ── 브라우저 전용: png → Cv ──
/** Vite가 묶는 시트 그림 (iso/sheet/*.png). 파일이 없으면 목록에 없다 */
const sheetUrls = () => import.meta.glob<string>('./sheet/*.png', { eager: true, query: '?url', import: 'default' })
const loaded = new Map<string, Promise<Cv | null>>()
/** preloadSheets()가 끝나면 채워진다 — 그 뒤로는 직원 그림을 기다림 없이 바로 합성한다 */
let ready: Map<string, Cv | null> | null = null
let preloading: Promise<void> | null = null

/** 시트 png 전부(23장, 약 100KB)를 한 번에 읽어 둔다. 앱 시작·장면 시작에서 부른다 */
export function preloadSheets(): Promise<void> {
  preloading ??= Promise.all(Object.keys(sheetUrls()).map(async (path) => {
    const file = path.slice('./sheet/'.length)
    return [file, await loadSheetLayer(file)] as const
  })).then((list) => {
    ready = new Map(list)
  })
  return preloading
}

export const isSheetReady = () => ready !== null

/** 직원 한 칸(32×48)을 바로 합성. 시트를 아직 안 읽었거나 몸 칸이 없으면 null(= 옛 그림으로) */
export function sheetCell(avatar: number, pose: SheetPose, dir: SheetDir): Cv | null {
  if (!ready) return null
  const look = decodeLook(avatar)
  return composeCell(layerFiles(look).map((l) => ready!.get(l.file) ?? null), pose, dir, look)
}

/** 레이어 png 한 장을 Cv로 (한 번만 읽는다). 아직 없는 파일은 null = 건너뜀 */
export function loadSheetLayer(file: string): Promise<Cv | null> {
  let p = loaded.get(file)
  if (!p) {
    const url = sheetUrls()[`./sheet/${file}`]
    p = url ? imageToCv(url).catch(() => null) : Promise.resolve(null)
    loaded.set(file, p)
  }
  return p
}

/** 이 생김새의 레이어들을 겹치는 순서대로 (없는 것은 null) */
export const loadLayers = (look: Look) => Promise.all(layerFiles(look).map((l) => loadSheetLayer(l.file)))

async function imageToCv(url: string): Promise<Cv> {
  const img = new Image()
  img.src = url
  await img.decode()
  const c = document.createElement('canvas')
  c.width = img.naturalWidth
  c.height = img.naturalHeight
  const ctx = c.getContext('2d')!
  ctx.drawImage(img, 0, 0)
  const cv = new Cv(c.width, c.height)
  cv.px.set(ctx.getImageData(0, 0, c.width, c.height).data)
  return cv
}
