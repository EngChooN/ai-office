// 사무실 리뉴얼 가구 그림 — PixelLab png 앞모습(화면 왼쪽 아래를 봄)을 r0으로, 좌우 반전을 r3으로 (2026-12-08, design-final.md).
// 뒷모습 `<그림이름>-ne.png`가 있으면 r2로, 그 반전을 r1로 — 없으면 r1·r2도 앞모습 (12-08 64절)
// 그림 원본: docs/design-refresh/office-renewal/assets → iso/office/*.png + manifest.json (원본과 같은지 시험)
// 계산은 DOM 없이 Cv로 하고(단위 시험), png를 Cv로 읽는 부분만 브라우저 전용이다.
import { specOf, type GridItem, type Rot } from '../../../shared/iso/furniture.ts'
import { seatNudgeOf } from '../../../shared/iso/seats.ts'
import { HH, HW } from '../../../shared/iso/grid.ts'
import { Cv, type ItemPixels } from './isoArt.ts'
import manifest from './office/manifest.json' with { type: 'json' }

/** 새 그림 스위치 — 끄면 모두 예전 코드 그림 (되돌리기 수단) */
export const USE_RENEWAL_ART = true

export interface OfficeEntry {
  kind: string
  file: string
  size: [number, number]
  bbox: [number, number, number, number]
  /** 그림 아래 가운데 — 가구 맨 앞 다리 끝이라 차지 칸 마름모의 앞 꼭짓점 높이에 맞춘다(가로는 칸 가운데) */
  anchor: [number, number]
  /** 차지 칸 'w×d' — 12-08 다시 받은 21종에만 있다 (furniture.ts 크기와 같은지 시험) */
  cells?: string
}
export const OFFICE_ART = manifest as unknown as Record<string, OfficeEntry>

/** 직원 자리 책상 — 직원이 화면 쪽을 보고 앉으므로 모니터 뒷면 그림(`<id>-back`)을 쓴다. 아직 없으면 흰 책상 뒷면.
 *  대표 책상은 모니터 없이 앞판이 화면 쪽인 전용 그림을 12-08 다시 받아 일반 가구처럼 그린다 */
const SEAT_DESKS = new Set(['desk', 'lv-folding-desk', 'lv-cubicle-desk'])
const DESK_BACK_FALLBACK = 'x-desk-white-2'
/** 그림 이름이 상품 id와 다른 기본 가구 */
const ALIAS: Record<string, string> = {
  chair: 'chair-mesh',
  plant: 'fern',
  // 고정 칸·예전 고정 소품 — 받아 둔 새 그림으로 (12-08 예전 그림 교체 1단계). 계단 셋은 오르내림 구분 없이 한 장
  'fixed-stairs': 'x-stairs',
  'fixed-stairs-up': 'x-stairs',
  'fixed-stairs-down': 'x-stairs',
  'fixed-stairs-both': 'x-stairs',
  'fixed-elevator': 'x-elevator',
  'fixed-entrance': 'x-door',
  'prop-trash': 'x-trash',
  'prop-cooler': 'x-water-cooler',
  'prop-printer': 'x-printer',
  // 칸 크기·자리가 같은 가구 그림으로 (12-08 64절)
  'prop-aquarium': 'aquarium',
  'prop-arcade': 'arcade',
  'prop-pingpong': 'lv-pingpong',
  'prop-napPod': 'lv-sleep-pod',
  'prop-reception': 'lv-reception',
  'prop-bbq': 'lv-bbq',
  'prop-fountain': 'lv-fountain',
  'prop-plant': 'fern',
  'prop-lamp': 'floor-lamp',
  'prop-trophies': 'lv-trophy-case',
  'prop-lobbyTrophies': 'lv-trophy-case',
  'prop-sofa': 'lv-waiting-sofa',
}
/** 이디자가 새로 그리는 그림 (12-08 64절) — manifest에 이 이름(= 품목 id)으로 들어오면 별칭 없이 바로 쓴다. 서류함·주방·커피 코너는 앞·뒷모습이 들어옴(66절).
 *  고정 그림(회의실 긴 탁자·단상)은 아래 FIXED_ART 이름으로. 강당 좌석은 1석 의자 hall-chair (12-08 65절) */
