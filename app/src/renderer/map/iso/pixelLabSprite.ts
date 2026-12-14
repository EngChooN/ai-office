// PixelLab 직원 스프라이트 — 레이어 png 겹치기(몸 → 신발 → 하의 → 상의 → 머리 → 모자) · 빈 대각선은 좌우 반전 · 고른 머리색·피부색 입히기 (2026-12-08)
// 그림 원본: PixelLab 내보내기 → app/scripts/pixellab-pack.py → iso/pixellab/*.png + manifest.json
// 칸 72×72, 모든 동작이 같은 캔버스라 발끝 줄(57)과 가운데(x 36)가 그대로 맞는다 → 상태가 바뀌어도 위치가 튀지 않는다.
// 계산은 DOM 없이 Cv로 하고(단위 시험), png를 Cv로 읽는 부분만 브라우저 전용이다.
import { choiceOf, CLOTH_COLOR_OF, plLookFromChoice, SLOT_ORDER, type ClothSlot, type Gender, type PlLook } from '../../../shared/pixelLabLook.ts'
import { Cv, type PersonDir } from './isoArt.ts'
import type { FigurePose } from './personArt.ts'
import manifest from './pixellab/manifest.json' with { type: 'json' }

export const PL_SIZE = 72
/** 발끝 줄(57)의 아랫변 — 몸 위치(origin y) */
export const PL_FOOT_ROW = 58
/** 직원 키 (아트 px) — 깊이 상자 높이. 머리 꼭대기 14줄 ~ 발끝 57줄 */
export const PL_PERSON_H = 44

export type PlDir = 'SE' | 'NE' | 'SW' | 'NW'
/** 직원 몸동작 6종 (2026-12-14) — 손 들기(결재·확인 대기) · 머리 긁기(오류) · 환호(끝남) · 커피 · 책 · 손 흔들기(인사) */
export const PL_MOTIONS = ['raise', 'scratch', 'cheer', 'coffee', 'book', 'wave'] as const
export type PlMotion = (typeof PL_MOTIONS)[number]
export type PlAnim = 'rot' | 'idle' | 'walk' | 'sit' | PlMotion
export interface PlFrame {
  anim: PlAnim
  frame: number
}
export const isPlMotion = (anim: PlAnim): anim is PlMotion => (PL_MOTIONS as readonly string[]).includes(anim)

export { plLookFromChoice, SLOT_ORDER, type PlLook }

interface LayerMeta {
  file: string
  rows: Record<string, number>
  frames: Record<string, number>
}
interface GenderMeta {
  slots: Record<string, string[]>
  layers: Record<string, LayerMeta>
}
const GENDERS = manifest.genders as Record<Gender, GenderMeta>

// ── 상태 → 프레임 ──
export const WALK_FRAMES = 8
export const IDLE_FRAMES = 8
/** sitting 9장 중 0~2는 서 있다 앉는 중, 7~8은 다시 일어나는 중 → 완전히 앉은 4~6만 되풀이 */
export const SIT_LOOP = [4, 5, 6, 5] as const
/** 가만히 앉아 있을 때 (타자 안 침) — 남자 5번은 고개 숙여 눈 감은 그림이라 눈 뜨고 고개 든 6번 (12-08 대표 지적) */
export const SIT_STILL = 6

/**
 * 장면 자세 → 동작·프레임. step = 걷기 프레임 번호, loop = 시간으로 도는 번호(대기 숨쉬기·타자).
 * 소품 연출 자세(서류·컵·손뼉 등)는 그림이 없어 걷는 중이면 걷기, 아니면 대기로 그린다
 */
export function plFrameOf(pose: FigurePose, step: number, loop: number): PlFrame {
  if (/walk/i.test(pose)) return { anim: 'walk', frame: step % WALK_FRAMES }
  if (pose === 'type') return { anim: 'sit', frame: SIT_LOOP[loop % SIT_LOOP.length] }
  if (pose === 'sit') return { anim: 'sit', frame: SIT_STILL }
  return { anim: 'idle', frame: loop % IDLE_FRAMES }
}

