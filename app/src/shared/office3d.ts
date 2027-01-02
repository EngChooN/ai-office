// 3D 사무실 꾸미기 자료 — 놓은 가구·지은 방·벽지와 바닥·산 땅을 한 문서(Office3dDoc)로 저장한다.
// 예전 사무실의 칸 배치(shop.grid)와는 따로 둔다: 산 가구(shop.owned)는 함께 쓰지만 어느 쪽에 놓았는지는 서로 모른다.
// 화면(놓기 규칙)과 메인(저장·값 치르기)이 함께 쓰는 계산만 둔다. 테스트: scripts/office3dDecor.test.mts
import { isGridFurniture, shopItem, type ShopState } from './economy.ts'
import { tx, type TKey } from './i18n/index.ts'
import { isPolicy3d, type Policy3d } from './office3dPolicy.ts'
import { checkSites, type Sites3d } from './office3dSites.ts'
import type { News3d } from './office3dPaper.ts'
import { checkPrints, type Print3d } from './office3dPrints.ts'
import type { Starts3d } from './office3dStarts.ts'
import { checkTastes, type Tastes3d } from './office3dTastes.ts'
import type { Wishes3d } from './office3dWishes.ts'
import type { Works3d } from './office3dWorks.ts'

export type Rot4 = 0 | 1 | 2 | 3
export interface Spot3d {
  x: number
  z: number
  rot: Rot4
}
/** 놓은 물건. floor 0 = 건물 밖 마당 */
export interface Placed3d extends Spot3d {
  uid: string
  itemId: string
  floor: number
}
export const BUILD_KINDS = ['lounge', 'cafe', 'play', 'archive', 'gym', 'garden', 'lab', 'studio', 'nap', 'free'] as const
export type BuildKind = (typeof BUILD_KINDS)[number]
export interface BuiltRoom3d {
  id: string
  floor: number
  kind: BuildKind
  /** [서, 북, 동, 남] 칸 */
  r: [number, number, number, number]
  /** 목표 이용권으로 지은 방 — 값이 없고, 허물어도 돌려받지 않는다 */
  isFree?: true
}
export interface Finish3d {
  wall?: string
  floor?: string
}
export interface Office3dDoc {
  v: 1
  items: Placed3d[]
  /** 처음부터 있던 물건: 치웠거나(off) 옮긴 자리 */
  base: Record<string, 'off' | Spot3d>
  rooms: BuiltRoom3d[]
  surfaces: Record<string, Finish3d>
  /** 산 땅: 1 정원, 2 주차장, 3 별관 (순서대로 산다) */
  land: Land3d
  /** 올린 방 단계. 이름은 화면의 roomKey */
  grades: Record<string, Grade3d>
  /** 대표가 지은 방 이름. 열쇠는 화면의 roomKey */
  names?: Record<string, string>
  /** 3D에서만 파는 물건 (산 개수) — 메인만 바꾼다 */
  owned: Record<string, number>
  /** 오늘 받은 선물과 사건 보상 — 메인만 바꾼다 */
  today?: { day: string; got: string[] }
  /** 회사를 연 날 (YYYY-MM-DD) — 메인만 바꾼다 */
  founded?: string
  /** 하고 있는 공사 — 메인만 바꾼다 */
  works?: Works3d
  /** 직원들의 소원 — 메인만 바꾼다 */
  wishes?: Wishes3d
  /** 보상을 받은 도전 과제 — 메인만 바꾼다 */
  goals?: string[]
  /** 함께한 계절 행사 — 메인만 바꾼다 */
  seasons?: string[]
  /** 목표로 시작한 프로젝트 (열쇠는 프로젝트 id) — 메인만 바꾼다 */
  starts?: Starts3d
  /** 프로젝트 건물의 모습 */
  sites?: Sites3d
  /** 주간 신문이 견줄 지난 모습과 펴 본 기록 — 메인만 바꾼다 */
  news?: News3d
  /** 대표가 바꾼 직원 취향 (열쇠는 직원 번호). AI에게는 보내지 않는다 */
  tastes?: Tastes3d
  /** 본뜬 방 보관함 */
  prints?: Print3d[]
  /** 회사 방침 (없으면 free) */
  policy?: Policy3d
  /** 이달에 일을 가장 많이 끝낸 직원 — 저장하지 않고 메인이 실제 기록으로 채워 보낸다 */
  best?: Best3d
  /** 이달의 순위 2·3등 (best와 같은 때 채운다. 옛 회사 PC는 보내지 않는다) */
  runners?: Best3d[]
}
/** 옛 회사 PC가 보낸 문서에 없는 칸을 채운다 */
export const fullDoc = (doc: Office3dDoc | null | undefined): Office3dDoc => (doc?.grades ? doc : { ...EMPTY_OFFICE_3D, ...doc })
export type Land3d = 0 | 1 | 2 | 3
export type Grade3d = 2 | 3
export interface Best3d {
  staffId: string
  n: number
}
export const EMPTY_OFFICE_3D: Office3dDoc = { v: 1, items: [], base: {}, rooms: [], surfaces: {}, land: 0, grades: {}, owned: {} }
/** 앨범 사진. key가 같은 순간은 한 번만 남는다: level:7 · move:4(이사한 건물 단계) · tier:2 · land:1 · room · grade · party:2026-12-30 · year:2026-12-30 · town:2 · season:2026-winter · shot:시각 */
export interface Photo3d {
  key: string
  ts: number
  /** JPEG data URL */
  image: string
}
export const ALBUM_MAX = 40
const PHOTO_MAX_CHARS = 300_000
export const isPhotoKey = (v: unknown): v is string => typeof v === 'string' && /^(level:\d{1,2}|move:[2-7]|tier:[1-4]|town:[1-4]|season:\d{4}-(spring|summer|autumn|winter)|land:[1-3]|room|grade|(party|year):\d{4}-\d{2}-\d{2}|shot:\d{10,15})$/.test(v)
export const isPhotoImage = (v: unknown): v is string => typeof v === 'string' && v.length <= PHOTO_MAX_CHARS && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(v)