export const AWAITED_ART = ['prop-cabinets', 'prop-coffeeCorner', 'prop-kitchen', 'zone-low-table', 'zone-bistro', 'zone-high-table', 'zone-menu-board'] as const
const DESK_FLIP_MARK = '~flip'
/** 이어 붙인 파티션 표시 (isoArt PART_JOIN) — 새 그림은 이어 그리지 않고 한 장씩 */
const PART_JOIN_MARK = '~j'

const isSeatDesk = (id: string) => SEAT_DESKS.has(id) || id.startsWith('desk-')

/** 뒤 벽에 붙여 놓으면 벽에 거는 그림(wall-mounted)으로 그리는 품목 → 벽 소품 이름. -L(왼쪽 뒤 벽)·-R(오른쪽 뒤 벽) 중 없는 쪽은 있는 쪽을 뒤집는다 */
const WALL_ART: Record<string, string> = {
  'hanging-frame': 'hanging-frame',
  'hanging-clock': 'hanging-clock',
  'cork-board': 'cork-board',
  tv: 'wall-tv',
  whiteboard: 'wall-whiteboard',
  'lv-tool-shelf': 'wall-tool-shelf',
}
/** 벽에 건 표시 — 장면이 품목 id 끝에 붙인다 (`~wL` 왼쪽 뒤 벽 gx = 0, `~wR` 오른쪽 뒤 벽 gy = 0) */
export const WALL_MARK = '~w'
const WALL_MARK_RE = /~w[LR]$/
type WallSide = 'L' | 'R'
const wallSideIn = (itemId: string): WallSide | null => (WALL_MARK_RE.test(itemId) ? (itemId.slice(-1) as WallSide) : null)
/** 벽 그림 중심을 벽 밑변에서 띄우는 높이(아트 px) — 이디자 조립 시안 scene1.py on_wall과 같다 */
const WALL_LIFT = 28

/** 이 품목을 어느 뒤 벽에 거는가 — 벽 그림이 있고 차지 칸이 모두 그 벽에 닿을 때만. 오른쪽 벽(gy = 0) 먼저 */
export function wallSideOf(itemId: string, cells: readonly { gx: number; gy: number }[]): WallSide | null {
  if (!WALL_ART[itemId] || !cells.length) return null
  return cells.every((c) => c.gy === 0) ? 'R' : cells.every((c) => c.gx === 0) ? 'L' : null
}

/** 책상 뒤집기·파티션 이어 붙임·벽에 건 표시를 뗀 품목 id */
const baseIdOf = (itemId: string) => itemId.replace(WALL_MARK_RE, '').replace(DESK_FLIP_MARK, '').split(PART_JOIN_MARK)[0]

/** 품목 id(책상 뒤집기·파티션 이어 붙임 표시 포함) → 그림 이름. 새 그림이 없으면 null(= 코드 그림).
 *  칸과 크기가 안 맞던 21종은 12-08 다시 받아(그림판 크기는 가구마다 다르고 png에서 읽는다) 모두 새 그림을 쓴다 */
export function officeKeyOf(itemId: string): string | null {
  const id = baseIdOf(itemId)
  const side = wallSideIn(itemId)
  if (side && WALL_ART[id]) {
    const other = side === 'L' ? 'R' : 'L'
    return OFFICE_ART[`${WALL_ART[id]}-${side}`] ? `${WALL_ART[id]}-${side}` : OFFICE_ART[`${WALL_ART[id]}-${other}`] ? `${WALL_ART[id]}-${other}` : null
  }
  if (isSeatDesk(id)) return OFFICE_ART[`${id}-back`] ? `${id}-back` : DESK_BACK_FALLBACK
  const key = ALIAS[id] ?? id
  const e = OFFICE_ART[key]
  return e && (e.kind === 'furniture' || e.kind === 'furniture-large') ? key : null
}

/** 그리기 방향 정규화 — 홀수는 반전, 짝수는 그대로. r0·r3은 앞모습, r1·r2는 뒷모습(`-ne`, 없으면 앞모습) */
export const isMirrored = (r: Rot) => r % 2 === 1

/** 뒷모습을 쓰는 방향 (r1 ↖ · r2 ↗). 앞모습이 ↙면 뒷모습은 ↗(r2 그대로, r1 반전), 앞모습이 ↘(FACES_SE·의자·자리 책상)면
 *  뒷모습은 ↖(r1 그대로, r2 반전) — 반전 규칙(isFlipped)은 앞모습과 같다 */
