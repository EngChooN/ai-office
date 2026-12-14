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
  // 몸동작 그림은 직원마다 따로 그렸다 → 직원별로
  if (isPlMotion(f.anim)) return `pl-${f.anim}${f.frame}-${dir}-a${avatar}`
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

// ── 몸동작: 직원마다 PixelLab으로 따로 만든 동작 그림 (app/scripts/pixellab-staff-motions.py → pixellab/motions/{avatar}.png) ──
/** 동작 그림 한 방향의 장 수 */
export const MOTION_FRAMES = 5
/** 동작 그림의 바탕 자세 — 손 들기·머리 긁기는 앉은 채(가만히 앉은 장), 나머지는 선 채(대기 첫 장). 그림 첫 장이 이 장과 같다. 그림이 없는 직원은 이 자세로 */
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
/** 직원 동작 그림 파일 — 행 = 동작(PL_MOTIONS 순서) × (앞 SE, 뒤 NW), 열 = 5장. 모습을 바꾸면 avatar가 바뀌어 그림이 없어진다 */
export const motionFileOf = (avatar: number) => `motions/${avatar}.png`

/** 몸동작 한 칸: 그 직원의 동작 그림에서 자른다 */
export function motionCell(sheet: Cv, m: PlMotion, frame: number, dir: PlDir): Cv {
  const src = motionSourceDir(dir)
  return cutFrame(sheet, PL_MOTIONS.indexOf(m) * 2 + (src.dir === 'SE' ? 0 : 1), Math.max(0, Math.min(frame, MOTION_FRAMES - 1)), src.flip)
}

// ── 브라우저 전용: png → Cv ──
const urls = () => import.meta.glob<string>(['./pixellab/*.png', './pixellab/motions/*.png'], { eager: true, query: '?url', import: 'default' })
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
  return plCellFrom(plLookOf(avatar), f, dir, (file) => ready!.get(file) ?? null, avatar)
}

/** 생김새 → 한 칸 (sheetOf: 묶음 png 파일 이름 → Cv — 앱은 미리 읽은 것, 시험은 파일에서 · avatar: 몸동작 그림을 찾을 직원) */
export function plCellFrom(look: PlLook, f: PlFrame, dir: PlDir, sheetOf: (file: string) => Cv | null, avatar?: number): Cv | null {
  const g = GENDERS[look.gender]
  const ids = layerIdsOf(look)
  const metas = ids.map((id) => g.layers[id])
  const sheets = metas.map((m) => sheetOf(m.file))
  if (!isPlMotion(f.anim)) return composeFrame(metas, sheets, ids, look, f, dir)
  const motions = avatar === undefined ? null : sheetOf(motionFileOf(avatar))
  return motions ? motionCell(motions, f.anim, f.frame, dir) : composeFrame(metas, sheets, ids, look, MOTION_BASE[f.anim], dir)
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