const MAN = 10_000
/** 방 값 (한 칸) */
export const ROOM_PRICE: Record<BuildKind, number> = { lounge: 120 * MAN, cafe: 160 * MAN, play: 160 * MAN, archive: 120 * MAN, gym: 180 * MAN, garden: 140 * MAN, lab: 200 * MAN, studio: 200 * MAN, nap: 150 * MAN, free: 80 * MAN }
/** 땅 값: 정원, 주차장, 별관 */
export const LAND_PRICES: readonly number[] = [100_000_000, 200_000_000, 400_000_000]
export const LAND_MAX = LAND_PRICES.length
/** 방 단계 값: 2단계, 3단계로 올릴 때 */
export const GRADE_PRICE: Record<Grade3d, number> = { 2: 5000 * MAN, 3: 15000 * MAN }
/** 그 단계까지 들어간 코인 */
export const gradeCost = (g: Grade3d | undefined) => (g ? GRADE_PRICE[2] : 0) + (g === 3 ? GRADE_PRICE[3] : 0)
/** 평판마다 하루 손님 수와 손님 한 명의 선물 */
export const GUESTS = [1, 2, 3, 4, 5] as const
export const GIFTS = [100 * MAN, 120 * MAN, 150 * MAN, 200 * MAN, 300 * MAN] as const
/** 방 한 변의 가장 짧은·긴 칸 */
export const ROOM_MIN = 3
export const ROOM_MAX = 14
/** 지을 수 있는 칸의 끝 (땅 전체) */
const BOUNDS = [-26, -14, 33, 13] as const
/** 산 땅의 서쪽 끝 */
export const LAND_EDGES = [-34, -43, -52] as const
const MAX_GRADES = 200
const MAX_NAMES = 200
/** 방 이름의 가장 긴 글자 수 */
export const ROOM_NAME_MAX = 20
/** 줄바꿈 같은 보이지 않는 글자를 빼고 앞뒤 빈칸을 자른다 */
export const cleanRoomName = (v: string) => [...v.replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, ' ').trim()].slice(0, ROOM_NAME_MAX).join('').trim()
const MAX_ITEMS = 1200
const MAX_ROOMS = 40
const MAX_BASE = 3000