export const isBackView = (r: Rot) => r === 1 || r === 2
/** 이 방향에 쓸 한 장 — 뒷모습 방향이고 뒷모습이 있으면 뒷모습, 아니면 앞모습(대체) */
export const sheetFor = <T>(r: Rot, front: T | null, back: T | null): T | null => (isBackView(r) && back) || front

/** png가 ↘(= r3)를 보는 품목 — 앉는 가구(의자 `chair-*`는 따로. 빈백·해먹·스툴은 방향이 거의 없음)와,
 *  긴 변이 ↗로 그려진 1×2 이상 가구 (바닥 윤곽 왼팔·오른팔 길이로 찾음, 12-08 수치 점검). 다시 받은 21종은 앞면 ↙·긴 변 ↘라 없다 */
const FACES_SE = new Set([
  'sofa-green', 'sofa-pink', 'massage-chair', 'lv-folding-chair', 'hall-chair', 'lv-studio-sofa', 'lv-waiting-sofa', 'lv-reading-chair', 'lv-hall-bench',
  'aquarium', 'bookshelf', 'foosball', 'lv-dumbbell', 'lv-espresso-bar', 'lv-hall-of-fame', 'lv-reception', 'lv-salad-bar',
  'lv-tall-bookshelf', 'lv-tool-shelf', 'partition-low-fabric', 'partition-low-glass', 'partition-low-wood', 'partition-wall-brick', 'partition-wall-glass',
  'partition-wall-green', 'partition-wall-wood', 'rug-persian', 'space-console', 'tv',
])

/**
 * 이 그림을 좌우 반전해 그리는가. 자리 책상 뒷면(긴 변이 ↗)·의자·소파 그림은 r3 방향으로 그려져 반대로 —
 * 그대로 r0에 두면 의자가 책상 끝에 붙고 책상을 보지 않는다 (12-08 대표 확인)
 */
export const isFlipped = (itemId: string, r: Rot) => {
  const id = baseIdOf(itemId)
  return isMirrored(r) !== (isSeatDesk(id) || isChair(id) || FACES_SE.has(ALIAS[id] ?? id))
}

/** 의자는 한 장 전체를 등받이 층(직원 뒤)에 둔다 — 늘 화면 쪽을 보므로 등받이는 언제나 직원 뒤 */
const isChair = (itemId: string) => specOf(itemId).kind === 'chair' || itemId.startsWith('chair-')

/** 새 그림에서 책상 의자에 앉은 직원을 더 띄우는 높이(아트 px) — 모니터에 얼굴이 가리지 않게 (12-08 대표 요청).
 *  처음 12는 그림이 반 칸 뒤로 밀려 있던 때 값 — 그림을 앞 꼭짓점에 맞추며 의자가 8 내려와 같은 만큼 뺐다 */
const DESK_SIT_LIFT = 4
export const renewalSitLift = (itemId: string) => (isOfficeArtReady() && isChair(itemId) ? DESK_SIT_LIFT : 0)

/** 새 그림의 책상 뒷면은 모니터가 2칸 가운데에 하나 — 세트 의자·앉은 직원을 그 바로 뒤로 옮겨 그리는 칸 거리. 코드 그림은 의자 앞 칸에 모니터를 그려 [0, 0].
 *  그림을 다 읽기 전에는 코드 그림이 보이므로 옮기지 않는다 */
export const renewalSeatNudge = (items: readonly GridItem[], chair: GridItem): [number, number] => (isOfficeArtReady() ? seatNudgeOf(items, chair) : [0, 0])

/** 이 층이 비는가 — 의자는 등받이 층에 한 장(등받이 부품이 없는 코드 그림이면 좌석 층에) */
export const isEmptyLayer = (itemId: string, role: 'seat' | 'back' | undefined, hasBack: boolean) => !!role && isChair(itemId) && (role === 'seat') === hasBack