/** 장면 방향(front ↙ · frontRight ↘ · back ↖ · backRight ↗) → 스프라이트 방향 */
export const PL_DIR_OF: Record<PersonDir, PlDir> = { front: 'SW', frontRight: 'SE', back: 'NW', backRight: 'NE' }
const MIRROR: Record<PlDir, PlDir> = { SE: 'SW', SW: 'SE', NE: 'NW', NW: 'NE' }

/**
 * 앉은 그림의 엉덩이(좌석에 닿는) 줄 — 성별·앞뒤마다 다르다(원본 sitting 5번 프레임에서 잰 값). 반전해도 줄은 같다.
 * 좌석 높이 h면 몸을 (h − (발끝 줄 − 엉덩이 줄))만큼 올린다
 */
const SIT_HIP_ROW: Record<Gender, Record<'S' | 'N', number>> = { female: { S: 47, N: 50 }, male: { S: 46, N: 48 } }
export const sitRaiseOf = (avatar: number, dir: PersonDir) => PL_FOOT_ROW - SIT_HIP_ROW[plLookOf(avatar).gender][PL_DIR_OF[dir][0] as 'S' | 'N']

// ── 생김새 → 파츠 (규칙은 shared/pixelLabLook.ts) ──
const lookCache = new Map<number, PlLook>()
export function plLookOf(avatar: number): PlLook {
  let l = lookCache.get(avatar)
  if (!l) lookCache.set(avatar, (l = plLookFromChoice(choiceOf(avatar))))
  return l
}

/** 겹칠 레이어 id (순서대로). 몸이 맨 아래 */
export const layerIdsOf = (look: PlLook) => ['base', ...SLOT_ORDER.flatMap((s) => (look.parts[s] ? [look.parts[s]!] : []))]

/** 텍스처 캐시 키 — 보이는 값만 넣어 같은 모습인 직원끼리 공유한다 */
export function plKey(f: PlFrame, dir: PlDir, avatar: number) {
  const l = plLookOf(avatar)
  return `pl-${f.anim}${f.frame}-${dir}-${l.gender}.${layerIdsOf(l).join('.')}.${l.colors.hair}.${l.colors.skin}.${CLOTH_SLOTS.map((s) => l.colors[s] ?? '-').join('.')}`
}

// ── 합성 (DOM 없음) ──
/**
 * 이 방향 그림을 어디서 가져올지: 레이어 전부에 그 방향 행이 있으면 그대로, 하나라도 비면 반대 대각선을 좌우 반전.
 * (옷 레이어는 SE·NE만 있어 SW·NW는 몸까지 통째로 반전해야 옷과 몸이 어긋나지 않는다)
 */
export function sourceDir(layers: readonly LayerMeta[], anim: PlAnim, dir: PlDir): { dir: PlDir; flip: boolean } | null {
  const has = (d: PlDir) => layers.every((l) => `${anim}-${d}` in l.rows)
  if (has(dir)) return { dir, flip: false }
  if (has(MIRROR[dir])) return { dir: MIRROR[dir], flip: true }
  return null
}

/** 묶음 png에서 한 칸을 잘라 72×72로 (flip이면 가운데 기준 좌우 반전 — 발 가운데 x 36이 그대로) */
export function cutFrame(sheet: Cv, row: number, frame: number, flip: boolean): Cv {
  const out = new Cv(PL_SIZE, PL_SIZE)
  for (let y = 0; y < PL_SIZE; y++)
    for (let x = 0; x < PL_SIZE; x++) {
      const i = (row * PL_SIZE + y) * sheet.w + frame * PL_SIZE + x
      if (sheet.has(i)) out.write(y * PL_SIZE + (flip ? PL_SIZE - 1 - x : x), sheet.read(i))
    }
  return out
}

// ── 색 입히기: 원본 명암(밝기 비율)은 그대로 두고 고른 색으로 ──
type Px = Uint8ClampedArray
const lumAt = (p: Px, j: number) => 0.299 * p[j] + 0.587 * p[j + 1] + 0.114 * p[j + 2]
/** 검은 외곽선·아주 짙은 그늘 — 색을 바꾸지 않는다 */
const OUTLINE_LUM = 25