export const roomCells = (r: BuiltRoom3d['r']) => (r[2] - r[0]) * (r[3] - r[1])
export const roomCost = (r: Pick<BuiltRoom3d, 'kind' | 'r' | 'isFree'>) => (r.isFree ? 0 : roomCells(r.r) * ROOM_PRICE[r.kind])
/** 방과 방 단계, 땅에 들어간 코인 */
export const docCost = (d: Pick<Office3dDoc, 'rooms' | 'land' | 'grades'>) =>
  d.rooms.reduce((a, r) => a + roomCost(r), 0) + Object.values(d.grades).reduce((a, g) => a + gradeCost(g), 0) + LAND_PRICES.slice(0, d.land).reduce((a, n) => a + n, 0)

// ── 3D에서만 파는 물건 ──

export const INDOOR_CATS = ['rest', 'work', 'store', 'plant', 'light', 'fun', 'deco'] as const
export const YARD_CATS = ['tree', 'flower', 'seat', 'play', 'use', 'path'] as const
export type Cat3d = (typeof INDOOR_CATS)[number] | (typeof YARD_CATS)[number]
export type Source3d = 'guest' | 'parcel' | 'season' | 'goal'
export interface Extra3d {
  id: string
  /** 3D 모형 이름 */
  model: string
  price: number
  minLevel: number
  cat: Cat3d
  isYard: boolean
  /** 평판이 이만큼 올라야 살 수 있다 */
  minTier: number
  /** 팔지 않는다: 손님·택배·계절 행사·도전 과제로만 온다 */
  from?: Source3d
}
const extras = (isYard: boolean, cat: Cat3d, rows: readonly (readonly [model: string, man: number, level?: number])[]): Extra3d[] =>
  rows.map(([model, man, minLevel = 1]) => ({ id: `d3-${isYard ? 'yard-' : ''}${model}`, model, price: man * MAN, minLevel, cat, isYard, minTier: 0 }))
/** 평판이 오르면 열리는 물건 */
const famous = (isYard: boolean, minTier: number, cat: Cat3d, model: string, man: number): Extra3d => ({ id: `d3-${isYard ? 'yard-' : ''}${model}`, model, price: man * MAN, minLevel: 1, cat, isYard, minTier })
/** 상점에 없는 물건: 손님이 두고 가거나, 택배 상자에 들어 있거나, 계절 행사와 도전 과제에서 받는다 */
const presents = (from: Source3d, rows: readonly (readonly [cat: Cat3d, model: string])[]): Extra3d[] => rows.map(([cat, model]) => ({ id: `d3-${model}`, model, price: 0, minLevel: 1, cat, isYard: false, minTier: 0, from }))