/**
 * png 한 장 → 품목 한 방향 그림. base = 같은 품목·방향·층의 코드 그림(깊이 상자·차지 칸을 그대로 쓴다).
 * 그림 기준점(anchor)을 차지 칸 마름모의 앞 꼭짓점 높이·가운데 가로에 맞춘다 — PixelLab 그림은 칸 크기 그대로라
 * 맨 아래 점이 가구 앞 모서리다. 칸 가운데에 맞추면 반 칸 뒤로 밀려 벽 쪽 가구가 벽에 올라가 보인다(12-08 대표 지적).
 * hasBack = 코드 그림에 등받이 층이 있다
 */
export function officePixels(itemId: string, sheet: Cv, entry: OfficeEntry, r: Rot, base: ItemPixels, role?: 'seat' | 'back', hasBack = false): ItemPixels {
  const { w, d } = base
  if (isEmptyLayer(itemId, role, hasBack)) return { ...base, cv: new Cv(1, 1), o: [0, 0], box: { ...base.box, h: 0 } }
  const side = wallSideIn(itemId)
  if (side && entry.kind === 'wall-mounted') return wallPixels(sheet, entry, side, base)
  const flip = isFlipped(itemId, r)
  const cv = new Cv(sheet.w, sheet.h)
  for (let y = 0; y < sheet.h; y++)
    for (let x = 0; x < sheet.w; x++) {
      const i = y * sheet.w + x
      if (sheet.has(i)) cv.write(y * sheet.w + (flip ? sheet.w - 1 - x : x), sheet.read(i))
    }
  const ax = flip ? sheet.w - 1 - entry.anchor[0] : entry.anchor[0]
  // 로컬 (0,0) 꼭짓점 = 기준점 − (칸 가운데 가로 (w−d)·HW/2, 앞 꼭짓점 높이 (w+d)·HH)
  // 앞 꼭짓점은 칸 가운데에서 (w−d)·HW/2 옆 — 반전 전 원본 그림 좌표로 바꿔 잰다
  const vx = entry.anchor[0] + ((flip ? -1 : 1) * (w - d) * HW) / 2
  const o: [number, number] = [ax - ((w - d) * HW) / 2, floorApexY(sheet, vx) - (w + d) * HH]
  return { cv, o, box: FILLS_FRONT.has(baseIdOf(itemId)) ? fillFront(base.box, w, d) : base.box, w, d, isPlaceholder: false }
}

/** 새 그림이 차지 칸 앞 모서리까지 꽉 차는 책장류 — 코드 그림의 얇은 상자(칸 뒤쪽 반 칸)만 쓰면 그림이 앞 칸 직원 쪽으로 더 나와 있어도
 *  앞뒤 순서가 정해지지 않아(placeMovers가 맨 뒤로 보냄) 앞 칸에 선 직원이 책장 뒤로 가려졌다 (12-14) */
const FILLS_FRONT = new Set(['bookshelf', 'lv-tall-bookshelf', 'lv-tool-shelf'])
const fillFront = (box: ItemPixels['box'], w: number, d: number): ItemPixels['box'] => ({ ...box, w: Math.max(box.w, w - box.x - 0.04), d: Math.max(box.d, d - box.y - 0.04) })

/**
 * 벽 소품 한 장: 그림 영역 가운데를 차지 칸이 닿은 벽 구간 가운데, 벽 밑변에서 WALL_LIFT 위에 맞춘다.
 * 로컬 (0,0) 꼭짓점이 벽 밑변 위에 있다 — 오른쪽 벽은 gx 쪽으로 w칸, 왼쪽 벽은 gy 쪽으로 d칸 이어진다.
 * 그림 쪽(-L/-R)이 놓인 벽과 다르면 좌우로 뒤집는다 (벽면 그림은 뒤집으면 반대 벽 그대로)
 */
function wallPixels(sheet: Cv, entry: OfficeEntry, side: WallSide, base: ItemPixels): ItemPixels {
  const flip = !entry.file.endsWith(`-${side}.png`)
  const cv = new Cv(sheet.w, sheet.h)
  for (let y = 0; y < sheet.h; y++)
    for (let x = 0; x < sheet.w; x++) {
      const i = y * sheet.w + x
      if (sheet.has(i)) cv.write(y * sheet.w + (flip ? sheet.w - 1 - x : x), sheet.read(i))
    }
  const [x0, y0, x1, y1] = entry.bbox
  const cx = flip ? sheet.w - (x0 + x1) / 2 : (x0 + x1) / 2
  const cy = (y0 + y1) / 2
  const half = (side === 'R' ? base.w : base.d) / 2
  const o: [number, number] = [Math.round(cx + (side === 'R' ? -1 : 1) * half * HW), Math.round(cy - half * HH + WALL_LIFT)]
  return { cv, o, box: base.box, w: base.w, d: base.d, isPlaceholder: false }
}

