// PixelLab 직원 스프라이트 — 레이어 png 겹치기(몸 → 신발 → 하의 → 상의 → 머리 → 모자) · 빈 대각선은 좌우 반전 · 고른 머리색·피부색 입히기 (2026-12-08)
// 그림 원본: PixelLab 내보내기 → app/scripts/pixellab-pack.py → iso/pixellab/*.png + manifest.json
// 칸 72×72, 모든 동작이 같은 캔버스라 발끝 줄(57)과 가운데(x 36)가 그대로 맞는다 → 상태가 바뀌어도 위치가 튀지 않는다.
// 계산은 DOM 없이 Cv로 하고(단위 시험), png를 Cv로 읽는 부분만 브라우저 전용이다.
import { choiceOf, CLOTH_COLOR_OF, plLookFromChoice, SLOT_ORDER, type ClothSlot, type Gender, type PlLook } from '../../../shared/pixelLabLook.ts'
import { Cv, type PersonDir } from './isoArt.ts'
import type { FigurePose } from './personArt.ts'
import manifest from './pixellab/manifest.json' with { type: 'json' }
import upperRows from './pixellab/upper/upper.json' with { type: 'json' }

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
const rgbHex = (c: Rgb) => `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`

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

// ── 몸동작: 윗옷마다 "몸+윗옷" 합본 그림 (구조-확정.md · app/scripts/pixellab-upper-pack.py → pixellab/upper/) ──
// 합본은 팔·소매를 한 장에 그려 장마다 어긋나지 않는다. 목선 위(머리)·다리 고정 줄 아래(다리)는 바탕 자세 그대로 덮는다
/** 동작 한 방향의 장 수 — 0번은 바탕 자세(그리지 않음), 1~4번이 합본 */
export const MOTION_FRAMES = 5
/** 동작의 바탕 자세 — 손 들기·머리 긁기는 앉은 채(가만히 앉은 장), 나머지는 선 채(대기 첫 장). 합본이 없는 직원은 이 자세로 */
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

/**
 * 합본 시트 — 옷·외곽선 점(.png), 피부 점(.skin.png), 바지 점(.pants.png)을 나눠 두어 옷 색·피부색·바지 색을 따로 입힌다.
 * 행 = 동작(PL_MOTIONS 순서) × (앞 SE, 뒤 NW), 열 = 1~4번 장
 */
export const upperFileOf = (gender: Gender, top: string) => `upper/${gender}-${top}.png`
export const upperSkinFileOf = (gender: Gender, top: string) => `upper/${gender}-${top}.skin.png`
export const upperPantsFileOf = (gender: Gender, top: string) => `upper/${gender}-${top}.pants.png`
/** 합본이 있는 윗옷과 동작-방향 (예: male-top-9 → raise-SE·raise-NW) */
const UPPER_ROWS = upperRows as Record<string, string[]>
export const hasUpper = (gender: Gender, top: string | null | undefined, motionDir: string) => !!top && !!UPPER_ROWS[`${gender}-${top}`]?.includes(motionDir)

/**
 * 이음 줄(시트 칸 좌표) — neck 위는 바탕 자세(단 바탕이 빈 자리의 손·팔은 합본), leg부터 아래는 바탕 자세. 기준 그림 실측
 * (앉기: 시험-손들기-규격.md 3절 · 서기: 시험-5종-규격.md 5절 — neck = 머리카락 아래끝, leg = 내린 손 외곽선 아래 +1)
 */
export const UPPER_SEAM: Partial<Record<Gender, Record<'sit' | 'stand', Record<'SE' | 'NW', { neck: number; leg: number }>>>> = {
  male: {
    sit: { SE: { neck: 30, leg: 49 }, NW: { neck: 29, leg: 47 } },
    stand: { SE: { neck: 29, leg: 48 }, NW: { neck: 29, leg: 48 } },
  },
}
export const seamOf = (gender: Gender, m: PlMotion, dir: 'SE' | 'NW') => UPPER_SEAM[gender]?.[isSittingMotion(m) ? 'sit' : 'stand'][dir]
/** 손이 머리카락 위로 와야 하는 동작-방향 — 바탕 몸 밖의 합본 점(든 팔·손)만 머리 다음에 한 번 더 그린다 */
const UPPER_OVER_HAIR = new Set(['raise-NW', 'scratch-SE', 'scratch-NW'])
/**
 * 손이 머리 위에 얹히는 동작-방향 — 합본의 목선 위에는 팔·손만 그려 두었으므로(pixellab-upper-from-guide.py) 목선 위 합본 점을 모두 팔로 쓴다.
 * (raisedArm은 바탕이 빈 자리만 팔로 봐서 머리카락 위의 손을 못 찾는다)
 */