export const EXTRAS_3D: readonly Extra3d[] = [
  famous(false, 1, 'deco', 'guestBook', 300),
  famous(false, 2, 'fun', 'mascot', 1200),
  famous(false, 3, 'deco', 'bigGlobe', 3000),
  famous(false, 4, 'plant', 'goldTree', 8000),
  famous(true, 1, 'path', 'welcomeArch', 900),
  famous(true, 2, 'flower', 'flowerClock', 2000),
  famous(true, 3, 'play', 'hotAirBalloon', 4500),
  famous(true, 4, 'use', 'fountain', 10000),
  ...presents('guest', [['deco', 'nestingDolls'], ['deco', 'luckyCat'], ['deco', 'snowGlobe'], ['deco', 'musicBox'], ['deco', 'cuckooClock'], ['light', 'paperMoon']]),
  ...presents('parcel', [['fun', 'toyTrain'], ['fun', 'robotDog'], ['deco', 'bigDuck'], ['deco', 'orrery'], ['fun', 'bubbleMachine'], ['light', 'ufoLamp']]),
  // 봄·여름·가을·겨울 순서 (office3dEvents의 SEASON_ITEM)
  ...presents('season', [['light', 'petalLamp'], ['deco', 'poolFloat'], ['deco', 'scarecrow'], ['deco', 'giftSled']]),
  ...presents('goal', [['light', 'starLamp'], ['deco', 'crystalGlobe'], ['deco', 'crown'], ['deco', 'newsStand']]),
  ...extras(false, 'rest', [['armchair', 500], ['cornerSofa', 1400], ['pouf', 180], ['eggChair', 1100], ['rocking', 600], ['sideTable', 220], ['barTable', 400], ['lowTable', 350], ['tepee', 1000], ['footBath', 1200]]),
  ...extras(false, 'work', [['standDesk', 900], ['drafting', 850], ['printer', 550], ['rack', 1400], ['backdrop', 750], ['booth', 2400, 5], ['monitors', 2900, 7], ['printer3d', 2100, 7]]),
  ...extras(false, 'store', [['lockers', 650], ['files', 400], ['cabinet', 600], ['snackBar', 850], ['drinkCart', 700], ['bunCart', 780], ['ramenBar', 1800, 4]]),
  ...extras(false, 'plant', [['plantShelf', 680], ['planter', 320]]),
  ...extras(false, 'light', [['moonLamp', 320]]),
  ...extras(false, 'fun', [['golf', 620], ['guitar', 900], ['gymBike', 1500], ['drum', 2600, 7], ['miniTramp', 580], ['boardGame', 760], ['hoopGame', 1300], ['danceMachine', 2200, 3], ['airHockey', 1900, 3], ['photoBooth', 1700, 4], ['karaoke', 3200, 5]]),
  ...extras(false, 'deco', [['balloons', 140], ['flags', 340], ['banner', 220], ['cake', 260]]),
  ...extras(true, 'tree', [['oak', 180], ['birch', 210], ['blossom', 450], ['maple', 360], ['ginkgo', 360], ['pine', 240], ['palm', 600], ['fruit', 540], ['topiary', 300]]),
  ...extras(true, 'flower', [['flowers', 90], ['tulips', 90], ['lavender', 90], ['bush', 75], ['hedge', 150], ['planter', 270], ['gardenBed', 330], ['roseArch', 700]]),
  ...extras(true, 'seat', [['bench', 270], ['parasol', 720], ['picnic', 510], ['hammock', 570], ['campTent', 1050], ['campfire', 360], ['bbq', 630], ['gazebo', 2700, 5], ['pergola', 1800, 5]]),
  ...extras(true, 'play', [['swing', 960], ['slide', 1170], ['seesaw', 540], ['hoop', 840], ['trampoline', 900], ['sandbox', 420], ['telescope', 750]]),
  ...extras(true, 'use', [['lamp', 330], ['mailbox', 150], ['bikeRack', 480], ['dogHouse', 660], ['kiosk', 2250], ['foodTruck', 3900, 5], ['busStop', 1200, 7], ['charger', 1350, 7], ['solar', 1050, 7]]),
  ...extras(true, 'path', [['stepStone', 45], ['pathTile', 30], ['woodDeck', 120], ['fence', 120], ['garland', 450], ['snowman', 270], ['balloonArch', 720], ['statue', 1200], ['windmill', 1650], ['smallFountain', 1800], ['pond', 1350]]),
]
const EXTRA_BY_ID = new Map(EXTRAS_3D.map((e) => [e.id, e]))
export const extra3d = (id: string) => EXTRA_BY_ID.get(id)

export const extraName = (e: Extra3d) => tx(`d3.item.${e.model}`, e.model)