/**
 * 앞 꼭짓점 높이(manifest 기준점처럼 픽셀 줄의 아랫선) — 각 열 맨 아래 픽셀을 칸 마름모 아래 두 변(기울기 HH/HW)으로 감싼
 * V자의 꼭짓점. 맨 아래 점 하나(bbox 아래)만 보면 바닥이 넓은 줄·둥근 받침인 그림이 그만큼 앞으로 나와 보인다 (12-08 수치 점검)
 * 옅은 바닥 그림자(알파 128 미만)는 칸 밖으로 2~3px 번져 있어 빼고 잰다 — 넣으면 그만큼 떠 보인다 (12-09 68절)
 */
export function floorApexY(sheet: Cv, vx: number): number {
  let apex = -Infinity
  for (let x = 0; x < sheet.w; x++)
    for (let y = sheet.h - 1; y >= 0; y--)
      if (sheet.px[(y * sheet.w + x) * 4 + 3] >= 128) {
        apex = Math.max(apex, y + 1 + (Math.abs(x + 0.5 - vx) * HH) / HW)
        break
      }
  return Math.round(apex)
}

/** 그림 한 장 (바닥·벽지·벽 소품·외관도). 스위치가 꺼졌거나·아직 안 읽었거나·그림이 없으면 null */
export function officeSheet(key: string): Cv | null {
  const e = OFFICE_ART[key]
  return (USE_RENEWAL_ART && ready && e && ready.get(e.file.split('/').pop()!)) || null
}

/** 뒷모습 파일 이름 — 앞모습 `<그림이름>.png` 옆의 `<그림이름>-ne.png` (같은 물건을 180° 돌린 모습, 같은 그림판 크기·바닥 기준점). manifest에는 없다 */
export const backFileOf = (file: string) => file.split('/').pop()!.replace(/\.png$/, '-ne.png')

/** 뒷모습 한 장. 아직 없으면 null(= 앞모습으로 대신 그린다) */
export function officeBackSheet(key: string): Cv | null {
  const e = OFFICE_ART[key]
  return (USE_RENEWAL_ART && ready && e && ready.get(backFileOf(e.file))) || null
}

/** 이 품목의 뒷모습 그림이 들어와 있다 */
export const hasBackArt = (itemId: string) => {
  const key = officeKeyOf(itemId)
  return !!key && !!officeBackSheet(key)
}

// ── 브라우저 전용: png → Cv ──
// 가구는 office 바로 아래, 바닥·벽지·벽 소품·외관은 종류별 하위 폴더 (scripts/office-art-sync.mts). 이름은 모두 달라 파일 이름으로 찾는다
const urls = () => import.meta.glob<string>('./office/**/*.png', { eager: true, query: '?url', import: 'default' })
let ready: Map<string, Cv | null> | null = null
let preloading: Promise<void> | null = null
const readyListeners = new Set<() => void>()

/** png 전부(240장 — 가구 170장 740KB + 바닥·벽·외관)를 한 번에 읽어 둔다. 앱 시작(main.tsx)에서 뒤로 시작하고, 사무실 장면(officeStage)은 다 읽은 뒤에 만든다 */
export function preloadOfficeArt(): Promise<void> {
  preloading ??= Promise.all(Object.entries(urls()).map(async ([path, url]) => [path.split('/').pop()!, await imageToCv(url).catch(() => null)] as const)).then((list) => {
    ready = new Map(list)
    for (const notify of readyListeners) notify()
  })
  return preloading
}

/** 스위치가 켜져 있고 png를 다 읽었다 (= 새 그림으로 그린다) */
export const isOfficeArtReady = () => USE_RENEWAL_ART && ready !== null

/** 다 읽으면 알린다 — 화면(useSyncExternalStore)이 읽기 전에 만든 썸네일을 다시 그리게. 구독하면 읽기도 시작한다 */
export function subscribeOfficeArt(notify: () => void): () => void {
  readyListeners.add(notify)
  if (USE_RENEWAL_ART) void preloadOfficeArt()
  return () => readyListeners.delete(notify)
}