const UPPER_HAND_ON_HEAD = new Set(['scratch-SE', 'scratch-NW'])
/** 손이 머리카락 "위"에 얹히는 동작-방향 — 머리 다음에 그릴 때 목선 위 팔·손은 바탕 머리 자리도 덮는다 (뒷모습 머리 긁기: 안 덮으면 손이 귀 옆에만 보임, 이디자 12-15) */
const UPPER_ON_HAIR = new Set(['scratch-NW'])
/** 장마다 몸 전체를 올리는 높이(점) — 환호 점프. 안내 그림은 발이 땅에 붙어 있어 앱이 올린다 (그림자는 바닥에 남음) */
export const MOTION_LIFT: Partial<Record<PlMotion, readonly number[]>> = { cheer: [0, 0, 1, 3, 1] }

/**
 * 합본 한 칸: 잘라서 옷 점엔 윗옷 색, 피부 점엔 피부색 (색 기준은 평소 윗옷·몸 그림과 같게 — 바탕 자세와 색이 어긋나지 않게).
 * 바지 점(시트는 남색 바지로 그려짐)은 직원 바지 색으로 — 고른 색이 없으면 직원 바지 그림의 주된 색 (구조-확정.md 6절)
 */
export function upperCell(cloth: Cv, skin: Cv, pants: Cv | null, row: number, frame: number, flip: boolean, look: PlLook, topSheet: Cv | null, baseSheet: Cv, bottomsSheet: Cv | null): Cv {
  let c = cutFrame(cloth, row, frame - 1, flip)
  const hex = look.colors.top
  if (hex && topSheet) c = recolor(c, 'cloth', refLum(topSheet, 'cloth'), hex, mainColor(topSheet, 'cloth'))
  c.blit(recolor(cutFrame(skin, row, frame - 1, flip), 'skin', refLum(baseSheet, 'skin'), look.colors.skin), 0, 0)
  const pantsHex = look.colors.bottoms ?? (bottomsSheet && rgbHex(mainColor(bottomsSheet, 'cloth')))
  if (pants) {
    const cell = cutFrame(pants, row, frame - 1, flip)
    c.blit(pantsHex ? recolor(cell, 'cloth', refLum(pants, 'cloth'), pantsHex, mainColor(pants, 'cloth')) : cell, 0, 0)
  }
  return c
}

/**
 * 목선 위에서 합본이 쓸 점 = 든 팔·손 덩어리. 바탕 자세가 빈 합본 점 중 외곽선이 아닌 점끼리 8방향으로 이어
 * 목선 바로 위 줄(몸)까지 내려오는 덩어리와 그 둘레 외곽선 (가로 외곽선 한 줄은 위아래로 건넌다). 합본 그림의 머리는 바탕 머리보다 1~2줄 높아 테두리가
 * 바탕 머리 밖으로 삐져나오는데(덧머리), 몸과 이어지지 않아 빠진다. line = 색 입히기 전 옷·외곽선 판 (검은 옷 그늘과 헷갈리지 않게)
 */
export function raisedArm(upper: Cv, still: Cv, line: Cv, neck: number): Set<number> {
  const isNew = (x: number, y: number) => x >= 0 && x < PL_SIZE && y >= 0 && y < neck && upper.has(y * PL_SIZE + x) && !still.has(y * PL_SIZE + x)
  const isLine = (i: number) => line.has(i) && lumAt(line.px, i * 4) < OUTLINE_LUM
  const around = (i: number, visit: (x: number, y: number) => void) => {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) visit((i % PL_SIZE) + dx, Math.floor(i / PL_SIZE) + dy)
  }
  const arm = new Set<number>()
  const todo: number[] = []
  for (let x = 0; x < PL_SIZE; x++) {
    const i = (neck - 1) * PL_SIZE + x
    if (isNew(x, neck - 1) && !isLine(i)) arm.add(i), todo.push(i)
  }
  const reach = (j: number) => {
    if (!arm.has(j)) arm.add(j), todo.push(j)
  }
  while (todo.length) {
    const i = todo.pop()!
    const [x0, y0] = [i % PL_SIZE, Math.floor(i / PL_SIZE)]
    around(i, (x, y) => {
      if (isNew(x, y) && !isLine(y * PL_SIZE + x)) reach(y * PL_SIZE + x)
    })
    // 소맷부리처럼 가로 외곽선 한 줄은 위아래로 건너 잇는다 (든 팔은 세로로 서 있고, 덧머리는 팔 옆에 붙어 있다)
    for (const dy of [-2, 2])
      for (let dx = -1; dx <= 1; dx++) {
        const [x, y] = [x0 + dx, y0 + dy]
        if (isNew(x, y) && !isLine(y * PL_SIZE + x) && isLine((y0 + dy / 2) * PL_SIZE + x0)) reach(y * PL_SIZE + x)
      }
  }
  for (const i of [...arm])
    around(i, (x, y) => {
      if (isNew(x, y) && isLine(y * PL_SIZE + x)) arm.add(y * PL_SIZE + x)
    })
  return arm
}