/** 옷의 아주 짙은 그늘은 외곽선보다 조금 밝다 (남색 정장 그늘 ≈ 24) — 이보다 어두우면 외곽선으로 본다 */
const CLOTH_DARK = 18
type Rgb = readonly [number, number, number]
/** 색 비율 (밝기를 뺀 색 계열) */
const chroma = (r: number, g: number, b: number) => {
  const s = r + g + b || 1
  return [r / s, g / s] as const
}

/**
 * 칠할 픽셀 고르기. 피부: 몸 그림 중 살구빛(붉은~주황, 채도 있음)만 — 속옷·눈은 그대로.
 * 옷: 그림의 주된 색(main)과 같은 계열이고 밝기가 너무 다르지 않은 것만 — 넥타이·무늬·안쪽 흰 셔츠는 그대로
 */
export const RECOLOR_PICK = {
  hair: (p: Px, j: number) => lumAt(p, j) >= OUTLINE_LUM,
  skin: (p: Px, j: number) => {
    const [r, g, b] = [p[j], p[j + 1], p[j + 2]]
    return r > 110 && r >= g && g >= b && r - b > 50 && lumAt(p, j) >= OUTLINE_LUM
  },
  cloth: (p: Px, j: number, main?: Rgb) => {
    const l = lumAt(p, j)
    if (l < CLOTH_DARK) return false
    if (!main) return true
    const ml = 0.299 * main[0] + 0.587 * main[1] + 0.114 * main[2]
    if (l < ml * 0.3 || l > ml * 2.2 + 20) return false
    const [a, b] = chroma(p[j], p[j + 1], p[j + 2])
    const [c, d] = chroma(...main)
    return Math.abs(a - c) + Math.abs(b - d) < 0.09
  },
}
export type RecolorKind = keyof typeof RECOLOR_PICK

/** 그림 묶음의 주된 색 = 칠할 픽셀 중 가장 많은 색 (묶음마다 한 번 — 프레임마다 다르면 색이 깜빡인다) */
const mainCache = new WeakMap<Cv, Partial<Record<RecolorKind, Rgb>>>()
export function mainColor(sheet: Cv, kind: RecolorKind): Rgb {
  const memo = mainCache.get(sheet) ?? {}
  if (!memo[kind]) {
    const count = new Map<number, number>()
    const p = sheet.px
    for (let j = 0; j < p.length; j += 4) {
      if (!p[j + 3] || !RECOLOR_PICK[kind](p, j)) continue
      const key = (p[j] << 16) | (p[j + 1] << 8) | p[j + 2]
      count.set(key, (count.get(key) ?? 0) + 1)
    }
    let best = -1
    let most = 0
    for (const [k, n] of count) if (n > most) [best, most] = [k, n]
    memo[kind] = best < 0 ? [128, 128, 128] : [best >> 16, (best >> 8) & 255, best & 255]
    mainCache.set(sheet, memo)
  }
  return memo[kind]!
}

/** 기준 밝기 = 주된 색의 밝기 */
export function refLum(sheet: Cv, kind: RecolorKind): number {
  const [r, g, b] = mainColor(sheet, kind)
  return 0.299 * r + 0.587 * g + 0.114 * b
}

const hexRgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

/**
 * 기준 밝기보다 어두운 픽셀은 고른 색을 그 비율만큼 어둡게, 밝은 픽셀은 밝기 차이만큼 더한다 — 원본의 그늘·광택이 그대로 남는다.
 * (밝은 쪽을 비율로 올리면 검은 머리 광택이 흰색 쪽으로 번져 회색 머리가 된다). main: 옷의 주된 색 (cloth만)
 */
export function recolor(cv: Cv, kind: RecolorKind, ref: number, hex: string, main?: Rgb): Cv {
  const out = new Cv(cv.w, cv.h)
  out.px.set(cv.px)
  const p = out.px
  const t = hexRgb(hex)
  for (let j = 0; j < p.length; j += 4) {
    if (!p[j + 3] || !RECOLOR_PICK[kind](cv.px, j, main)) continue
    const l = lumAt(cv.px, j)
    for (let c = 0; c < 3; c++) p[j + c] = l <= ref ? (t[c] * l) / ref : t[c] + (l - ref) * 0.8
  }
  return out
}