/** 새 그림 한 방향 — r1·r2는 뒷모습이 있으면 그것. 스위치가 꺼졌거나·아직 안 읽었거나·그림이 없으면 null(= 코드 그림).
 *  withPets = false(동물이 따로 움직이는 장면)면 동물 없는 그림(`<그림이름>-empty`)이 있을 때 그것 */
export function officeItem(itemId: string, r: Rot, base: ItemPixels, role?: 'seat' | 'back', hasBack = false, withPets = true): ItemPixels | null {
  const found = officeKeyOf(itemId)
  const key = found && !withPets && OFFICE_ART[`${found}${PET_EMPTY}`] ? `${found}${PET_EMPTY}` : found
  const sheet = key && sheetFor(r, officeSheet(key), officeBackSheet(key))
  return sheet ? officePixels(itemId, sheet, OFFICE_ART[key], r, base, role, hasBack) : null
}

// ── 반려동물 (12-15) ──
/** 캣타워·방석 새 그림에는 쉬는 동물이 그려져 있다 — 동물이 나가 돌아다니면 집에 한 마리 더 보이고, 돌아오면 두 마리가 겹쳐 보였다.
 *  장면은 동물을 뺀 이 그림을 쓰고, 상점 썸네일은 동물이 있는 그림 그대로 */
const PET_EMPTY = '-empty'
/** 동물 한 장 그림 이름 — 왼쪽 아래를 보는 옆모습(오른쪽은 반전). 기준점(anchor) = 발끝 가운데 */
export const petArtKey = (kind: string, pose: string) => `pet-${kind}-${pose}`
/** 새 그림 집에서 동물이 쉬는 자리(아트 px): z = 발 높이, x = 칸 가운데에서 가로로 민 거리(반전 전).
 *  캣타워는 상점 그림 속 잠든 고양이 자리(칸 가운데보다 3px 왼쪽·바닥 위 37px — 쉬는 고양이 그림이 그 고양이다), 방석은 쿠션 가운데·5px */
const PET_PERCH: Record<string, { z: number; x: number }> = { 'cat-tower': { z: 37, x: -3 }, 'dog-bed': { z: 5, x: 0 } }
/** 이 방향으로 놓인 집의 쉬는 자리. 동물 없는 새 그림을 안 쓰면 null(= 코드 그림 높이) */
export function petPerch(itemId: string, r: Rot): { z: number; x: number } | null {
  const p = PET_PERCH[itemId]
  if (!p || !officeSheet(`${itemId}${PET_EMPTY}`)) return null
  return { z: p.z, x: isFlipped(itemId, r) ? -p.x : p.x }
}

/** 고정 그림 이름 (12-08 64절, 66절에 들어옴) — manifest에 이 이름으로 들어오면 코드 그림 대신 쓴다. 뒷모습은 없다(늘 한 방향) */
export const FIXED_ART = {
  /** 회의실 긴 탁자 — 나무 종류·길이(4~7칸)마다 한 장 */
  meetingTable: (kind: string, len: number) => `meet-table-${kind}-${len}`,
  podium: 'meet-podium',
}

/** 고정 그림 한 장(늘 r0, 반전 없음). 그림이 없으면 null(= 코드 그림).
 *  코드 그림 크기 그대로의 가이드 위에 그려 코드 그림 기준점(o)을 그대로 쓴다 — 바닥 V자로 재면 외곽선만큼(2px) 떠 보인다 (12-08 66절).
 *  그림판 크기가 코드 그림과 다르면 다른 가구처럼 바닥 V자로 맞춘다 */
export function officeFixed(key: string, base: ItemPixels): ItemPixels | null {
  const sheet = officeSheet(key)
  if (!sheet) return null
  if (sheet.w === base.cv.w && sheet.h === base.cv.h) return { ...base, cv: sheet, isPlaceholder: false }
  return officePixels(key, sheet, OFFICE_ART[key], 0, base)
}

/** 고정 그림 텍스처 이름 끝 — 새 그림이 들어오면 키를 바꿔 예전 텍스처를 다시 쓰지 않게 */
export const fixedArtSuffix = (key: string) => (officeSheet(key) ? '-n' : '')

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