/**
 * 바탕 자세 칸들(composeLayers)에 합본을 끼워 한 칸으로. 몸·윗옷 층은 목선~다리 고정 줄 사이를 빼고 그리고,
 * 그 사이는 합본으로 채운다(윗옷 다음 차례). 목선 위 합본은 든 팔·손 덩어리(raisedArm)만 쓴다.
 * overHair면 바탕 몸(머리·모자 뺀 층)에 없던 합본 점만 머리 다음에 한 번 더 — 등에 내려온 머리카락은 셔츠에 덮이지 않는다
 */
export function stitchUpper(cells: readonly (Cv | null)[], ids: readonly string[], look: PlLook, upper: Cv, line: Cv, seam: { neck: number; leg: number }, overHair: boolean, handOnHead = false, onHair = false): Cv {
  const still = new Cv(PL_SIZE, PL_SIZE)
  const bare = new Cv(PL_SIZE, PL_SIZE)
  const topAt = ids.indexOf(look.parts.top ?? '')
  const hairAt = ids.indexOf(look.parts.hair ?? '')
  const hatAt = look.parts.head ? ids.indexOf(look.parts.head) : -1
  cells.forEach((cell, n) => {
    if (!cell) return
    still.blit(cell, 0, 0)
    if (n !== hairAt && n !== hatAt) bare.blit(cell, 0, 0)
  })
  const arm = handOnHead ? new Set([...Array(seam.neck * PL_SIZE).keys()].filter((i) => upper.has(i))) : raisedArm(upper, still, line, seam.neck)
  const againAt = overHair && hairAt >= 0 ? hairAt + 1 : -1
  const out = new Cv(PL_SIZE, PL_SIZE)
  const drawUpper = (outsideBody: boolean) => {
    for (let y = 0; y < seam.leg; y++)
      for (let x = 0; x < PL_SIZE; x++) {
        const i = y * PL_SIZE + x
        if (upper.has(i) && (y >= seam.neck || arm.has(i)) && (!outsideBody || !bare.has(i) || (onHair && y < seam.neck))) out.set(x, y, upper.read(i))
      }
  }
  cells.forEach((cell, n) => {
    if (n === topAt + 1) drawUpper(false)
    if (n === againAt) drawUpper(true)
    if (!cell) return
    const cut = n === 0 || n === topAt
    for (let y = 0; y < PL_SIZE; y++) {
      if (cut && y >= seam.neck && y < seam.leg) continue
      for (let x = 0; x < PL_SIZE; x++) if (cell.has(y * PL_SIZE + x)) out.set(x, y, cell.read(y * PL_SIZE + x))
    }
  })
  if (topAt + 1 >= cells.length) drawUpper(false)
  if (againAt >= cells.length) drawUpper(true)
  return out
}

// ── 브라우저 전용: png → Cv ──
const urls = () => import.meta.glob<string>(['./pixellab/*.png', './pixellab/upper/*.png'], { eager: true, query: '?url', import: 'default' })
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
  // 합본이 없거나(그 윗옷·성별·동작 그림 아직 없음) 0번 장이면 통째로 바탕 자세 — 반쪽 동작은 그리지 않는다
  const src = motionSourceDir(dir)
  const motionDir = `${f.anim}-${src.dir}`
  const top = look.parts.top
  const seam = seamOf(look.gender, f.anim, src.dir as 'SE' | 'NW')
  const cloth = top && seam && f.frame > 0 && hasUpper(look.gender, top, motionDir) ? sheetOf(upperFileOf(look.gender, top)) : null
  const skin = cloth && top ? sheetOf(upperSkinFileOf(look.gender, top)) : null
  const pants = cloth && top ? sheetOf(upperPantsFileOf(look.gender, top)) : null
  if (!cloth || !skin || !seam || !sheets[0]) return composeFrame(metas, sheets, ids, look, MOTION_BASE[f.anim], dir)
  const cells = composeLayers(metas, sheets, ids, look, MOTION_BASE[f.anim], dir)
  if (!cells) return null
  const row = PL_MOTIONS.indexOf(f.anim) * 2 + (src.dir === 'SE' ? 0 : 1)
  const bottomsAt = ids.indexOf(look.parts.bottoms ?? '')
  const upper = upperCell(cloth, skin, pants, row, Math.min(f.frame, MOTION_FRAMES - 1), src.flip, look, sheets[ids.indexOf(top!)], sheets[0], bottomsAt >= 0 ? sheets[bottomsAt] : null)
  const line = cutFrame(cloth, row, Math.min(f.frame, MOTION_FRAMES - 1) - 1, src.flip)
  const cell = stitchUpper(cells, ids, look, upper, line, seam, UPPER_OVER_HAIR.has(motionDir), UPPER_HAND_ON_HEAD.has(motionDir), UPPER_ON_HAIR.has(motionDir))
  return liftCell(cell, MOTION_LIFT[f.anim]?.[f.frame] ?? 0)
}

/** 칸 전체를 dy점 위로 (점프) — 칸 위쪽은 머리 위 빈 자리라 잘리지 않는다 */
function liftCell(cv: Cv, dy: number): Cv {
  if (!dy) return cv
  const out = new Cv(PL_SIZE, PL_SIZE)
  out.blit(cv, 0, -dy)
  return out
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
