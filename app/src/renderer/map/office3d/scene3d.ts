// 3D 사무실 장면 — 카메라·빛·그리기·누르기를 맡는다. 화면 글자와 단추는 Office3dView(React)가 이 위에 그린다.
// 실제 회사 자료를 받기만 한다: 여기서 직원·업무를 바꾸는 일은 없다
import * as T from 'three'
import type { TimeOfDay } from '@shared/dayNight'
import { ROOM_MIN, type Rot4 } from '@shared/office3d'
import type { Event3d } from '@shared/office3dEvents'
import type { Print3d } from '@shared/office3dPrints'
import { POLICY_COLORS, type Policy3d } from '@shared/office3dPolicy'
import type { Season3d } from '@shared/office3dSeasons'
import { drawLoop, restNow } from '@/lib/resting'
import type { View } from '@/store'
import { Batcher, freeObject } from './batch'
import { checkResize, checkRoom, checkSpot, doorZone, overlaps, rectOf, roomAt, zoneAt, type No3d } from './build3d'
import { buildCompany, eraOf, shellPlan } from './company3d'
import { Unveiling, type Guest3d } from './move3d'
import { buildOutdoors, buildWalls, buildYard, entryCells, FLOOR_H, Grounds, type Outdoors, type Walls, type Yard } from './building'
import { catOf, isFlatItem, modelRefOf, type ModelRef } from './catalog3d'
import { Projects, type Project3d } from './projects3d'
import { furnish, placeRef, solidsOf, type Decor3d, type Furnished, type Movable, type PropCounts } from './furniture'
import { footOf } from './make3d'
import { makeModels, type Models, type ModelWords } from './models'
import { boundsOf, Movers } from './motion3d'
import { makeNav, type Point, type Solid } from './nav3d'
import { HEAT_COLORS } from './heat3d'
import { People, type Check3d, type Friends, type Person3d, type Say3d, type Script3d } from './people3d'
import type { PersonLook } from './look3d'
import { Secretary3d } from './secretary3d'
import { buildSeason, Falling, policyFlags } from './season3d'
import { Confetti, Visitors, type Visitor3d } from './visitors'
import { insideFoot, planKey, type Door, type Floor3d, type Plan3d, type Rect, type Room3d } from './plan3d'
import { shopModels } from './shopModels'
import { makeTiles } from './surfaces'
import { Works, type Site3d } from './works3d'

export type Pick3d = { kind: 'staff'; id: string } | { kind: 'prop'; view: View } | { kind: 'building' } | { kind: 'best' } | { kind: 'paper' } | { kind: 'project'; id: string } | { kind: 'guest'; id: string } | { kind: 'event'; event: Event3d } | { kind: 'result'; id: string }
/** 꾸미기 도구. moving = 놓여 있던 물건을 옮기는 중 */
export type Tool3d =
  | { kind: 'pick' }
  | { kind: 'place'; ref: ModelRef; rot: Rot4; isFlat: boolean; isYard: boolean; isIndoor?: boolean; moving: string | null }
  | { kind: 'room' }
  /** 본뜬 방을 통째로 놓는다 */
  | { kind: 'print'; print: Print3d }
  /** 지은 방의 변이나 모서리를 끌어 크기를 바꾼다 */
  | { kind: 'resize'; id: string }
  | { kind: 'finish' }
export type ToolEvent3d =
  | { type: 'select'; key: string | null }
  | { type: 'place'; floor: number; x: number; z: number; rot: Rot4 }
  | { type: 'turn'; key: string; floor: number; x: number; z: number; rot: Rot4 }
  | { type: 'room'; floor: number; r: Rect }
  /** out = 문 앞이라 놓지 못하는 가구의 번째 */
  | { type: 'print'; floor: number; r: Rect; out: number[] }
  /** out = 새 벽 밖이나 문 앞에 걸려 치울 물건 */
  | { type: 'resize'; id: string; r: Rect; out: string[] }
  | { type: 'zone'; id: string }
  /** 지금 가리키는 자리에 놓을 수 없는 까닭과, 그리는 방의 칸 */
  | { type: 'hover'; no: No3d | null; r: Rect | null }
export interface World3d extends Decor3d {
  plan: Plan3d
  /** 보는 층. null = 건물 밖 */
  floor: number | null
  colorOf: (teamId: string) => string | undefined
  counts: PropCounts
  /** 이달의 직원 (액자에 그린다) */
  best: Best3dView | null
  site: Site3d
  /** 동네 단계 */
  town: number
  /** 거리에 세울 프로젝트 건물, 정문에서 가까운 자리부터 */
  projects: readonly Project3d[]
  /** 이사하는 날 앞마당에 나올 직원 */
  crowd: readonly Guest3d[]
}
export interface Best3dView {
  title: string
  name: string
  count: string
  look: PersonLook
  color: string
}
interface Options {
  words: ModelWords
  readonly isCalm: boolean
  /** 손가락으로 쓰는 기기: 물건은 자리를 짚은 뒤 단추로 놓고, 화질은 한 단계 낮게 시작한다 */
  isTouch: boolean
  /** 휴대폰·비서 작은 창: 나무와 오가는 사람을 줄이고 그림 품질을 낮춘다 */
  isLight: boolean
  /** 화면 아래에 떠서 그림을 가리는 것(폰 아래 탭)의 높이를 알려 주는 칸 — 그만큼 위로 가운데를 맞춘다 */
  foot: HTMLElement | null
  onPick: (pick: Pick3d, x: number, y: number) => void
  onTool: (e: ToolEvent3d) => void
  /** 매번 그린 뒤 — 이름표 자리를 맞춘다 */
  onFrame: () => void
  /** 손님이 오가거나 한마디 할 때 */
  onVisitors: (list: Visitor3d[]) => void
  /** 직원이 놀이 기구를 쓰기 시작할 때 */
  onPlay: (model: string) => void
  /** 직원이 말하거나 잠들 때 */
  onSay: (list: Say3d[]) => void
  /** 미리 쓴 이야기를 나누기 시작했다 */
  onTold: (id: string) => void
  /** 그래픽 장치를 잃었을 때 */
  onLost: () => void
}

const TILT = 0.64
const DISTANCE = 90
const MIN_ZOOM = 0.45
const MAX_ZOOM = 3.4
/** 그래픽 장치를 잃고 이만큼 기다려도 안 돌아오면 포기한다 */
const LOST_WAIT_MS = 6000
/** 끌기로 보는 움직임 (px) */
const DRAG_PX = 6
/** 60장. 30장이면 걷는 직원이 뚝뚝 끊겨 보인다 (2027-01-02) */
const FAST_GAP_MS = 12
/** 한 번에 움직이는 가장 긴 시간 — 이보다 길면 벽을 건너뛴다 */
const STEP_SECONDS = 0.06
/** 30장: 기기가 60장을 못 따라가거나, 휴대폰을 한동안 만지지 않을 때 — 배터리와 열을 아낀다. 다른 앱을 쓰는 동안은 4장 (lib/resting) */
const CALM_GAP_MS = 29
const IDLE_AFTER_MS = 60_000
/** 그린 간격의 가운데 값이 이보다 길면 60장을 못 따라가는 기기로 본다 */
const SMOOTH_GAP_MS = 24
/** 문을 연 직후에는 모형을 만드느라 느리므로 재지 않는다 */
const WARM_UP_MS = 5000
/** 누를 수 있는 거리 (px) */
const PICK_PX = 34
/** 화질 단계: [선명도 상한, 그림자 크기, 그림자를 몇 장마다]. 느린 기기에서 스스로 내려간다 */
const QUALITY = [
  [2, 4096, 1],
  [1.5, 2048, 2],
  [1.15, 1024, 4],
  [1, 1024, 0],
] as const
const SLOW_GAP_MS = 42

interface Light {
  sky: string
  ground: string
  ambient: number
  sun: string
  strength: number
  from: readonly [number, number, number]
  windows: number
}
const LIGHTS: Record<TimeOfDay, Light> = {
  day: { sky: '#ffffff', ground: '#e4e9f2', ambient: 1.95, sun: '#ffffff', strength: 1.75, from: [15, 34, 24], windows: 0 },
  evening: { sky: '#f7f5fb', ground: '#eeeff6', ambient: 2.2, sun: '#ffdcaa', strength: 1.75, from: [28, 23, 18], windows: 0.8 },
  night: { sky: '#93aee6', ground: '#4d5f8c', ambient: 1.2, sun: '#bfd0ff', strength: 0.95, from: [-12, 32, 26], windows: 1.25 },
}
const LAMP_COUNT = 8
const PROJECT_ZOOM = 1.7
/** 밖을 볼 때 한 화면에 함께 담는 프로젝트 건물 수 */
const NEAR_PROJECTS = 2
/** 레벨이 올랐을 때 새 건물이 솟는 시간 */
const RISE_SECONDS = 1.6
const MARK = { ok: '#0A64D6', bad: '#e04a3f' } as const
/** 물건을 놓는 간격 (칸) */
const STEP = 0.25
const CHEER_SECONDS = 6
/** 방 크기를 바꾸는 손잡이를 잡는 거리 (칸) */
const GRIP = 0.8
const GRIP_TOUCH = 1.3
/** 색 지도가 깔리는 높이(러그 위)와 벽에서 띄우는 폭 */
const HEAT_Y = 0.07
const HEAT_GAP = 0.2
const PHOTO = [640, 400] as const
const PHOTO_QUALITY = 0.82
/** 이사 사진에서 건물 대각선에 견준 화면 반쪽 */
const MOVE_HALF = 0.62
const MOVE_PX = 1000
/** 투명하지 않은 부분만 */
function drawnRect(canvas: HTMLCanvasElement): { x: number; y: number; w: number; h: number } {
  const { width: W, height: H } = canvas
  const px = canvas.getContext('2d')?.getImageData(0, 0, W, H).data
  let [x0, y0, x1, y1] = [W, H, 0, 0]
  if (px)
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++)
        if (px[(y * W + x) * 4 + 3] > 20) {
          x0 = Math.min(x0, x)
          x1 = Math.max(x1, x + 1)
          y0 = Math.min(y0, y)
          y1 = Math.max(y1, y + 1)
        }
  return x1 > x0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : { x: 0, y: 0, w: W, h: H }
}
/** 앨범에 방을 찍을 때의 확대 */
const ROOM_ZOOM = 1.9
const LAND_ZOOM = 1.15
const PORTRAIT_PX = 220
/** 물건이 이 안쪽에 있으면 보이는 것으로 친다 — 위 단추 줄과 아래 기능 바를 뺀 자리 (px) */
const PROP_EDGE = { side: 60, top: 150, bottom: 150 }
const THUMB_PX = 144
const toScreen = (n: number) => Math.min(255, Math.round((n <= 0.0031308 ? n * 12.92 : 1.055 * n ** (1 / 2.4) - 0.055) * 255))
const snap = (n: number) => Math.round(n / STEP) * STEP