/** 장부에 남기는 글 (화면에서는 ledgerText가 지금 언어로 바꾼다) */
export const BUILD_LABEL = '사무실 공사'
export const UNBUILD_LABEL = '사무실 공사 되돌림'
export const GIFT_LABEL = '손님 선물'
export const EVENT_LABEL = { parcel: '택배 상자', tour: '견학단 방문', year: '창립 기념일', party: '축하 파티', season: '계절 행사' } as const
export const WISH_LABEL = '직원 소원'
export const GOAL_LABEL = '도전 과제'
export const START_STEP_LABEL = '목표 할 일'
export const START_DONE_LABEL = '목표 달성'

export const isPlaceable3d = (itemId: string) => EXTRA_BY_ID.has(itemId) || isGridFurniture(itemId)
/** 가진 개수 (3D 전용은 문서에, 상점 가구는 상점에) */
export const ownedOf = (doc: Office3dDoc, shop: Pick<ShopState, 'owned'>, itemId: string) => (EXTRA_BY_ID.has(itemId) ? doc.owned[itemId] : shop.owned[itemId]) ?? 0

// ── 저장 전 확인 ──

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isQuarter = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v * 4)
const isRot = (v: unknown): v is Rot4 => v === 0 || v === 1 || v === 2 || v === 3
const isId = (v: unknown, max = 200): v is string => typeof v === 'string' && v.length > 0 && v.length <= max && v !== '__proto__'
const isFloor = (v: unknown, min: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= 6
const spotOf = (v: Record<string, unknown>): Spot3d | null => (isQuarter(v.x) && isQuarter(v.z) && isRot(v.rot) && v.x >= LAND_EDGES[2] && v.x <= BOUNDS[2] && v.z >= BOUNDS[1] && v.z <= BOUNDS[3] ? { x: v.x, z: v.z, rot: v.rot } : null)

function roomOf(v: unknown): BuiltRoom3d | null {
  if (!isObject(v) || !isId(v.id) || !v.id.startsWith('built:') || !isFloor(v.floor, 1) || !BUILD_KINDS.includes(v.kind as BuildKind)) return null
  if (!Array.isArray(v.r) || v.r.length !== 4 || !Array.from(v.r).every((n) => Number.isInteger(n))) return null
  const [a, b, c, d] = v.r as [number, number, number, number]
  if (a < BOUNDS[0] || b < BOUNDS[1] || c > BOUNDS[2] || d > BOUNDS[3]) return null
  if ([c - a, d - b].some((n) => n < ROOM_MIN || n > ROOM_MAX)) return null
  return { id: v.id, floor: v.floor, kind: v.kind as BuildKind, r: [a, b, c, d], ...(v.isFree === true ? { isFree: true } : {}) }
}

/** 화면이 보낸 문서를 다시 만든다: 모르는 값·안 산 물건이 있으면 null. 산 개수·오늘 받은 것·회사를 연 날·공사·소원·과제는 늘 저장된 값을 쓴다 */
export function checkDoc(input: unknown, prev: Office3dDoc, shop: Pick<ShopState, 'owned'>): Office3dDoc | null {
  if (!isObject(input) || !Array.isArray(input.items) || !Array.isArray(input.rooms) || !isObject(input.base) || !isObject(input.surfaces)) return null
  if (input.items.length > MAX_ITEMS || input.rooms.length > MAX_ROOMS || Object.keys(input.base).length > MAX_BASE) return null
  const used = new Map<string, number>()
  const uids = new Set<string>()
  const items: Placed3d[] = []
  for (const v of input.items as unknown[]) {
    if (!isObject(v) || !isId(v.uid) || uids.has(v.uid) || !isId(v.itemId) || !isFloor(v.floor, 0) || !isPlaceable3d(v.itemId)) return null
    const spot = spotOf(v)
    const n = (used.get(v.itemId) ?? 0) + 1
    if (!spot || n > ownedOf(prev, shop, v.itemId)) return null
    used.set(v.itemId, n)
    uids.add(v.uid)
    items.push({ uid: v.uid, itemId: v.itemId, floor: v.floor, ...spot })
  }
  const rooms: BuiltRoom3d[] = []
  for (const v of input.rooms as unknown[]) {
    const room = roomOf(v)
    if (!room || rooms.some((q) => q.id === room.id || (q.floor === room.floor && q.r[0] < room.r[2] && room.r[0] < q.r[2] && q.r[1] < room.r[3] && room.r[1] < q.r[3]))) return null
    rooms.push(room)
  }
  const base: Office3dDoc['base'] = {}
  for (const [key, v] of Object.entries(input.base)) {
    const spot = v === 'off' ? 'off' : isObject(v) ? spotOf(v) : null
    if (!isId(key) || !spot) return null
    base[key] = spot
  }
  const surfaces: Office3dDoc['surfaces'] = {}
  for (const [key, v] of Object.entries(input.surfaces)) {
    if (!isId(key) || !isObject(v)) return null
    const out: Finish3d = {}
    for (const [slot, category] of [['wall', 'wallpaper'], ['floor', 'floor']] as const) {
      const id = v[slot]
      if (id === undefined) continue
      if (!isId(id) || shopItem(id)?.category !== category || !shop.owned[id]) return null
      out[slot] = id
    }
    if (out.wall || out.floor) surfaces[key] = out
  }
  const land = input.land ?? 0
  if (land !== 0 && land !== 1 && land !== 2 && land !== 3) return null
  // 옛 화면은 grades를 모른다 — 빼고 보내면 저장된 값을 그대로 둔다
  const from = input.grades ?? prev.grades
  if (!isObject(from) || Object.keys(from).length > MAX_GRADES) return null
  const grades: Office3dDoc['grades'] = {}
  for (const [key, g] of Object.entries(from)) {
    if (!isId(key) || (g !== 2 && g !== 3)) return null
    grades[key] = g
  }
  // 옛 화면은 방 이름도 모른다
  const named = input.names ?? prev.names ?? {}
  if (!isObject(named) || Object.keys(named).length > MAX_NAMES) return null
  const names: Record<string, string> = {}
  for (const [key, v] of Object.entries(named)) {
    if (!isId(key) || typeof v !== 'string') return null
    const name = cleanRoomName(v)
    if (name) names[key] = name
  }
  // 옛 화면은 방침도 모른다
  const policy = input.policy ?? prev.policy
  if (policy !== undefined && !isPolicy3d(policy)) return null
  // 옛 화면은 프로젝트 건물도 모른다
  const sites = input.sites === undefined ? prev.sites : checkSites(input.sites)
  if (sites === null) return null
  // 옛 화면은 취향과 본뜬 방도 모른다
  const tastes = input.tastes === undefined ? prev.tastes : checkTastes(input.tastes)
  const prints = input.prints === undefined ? prev.prints : checkPrints(input.prints)
  if (tastes === null || prints === null) return null
  return { v: 1, items, base, rooms, surfaces, land, grades, ...(Object.keys(names).length ? { names } : {}), owned: prev.owned, ...(policy ? { policy } : {}), ...(tastes ? { tastes } : {}), ...(prints ? { prints } : {}), ...(prev.news ? { news: prev.news } : {}), ...(prev.goals ? { goals: prev.goals } : {}), ...(prev.starts ? { starts: prev.starts } : {}), ...(sites ? { sites } : {}), ...(prev.seasons ? { seasons: prev.seasons } : {}), ...(prev.today ? { today: prev.today } : {}), ...(prev.founded ? { founded: prev.founded } : {}), ...(prev.works ? { works: prev.works } : {}), ...(prev.wishes ? { wishes: prev.wishes } : {}) }
}

/** 방 종류의 이름 */
export const ROOM_LABEL: Record<BuildKind, TKey> = { lounge: 'v3office.d3.room.lounge', cafe: 'v3office.d3.room.cafe', play: 'v3office.d3.room.play', archive: 'v3office.d3.room.archive', gym: 'd3.room.gym', garden: 'd3.room.garden', lab: 'd3.room.lab', studio: 'd3.room.studio', nap: 'd3.room.nap', free: 'd3.room.free' }