const CLOTH_SLOTS = Object.keys(CLOTH_COLOR_OF) as ClothSlot[]

/** 레이어 묶음들(layerIdsOf 순서)을 이 동작·방향으로 잘라 색을 입힌 칸들 (겹치기 전). 몸이 없거나 이 동작 그림이 없으면 null */
export function composeLayers(metas: readonly LayerMeta[], sheets: readonly (Cv | null)[], ids: readonly string[], look: PlLook, f: PlFrame, dir: PlDir): (Cv | null)[] | null {
  if (!sheets[0]) return null
  const src = sourceDir(metas, f.anim, dir)
  if (!src) return null
  const key = `${f.anim}-${src.dir}`
  return metas.map((m, i) => {
    const sheet = sheets[i]
    if (!sheet) return null
    let cell = cutFrame(sheet, m.rows[key], Math.min(f.frame, m.frames[key] - 1), src.flip)
    if (i === 0) cell = recolor(cell, 'skin', refLum(sheet, 'skin'), look.colors.skin)
    if (ids[i] === look.parts.hair) cell = recolor(cell, 'hair', refLum(sheet, 'hair'), look.colors.hair)
    for (const slot of CLOTH_SLOTS) {
      const hex = look.colors[slot]
      if (hex && ids[i] === look.parts[slot]) cell = recolor(cell, 'cloth', refLum(sheet, 'cloth'), hex, mainColor(sheet, 'cloth'))
    }
    return cell
  })
}

/** 레이어 묶음들(layerIdsOf 순서)을 겹쳐 한 칸. 몸이 없거나 이 동작 그림이 없으면 null */
export function composeFrame(metas: readonly LayerMeta[], sheets: readonly (Cv | null)[], ids: readonly string[], look: PlLook, f: PlFrame, dir: PlDir): Cv | null {
  const cells = composeLayers(metas, sheets, ids, look, f, dir)
  if (!cells) return null
  const out = new Cv(PL_SIZE, PL_SIZE)
  for (const cell of cells) if (cell) out.blit(cell, 0, 0)
  return out
}

// ── 몸동작: 동작 그림(한 사람 통째)에서 뽑은 팔·손·소품 조각을 직원 자기 그림 위에 얹는다 (app/scripts/pixellab-motions.py) ──
/** 동작 그림 한 방향의 장 수 */
export const MOTION_FRAMES = 5
/** 동작 그림을 그린 사람 = 남자 · 머리1 · 정장(top-7) · 바지8 · 신발6. 조각 색은 이 사람의 부위 색이다 */
const MOTION_MODEL: Record<MotionPart, string> = { skin: 'base', hair: 'hair-1', top: 'top-7', bottoms: 'bottoms-8', shoes: 'shoes-6' }
type MotionPart = 'skin' | 'hair' | 'top' | 'bottoms' | 'shoes'
/** motions.png 부위 줄의 R 값 (pixellab-motions.py PART와 같다) */
const PART_OF: Record<number, MotionPart | 'erase' | 'keep'> = { 1: 'erase', 2: 'skin', 3: 'hair', 4: 'top', 5: 'bottoms', 6: 'shoes', 7: 'keep' }
/** 조각을 얹을 바탕 — 손 들기·머리 긁기는 앉은 채(가만히 앉은 장), 나머지는 선 채(대기 첫 장). 그림 첫 장이 이 장과 같다 */
export const MOTION_BASE: Record<PlMotion, PlFrame> = {
  raise: { anim: 'sit', frame: SIT_STILL },
  scratch: { anim: 'sit', frame: SIT_STILL },
  cheer: { anim: 'idle', frame: 0 },
  coffee: { anim: 'idle', frame: 0 },
  book: { anim: 'idle', frame: 0 },
  wave: { anim: 'idle', frame: 0 },
}
export const isSittingMotion = (m: PlMotion) => MOTION_BASE[m].anim === 'sit'
/** 그림은 앞(↘ SE)·뒤(↖ NW) 두 방향 — ↙·↗는 같은 앞·뒤 그림을 좌우 반전 (기존 옷 레이어 규칙과 같다. 앞을 뒤집어 뒤로 쓰지 않는다) */
export const motionSourceDir = (dir: PlDir): { dir: PlDir; flip: boolean } => (dir[0] === 'S' ? { dir: 'SE', flip: dir !== 'SE' } : { dir: 'NW', flip: dir !== 'NW' })