export class Office3dScene {
  readonly canvas = document.createElement('canvas')
  private readonly renderer: T.WebGLRenderer
  private readonly scene = new T.Scene()
  private readonly camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 260)
  private readonly hemi = new T.HemisphereLight()
  private readonly sun = new T.DirectionalLight()
  private readonly lamps: T.PointLight[]
  private readonly K: Models
  private readonly grounds: Grounds
  private readonly batcher: Batcher
  /** 물건의 움직이는 부품 (물줄기·불꽃·바람개비…) */
  private readonly movers = new Movers()
  private isRebuilt = true
  /** 땅과 동네 — 위층을 볼 때 통째로 내려간다 */
  private readonly outside = new T.Group()
  private readonly inside = new T.Group()
  private readonly facades = new T.Group()
  private outdoors: Outdoors | null = null
  private outdoorsKey = ''
  private world: World3d | null = null
  private shellKey = ''
  private furnishKey = ''
  private yardKey = ''
  private yard: Yard | null = null
  private works: Works | null = null
  private worksKey = ''
  private tool: Tool3d | null = null
  private ghost: T.Group | null = null
  private ghostKey = ''
  /** 놓을 자리·고른 물건·그리는 방을 바닥에 칠한다 */
  private readonly mark = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ transparent: true, opacity: 0.4, depthWrite: false, depthTest: false }))
  private selected: string | null = null
  private hoverKey = ''
  /** 방금 놓은 자리. 거기 그대로 있는 동안은 놓은 물건과 겹친다고 하지 않는다 */
  private placedAt: string | null = null
  private roomFrom: Point | null = null
  /** 끌고 있는 방의 변: -1 서·북, 1 동·남 */
  private grip: { x: -1 | 0 | 1; z: -1 | 0 | 1 } | null = null
  private readonly handles = new T.Group()
  /** 지금 배치에서 걸어서 갈 수 있는 자리 */
  private open: { seats: Point[]; skip: string | null } | null = null
  private secretary: Secretary3d | null = null
  private isPaperOut = false
  private paper: T.Object3D | null = null
  private isSecretaryBusy = false
  private readonly gearSeen = new Map<string, { desk?: string; chair?: string }>()
  private readonly visitors: Visitors
  /** 깜짝 사건으로 놓인 물건 */
  private party: { key: string; group: T.Group; points: Partial<Record<Event3d, T.Vector3>> } | null = null
  private events: readonly Event3d[] = []
  private season: Season3d | null = null
  private falling: Falling | null = null
  private fallKey = ''
  private policy: Policy3d = 'free'
  private confetti: Confetti | null = null
  /** 이사 장면과, 끝났다고 알려 줄 곳 */
  private moving: Unveiling | null = null
  private readonly onMoved: (() => void)[] = []
  private photos: { roomId: string | null; done: (image: string) => void }[] = []
  /** 레벨이 올라 건물이 솟는 중 (0~1) */
  private rise = 1
  private readonly ray = new T.Raycaster()
  private walls: Walls | null = null
  private place: Furnished | null = null
  private people: People | null = null
  private staff: readonly Person3d[] = []
  private friends: Friends = new Map()
  /** 색 지도: 방 바닥에 깔리는 색 */
  private readonly heat = new T.Group()
  private phase: TimeOfDay = 'day'
  private yaw = Math.PI / 4
  private yawTo = Math.PI / 4
  private checks: readonly Check3d[] = []
  private zoom = 1
  private zoomTo: number | null = null
  private readonly center = new T.Vector3()
  private goal: T.Vector3 | null = null
  private size = { w: 0, h: 0 }
  /** 화면 아래 가려진 높이(px) */
  private foot = 0
  private readonly projects: Projects
  private loop: ReturnType<typeof drawLoop> | null = null
  /** 앱 안의 전체화면 창이 사무실을 다 덮었다 */
  private isCovered = false
  private lostAt: number | null = null
  private last = 0
  private clock = 0
  private fastUntil = 0
  private quality = 0
  private gaps: number[] = []
  private slowRuns = 0
  /** 60장을 못 따라가 30장으로 그리는 중. 화면을 껐다 켜면 다시 60장부터 */
  private isHalf = false
  private openedAt = 0
  private drawn = 0
  private readonly pointers = new Map<number, { x: number; y: number }>()
  private isDragged = false
  private pinch = 0
  private readonly v = new T.Vector3()
  private readonly observer: ResizeObserver

  constructor(
    private readonly host: HTMLElement,
    private readonly options: Options,
  ) {
    this.canvas.className = 'absolute inset-0 block size-full touch-none'
    this.renderer = new T.WebGLRenderer({ canvas: this.canvas, antialias: true })
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = T.PCFSoftShadowMap
    this.K = makeModels(options.words)
    this.K.build = { ...shopModels(this.K), ...this.K.build }
    this.mark.rotation.x = -Math.PI / 2
    this.mark.renderOrder = 5
    this.mark.visible = false
    this.mark.userData.live = 1
    this.handles.userData.live = 1
    this.handles.visible = false
    for (let i = 0; i < 8; i++)
      for (const [size, color, order] of [[0.34, MARK.ok, 6], [0.23, '#ffffff', 7]] as const) {
        const o = new T.Mesh(new T.CircleGeometry(size, 24), new T.MeshBasicMaterial({ color, transparent: true, depthTest: false, depthWrite: false }))
        o.rotation.x = -Math.PI / 2
        o.renderOrder = order
        o.userData.live = 1
        this.handles.add(o)
      }
    this.grounds = new Grounds(this.K, makeTiles())
    this.projects = new Projects(this.K, (o) => this.drop(o))
    this.outside.add(this.projects.group)
    this.sun.castShadow = true
    Object.assign(this.sun.shadow.camera, { left: -34, right: 34, top: 28, bottom: -28, near: 1, far: 140 })
    this.sun.shadow.radius = 2.5
    this.lamps = Array.from({ length: LAMP_COUNT }, () => new T.PointLight('#ffd08a', 15, 9.5, 1.6))
    this.outside.add(this.grounds.group, this.facades)
    this.heat.userData.live = 1
    this.scene.add(this.heat, this.hemi, this.sun, this.sun.target, ...this.lamps, this.outside, this.inside, this.grounds.deck, this.mark, this.handles)
    this.visitors = new Visitors(this.K, this.scene, options, options.onVisitors)
    this.visitors.others = () => [...(this.people?.bodies() ?? []), ...(this.secretary ? [this.secretary.body] : [])]
    this.batcher = new Batcher(this.scene, [() => [this.inside], () => [this.outside]], [
      // 따로 바뀌는 것끼리 나눈다 — 컵 하나를 들 때 사람과 차까지 다시 합치지 않게
      { of: () => this.staffBodies(), without: () => this.heldThings() },
      { of: () => this.visitors.objects() },
      { of: () => this.heldThings() },
      { of: () => [...(this.works?.objects() ?? []), ...(this.outdoors?.street.objects() ?? []), ...this.projects.objects(), ...(this.moving?.objects() ?? [])] },
      { of: () => [...(this.place?.rigs.flatMap((r) => [r.chair, r.top].filter((o) => o !== null)) ?? []), ...this.movers.objects()] },
    ])
    this.setQuality(options.isLight ? 1 : 0)
    this.setPhase('day')
    host.prepend(this.canvas)
    this.canvas.addEventListener('webglcontextlost', this.handleLost)
    this.canvas.addEventListener('webglcontextrestored', this.handleRestored)
    window.addEventListener('pointerdown', this.wake, true)
    this.canvas.addEventListener('pointerdown', this.handleDown)
    this.canvas.addEventListener('pointermove', this.handleMove)
    this.canvas.addEventListener('pointerup', this.handleUp)
    this.canvas.addEventListener('pointercancel', this.handleUp)
    this.canvas.addEventListener('pointerleave', this.handleLeave)
    this.canvas.addEventListener('wheel', this.handleWheel, { passive: false })
    this.observer = new ResizeObserver(() => this.resize())
    this.observer.observe(host)
    if (options.foot) this.observer.observe(options.foot)
    this.resize()
    this.loop = drawLoop(this.frame, { isFast: () => performance.now() < this.fastUntil, isOff: () => this.isCovered })
  }

  /** 전체화면 창에 다 가려진 동안은 그리지 않는다 */
  setCovered(isCovered: boolean) {
    if (this.isCovered === isCovered) return
    this.isCovered = isCovered
    this.loop?.wake()
  }

  // ── 자료 ──

  /** 회사 모습. 배치가 같으면 다시 짓지 않는다 */
  setWorld(world: World3d) {
    const isFirst = !this.world
    const was = this.world
    const { plan, floor, doc } = world
    const f = floor === null ? null : (plan.floors.find((x) => x.floor === floor) ?? plan.floors[0])
    this.world = world
    const isGrown = !!was && plan.level > was.plan.level

    const outdoorsKey = JSON.stringify([plan.level, plan.lot, plan.gate, plan.floors[0].foot, plan.sites, world.town, world.projects.length])
    const isNewLand = outdoorsKey !== this.outdoorsKey
    if (isNewLand) {
      this.outdoorsKey = outdoorsKey
      if (this.outdoors) this.drop(this.outdoors.group)
      this.outdoors = buildOutdoors(this.K, plan, this.options.isLight, world.town, world.projects.length)
      this.outside.add(this.outdoors.group)
      // 넓힌 땅까지 그림자가 닿게
      this.sun.shadow.camera.left = -34 - Math.max(0, -26 - plan.lot[0])
      this.sun.shadow.camera.updateProjectionMatrix()
    }
    if (this.outdoors) this.outdoors.entrance.visible = floor !== null
    const isNewProject = this.projects.set(plan, world.projects)
    if (isNewProject || isNewLand) this.outdoors?.street.setGuests(this.projects.paths())
    const yardKey = JSON.stringify([outdoorsKey, doc.items.filter((i) => i.floor === 0), Object.entries(doc.base).filter(([k]) => k.startsWith('yard/'))])
    const isNewYard = yardKey !== this.yardKey
    if (isNewYard) {
      this.yardKey = yardKey
      if (this.yard) this.drop(this.yard.group)
      this.yard = buildYard(this.K, plan, doc)
      this.outside.add(this.yard.group)
    }
    const shellKey = planKey(plan, floor ?? 0) + JSON.stringify([plan.lot, doc.surfaces])
    const isNewShell = shellKey !== this.shellKey
    if (isNewShell) {
      this.shellKey = shellKey
      this.buildShell(world, f)
    }
    const staffIds = f?.rooms.flatMap((r) => r.staffIds) ?? []
    const furnishKey = JSON.stringify([shellKey, f?.floor === 1 && yardKey, doc.items.filter((i) => i.floor === f?.floor), doc.base, staffIds.map(world.gearOf), doc.grades, f?.floor === 1 && world.best, f?.rooms.flatMap((r) => r.teamIds.map(world.colorOf))])
    const isNewFloor = furnishKey !== this.furnishKey
    if (isNewFloor) {
      this.furnishKey = furnishKey
      this.furnishFloor(world, f)
      this.greetGear(staffIds, world)
    } else if (was && JSON.stringify(was.counts) !== JSON.stringify(world.counts)) this.place?.setCounts(world.counts)
    const { site } = world
    const worksKey = site.level || site.lands.length || site.rooms.length ? JSON.stringify([furnishKey, floor, site.lands, site.rooms, site.level && [site.level.step, site.level.next.floors.map((x) => x.foot)]]) : ''
    const isNewWorks = worksKey !== this.worksKey
    if (isNewWorks) {
      this.worksKey = worksKey
      this.buildWorks(worksKey ? site : null)
    }
    if (isNewShell || isNewYard || isNewWorks || isNewLand || isNewProject) {
      this.rebuilt()
      this.applyGlow()
      this.lightRooms()
    }
    if (isNewFloor || isNewLand) this.placeVisitors()
    this.showEvents()
    this.refreshTool()
    if (this.moving && floor !== null) this.endMove()
    if (isGrown && !this.options.isCalm) {
      if (floor === null && eraOf(plan) > eraOf(was.plan)) this.startMove(true)
      else {
        this.rise = 0
        this.celebrate()
      }
    }
    if (isFirst || isGrown || (was?.floor === null) !== (floor === null)) this.fit(isFirst)
    // 땅을 새로 사면 그쪽을 보여 준다
    else if (was && doc.land > was.doc.land && (floor === null || floor === 1)) {
      this.goal = new T.Vector3(plan.lot[0] + 5, 0, 0)
      this.zoomTo = LAND_ZOOM
    }
  }

  // ── 이사 ──

  /** 새 건물을 덮은 천을 걷는 장면. 이미 보여 주는 중이면 그것이 끝나기를 기다린다. 안을 보고 있거나 움직임을 줄였으면 바로 끝난다 */
  unveil(): Promise<void> {
    if (!this.world || this.world.floor !== null || this.options.isCalm) return Promise.resolve()
    if (!this.moving) this.startMove(false)
    return new Promise((done) => this.onMoved.push(done))
  }
  private startMove(isCovered: boolean) {
    this.endMove()
    const { plan, crowd } = this.world!
    this.rise = 1
    this.facades.scale.y = 1
    const shell = shellPlan(plan)
    const top = boundsOf(this.facades).max.y + 0.3
    const parts = shell.floors[0].foot.map((r): [Rect, number] => {
      const n = shell.floors.filter((f) => f.foot.some((q) => q[0] < r[2] && q[2] > r[0] && q[1] < r[3] && q[3] > r[1])).length
      return [r, n === shell.floors.length ? top : n * FLOOR_H + 0.8]
    })
    this.moving = new Unveiling(this.K, parts, plan.gate, crowd, isCovered)
    this.scene.add(this.moving.group)
    this.fit()
  }
  private endMove() {
    if (!this.moving) return
    this.drop(this.moving.group)
    this.moving = null
    this.facades.visible = true
    for (const done of this.onMoved.splice(0)) done()
  }
  /** 이사 전후 건물을 같은 크기로 나란히 담은 사진 */
  movePhoto(before: Plan3d, words: { before: string; after: string }): string {
    const draw = (plan: Plan3d) => {
      const g = new T.Group()
      const shell = shellPlan(plan)
      shell.floors.forEach((_, i) => g.add(this.grounds.facade(shell, i + 1)))
      g.add(buildCompany(this.K, plan))
      return { g, box: boundsOf(g) }
    }
    const both = [draw(before), draw(this.world!.plan)]
    const half = Math.max(...both.map((q) => q.box.getSize(new T.Vector3()).length())) * MOVE_HALF
    const canvas = document.createElement('canvas')
    ;[canvas.width, canvas.height] = PHOTO
    const c = canvas.getContext('2d')
    const [W, H] = PHOTO
    if (c) {
      const sky = c.createLinearGradient(0, 0, 0, H)
      sky.addColorStop(0, '#e6f0fd')
      sky.addColorStop(1, '#f7faf4')
      c.fillStyle = sky
      c.fillRect(0, 0, W, H)
    }
    const faces = both.map(({ g, box }) => {
      const at = box.getCenter(new T.Vector3())
      const face = this.shoot(g, MOVE_PX, { at: [at.x, at.y, at.z], half, from: [12, 11, 16] })
      return { face, r: drawnRect(face) }
    })
    // 두 건물을 같은 배율로, 바닥을 맞춰
    const k = Math.min((W / 2 - 34) / Math.max(...faces.map((f) => f.r.w)), (H - 100) / Math.max(...faces.map((f) => f.r.h)))
    faces.forEach(({ face, r }, i) => {
      if (!c) return
      const x = (W / 2) * i + W / 4
      c.drawImage(face, r.x, r.y, r.w, r.h, x - (r.w * k) / 2, H - 70 - r.h * k - Math.max(0, (H - 100 - Math.max(...faces.map((f) => f.r.h)) * k) / 2), r.w * k, r.h * k)
      c.font = '700 20px Pretendard, system-ui, sans-serif'
      c.textAlign = 'center'
      c.fillStyle = i ? '#1f6fe5' : '#5b6b80'
      c.fillText([words.before, words.after][i], x, H - 26)
    })
    if (c) {
      c.fillStyle = '#1f6fe5'
      c.beginPath()
      c.moveTo(W / 2 - 6, H - 41)
      c.lineTo(W / 2 + 7, H - 33)
      c.lineTo(W / 2 - 6, H - 25)
      c.fill()
    }
    return canvas.toDataURL('image/jpeg', PHOTO_QUALITY)
  }

  setStaff(staff: readonly Person3d[]) {
    this.staff = staff
    this.people?.sync(staff, false)
    this.showScreen()
    this.lightRooms()
  }

  /** 확인 과정 */
  setChecks(checks: readonly Check3d[]) {
    this.checks = checks
    this.people?.setChecks(checks)
  }
  handOver(fromId: string, toId: string) {
    this.people?.handOver(fromId, toId)
  }

  private scripts: readonly Script3d[] = []
  /** AI가 쓴, 아직 나누지 않은 이야기 */
  setScripts(list: readonly Script3d[]) {
    this.scripts = list
    this.people?.setScripts(list)
  }
  setFriends(friends: Friends) {
    this.friends = friends
    this.people?.setFriends(friends)
  }
  /** 소원이 이뤄진 직원이 기뻐한다 */
  rejoice(id: string) {
    this.people?.rejoice(id)
  }
  /** 지금 층의 색 지도. null이면 끈다 */
  setHeat(rooms: readonly { r: Rect; step: number }[] | null) {
    for (const o of [...this.heat.children] as T.Mesh<T.BufferGeometry, T.Material>[]) {
      o.removeFromParent()
      o.geometry.dispose()
      o.material.dispose()
    }
    for (const { r, step } of rooms ?? []) {
      const o = new T.Mesh(new T.PlaneGeometry(r[2] - r[0] - HEAT_GAP, r[3] - r[1] - HEAT_GAP), new T.MeshBasicMaterial({ color: HEAT_COLORS[step], transparent: true, opacity: 0.78, depthWrite: false }))
      o.rotation.x = -Math.PI / 2
      o.position.set((r[0] + r[2]) / 2, HEAT_Y, (r[1] + r[3]) / 2)
      o.userData.live = 1
      this.heat.add(o)
    }
  }

  setPhase(phase: TimeOfDay) {
    this.phase = phase
    const v = LIGHTS[phase]
    this.hemi.color.set(v.sky)
    this.hemi.groundColor.set(v.ground)
    this.hemi.intensity = v.ambient
    this.sun.color.set(v.sun)
    this.sun.intensity = v.strength
    this.sun.position.set(5 + v.from[0], v.from[1], v.from[2])
    this.sun.target.position.set(5, 0, 0)
    this.scene.background = new T.Color(phase === 'night' ? '#26345a' : '#e4f0e1')
    this.applyGlow()
    this.lightRooms()
  }

  // ── 카메라 ──

  zoomBy(f: number) {
    this.zoomTo = null
    this.zoom = Math.max(Math.min(MIN_ZOOM, this.world ? this.whole().zoom : MIN_ZOOM), Math.min(MAX_ZOOM, this.zoom * f))
  }
  /** 90도씩 돌린다 */
  turn(dir: 1 | -1) {
    this.yawTo += (dir * Math.PI) / 2
  }
  /** 회사 전체가 보이는 가운데와 확대 */
  private whole() {
    const { plan, floor } = this.world!
    const base = plan.floors[(floor ?? 1) - 1]?.foot ?? plan.floors[0].foot
    // 밖에서는 가까운 프로젝트 건물까지 함께 보인다
    const near = floor === null ? this.projects.boxes().map((q) => q.r).sort((a, b) => Math.abs(a[0] - plan.gate[0]) - Math.abs(b[0] - plan.gate[0])).slice(0, NEAR_PROJECTS) : []
    const foot = [...base, ...near]
    const x0 = Math.min(...foot.map((r) => r[0]))
    const x1 = Math.max(...foot.map((r) => r[2]))
    const z0 = Math.min(...foot.map((r) => r[1]))
    const z1 = Math.max(...foot.map((r) => r[3]))
    const wide = (x1 - x0 + z1 - z0) * Math.SQRT1_2 + 3
    const tall = wide * Math.sin(TILT) + (floor === null ? plan.floors.length * FLOOR_H : FLOOR_H) + 2
    const zoom = Math.min(MAX_ZOOM, Math.min(this.baseWidth() / wide, (this.baseWidth() * (this.size.h - this.foot)) / Math.max(1, this.size.w) / tall))
    return { at: new T.Vector3((x0 + x1) / 2, 0, (z0 + z1) / 2), zoom }
  }
  /** 회사 전체가 보이게 */
  fit(isNow = false) {
    if (!this.world) return
    const { at, zoom } = this.whole()
    if (isNow || this.options.isCalm) {
      this.center.copy(at)
      // 처음에는 좁은 화면에서도 직원이 보일 만큼은 가까이서 연다
      this.zoom = isNow ? Math.max(MIN_ZOOM, zoom) : zoom
      return
    }
    this.goal = at
    this.zoomTo = zoom
  }
  focusStaff(id: string) {
    const o = this.people?.objectOf(id)
    if (!o) return
    this.goal = new T.Vector3(o.position.x, 0, o.position.z)
    this.zoomTo = Math.max(this.zoom, 1.5)
  }

  /** 그 기능의 물건이 떠 있는 단추에 가리거나 화면 밖이면 가운데로 데려온다 */
  keepProp(views: readonly View[]) {
    const p = this.place?.props.find((x) => views.includes(x.view))
    if (!p) return
    const { x, z } = p.o.position
    const [px, py] = this.project(x, p.y, z)
    const isSeen = px > PROP_EDGE.side && px < this.size.w - PROP_EDGE.side && py > PROP_EDGE.top && py < this.size.h - PROP_EDGE.bottom
    if (!isSeen) this.goal = new T.Vector3(x, 0, z)
  }

  /** 프로젝트 건물로 다가간다 */
  focusProject(id: string) {
    const at = this.projects.at(id)
    if (!at) return
    this.goal = new T.Vector3(at.x, 0, at.z - 1)
    this.zoomTo = PROJECT_ZOOM
  }
  /** 건물이 자라는 장면. 다 보여 주면(누르면 바로) done을 부른다 */
  growProject(next: Project3d, done: () => void) {
    if (this.projects.grow(next, this.options.isCalm, done)) this.focusProject(next.id)
    else done()
  }

  // ── 이름표 자리 (그림 칸 안 px) ──

  staffPoint(id: string, up = 1.25): Point | null {
    const o = this.people?.objectOf(id)
    return o ? this.project(o.position.x, o.position.y + up, o.position.z) : null
  }
  roomPoint(r: Room3d): Point {
    const x = Math.sin(this.yaw) > 0 ? r.r[0] + 0.8 : r.r[2] - 0.8
    const z = Math.cos(this.yaw) > 0 ? r.r[1] + 0.4 : r.r[3] - 0.4
    return this.project(x, r.isOpen ? 1 : FLOOR_H + 0.1, z)
  }
  roomPointById(id: string): Point | null {
    const w = this.world
    const r = w && w.floor !== null ? w.plan.floors.find((f) => f.floor === w.floor)?.rooms.find((q) => q.id === id) : undefined
    return r ? this.roomPoint(r) : null
  }
  propPoints(): { view: View; at: Point }[] {
    return (this.place?.props ?? []).map((p) => ({ view: p.view, at: this.project(p.o.position.x, p.y, p.o.position.z) }))
  }
  presentIds() {
    return this.people?.ids() ?? []
  }
  /** 확인용 값 — 화면에는 쓰지 않는다 */
  stats() {
    return { quality: this.quality, ...this.renderer.info.render, ...this.renderer.info.memory, people: this.people?.where() ?? [] }
  }

  dispose() {
    this.loop?.stop()
    this.observer.disconnect()
    this.canvas.removeEventListener('webglcontextlost', this.handleLost)
    window.removeEventListener('pointerdown', this.wake, true)
    this.canvas.removeEventListener('webglcontextrestored', this.handleRestored)
    this.people?.dispose()
    this.visitors.clear()
    this.projects.dispose()
    this.endMove()
    this.confetti?.dispose()
    this.falling?.dispose()
    this.batcher.dispose()
    this.grounds.dispose()
    this.scene.traverse((o) => {
      const m = o as T.Mesh
      if (!m.isMesh) return
      m.geometry.dispose()
      for (const q of [m.material].flat()) {
        ;(q as T.MeshLambertMaterial).map?.dispose()
        q.dispose()
      }
    })
    this.sun.shadow.map?.dispose()
    this.renderer.dispose()
    // 앱이 쓸 수 있는 그래픽 장치 수가 정해져 있어 바로 돌려준다
    this.renderer.forceContextLoss()
    this.canvas.remove()
  }

  // ── 짓기 ──

  private drop(g: T.Object3D) {
    g.removeFromParent()
    freeObject(g)
  }

  private staffBodies = (): T.Object3D[] => [...(this.people?.objects() ?? []), ...(this.secretary ? [this.secretary.g] : [])]
  private heldThings = (): T.Object3D[] => this.staffBodies().flatMap((g) => (g.userData.prop ? [g.userData.prop as T.Object3D] : []))

  /** 물건이 새로 놓였다: 다음 장에서 다시 합치고 움직이는 부품을 다시 모은다 */
  private rebuilt() {
    this.isRebuilt = true
    this.batcher.reset()
  }

  /** 바닥과 벽, 아래층 겉모습 */
  private buildShell({ plan, doc }: World3d, f: Floor3d | null) {
    if (this.walls) this.drop(this.walls.group)
    this.walls = null
    for (const o of [...this.facades.children]) this.drop(o)
    this.grounds.paint(plan, f, doc.surfaces)
    this.outside.position.y = f ? -(f.floor - 1) * FLOOR_H : 0
    const shell = f ? plan : shellPlan(plan)
    const shown = f ? f.floor - 1 : shell.floors.length
    for (let i = 1; i <= shown; i++) this.facades.add(this.grounds.facade(shell, i))
    if (!f) this.facades.add(buildCompany(this.K, plan))
    if (!f) return
    this.walls = buildWalls(this.K, plan, f, doc.surfaces)
    this.walls.cut(this.yaw)
    this.inside.add(this.walls.group)
  }

  /** 공사장. 단계가 바뀔 때마다 새로 짓는다 */
  private buildWorks(site: Site3d | null) {
    if (this.works) {
      this.works.dispose()
      this.drop(this.works.outside)
      this.drop(this.works.inside)
    }
    this.works = null
    if (!site || !this.world) return
    const { plan, floor } = this.world
    const { options } = this
    this.works = new Works(this.K, plan, site, floor, this.place?.solids ?? [], {
      isLight: options.isLight,
      get isCalm() {
        return options.isCalm
      },
    })
    this.outside.add(this.works.outside)
    this.inside.add(this.works.inside)
  }
  /** 가구와 직원 */
  private furnishFloor(world: World3d, f: Floor3d | null) {
    this.people?.dispose()
    if (this.people) this.drop(this.people.group)
    if (this.place) this.drop(this.place.group)
    if (this.secretary) this.drop(this.secretary.g)
    this.people = null
    this.place = null
    this.secretary = null
    this.open = null
    if (f) {
      const { plan } = world
      const { best } = world
      this.place = furnish(this.K, plan, f, world.colorOf, world.counts, { ...world, frame: best && (() => this.bestFrame(best)) })
      const nav = makeNav(f, this.solidsWithout(null), f.floor === 1 ? entryCells(plan) : [])
      this.people = new People(this.K, this.place, nav, this.gateOf(f), this.options, this.options.onSay)
      this.people.others = () => [...this.visitors.bodies(), ...(this.secretary ? [this.secretary.body] : [])]
      this.people.onPlay = this.options.onPlay
      this.people.onTold = this.options.onTold
      this.people.setScripts(this.scripts)
      this.people.setMood(this.policy, this.season)
      this.inside.add(this.place.group, this.people.group)
      if (this.place.secretary) {
        this.secretary = new Secretary3d(this.K, this.place.secretary, this.options)
        this.inside.add(this.secretary.g)
      }
      this.people.setFriends(this.friends)
      this.people.sync(this.staff, true)
      this.people.setChecks(this.checks, true)
      this.showScreen()
    }
    this.layPaper()
    this.rebuilt()
    this.applyGlow()
    this.lightRooms()
  }
  private gateOf(f: Floor3d): Point {
    return f.floor === 1 && this.world ? [this.world.plan.gate[0], 13] : [f.foot[0][0] + 2.4, -2.5]
  }
  /** 직원이 돌아가야 하는 자리. key = 지금 옮기는 물건은 빼고 */
  private solidsWithout(key: string | null): Solid[] {
    if (!this.place) return []
    const moving = key && this.place.movables.find((m) => m.key === key)?.solids
    const yard = this.world?.floor === 1 ? [...(this.outdoors?.solids ?? []), ...(this.yard?.solids ?? [])] : []
    return [...this.place.solids.filter((q) => !moving || !moving.includes(q)), ...yard]
  }

  /** 회의가 있는 동안만 회의실 화면을 켠다 */
  private showScreen() {
    if (this.place?.screenOff) this.place.screenOff.visible = !this.staff.some((p) => p.act === 'meet')
  }

  /** 밤 창문은 건물을 지은 뒤에야 재질이 생겨 그때마다 맞춘다 */
  private applyGlow() {
    const { windows } = LIGHTS[this.phase]
    this.K.glow.emissiveIntensity = windows
    for (const m of this.K.skins) m.emissiveIntensity = windows * 0.85
  }

  /** 저녁·밤에는 직원이 있는 방에만 불을 켠다 */
  private lightRooms() {
    const w = this.world
    const f = w && w.floor !== null ? w.plan.floors.find((x) => x.floor === w.floor) : null
    const used = new Set(this.staff.map((p) => p.roomId))
    const lit = f && this.phase !== 'day' ? f.rooms.filter((r) => used.has(r.id)) : []
    this.lamps.forEach((l, i) => {
      const r = lit[i]
      // 등을 껐다 켜면 재질을 모두 다시 만든다 — 밝기만 바꾼다
      l.intensity = r ? (this.phase === 'evening' ? 3 : 15) : 0
      if (r) l.position.set((r.r[0] + r.r[2]) / 2, 2.6, (r.r[1] + r.r[3]) / 2)
    })
  }

  // ── 그리기 ──

  private baseWidth() {
    return Math.max(16, Math.min(35, this.size.w / 32))
  }

  private resize() {
    const w = this.host.clientWidth
    const h = this.host.clientHeight
    this.foot = this.options.foot?.offsetHeight ?? 0
    if (!w || !h || (w === this.size.w && h === this.size.h)) return
    const isFirst = !this.size.w
    this.size = { w, h }
    this.renderer.setSize(w, h, false)
    // 크기를 바꾸면 그림이 지워진다 — 쉬는 중이어도 바로 다시 그린다
    this.wake()
    if (isFirst) this.fit(true)
  }

  private setQuality(n: number) {
    this.quality = n
    const [ratio, shadow, every] = QUALITY[n]
    this.renderer.setPixelRatio(Math.min(Math.max(window.devicePixelRatio, n ? 1 : 1.6), ratio))
    if (this.size.w) this.renderer.setSize(this.size.w, this.size.h, false)
    const s = this.sun.shadow
    this.sun.castShadow = every > 0
    s.mapSize.set(shadow, shadow)
    s.normalBias = 0.035 * (4096 / shadow)
    s.map?.dispose()
    s.map = null
    s.autoUpdate = every === 1
    s.needsUpdate = true
    this.gaps = []
  }

  /** 그린 간격이 계속 길면 먼저 30장으로 내리고, 그래도 길면 화질을 한 단계씩 낮춘다 */
  private govern(gap: number) {
    this.gaps.push(gap)
    if (this.gaps.length < 5 || this.gaps.reduce((a, b) => a + b, 0) < 1500) return
    const middle = this.gaps.sort((a, b) => a - b)[this.gaps.length >> 1]
    this.gaps = []
    if (!this.isHalf) {
      // 화질을 낮추기 전에 먼저 30장으로 내린다
      this.slowRuns = middle > SMOOTH_GAP_MS ? this.slowRuns + 1 : 0
      if (this.slowRuns < 2) return
      this.slowRuns = 0
      this.isHalf = true
      return
    }
    this.slowRuns = middle > SLOW_GAP_MS ? this.slowRuns + 1 : 0
    if (this.slowRuns < 2 || this.quality >= QUALITY.length - 1) return
    this.slowRuns = 0
    this.setQuality(this.quality + 1)
  }

  private frame = (ms: number) => {
    // 보이지 않는 동안은 쉰다
    if (document.hidden || !this.world || !this.size.w || !this.canvas.offsetParent) {
      this.last = ms
      this.openedAt = ms
      this.isHalf = false
      return
    }
    if (this.pointers.size || this.goal || this.zoomTo !== null || Math.abs(this.yawTo - this.yaw) > 0.001) this.fastUntil = ms + 500
    const gap = ms - this.last
    if (this.lostAt !== null) {
      // 화면이 꺼져 있던 시간은 세지 않는다
      if (gap > 1000) this.lostAt = ms
      this.last = ms
      if (ms - this.lostAt < LOST_WAIT_MS) return
      this.loop?.stop()
      return this.options.onLost()
    }
    const isIdle = this.options.isTouch ? ms - Math.max(this.fastUntil, this.openedAt) > IDLE_AFTER_MS : !document.hasFocus()
    const isResting = ms >= this.fastUntil && (isIdle || this.isHalf)
    if (gap < (isResting ? CALM_GAP_MS : FAST_GAP_MS)) return
    this.last = ms
    const every = QUALITY[this.quality][2]
    if (every > 1 && ++this.drawn % every === 0) this.sun.shadow.needsUpdate = true
    // 일부러 천천히 그리는 동안은 60장을 못 따라가는 기기로 보지 않는다. 쉬다 온 간격도 세지 않는다
    if (ms - this.openedAt < WARM_UP_MS || (isIdle && !this.isHalf)) this.gaps = []
    else if (gap < 1000) this.govern(gap)
    // 드물게 그리는 동안도 걷는 빠르기는 그대로 — 지난 시간을 잘게 나눠 움직인다
    const dt = Math.min(restNow() === 'away' ? 0.3 : STEP_SECONDS, gap / 1000)
    for (let left = dt; left > 0.0001; left -= STEP_SECONDS) this.advance(Math.min(STEP_SECONDS, left), ms)
    this.moveCamera(dt)
    this.batcher.update(dt)
    if (this.photos.length && this.rise === 1 && !this.moving) this.takePhotos()
    this.renderer.render(this.scene, this.camera)
    this.options.onFrame()
  }

  /** dt초만큼 움직인다 */
  private advance(dt: number, ms: number) {
    this.clock += dt
    this.people?.step(this.clock, dt)
    this.visitors.step(this.clock, dt)
    this.secretary?.step(this.clock, dt, this.isSecretaryBusy)
    if (this.confetti && !this.confetti.step(dt)) {
      this.confetti.dispose()
      this.confetti = null
    }
    if (this.falling && this.outside.visible) this.falling.step(dt)
    if (this.rise < 1) {
      this.fastUntil = ms + 200
      this.rise = Math.min(1, this.rise + dt / RISE_SECONDS)
      const k = 1 - (1 - this.rise) ** 3
      this.facades.scale.y = Math.max(0.02, k)
      if (this.walls) this.walls.group.scale.y = Math.max(0.02, k)
    }
    this.outdoors?.street.step(dt, this.options.isCalm)
    this.works?.step(this.clock, dt)
    if (this.projects.isGrowing() || this.moving) this.fastUntil = ms + 200
    const moved = this.moving?.step(dt)
    // 천 밖으로 튀어나온 곳이 먼저 보이지 않게
    if (this.moving) this.facades.visible = !this.moving.isHidden
    if (moved === 'drop') this.celebrate()
    else if (moved === 'end') this.endMove()
    if (this.projects.step(dt, this.options.isCalm)) {
      this.outdoors?.street.setGuests(this.projects.paths())
      this.rebuilt()
      this.applyGlow()
    }
    if (this.isRebuilt) {
      this.isRebuilt = false
      this.scene.updateMatrixWorld()
      this.movers.gather([this.outside, this.inside])
    }
    this.movers.step(dt, this.options.isCalm)
  }

  /** 이름표나 단추를 톡 쳐도 쉬던 화면이 바로 60장으로 돌아온다 */
  private wake = () => {
    this.fastUntil = Math.max(this.fastUntil, performance.now() + 500)
    this.loop?.wake()
  }

  private moveCamera(dt: number) {
    const k = this.options.isCalm ? 1 : Math.min(1, dt * 6)
    if (Math.abs(this.yawTo - this.yaw) > 0.001) {
      this.yaw += (this.yawTo - this.yaw) * k
      this.walls?.cut(this.yaw)
    }
    if (this.goal) {
      this.center.lerp(this.goal, k)
      if (this.center.distanceTo(this.goal) < 0.02) this.goal = null
    }
    if (this.zoomTo !== null) {
      this.zoom += (this.zoomTo - this.zoom) * k
      if (Math.abs(this.zoom - this.zoomTo) < 0.01) this.zoomTo = null
    }
    const w = this.baseWidth() / this.zoom
    const h = (w * this.size.h) / this.size.w
    const down = (h * this.foot) / this.size.h / 2
    const y = this.world?.floor === null ? (this.world.plan.floors.length * FLOOR_H) / 2 : 0.6
    Object.assign(this.camera, { left: -w / 2, right: w / 2, top: h / 2 - down, bottom: -h / 2 - down })
    this.camera.position.set(this.center.x + Math.sin(this.yaw) * Math.cos(TILT) * DISTANCE, y + Math.sin(TILT) * DISTANCE, this.center.z + Math.cos(this.yaw) * Math.cos(TILT) * DISTANCE)
    this.camera.lookAt(this.center.x, y, this.center.z)
    this.camera.updateProjectionMatrix()
    this.camera.updateMatrixWorld()
  }

  private project(x: number, y: number, z: number): Point {
    this.v.set(x, y, z).project(this.camera)
    return [((this.v.x + 1) / 2) * this.size.w, ((1 - this.v.y) / 2) * this.size.h]
  }

  // ── 꾸미기 ──

  setTool(tool: Tool3d | null) {
    const was = this.tool
    this.tool = tool
    this.hoverKey = ''
    this.placedAt = null
    this.roomFrom = null
    this.grip = null
    // 내려놓은 도구로 마지막에 띄운 까닭이 남지 않게
    this.tellHover(null, null)
    const key = tool?.kind === 'place' ? tool.ref.join() : tool?.kind === 'print' ? tool.print.id : ''
    if (key !== this.ghostKey) {
      if (this.ghost) this.drop(this.ghost)
      this.ghost = null
      this.ghostKey = key
      if (tool?.kind === 'place') {
        this.ghost = placeRef(this.K, tool.ref, { x: 0, z: 0, rot: 0 })
        this.ghost.visible = this.options.isTouch
        this.ghost.position.set(this.center.x, 0, this.center.z)
        this.scene.add(this.ghost)
      } else if (tool?.kind === 'print') {
        this.ghost = this.printGhost(tool.print)
        this.scene.add(this.ghost)
      }
    }
    if ((was?.kind === 'place' ? was.moving : null) !== (tool?.kind === 'place' ? tool.moving : null)) this.open = null
    this.refreshTool()
  }
  setSelected(key: string | null) {
    this.selected = key
    this.refreshTool()
  }
  /** 돌린 방향·새로 지은 방이 바로 보이게 마지막 자리에서 다시 그린다 */
  private refreshTool() {
    const moving = this.tool?.kind === 'place' ? this.tool.moving : null
    for (const m of this.movables()) m.o.visible = m.key !== moving
    this.handles.visible = this.tool?.kind === 'resize'
    if (this.tool?.kind === 'resize') {
      const r = this.resizing()
      this.handles.visible = !!r
      if (r) this.showHandles(r)
      return this.showMark(r, true)
    }
    if (this.tool?.kind === 'place' && this.ghost?.visible) return this.showGhost([this.ghost.position.x, this.ghost.position.z])
    if (this.tool?.kind !== 'pick') {
      this.mark.visible = false
      return
    }
    const r = this.selected?.startsWith('room:') ? this.floorNow()?.rooms.find((q) => `room:${q.id}` === this.selected)?.r : this.movables().find((m) => m.key === this.selected)?.r
    this.showMark(r ?? null, true)
  }
  /** 고른 물건·방의 이름표 자리 */
  selectedPoint(): Point | null {
    if (!this.selected) return null
    const m = this.movables().find((q) => q.key === this.selected)
    if (m) return this.project(m.o.position.x, m.box.max.y + 0.15, m.o.position.z)
    const r = this.floorNow()?.rooms.find((q) => `room:${q.id}` === this.selected)
    return r ? this.project((r.r[0] + r.r[2]) / 2, 0.8, (r.r[1] + r.r[3]) / 2) : null
  }
  /** 고른 물건을 제자리에서 90도 돌린다. 못 돌리면 까닭을 알린다 */
  turnInPlace(key: string) {
    const m = this.movableOf(key)
    if (!m) return
    const rot = ((m.spot.rot + 1) % 4) as Rot4
    const { x, z } = m.spot
    const at = { x: snap(x), z: snap(z) }
    const { no } = this.checkPlace({ kind: 'place', ref: m.ref, rot, isFlat: m.isFlat, isYard: false, moving: key }, at.x, at.z)
    this.open = null
    if (no) this.options.onTool({ type: 'hover', no, r: null })
    else this.options.onTool({ type: 'turn', key, floor: m.floor, ...at, rot })
  }
  ghostPoint(): Point | null {
    return this.mark.visible ? this.project(this.mark.position.x, (this.ghost?.visible ? 1.4 : 0.3) + 0.2, this.mark.position.z) : null
  }
  movableOf(key: string): Movable | undefined {
    return this.movables().find((m) => m.key === key)
  }
  private movables(): Movable[] {
    const f = this.world?.floor
    return [...(this.place?.movables ?? []), ...(f === null || f === 1 ? (this.yard?.movables ?? []) : [])]
  }
  private floorNow(): Floor3d | null {
    const w = this.world
    return (w && w.floor !== null && w.plan.floors.find((f) => f.floor === w.floor)) || null
  }
  private showMark(r: Rect | null, isOk: boolean) {
    this.mark.visible = r !== null
    if (!r) return
    this.mark.position.set((r[0] + r[2]) / 2, 0.05, (r[1] + r[3]) / 2)
    this.mark.scale.set(r[2] - r[0], r[3] - r[1], 1)
    this.mark.material.color.set(isOk ? MARK.ok : MARK.bad)
  }
  private aim(clientX: number, clientY: number) {
    const box = this.canvas.getBoundingClientRect()
    this.ray.setFromCamera(new T.Vector2(((clientX - box.left) / box.width) * 2 - 1, 1 - ((clientY - box.top) / box.height) * 2), this.camera)
  }
  /** 화면의 점 → 바닥의 점 */
  private groundAt(clientX: number, clientY: number): Point {
    this.aim(clientX, clientY)
    const { origin: o, direction: d } = this.ray.ray
    const k = -o.y / d.y
    return [o.x + d.x * k, o.z + d.z * k]
  }
  private movableAt(clientX: number, clientY: number): Movable | null {
    this.aim(clientX, clientY)
    let best: { m: Movable; d: number } | null = null
    for (const m of this.movables()) {
      const at = this.ray.ray.intersectBox(m.box, this.v)
      // 깔개는 위에 놓인 물건에 양보한다
      const d = at ? at.distanceTo(this.ray.ray.origin) + (m.isFlat ? 50 : 0) : Infinity
      if (at && (!best || d < best.d)) best = { m, d }
    }
    return best?.m ?? null
  }

  /** 그 자리에 놓을 수 있는지: 벽·문·겹침 → 직원이 다닐 길 */
  private checkPlace(tool: Tool3d & { kind: 'place' }, x: number, z: number): { floor: number; r: Rect; no: No3d | null } {
    const { plan } = this.world!
    const f = this.floorNow()
    const isIn = f !== null && insideFoot(f.foot, x, z)
    const floor = isIn ? f.floor : f && f.floor > 1 ? f.floor : 0
    const r = rectOf(x, z, tool.rot, footOf(this.K, tool.ref).size)
    if (tool.isYard && floor > 0) return { floor, r, no: 'yard' }
    // 처음부터 있던 실내 가구는 그 층 안에서만 옮긴다
    if (tool.isIndoor && !isIn) return { floor, r, no: 'inside' }
    const blocks = [...this.movables().filter((m) => m.key !== tool.moving), ...(this.place?.blocks ?? []), ...(floor === 0 ? [...(this.outdoors?.blocks ?? []), ...(this.yard?.blocks ?? [])].map((q) => ({ r: q, isFlat: false })) : [])]
    const no = checkSpot(plan, floor, r, tool.isFlat, blocks)
    if (no || tool.isFlat || !f || !isIn) return { floor, r, no }
    // 지금 갈 수 있는 자리는 놓은 뒤에도 갈 수 있어야 한다
    const entry = f.floor === 1 ? entryCells(plan) : []
    const solids = this.solidsWithout(tool.moving)
    const gate = this.gateOf(f)
    if (!this.open || this.open.skip !== tool.moving) {
      const can = makeNav(f, solids, entry).reach(gate)
      const all = [...(this.place?.seats.values() ?? [])].flatMap((q) => [...q.desks, ...q.others.filter((s) => s.kind !== 'stand')]).map((q) => q.exit)
      const doors = f.rooms.flatMap((q): Point[] => (q.door ? [q.door.side === 'h' ? [q.door.from + q.door.width / 2, q.door.at + 0.3] : [q.door.at + 0.3, q.door.from + q.door.width / 2]] : []))
      this.open = { seats: [...all, ...doors].filter(can), skip: tool.moving }
    }
    const can = makeNav(f, [...solids, ...solidsOf(r)], entry).reach(gate)
    return { floor, r, no: this.open.seats.every(can) ? null : 'path' }
  }
  private showGhost([gx, gz]: Point, isAsked = false) {
    const { tool } = this
    if (tool?.kind !== 'place' || !this.ghost) return null
    const [x, z] = [snap(gx), snap(gz)]
    const got = this.checkPlace(tool, x, z)
    const spot = [got.floor, x, z, tool.rot].join()
    if (spot !== this.placedAt) this.placedAt = null
    else if (got.no === 'hit' && !isAsked) {
      this.ghost.visible = this.mark.visible = false
      this.tellHover(null, null)
      return null
    }
    this.ghost.visible = true
    this.ghost.position.set(x, 0, z)
    this.ghost.rotation.y = (tool.rot * Math.PI) / 2
    this.showMark(got.r, !got.no)
    this.tellHover(got.no, null)
    return { ...got, x, z, spot }
  }
  private tellHover(no: No3d | null, r: Rect | null) {
    const key = JSON.stringify([no, r])
    if (key === this.hoverKey) return
    this.hoverKey = key
    this.options.onTool({ type: 'hover', no, r })
  }
  private roomRect(to: Point): Rect {
    const [a, b] = this.roomFrom ?? to
    return [Math.floor(Math.min(a, to[0])), Math.floor(Math.min(b, to[1])), Math.floor(Math.max(a, to[0])) + 1, Math.floor(Math.max(b, to[1])) + 1]
  }
  // ── 방 크기 바꾸기 ──

  /** 크기를 바꾸는 방의 지금 자리 */
  private resizing(): Rect | null {
    const { tool } = this
    return (tool?.kind === 'resize' && this.floorNow()?.rooms.find((q) => q.id === tool.id)?.r) || null
  }
  private showHandles([a, b, c, d]: Rect) {
    const [x, z] = [(a + c) / 2, (b + d) / 2]
    const at = [[a, b], [x, b], [c, b], [c, z], [c, d], [x, d], [a, d], [a, z]]
    this.handles.children.forEach((o, i) => o.position.set(at[i >> 1][0], 0.07, at[i >> 1][1]))
  }
  /** 가까이 짚은 변이나 모서리 */
  private gripAt([x, z]: Point): typeof this.grip {
    const r = this.resizing()
    const near = this.options.isTouch ? GRIP_TOUCH : GRIP
    if (!r || x < r[0] - near || x > r[2] + near || z < r[1] - near || z > r[3] + near) return null
    const side = (v: number, lo: number, hi: number) => {
      const [p, q] = [Math.abs(v - lo), Math.abs(v - hi)]
      return Math.min(p, q) > near ? 0 : p < q ? -1 : 1
    }
    const grip = { x: side(x, r[0], r[2]), z: side(z, r[1], r[3]) } as const
    return grip.x || grip.z ? grip : null
  }
  private showResize([x, z]: Point): { r: Rect; no: No3d | null; door: Door | null } | null {
    const f = this.floorNow()
    const own = this.resizing()
    const { grip, tool } = this
    if (!f || !own || !grip || tool?.kind !== 'resize' || !this.world) return null
    const [u, v] = [Math.round(x), Math.round(z)]
    const r: Rect = [
      grip.x < 0 ? Math.min(own[2] - ROOM_MIN, u) : own[0],
      grip.z < 0 ? Math.min(own[3] - ROOM_MIN, v) : own[1],
      grip.x > 0 ? Math.max(own[0] + ROOM_MIN, u) : own[2],
      grip.z > 0 ? Math.max(own[1] + ROOM_MIN, v) : own[3],
    ]
    const got = checkResize(this.world.plan, f.floor, tool.id, r)
    const no = 'no' in got ? got.no : null
    this.showMark(r, !no)
    this.showHandles(r)
    this.tellHover(no, r)
    return { r, no, door: 'door' in got ? got.door : null }
  }
  private endResize(to: Point) {
    const got = this.showResize(to)
    const own = this.resizing()
    this.grip = null
    this.tellHover(null, null)
    this.refreshTool()
    if (this.tool?.kind !== 'resize' || !got || got.no || !own || got.r.every((n, i) => n === own[i])) return
    const { r, door } = got
    const inner: Rect = [r[0] + 0.08, r[1] + 0.08, r[2] - 0.08, r[3] - 0.08]
    const isOut = (m: Movable) => m.r[0] < inner[0] || m.r[1] < inner[1] || m.r[2] > inner[2] || m.r[3] > inner[3] || (!m.isFlat && !!door && overlaps(doorZone(door), m.r, 0.05))
    const out = this.movables().filter((m) => m.itemId && insideFoot([own], m.spot.x, m.spot.z) && isOut(m)).map((m) => m.key)
    this.options.onTool({ type: 'resize', id: this.tool.id, r, out })
  }

  private showRoom(to: Point) {
    const f = this.floorNow()
    if (!f || !this.world) return null
    const r = this.roomRect(to)
    const got = checkRoom(this.world.plan, f.floor, r)
    const no = 'no' in got ? got.no : null
    this.showMark(r, !no)
    this.tellHover(this.roomFrom ? no : null, this.roomFrom ? r : null)
    return { floor: f.floor, r, no }
  }
  /** 방 한가운데를 원점으로 가구를 늘어놓은 그림자 */
  private printGhost({ size: [w, d], items }: Print3d): T.Group {
    const g = new T.Group()
    for (const { itemId, x, z, rot } of items) {
      const ref = modelRefOf(itemId)
      if (ref) g.add(placeRef(this.K, ref, { x: x - w / 2, z: z - d / 2, rot }))
    }
    g.visible = false
    return g
  }
  private showPrint([x, z]: Point) {
    const f = this.floorNow()
    if (this.tool?.kind !== 'print' || !f || !this.world) return null
    const { size: [w, d], items } = this.tool.print
    const [a, b] = [Math.round(x - w / 2), Math.round(z - d / 2)]
    const r: Rect = [a, b, a + w, b + d]
    const got = checkRoom(this.world.plan, f.floor, r)
    const no = 'no' in got ? got.no : null
    if (this.ghost) {
      this.ghost.visible = true
      this.ghost.position.set(a + w / 2, 0, b + d / 2)
    }
    this.showMark(r, !no)
    this.tellHover(no, null)
    const out = 'door' in got ? items.flatMap((i, n) => {
      const ref = modelRefOf(i.itemId)
      return ref && !isFlatItem(i.itemId) && overlaps(doorZone(got.door), rectOf(i.x + a, i.z + b, i.rot, this.sizeOf(ref)), 0.05) ? [n] : []
    }) : []
    return { floor: f.floor, r, no, out }
  }
  /** 바닥에서 차지하는 크기 */
  sizeOf(ref: ModelRef) {
    return footOf(this.K, ref).size
  }
  private hoverTool(e: PointerEvent) {
    const at = this.groundAt(e.clientX, e.clientY)
    if (this.tool?.kind === 'place') this.showGhost(at)
    else if (this.tool?.kind === 'room') this.showRoom(at)
    else if (this.tool?.kind === 'print') this.showPrint(at)
    else if (this.tool?.kind === 'finish') this.showMark(this.zoneRect(at), true)
    else if (this.tool?.kind === 'resize') return void (this.canvas.style.cursor = this.gripAt(at) ? 'pointer' : 'grab')
    this.canvas.style.cursor = this.tool?.kind === 'pick' ? (this.movableAt(e.clientX, e.clientY) ? 'pointer' : 'grab') : 'crosshair'
  }
  private zoneRect([x, z]: Point): Rect | null {
    const f = this.floorNow()
    return f ? (roomAt(f, x, z)?.r ?? f.foot.find((q) => insideFoot([q], x, z)) ?? null) : null
  }
  private clickTool(e: PointerEvent) {
    const { tool } = this
    const at = this.groundAt(e.clientX, e.clientY)
    const f = this.floorNow()
    if (tool?.kind === 'place') {
      if (this.options.isTouch) this.showGhost(at)
      else this.placeAt(at)
    } else if (tool?.kind === 'print') {
      const got = this.showPrint(at)
      if (got && !got.no) this.options.onTool({ type: 'print', floor: got.floor, r: got.r, out: got.out })
    } else if (tool?.kind === 'finish') {
      const id = f && zoneAt(f, ...at)
      if (id) this.options.onTool({ type: 'zone', id })
    } else if (tool?.kind === 'pick') {
      const room = f && roomAt(f, ...at)
      this.options.onTool({ type: 'select', key: this.movableAt(e.clientX, e.clientY)?.key ?? (room ? `room:${room.id}` : null) })
    }
  }
  private placeAt(at: Point) {
    const got = this.showGhost(at, true)
    if (!got || got.no || this.tool?.kind !== 'place') return
    this.placedAt = got.spot
    this.options.onTool({ type: 'place', floor: got.floor, x: got.x, z: got.z, rot: this.tool.rot })
  }
  /** 짚어 둔 자리에 놓는다 (손가락으로 쓰는 기기의 [놓기]) */
  placeHere() {
    if (this.ghost && (this.ghost.visible || this.placedAt)) this.placeAt([this.ghost.position.x, this.ghost.position.z])
  }
  private handleLeave = () => {
    if (this.options.isTouch || this.pointers.size || !this.tool || this.tool.kind === 'pick' || this.tool.kind === 'resize') return
    this.mark.visible = false
    if (this.ghost) this.ghost.visible = false
    this.tellHover(null, null)
  }

  // ── 손님 ──

  /** 남은 선물 수와 오늘의 사건. 새로 열린 잔치는 색종이로 알린다 */
  setDay(gifts: number, events: readonly Event3d[], season: Season3d | null) {
    this.season = season
    this.visitors.set(gifts, events.includes('tour'))
    const isNew = events.some((e) => (e === 'party' || e === 'year') && !this.events.includes(e))
    this.events = events
    this.showEvents()
    if (isNew) this.celebrate()
  }
  /** 선물을 준 손님이 돌아가게 한다. 못 받았으면 null로 되돌린다 */
  thankGuest(id: string | null) {
    this.visitors.thank(id)
  }
  /** 새로 놓은 가구를 좋아하는 직원이 먼저 가서 써 본다 */
  welcome(key: string) {
    const m = this.movableOf(key)
    if (m?.itemId) this.people?.welcome({ key, model: m.ref[0], cat: catOf(m.itemId), r: m.r })
  }
  /** 책상·의자가 바뀐 직원을 찾아 기뻐하게 한다 (처음 볼 때는 그대로 둔다) */
  private greetGear(staffIds: readonly string[], world: World3d) {
    for (const id of staffIds) {
      const { desk, chair } = world.gearOf(id) ?? {}
      const was = this.gearSeen.get(id)
      this.gearSeen.set(id, { desk, chair })
      const fresh = was && (desk !== was.desk ? desk : chair !== was.chair ? chair : undefined)
      if (fresh) this.people?.enjoy(id, fresh)
    }
  }
  /** 회사 방침: 직원의 분위기와 정문 깃발 */
  setPolicy(policy: Policy3d) {
    this.policy = policy
    this.people?.setMood(policy, this.season)
    this.showEvents()
  }
  /** 비서가 답을 쓰는 중인가 */
  setSecretaryBusy(isBusy: boolean) {
    this.isSecretaryBusy = isBusy
  }
  celebrate() {
    const w = this.world
    if (!w || this.options.isCalm) return
    this.confetti?.dispose()
    const [x, z] = w.plan.gate
    this.confetti = new Confetti(w.floor === null || w.floor === 1 ? [x, z] : [this.center.x, this.center.z])
    this.scene.add(this.confetti.o)
    this.people?.cheer(CHEER_SECONDS)
  }
  private placeVisitors() {
    const w = this.world
    if (!w || (w.floor !== null && w.floor !== 1)) return this.visitors.setSite(null)
    const floor = this.floorNow()
    this.visitors.setSite({ plan: w.plan, inside: floor && this.place ? { floor, place: this.place, doc: w.doc, nav: makeNav(floor, this.solidsWithout(null), entryCells(w.plan)) } : null })
  }
  /** 정문 앞 택배 상자, 잔칫상과 풍선, 계절 장식, 방침 깃발 */
  private showEvents() {
    const w = this.world
    if (!w) return
    // 계절 장식은 선물을 받은 뒤에도 남는다
    const kinds = this.events.filter((e) => e !== 'tour' && e !== 'season')
    const [x, z] = w.plan.gate
    const { season, policy } = this
    const key = JSON.stringify([kinds, x, z, season, policy, w.plan.lot])
    if (key === this.party?.key) return
    if (this.party) this.drop(this.party.group)
    this.party = null
    this.fall(season, w.plan.lot, w.plan.floors[0].foot)
    this.people?.setMood(policy, season)
    if (kinds.length || season || policy !== 'free') {
      const group = new T.Group()
      const points: Partial<Record<Event3d, T.Vector3>> = {}
      const put = (o: T.Object3D, dx: number, dz: number, ry = 0, y = 0) => {
        o.position.set(x + dx, y, z + dz)
        o.rotation.y = ry
        group.add(o)
      }
      const { build } = this.K
      if (kinds.includes('parcel')) {
        put(build.parcel(0), -2.1, 0.6, 0.2)
        put(build.parcel(1), -2.5, 0.75, -0.3)
        put(build.parcel(2), -2.25, 0.65, 0.5, 0.265)
        points.parcel = new T.Vector3(x - 2.25, 0.75, z + 0.65)
      }
      if (kinds.includes('party') || kinds.includes('year')) {
        put(build.balloonArch(), 0, 2.9)
        put(build.cake(), -4.4, 2.5)
        if (kinds.includes('year')) points.year = new T.Vector3(x, 2.1, z + 2.9)
        if (kinds.includes('party')) points.party = new T.Vector3(x - 4.4, 1.2, z + 2.5)
      }
      if (season) {
        const { group: deco, point } = buildSeason(this.K, season, [x, z])
        group.add(deco)
        points.season = point
      }
      if (policy !== 'free') {
        const flags = policyFlags(this.K, POLICY_COLORS[policy])
        flags.position.set(x, 0, w.plan.lot[3] - 0.5)
        group.add(flags)
      }
      this.outside.add(group)
      this.party = { key, group, points }
    }
    this.rebuilt()
  }
  /** 꽃잎·눈·낙엽이 날린다. 움직임을 줄인 화면에서는 날리지 않는다 */
  private fall(season: Season3d | null, lot: Rect, foot: readonly Rect[]) {
    const key = JSON.stringify([season, lot, foot])
    if (key === this.fallKey) return
    this.fallKey = key
    this.falling?.dispose()
    this.falling = null
    if (!season || this.options.isCalm) return
    this.falling = new Falling(season, [lot[0] - 14, lot[1] - 8, lot[2] + 10, lot[3] + 24], foot, this.options.isLight)
    this.outside.add(this.falling.o)
  }
  /** 손님 머리 위 */
  guestPoint(id: string, up = 1.4): Point | null {
    const at = this.visitors.headOf(id)
    return at ? this.project(at.x, up, at.z) : null
  }
  eventPoint(e: Event3d): Point | null {
    if (e === 'tour') return this.guestPoint('tour', 1.8)
    const at = this.world?.floor === null || this.world?.floor === 1 ? this.party?.points[e] : undefined
    return at ? this.project(at.x, at.y, at.z) : null
  }
  /** 공사장 이름표 자리. n = 몇 번째 새 땅, null = 커지는 건물 */
  sitePoint(n: number | null): Point | null {
    const w = this.world
    if (!w) return null
    if (n === null) return this.project(w.plan.gate[0] + 5.5, w.plan.floors.length * FLOOR_H + 0.5, w.plan.gate[1] + 0.6)
    const r = w.site.lands[n]?.r
    return r ? this.project((r[0] + r[2]) / 2, 2, (r[1] + r[3]) / 2) : null
  }
  projectPoint(id: string): Point | null {
    const at = this.projects.at(id)
    return at && (this.world?.floor === null || this.world?.floor === 1) ? this.project(at.x, at.y + 0.5, at.z) : null
  }
  bestPoint(): Point | null {
    const at = this.place?.framePoint
    return at ? this.project(at.x, at.y, at.z) : null
  }

  // ── 신문 ──

  /** 아직 펴 보지 않은 신문을 로비 데스크에 놓는다 */
  setPaper(isOut: boolean) {
    if (this.isPaperOut === isOut) return
    this.isPaperOut = isOut
    this.layPaper()
    this.rebuilt()
  }
  private layPaper() {
    if (this.paper) this.drop(this.paper)
    this.paper = null
    const at = this.place?.paperPoint
    if (!this.isPaperOut || !at) return
    const { geo, Kit } = this.K
    const k = new Kit()
    for (let i = 0; i < 3; i++) k.m.add(geo.box(0.44, 0.022, 0.32, 0.006), i === 2 ? '#ffffff' : '#ece9e1', 0, i * 0.024, 0, { ry: (i - 1) * 0.07 })
    k.m.add(geo.box(0.34, 0.006, 0.05, 0.002), '#24344a', 0, 0.062, -0.1).add(geo.box(0.15, 0.006, 0.13, 0.002), '#f2a33a', -0.095, 0.062, 0.04)
    for (let i = 0; i < 4; i++) k.m.add(geo.box(0.15, 0.006, 0.014, 0.002), '#a9b2be', 0.095, 0.062, -0.01 + i * 0.034)
    this.paper = k.group()
    this.paper.position.copy(at)
    this.paper.rotation.y = 0.22
    this.inside.add(this.paper)
  }
  paperPoint(): Point | null {
    const at = this.isPaperOut ? this.place?.paperPoint : null
    return at ? this.project(at.x, at.y + 0.2, at.z) : null
  }

  // ── 사진 ──

  /** 지금 층 전체를(또는 방 하나를, 'land'면 넓힌 땅을, 'season'이면 계절 장식을) 찍어 JPEG로 돌려준다. 보던 화면은 움직이지 않는다 */
  photo(roomId: string | null = null): Promise<string> {
    return new Promise((done) => this.photos.push({ roomId, done }))
  }
  private takePhotos() {
    const was = { center: this.center.clone(), zoom: this.zoom, goal: this.goal, zoomTo: this.zoomTo, yaw: this.yaw, yawTo: this.yawTo, foot: this.foot }
    // 사진에는 아래 탭이 없다
    this.foot = 0
    this.goal = null
    this.zoomTo = null
    this.yawTo = this.yaw
    for (const { roomId, done } of this.photos.splice(0)) {
      const [x0, z0, , z1] = this.world!.plan.lot
      const isLand = roomId === 'land'
      const gx = this.world!.plan.gate[0]
      const r: Rect | undefined = isLand ? [x0, z0, x0 + 14, z1] : roomId === 'season' ? [gx - 7, 16, gx + 7, 28] : this.floorNow()?.rooms.find((q) => q.id === roomId)?.r
      const { at, zoom } = this.whole()
      this.center.copy(r ? new T.Vector3((r[0] + r[2]) / 2, 0, (r[1] + r[3]) / 2) : at)
      this.zoom = isLand ? LAND_ZOOM : r ? ROOM_ZOOM : zoom
      this.moveCamera(0)
      this.renderer.render(this.scene, this.camera)
      const canvas = document.createElement('canvas')
      ;[canvas.width, canvas.height] = PHOTO
      // 가운데를 사진 비율로 잘라 담는다
      const { width: W, height: H } = this.canvas
      const k = Math.min(W / PHOTO[0], H / PHOTO[1])
      const [w, h] = [PHOTO[0] * k, PHOTO[1] * k]
      canvas.getContext('2d')?.drawImage(this.canvas, (W - w) / 2, (H - h) / 2, w, h, 0, 0, ...PHOTO)
      done(canvas.toDataURL('image/jpeg', PHOTO_QUALITY))
    }
    this.center.copy(was.center)
    Object.assign(this, { zoom: was.zoom, goal: was.goal, zoomTo: was.zoomTo, yaw: was.yaw, yawTo: was.yawTo, foot: was.foot })
    this.moveCamera(0)
  }
  /** 로비에 세우는 이달의 직원 액자 */
  private bestFrame(best: Best3dView): T.Object3D {
    const { K } = this
    const person = K.person({ ...best.look, top: best.color, big: 1, mood: 'grin' })
    const face = this.shoot(person, PORTRAIT_PX, { at: [0, 0.98, 0], half: 0.36, from: [2, 1.2, 9] })
    const g = new T.Group()
    const b = new K.Bits()
    b.add(K.geo.box(0.86, 1.14, 0.05, 0.03), '#e6c36a', 0, 1.02, 0)
    for (const s of [-1, 1]) b.add(K.geo.cyl(0.018, 0.018, 1.1, 8), '#d8d2c4', s * 0.3, 0.5, -0.1, { rx: 0.14 })
    b.add(K.geo.cyl(0.018, 0.018, 1.1, 8), '#d8d2c4', 0, 0.5, -0.2, { rx: 0.4 }).add(K.geo.box(0.7, 0.04, 0.12, 0.015), '#d8d2c4', 0, 0.44, 0)
    g.add(b.mesh())
    const board = K.board(null, 0.76, 1.04, (c, W, H) => {
      c.fillStyle = '#ffffff'
      c.fillRect(0, 0, W, H)
      c.fillStyle = '#eaf2fd'
      c.fillRect(W * 0.08, H * 0.17, W * 0.84, H * 0.55)
      c.drawImage(face, W * 0.1, H * 0.72 - W * 0.8, W * 0.8, W * 0.8)
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      const line = (text: string, y: number, px: number, color: string) => {
        c.fillStyle = color
        c.font = `700 ${W * px}px Pretendard, system-ui, sans-serif`
        c.fillText(text, W / 2, H * y, W * 0.88)
      }
      line(best.title, 0.09, 0.115, '#8a6a1f')
      line(best.name, 0.81, 0.14, '#1f2937')
      line(best.count, 0.92, 0.085, '#5b6b80')
    })
    board.position.set(0, 1.02, 0.03)
    g.add(board)
    return g
  }

  // ── 물건 그림 ──

  /** 서랍에 보일 물건 그림 (투명 바탕) */
  thumb(ref: ModelRef): string {
    return this.shoot(placeRef(this.K, ref, { x: 0, z: 0, rot: 0 }), THUMB_PX).toDataURL()
  }
  /** 물건 하나를 투명 바탕에 그리고 물건은 버린다. view를 주면 그 자리만 크게 */
  private shoot(o: T.Object3D, size: number, view?: { at: readonly [number, number, number]; half: number; from: readonly [number, number, number] }): HTMLCanvasElement {
    const scene = new T.Scene()
    scene.add(new T.HemisphereLight('#ffffff', '#dfe5f0', 2.1), o)
    const sun = new T.DirectionalLight('#ffffff', 1.6)
    sun.position.set(3, 6, 5)
    scene.add(sun)
    const b = boundsOf(o)
    const c = view ? new T.Vector3(...view.at) : b.getCenter(new T.Vector3())
    const q = view?.half ?? b.getSize(new T.Vector3()).length() / 2
    const from = view?.from ?? [12, 11, 16]
    const cam = new T.OrthographicCamera(-q, q, q, -q, 0.1, 60)
    cam.position.set(c.x + from[0], c.y + from[1], c.z + from[2])
    cam.lookAt(c)
    const target = new T.WebGLRenderTarget(size, size, { samples: 4 })
    const color = this.renderer.getClearColor(new T.Color())
    const alpha = this.renderer.getClearAlpha()
    const isAuto = this.renderer.shadowMap.autoUpdate
    this.renderer.shadowMap.autoUpdate = false
    this.renderer.setRenderTarget(target)
    this.renderer.setClearColor('#ffffff', 0)
    this.renderer.clear()
    this.renderer.render(scene, cam)
    const px = new Uint8Array(size * size * 4)
    this.renderer.readRenderTargetPixels(target, 0, 0, size, size, px)
    this.renderer.setRenderTarget(null)
    this.renderer.setClearColor(color, alpha)
    this.renderer.shadowMap.autoUpdate = isAuto
    target.dispose()
    freeObject(o)
    sun.dispose()
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    const g = canvas.getContext('2d')
    if (!g) return canvas
    const img = g.createImageData(size, size)
    // 그림판에 그린 값은 밝기가 곧은(선형) 값이라 화면 값으로 바꾸고, 위아래를 뒤집는다
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const from = ((size - 1 - y) * size + x) * 4
        const to = (y * size + x) * 4
        const a = px[from + 3] / 255
        for (let i = 0; i < 3; i++) img.data[to + i] = a ? toScreen(px[from + i] / 255 / a) : 0
        img.data[to + 3] = px[from + 3]
      }
    g.putImageData(img, 0, 0)
    return canvas
  }

  // ── 누르기 ──

  private handleLost = (e: Event) => {
    // 막아 두어야 브라우저가 장치를 돌려준다 (휴대폰은 앱을 내렸다 올리면 자주 잃는다)
    e.preventDefault()
    this.lostAt = performance.now()
  }
  private handleRestored = () => {
    this.lostAt = null
    this.setQuality(this.quality)
    // 바닥 그림은 장치에 올린 뒤 비워 두었으므로 다시 그려야 한다 (안 그러면 바닥이 까맣다)
    if (this.world) this.grounds.paint(this.world.plan, this.floorNow(), this.world.doc.surfaces)
  }

  private handleDown = (e: PointerEvent) => {
    if (e.button !== 0) return
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    this.isDragged = this.pointers.size > 1
    this.pinch = this.spread()
    this.canvas.setPointerCapture(e.pointerId)
    if (this.tool?.kind === 'room' && !this.isDragged) this.roomFrom = this.groundAt(e.clientX, e.clientY)
    if (this.tool?.kind === 'resize' && !this.isDragged) this.grip = this.gripAt(this.groundAt(e.clientX, e.clientY))
    if (this.isDragged) {
      this.roomFrom = null
      if (this.grip) {
        this.grip = null
        this.refreshTool()
      }
    }
  }
  private spread() {
    const [a, b] = [...this.pointers.values()]
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0
  }
  private handleMove = (e: PointerEvent) => {
    const p = this.pointers.get(e.pointerId)
    if (!p && this.tool) return this.hoverTool(e)
    if (!p) {
      this.canvas.style.cursor = this.pickAt(e.clientX, e.clientY) ? 'pointer' : 'grab'
      return
    }
    if (this.roomFrom && this.pointers.size === 1) {
      this.showRoom(this.groundAt(e.clientX, e.clientY))
      return
    }
    if (this.grip && this.pointers.size === 1) return void this.showResize(this.groundAt(e.clientX, e.clientY))
    const dx = e.clientX - p.x
    const dy = e.clientY - p.y
    if (!this.isDragged && Math.hypot(dx, dy) < DRAG_PX) return
    this.isDragged = true
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (this.pointers.size > 1) {
      const now = this.spread()
      if (this.pinch) this.zoomBy(now / this.pinch)
      this.pinch = now
      // 두 손가락 가운데가 움직인 만큼 함께 옮긴다
      return this.pan(dx / 2, dy / 2)
    }
    this.pan(dx, dy)
  }
  /** 잡은 땅이 손가락을 따라오게 */
  private pan(dx: number, dy: number) {
    const unit = this.baseWidth() / this.zoom / this.size.w
    const right = dx * unit
    const down = (dy * unit) / Math.sin(TILT)
    this.goal = null
    this.center.x -= right * Math.cos(this.yaw) + down * Math.sin(this.yaw)
    this.center.z -= -right * Math.sin(this.yaw) + down * Math.cos(this.yaw)
    const lot = this.world?.plan.lot
    if (lot) {
      this.center.x = Math.max(lot[0], Math.min(lot[2], this.center.x))
      this.center.z = Math.max(lot[1], Math.min(lot[3] + 2, this.center.z))
    }
  }
  private handleUp = (e: PointerEvent) => {
    if (!this.pointers.delete(e.pointerId)) return
    if (this.roomFrom && e.type === 'pointerup') {
      const got = this.showRoom(this.groundAt(e.clientX, e.clientY))
      this.roomFrom = null
      this.tellHover(null, null)
      if (got && !got.no) this.options.onTool({ type: 'room', floor: got.floor, r: got.r })
      return
    }
    if (this.grip) {
      if (e.type === 'pointerup') return this.endResize(this.groundAt(e.clientX, e.clientY))
      this.grip = null
      this.refreshTool()
    }
    this.roomFrom = null
    if (this.pointers.size || this.isDragged || e.type === 'pointercancel') return
    if (this.projects.isGrowing()) return this.projects.finish()
    if (this.moving) return this.endMove()
    if (this.tool) return this.clickTool(e)
    const pick = this.pickAt(e.clientX, e.clientY)
    if (pick) return this.options.onPick(pick, e.clientX, e.clientY)
    // 기능이 없는 가구도 누르면 반응한다
    const m = this.movableAt(e.clientX, e.clientY)
    if (m) this.movers.poke(m.o)
  }
  private handleWheel = (e: WheelEvent) => {
    e.preventDefault()
    this.zoomBy(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.004))
    this.wake()
  }

  private shelfAt(clientX: number, clientY: number): Pick3d | null {
    this.aim(clientX, clientY)
    let hit: { id: string; d: number } | null = null
    for (const { id, o } of this.place?.shelfSlots() ?? []) {
      const at = this.ray.ray.intersectBox(new T.Box3().setFromObject(o).expandByScalar(0.04), new T.Vector3())
      const d = at?.distanceTo(this.ray.ray.origin) ?? Infinity
      if (at && (!hit || d < hit.d)) hit = { id, d }
    }
    return hit && { kind: 'result', id: hit.id }
  }

  /** 가장 가까운 직원 → 물건. 밖에서는 건물 어디든 */
  private pickAt(clientX: number, clientY: number): Pick3d | null {
    const box = this.canvas.getBoundingClientRect()
    const x = clientX - box.left
    const y = clientY - box.top
    if (!this.world) return null
    const isNear = (at: Point | null, dy = 0) => !!at && Math.hypot(at[0] - x, at[1] + dy - y) < PICK_PX
    const guest = this.visitors.targets().find((q) => isNear(this.project(q.at.x, 0.8, q.at.z)))
    if (guest) return guest.id === 'tour' ? { kind: 'event', event: 'tour' } : { kind: 'guest', id: guest.id }
    const event = this.events.find((e) => e !== 'tour' && isNear(this.eventPoint(e), 16))
    if (event) return { kind: 'event', event }
    if (isNear(this.paperPoint(), 20)) return { kind: 'paper' }
    if (this.world.floor === 1 && isNear(this.bestPoint(), 24)) return { kind: 'best' }
    const isBoxHit = ([a, b, c, d]: Rect, h: number) =>
      [0, h / 2, h].some((v) => isInside([x, y], [[a, b], [c, b], [c, d], [a, d]].map(([p, q]) => this.project(p, v, q))))
    const project = this.world.floor === null || this.world.floor === 1 ? this.projects.boxes().find((q) => isBoxHit(q.r, q.h)) : undefined
    if (project) return { kind: 'project', id: project.id }
    if (this.world.floor === null) {
      const foot = this.world.plan.floors[0].foot
      const top = this.world.plan.floors.length * FLOOR_H
      const isIn = foot.some((r) => isBoxHit(r, top))
      return isIn ? { kind: 'building' } : null
    }
    let best: { d: number; pick: Pick3d } | null = null
    const consider = (at: Point | null, pick: Pick3d, bonus = 0) => {
      if (!at) return
      const d = Math.hypot(at[0] - x, at[1] - y) - bonus
      const reach = Math.max(PICK_PX * 0.6, PICK_PX * this.zoom * 0.7)
      if (d < reach && (!best || d < best.d)) best = { d, pick }
    }
    for (const id of this.presentIds()) consider(this.staffPoint(id, 0.6), { kind: 'staff', id }, 8)
    for (const p of this.place?.props ?? []) consider(this.project(p.o.position.x, p.y * 0.65, p.o.position.z), { kind: 'prop', view: p.view })
    const pick = (best as { pick: Pick3d } | null)?.pick ?? null
    // 진열대의 결과물을 눌렀으면 바로 연다
    return pick?.kind === 'staff' ? pick : (this.shelfAt(clientX, clientY) ?? pick)
  }
}

function isInside([x, y]: Point, c: readonly Point[]): boolean {
  let isIn = false
  for (let i = 0, j = c.length - 1; i < c.length; j = i++) if (c[i][1] > y !== c[j][1] > y && x < ((c[j][0] - c[i][0]) * (y - c[i][1])) / (c[j][1] - c[i][1]) + c[i][0]) isIn = !isIn
  return isIn
}