const PART_KIND: Record<MotionPart, RecolorKind> = { skin: 'skin', hair: 'hair', top: 'cloth', bottoms: 'cloth', shoes: 'cloth' }
/** 부위 그림의 주된 색 계열 (주된 색과 색 비율이 비슷한 색만, 밝기순) — 무늬 옷의 무늬색으로 팔을 칠하지 않게 */
const toneCache = new WeakMap<Cv, Partial<Record<RecolorKind, { main: number; tones: Rgb[] }>>>()
function tonesOf(sheet: Cv, kind: RecolorKind) {
  const memo = toneCache.get(sheet) ?? {}
  if (!memo[kind]) {
    const main = mainColor(sheet, kind)
    const [mr, mg] = chroma(...main)
    const seen = new Set<number>()
    const tones: Rgb[] = []
    const p = sheet.px
    for (let j = 0; j < p.length; j += 4) {
      if (!p[j + 3] || lumAt(p, j) < OUTLINE_LUM || (kind === 'skin' && !RECOLOR_PICK.skin(p, j))) continue
      const key = (p[j] << 16) | (p[j + 1] << 8) | p[j + 2]
      if (seen.has(key)) continue
      seen.add(key)
      const [r, g] = chroma(p[j], p[j + 1], p[j + 2])
      if (Math.abs(r - mr) + Math.abs(g - mg) < 0.09) tones.push([p[j], p[j + 1], p[j + 2]])
    }
    const l = (c: Rgb) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]
    memo[kind] = { main: l(main) || 1, tones: tones.sort((a, b) => l(a) - l(b)) }
    toneCache.set(sheet, memo)
  }
  return memo[kind]!
}

/**
 * 그림 속 사람의 부위 색 → 이 직원의 같은 부위 색. 고른 색(피부·머리는 늘, 옷은 고른 경우)이 있으면 원본 점의 명암 그대로 그 색을 입힌다(기존 색 입히기와 같은 식).
 * 옷 원래 색이면 직원 옷 그림의 주된 색 계열에서, 주된 색 대비 밝기 비율이 같은 색을 고른다
 */
function partColor(px: Px, j: number, model: Cv, own: Cv, kind: RecolorKind, hex: string | null): Rgb {
  if (hex) {
    const t = hexRgb(hex)
    const l = lumAt(px, j)
    const ref = refLum(model, kind)
    return t.map((c) => Math.max(0, Math.min(255, Math.round(l <= ref ? (c * l) / ref : c + (l - ref) * 0.8)))) as unknown as Rgb
  }
  if (own === model) return [px[j], px[j + 1], px[j + 2]]
  const m = tonesOf(model, kind)
  const o = tonesOf(own, kind)
  if (!o.tones.length) return [px[j], px[j + 1], px[j + 2]]
  const want = (lumAt(px, j) / m.main) * o.main
  const lumOf = (c: Rgb) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]
  let best = o.tones[0]
  for (const c of o.tones) if (Math.abs(lumOf(c) - want) < Math.abs(lumOf(best) - want)) best = c
  return best
}

/**
 * 몸동작 한 칸: 직원 자기 그림(MOTION_BASE)에 동작 조각을 얹는다. 팔 소매·손은 직원 윗옷·피부 색으로, 소품(컵·책)·외곽선은 그대로.
 * motions: motions.png · model/own: 그림 속 사람과 이 직원의 부위 묶음 (없으면 그 부위 원래 색)
 */
export function composeMotion(motions: Cv, baseCells: readonly (Cv | null)[], m: PlMotion, frame: number, dir: PlDir, look: PlLook, model: Partial<Record<MotionPart, Cv>>, own: Partial<Record<MotionPart, Cv>>): Cv {
  const src = motionSourceDir(dir)
  const out = new Cv(PL_SIZE, PL_SIZE)
  for (const cell of baseCells) if (cell) out.blit(cell, 0, 0)
  const rows = PL_MOTIONS.length * 2
  const row = PL_MOTIONS.indexOf(m) * 2 + (src.dir === 'SE' ? 0 : 1)
  const f = Math.max(0, Math.min(frame, MOTION_FRAMES - 1))
  const hexOf: Record<MotionPart, string | null> = { skin: look.colors.skin, hair: look.colors.hair, top: look.colors.top, bottoms: look.colors.bottoms, shoes: look.colors.shoes }
  for (let y = 0; y < PL_SIZE; y++)
    for (let x = 0; x < PL_SIZE; x++) {
      const at = (row * PL_SIZE + y) * motions.w + f * PL_SIZE + x
      const kindAt = ((rows + row) * PL_SIZE + y) * motions.w + f * PL_SIZE + x
      if (!motions.has(kindAt)) continue
      const part = PART_OF[motions.px[kindAt * 4]]
      const i = y * PL_SIZE + x
      if (part === 'erase') out.write(i, [0, 0, 0, 0])
      else if (part === 'keep' || !part || !model[part] || !own[part]) out.write(i, motions.read(at))
      else out.write(i, [...partColor(motions.px, at * 4, model[part]!, own[part]!, PART_KIND[part], hexOf[part]), 255])
    }
  return src.flip ? cutFrame(out, 0, 0, true) : out
}

// ── 브라우저 전용: png → Cv ──
const urls = () => import.meta.glob<string>('./pixellab/*.png', { eager: true, query: '?url', import: 'default' })
let ready: Map<string, Cv | null> | null = null
let preloading: Promise<void> | null = null

/** 레이어 묶음 png 전부(43장, 약 660KB)를 한 번에 읽어 둔다. 앱 시작·장면 시작에서 부른다 */
export function preloadPixelLab(): Promise<void> {
  preloading ??= Promise.all(Object.entries(urls()).map(async ([path, url]) => [path.slice('./pixellab/'.length), await imageToCv(url).catch(() => null)] as const)).then((list) => {
    ready = new Map(list)
  })
  return preloading
}

export const isPixelLabReady = () => ready !== null

/** 직원 한 칸(72×72)을 합성. 아직 안 읽었으면 null(= 옛 그림으로) */
export function plCell(avatar: number, f: PlFrame, dir: PlDir): Cv | null {
  if (!ready) return null
  return plCellFrom(plLookOf(avatar), f, dir, (file) => ready!.get(file) ?? null)
}

/** 생김새 → 한 칸 (sheetOf: 묶음 png 파일 이름 → Cv — 앱은 미리 읽은 것, 시험은 파일에서) */
export function plCellFrom(look: PlLook, f: PlFrame, dir: PlDir, sheetOf: (file: string) => Cv | null): Cv | null {
  const g = GENDERS[look.gender]
  const ids = layerIdsOf(look)
  const metas = ids.map((id) => g.layers[id])
  const sheets = metas.map((m) => sheetOf(m.file))
  if (!isPlMotion(f.anim)) return composeFrame(metas, sheets, ids, look, f, dir)
  const motions = sheetOf('motions.png')
  const base = composeLayers(metas, sheets, ids, look, MOTION_BASE[f.anim], motionSourceDir(dir).dir)
  if (!motions || !base) return composeFrame(metas, sheets, ids, look, MOTION_BASE[f.anim], dir)
  const parts = (gm: GenderMeta, own: Record<MotionPart, string | null>) =>
    Object.fromEntries(Object.entries(own).flatMap(([part, id]) => (id && gm.layers[id] && sheetOf(gm.layers[id].file) ? [[part, sheetOf(gm.layers[id].file)!]] : []))) as Partial<Record<MotionPart, Cv>>
  const own = { skin: 'base', hair: look.parts.hair, top: look.parts.top, bottoms: look.parts.bottoms, shoes: look.parts.shoes }
  return composeMotion(motions, base, f.anim, f.frame, dir, look, parts(GENDERS.male, MOTION_MODEL), parts(g, own))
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
