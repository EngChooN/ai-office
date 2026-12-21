// 아이소메트릭 칸 사무실 장면 (docs/specs/office-iso-tech.md 1절·6절, 작업 B2).
// 사무실의 유일한 장면이다(예전 OfficeScene은 지웠다). 미니 뷰 계약 7종은 officeStage가 쓴다.
// 칸 계산은 shared/iso(순수 함수), 그림은 iso/isoArt. 그림이 없는 품목은 임시 상자로 그린다.
// 가구는 shop.grid(B1, GridItem)에서 읽고, 의자가 모자라면 저장하지 않는 기본 자리(autoSeats)를 깐다.
import { getLayoutState } from '@/layout/layoutState'
import * as Phaser from 'phaser'
import { useOffice, viewLevelOf } from '@/store'
import { t, type TKey } from '@shared/i18n'
import { buildFloors, levelRowOf, officeOf, roofFloorOf } from '@shared/officeLevel'
import type { ShopState } from '@shared/economy'
import { isMeetingLive, type Meeting, type Settings, type Staff, type Task, type Team } from '@shared/types'
import { PIXEL, TILE_H, TILE_W, cellKey, heightOf, isInside, miniFocus, toGrid, toWorld, widthOf, type Cell, type Room } from '@shared/iso/grid'
import { cellsOf, FACE_STEP, facingOf, specOf, spotsOf, type GridItem, type Rot } from '@shared/iso/furniture'
import { fixedTiles, nextSeatCap, seatCapOf, type FixedTile, type FloorState } from '@shared/iso/place'
import { roomOf } from '@shared/iso/levels'
import { ROOF_VISIT_CAP, roofItemsOf } from '@shared/iso/roof'
import { drawRoofBackdrop } from './iso/roofBackdrop'
import { buildWalkMap, entranceOf, findPath, reachable, waitCellFor, type WalkMap } from '@shared/iso/path'
import { assignSeats, autoSeats, isAutoSeat, seatsOf, type Seat, type SeatMemory } from '@shared/iso/seats'
import { depthOrder, edgeBox, hidesMover, placeMovers, type IsoBox } from '@shared/iso/depth'
import { isTableFacingSeat, meetingLayoutOf, meetingSeatFor, type MeetingLayout, type MeetingSeat } from '@shared/iso/meeting'
import { setAutoOff, useSeatStatus } from './iso/seatStatus'
import { ITEM_ACTIONS } from '@shared/iso/actions'
import { DESK_FLIP, deskCellOf, partitionJoins, HALL_CHAIR, HALL_CHAIR_KEY, artHallChair, hallSitZ, MEETING_CHAIR, artMeetingChair, isSplitChair, podiumKey, WALL_FADE_ALPHA, ZONE_FLOOR_KINDS, artHallRow, artMeetingRoom, artMeetingTable, artPodium, artPlanEdges, artZoneFloor, drawItem, drawPerson, isoLook, personSitDrop, drawPet, PET_HOMES, type PetKind, type PetPose, drawPersonShadow, drawPlanRoom, PERSON_DIRS, personDirOf, finishKey, finishLabel, finishOf, hallRowKey, meetingTableKey, planRoomTextureKey, withSurfaces, zoneFloorKey, type Finish, type MeetingTableKind, type ZoneFloor, seatHeight, toCanvas, type ArtBox, type ItemArt, type PersonDir, type PersonPose, type PlanEdgePiece } from './iso/isoArt'
import { drawEmote, drawHelperBubble, emoteKindOf, type EmoteKind } from './iso/emoteArt'
import { helperBadgeCount } from '@shared/helpers'
import { awaitingTasks, waitLabel, waitTime } from '@shared/workWait'
import { canOpenOfficeAsk } from '@shared/officeAskUi'
import { openOfficeAsk } from './officeAskOpen'
import { heldOfStaff, type HeldItem } from '@shared/planHold'
import { shownHold } from '@/features/staffView'
import { holdShortText, holdText } from '@/components/hold-badge'
import { playLevelUpFx } from './iso/levelUpFx'
import { pinchStep } from './gestures'
import { isNightTime } from '@shared/dayNight'
import { DecorController, useDecor } from './iso/decor'
import { MotionPlayer } from './iso/motionPlayer'
import { workersOf } from '@shared/iso/propMotion'
import { endVisit, headcountOf, startVisit, takeCameBack, useFloorVisits, type Visit } from './iso/floorVisits'
import { roleLabel } from '@shared/roleLabel'
import { isAwaitingTeam } from '@shared/delegation'
import { behindCell, besideCell, cancel as cancelIx, chatLine, CUP_SHARE_RATE, detectEvents, dropHelpFor, emptyDirector, fallbackOf, finish as finishIx, meetPair, offer, PARTNER_KINDS, pickHelper, startNext, stepsOf, type DelegateMemo, type Director, type Interaction, type InteractionKind, type IxAnim, type IxPlace, type IxSnap, type IxStep } from '@shared/iso/interactions'
import { FIGURE_ANIMS } from './iso/personArt'
import { contentTop } from './iso/habboSheet'
import { hasBackArt, isOfficeArtReady, officeKeyOf, petPerch, renewalSeatNudge, renewalSitLift, WALL_MARK, wallSideOf } from './iso/officeSprite'
import { isPixelLabReady, isPlMotion, MOTION_BASE, PL_DIR_OF, PL_FOOT_ROW, PL_PERSON_H, PL_SIZE, plCell, plFrameOf, plKey, preloadPixelLab, sitRaiseOf, type PlFrame, type PlMotion } from './iso/pixelLabSprite'
import { deskMotionOf, GREET_COOLDOWN_MS, isGreetClose, motionFrameAt, SPOT_MOTION } from './iso/officeMotion'

/** 세계 여백 (화면 px). 위쪽은 뒷벽 위로 이름표·말풍선 자리 */
const MARGIN = 40
const TOP_SPACE = 60
/** 옥상에서 카메라가 맞추는 둘레 (방 그림 크기 대비) — 위 하늘·아래로 내려가는 외벽과 도시가 함께 보이게 */
const ROOF_VIEW_PAD = { x: 0.08, top: 0.18, bottom: 0.42 }
/** 쉬는 직원이 놀러 갈 층을 고를 때 옥상을 고르는 몫 (옥상 인원 상한 ROOF_VISIT_CAP 안에서) */
const ROOF_VISIT_CHANCE = 0.5
/** 걷는 빠르기 (칸/초) — 예전 120px/s ≈ 3.5칸 */
const WALK_CELLS_PER_S = 3.5
const WALK_FRAME_S = 0.16
/** PixelLab 걷기 8장(한 걸음 주기) 한 장 시간 — 한 바퀴 0.52초 */
const PL_WALK_FRAME_S = 0.065
/** 대기 숨쉬기 8장 · 앉아 타자 되풀이 한 장 시간 (초) */
const PL_LOOP_FRAME_S = 0.16
/** 반려동물: 직원보다 느리게 걷고, 쉬는 그림(숨쉬기·꼬리)은 이 간격으로 바꾼다 */
const PET_CELLS_PER_S = 1.5
const PET_FRAME_S = 0.22
const PET_REST_FRAME_S = 0.7
const PET_LIFT_PX_PER_S = 90
const PET_HOME_MS: [number, number] = [6000, 14000]
const PET_STAY_MS: [number, number] = [2500, 5000]
const PET_VISIT_MS: [number, number] = [6000, 10000]
const PET_VISIT_RATE = 0.4
/** 앉은 직원을 띄우는 기본 높이 (아트 px) — 품목에 sitZ가 없을 때 */
const SIT_Z = 9
/** 얇은 문짝 그림을 칸 앞선에서 물리는 칸 수 — 엘리베이터는 왼쪽 뒤 벽까지, 출입문은 현관 안쪽 문턱까지 */
const ELEVATOR_TO_WALL = 0.75
const DOOR_TO_SILL = 1.2
/**
 * 1층 정문 매트 (12-14 대표 선택: 문 대신 매트 2칸 · 밖에 붙은 방 입구 매트는 대표 지시로 뺐다 — 입구는 낮춘 벽과 문기둥, isoArt artPlanRoom). 색·크기는 이디자 검수에서 바뀔 수 있어 값은 여기만 —
 * front 정문(청록·크림, 이디자 검수 12-14) (fill 안쪽 판 · border 테두리 띠 · edge 바깥 선)
 * · inset 정문 매트를 칸 가장자리에서 띄우는 칸 비율 · borderW 테두리 띠 두께(칸)
 */
const ENTRANCE_MAT = {
  front: { fill: '#176A78', border: '#FFE09A', edge: '#0d3a42' },
  inset: 0.06,
  borderW: 0.13,
}
/** 좌석 높이 위로 엉덩이가 놓이는 높이 (아트 px) — 앉은 그림은 엉덩이를 여기에 맞추고 다리는 그 아래로 내려온다 */
const SIT_HIP = 3
/** 다리를 탁자 밑으로 넣는 자리: 보는 쪽(탁자)으로 당기는 칸 — 엉덩이 앞으로 벤치 앞쪽이 보이게 (12-14 후보 B) */
const LEGS_UNDER_PULL = 0.2
const SIT_DROP = Object.fromEntries(PERSON_DIRS.map((d) => [d, personSitDrop(d)])) as Record<PersonDir, number>
const TYPE_DROP = Object.fromEntries(PERSON_DIRS.map((d) => [d, personSitDrop(d, 'type')])) as Record<PersonDir, number>
const TICK_MS = 150
const CHAT_SHOW_MS = 2600
const STAY_MIN_MS = 9000
const STAY_MAX_MS = 22000
const EMOTE_MS = 1600
/** 도우미 말풍선 흔들림 주기 */
const HELPER_BOB_MS = 1600
const BUBBLE_TEXT_MAX = 28
const NAME_MAX = 7
/** 머리와 이름표 사이 (px) */
const NAME_GAP = 2
const MAX_ZOOM = 1.25
const ZOOM_MIN_OF_FIT = 0.6
const ZOOM_MAX = 4
const WHEEL_ZOOM_SPEED = 0.01
const TEXT_RESOLUTION = 3
const FONT = '-apple-system, "Apple SD Gothic Neo", "Segoe UI", "Malgun Gothic", sans-serif'
const OUTLINE = 0x2a2230
/** 한도 보류 말풍선 — 앱의 주황(wait) 이름표와 같은 색 (index.css --wait·--wait-bg 밝은 테마) */
const HOLD_BG = 0xffefd9
const HOLD_INK = 0x7a4300
const HOLD_INK_CSS = '#7A4300'
/** 모래시계 그림 폭·글과의 간격 (px) */
const HOLD_ICON_W = 7
const HOLD_ICON_GAP = 3
/** 고정 깊이 (기술 설계 1-2절) */
/** 직원 그림자는 직원 깊이에서 이만큼 아래 */
const SHADOW_BELOW = 0.01
/** 대기 표시 누르는 영역 한 변 (화면 CSS px) */
const ASK_HIT_PX = 44
/** 폰은 손가락으로 누르니 48×48 (시안 3번 폰) */
const ASK_HIT_PX_PHONE = 48
/** 대기 표시를 누른 채 이만큼(CSS px) 넘게 움직이면 지도 끌기로 보고 판을 열지 않는다 */
const ASK_DRAG_PX = 8
const DEPTH = { floor: -10_000, night: 50_000, levelUp: 55_000, label: 60_000, tooltip: 61_000 } as const
/** 안내 창 상태 이름 — 사무실 위 집계(map.stat.*)와 직원 카드(status.*)에 있는 번역을 그대로 쓴다 */
const STATUS_LABEL: Record<Staff['status'], TKey> = { working: 'map.stat.working', waiting: 'map.stat.waiting', idle: 'map.stat.idle', offline: 'status.offline', error: 'status.error', netWait: 'status.netWait' }
const EMOTES: Partial<Record<string, string>> = { 'working>idle': '✅', 'idle>working': '💡', '*>waiting': '🙋', '*>error': '💦' }
/** 쉬는 직원이 고르는 행동 비율 (칸 사무실에 맞게 줄인 값) */
const PLAN_WEIGHTS: ['desk' | 'fun' | 'rest' | 'office' | 'wander' | 'visit', number][] = [
  ['desk', 34],
  ['fun', 22],
  ['rest', 18],
  ['office', 10],
  ['wander', 16],
  ['visit', 6],
]
/** 상호작용 연출: 걸어가다 이만큼 지나도 못 닿으면 포기 · 쉬다 도착한 직원이 업무 수다를 꺼낼 비율 · 커피 심부름에 들르는 가구 */
const IX_WALK_GIVE_UP_MS = 15_000
/** 회의실 앞·오른쪽 의자도 새 뒷모습으로 테이블을 보게 하는가 — 66절엔 의자 키가 탁자를 다 가려 꺼 뒀고,
 *  69절(12-09 대표 결정 2안)에 벽 있는 회의실 둘레에 통로를 둘러 넓히고 켰다. 앞줄 직원도 테이블을 보고 앉는다(tableFace) */
const MEETING_FRONT_BACK_ART = true
const hasFrontBackArt = (chair: string) => MEETING_FRONT_BACK_ART && hasBackArt(chair)
/** 회의 의자를 새 그림으로 그리는가 — 테이블을 보는 의자는 앞모습, 테이블을 등진 의자는 뒷모습을 쓸 때만 (12-08 64·66절) */
const isNewMeetingChair = (l: MeetingLayout, s: { gx: number; gy: number }, chair: string) =>
  isOfficeArtReady() && !!officeKeyOf(chair) && (isTableFacingSeat(l, s) || hasFrontBackArt(chair))
/** 회의 의자·앉은 직원 방향 — 뒷모습을 쓰면 모두 테이블을 본다(앞·오른쪽 의자는 뒷모습 ↖·↗), 아니면 화면 쪽만 (12-08 66절) */
const meetingFaceOf = (s: MeetingSeat, chair: string | null) => (chair && isOfficeArtReady() && hasFrontBackArt(chair) ? s.tableFace : s.face)
const IX_CHAT_RATE = 0.5
const COFFEE_ITEMS = new Set(['lv-vending', 'prop-cooler', 'lv-kettle-shelf', 'lv-fridge'])
/** 연출 자세 한 프레임 (초) — 한 번만 하는 자세(건네기·하이파이브·컵 놓기)는 마지막 프레임에서 멈춘다 */
const ACT_FRAME_S: Partial<Record<IxAnim, number>> = { handOver: 0.4, highFive: 0.35, cupPut: 0.45, clap: 0.2, wave: 0.25 }
const ACT_LOOPS = new Set<IxAnim>(['clap', 'wave'])
/** 하이파이브: 가로로 붙은 두 칸에서 서로 이만큼(칸) 다가선다 — 발 사이 13 아트 px (한 칸 16) */
const HIGH_FIVE_NUDGE = 3 / 32
/** 다른 층에 놀러 가 머무는 시간 */
const VISIT_MIN_MS = 60_000
const VISIT_MAX_MS = 150_000
/** 놀러 간 층이 화면에 없으면 이만큼 더 지나서 돌려보낸다 (그 층 장면이 계단으로 걸어 나가게 할 몫) */
const VISIT_GRACE_MS = 30_000

/** 구역 가중치 (같은 종류 안에서 구역 안 자리를 이만큼 더 고른다) · 구역별 말풍선 (구역 id 앞부분 = 바닥 종류) */
const ZONE_WEIGHT = 2
const ZONE_SAY: Partial<Record<string, TKey[]>> = {
  kitchen: ['map.say.kitchen.1', 'map.say.kitchen.2', 'map.say.kitchen.3'],
  lounge: ['map.say.lounge.1', 'map.say.lounge.2'],
  game: ['map.say.game.1', 'map.say.game.2'],
  sleep: ['map.say.sleep.1', 'map.say.sleep.2'],
  library: ['map.say.library.1', 'map.say.library.2'],
  fitness: ['map.say.fitness.1', 'map.say.fitness.2'],
  cafe: ['map.say.cafe.1', 'map.say.cafe.2'],
  cafeteria: ['map.say.cafeteria.1', 'map.say.cafeteria.2'],
  sky: ['map.say.sky.1', 'map.say.sky.2'],
  ceo: ['map.say.ceo.1'],
}

/** leave: 다른 층으로 가려고(또는 놀러 왔다 돌아가려고) 계단으로 걷는 중 */
type Mode = 'desk' | 'away' | 'meeting' | 'home' | 'wait' | 'leave'
type Category = 'fun' | 'rest' | 'office'

/** 쉬는 직원이 찾아가는 자리 (기술 설계 6-3절) — x·y 대신 칸, face는 rot */
interface Spot extends Cell {
  /** 이 자리가 딸린 가구 (소품 연출 C — 쓰는 동안 움직인다) */
  uid: string
  category: Category
  face: Rot
  isSitting: boolean
  /** 앉는 높이 (아트 px) */
  sitZ: number
  takenBy: string | null
  /** 이 자리가 든 구역 id (room.zones) — 구역 말풍선·가중치. 구역 밖이면 없음 */
  zone?: string
  emote?: string
  say?: string[]
  /** 가구 동작 키 (actions.ts) — 커피머신·책장이면 그 자리에서 몸동작 */
  action?: string
}

/** 걸어가서 도착하면 할 일 */
interface Goal extends Cell {
  mode: Mode
  isSitting: boolean
  face: Rot | null
  /** 앉는 높이 (아트 px) — 앉을 때만 */
  sitZ?: number
  onArrive?: () => void
}

/** 가구(캣타워·방석)에 사는 동물. 위치는 화면에서만 계산한다 (저장 없음) */
interface Pet {
  uid: string
  kind: PetKind
  home: Cell
  homeZ: number
  /** 집에서 쉬는 자리 — 칸 가운데에서 민 칸 거리 (새 그림 캣타워 꼭대기 판은 칸 가운데가 아니다) */
  homeOff: { gx: number; gy: number }
  img: Phaser.GameObjects.Image
  shadow: Phaser.GameObjects.Image
  x: number
  y: number
  /** 발 높이 (아트 px) — 집 위에서만 집 높이 */
  z: number
  path: Cell[]
  /** rest: 집에서 쉼 · out: 나가서 걷는 중/머무는 중 · back: 돌아오는 중 */
  mode: 'rest' | 'out' | 'back'
  /** rest: 나갈 때(scene time) · out: 도착 뒤 머물 남은 ms */
  until: number
  flip: boolean
  t: number
}

interface Actor {
  staff: Staff
  /** 몸통. 위치 = 발밑 세계 px */
  container: Phaser.GameObjects.Container
  /** 미니 뷰가 따라가는 빈 점 — 방 안으로 당긴 발밑, 퇴근했으면 자기 자리 */
  focus: Phaser.GameObjects.Container
  body: Phaser.GameObjects.Image
  ring: Phaser.GameObjects.Ellipse
  mark: Phaser.GameObjects.Text
  shadow: Phaser.GameObjects.Image
  /** 이름표·말풍선·이모트 — 가구에 가리지 않게 맨 위 층 */
  label: Phaser.GameObjects.Container
  name: Phaser.GameObjects.Text
  bubble: Phaser.GameObjects.Container
  bubbleText: Phaser.GameObjects.Text
  bubbleBg: Phaser.GameObjects.Graphics
  /** 말풍선 모양 — hold = 요금제 한도 보류 (주황 + 모래시계, 누르면 직원 상세) */
  bubbleTone: BubbleTone
  emote: Phaser.GameObjects.Image
  /** 도우미 말풍선 "×N" — 감정 말풍선이 뜨는 동안은 숨었다가 끝나면 돌아온다 */
  helper: Phaser.GameObjects.Image
  /** 그려 둔 도우미 수 (같으면 그림을 바꾸지 않는다) */
  helperN: number
  /** 대표 응답 대기 '!' 말풍선 — 그 직원이 맡은 일이 대표 응답 대기인 동안 계속 떠 있다 (상태 보드 decision.md ⑤) */
  await: Phaser.GameObjects.Image
  /** 그 직원의 대표 응답 대기 일 중 가장 오래 기다린 것 (없으면 null) */
  awaitTask: Task | null
  /** 대기 표시(느낌표·말풍선·'!')를 누르는 투명 영역 — 그림은 그대로, 화면에서 44×44 (카메라 배율로 나눠 잡는다). 누르면 사무실 위에 질문·결재 판 */
  askHit: Phaser.GameObjects.Zone
  /** 감정 말풍선이 끝나는 시각 (scene time ms) */
  emoteUntil: number
  /** 칸 좌표 (실수, 칸 중심 = gx + 0.5) */
  x: number
  y: number
  path: Cell[]
  goal: Goal | null
  facing: Rot
  walkT: number
  mode: Mode
  isSitting: boolean
  sitZ: number
  seat: Seat | null
  spot: Spot | null
  nextPlanAt: number
  chatUntil: number
  chatText: string
  prevStatus: Staff['status']
  /** 서서 하는 몸동작 (환호·커피·책·손 흔들기 — 앉은 손 들기·머리 긁기는 상태로 정해 여기 두지 않는다). t = 시작하고 지난 초 */
  motion: { kind: PlMotion; t: number } | null
  /** 일을 끝냈다 — 자리에서 일어나 한 칸 나오면 환호 1회 */
  isCheerDue: boolean
  /** 이때(scene ms)까지는 다시 손 흔들지 않는다 */
  greetAfter: number
  /** 상호작용 연출 자세 (없으면 평소 자세). carry = 들고 걷는 것 */
  act: { anim: IxAnim; t: number; carry?: 'paper' | 'cup' } | null
}

type BubbleTone = 'say' | 'hold'

/** 상호작용 연출 한 편의 진행 (shared/iso/interactions의 단계를 차례로) */
interface IxRun {
  ix: Interaction
  steps: IxStep[]
  /** 지금 단계 */
  i: number
  /** 자세 단계가 끝나는 때 · 걷기를 포기하는 때 (scene time) */
  until: number
  /** 하이파이브 상대 (함께 걸어와 자세를 잡는다) */
  partner?: Actor
  /** 상대가 다른 층이라 말풍선만 띄우는 연출 */
  isBubble?: boolean
}

/** 상호작용 이벤트를 뽑을 스냅샷 부분 */
/** 장면이 보는 직원: 팀원 일을 기다리는 리더는 자리에 앉아 일하는 모습으로 둔다 (돌아다니거나 놀러 가지 않게). 실제 상태는 awaitingTeam으로 남는다 */
// 빠른 대화 임시 직원은 사무실에 앉지 않는다 (방문자 그림은 나중 단계)
const sceneStaffOf = (staff: Staff[]) => staff.flatMap((s) => (s.isQuick ? [] : [isAwaitingTeam(s) ? { ...s, status: 'working' as const } : s]))
const ixSnapOf = (st: ReturnType<typeof useOffice.getState>): IxSnap => ({ staff: sceneStaffOf(st.staff), teams: st.teams, tasks: st.tasks, logs: st.liveLogs, companyLevel: st.company.level, selectedId: st.selectedId })

interface FurnPart {
  img: Phaser.GameObjects.Image
  box: ArtBox
  item: GridItem
  /** 직원 상점 책상·의자(gear)로 바꿔 그린 품목 id (없으면 item 그대로) */
  skin?: string
  /** 그릴 때의 바닥 (원점이 바뀌면 다시 그린다) */
  floorKey: string
  /** 그릴 때 새 가구 그림을 읽었는지 ('n' 새 그림 · 'o' 코드 그림) */
  art?: string
  /** 뒤에 직원이 가려지면 반투명으로 하는 안쪽 벽 조각 (G3 A) */
  fade?: { edge: IsoBox }
}

/** 깊이 정렬 상자 (가구 부품·직원) */
type DepthBox = IsoBox & { obj: Phaser.GameObjects.Image | Phaser.GameObjects.Container; isTallWall?: boolean }

const rand = (min: number, max: number) => min + Math.random() * (max - min)
const pick = <T>(items: T[]) => items[Math.floor(Math.random() * items.length)]
/** 구역 안 자리에 가중치를 주어 고른다 — 구역 밖 아무 의자보다 휴게실을 고르게 */
const pickZoned = (spots: Spot[]) => {
  let roll = Math.random() * spots.reduce((n, s) => n + (s.zone ? ZONE_WEIGHT : 1), 0)
  for (const s of spots) {
    roll -= s.zone ? ZONE_WEIGHT : 1
    if (roll <= 0) return s
  }
  return spots[spots.length - 1]
}
/** 그림 캔버스를 텍스처로. addCanvas(CanvasTexture)는 만들 때 getImageData로 픽셀을 다시 읽어 폰에서 느리다 — 그림은 고치지 않으니 보통 텍스처로 */
export { isoLook }
const addArt = (textures: Phaser.Textures.TextureManager, key: string, canvas: HTMLCanvasElement) => textures.addImage(key, canvas as unknown as HTMLImageElement)
type ArtMeta = ArtBox & { ax: number; ay: number }
/** 미리 그려 둘 기본 자세 [자세, 걷기 장(0~7), 반복 장(대기 0~7 · 타자 0~3)] × 4방향 — 옛 그림은 겹치는 키를 건너뛴다 */
type PersonFrame = [PersonPose, PersonDir, number, number]
const PERSON_FRAMES: PersonFrame[] = ([['stand', 0, 0], ['sit', 0, 0], ...[0, 1, 2].map((n) => ['type', 0, n] as const), ...[1, 2, 3, 4, 5, 6, 7].map((n) => ['stand', 0, n] as const), ...[0, 1, 2, 3, 4, 5, 6, 7].map((n) => ['walk1', n, 0] as const)] as const).flatMap(([p, step, tf]) => PERSON_DIRS.map((d) => [p, d, step, tf] as PersonFrame))
/** 한 프레임에 미리 그려 둘 직원 그림 수 (쓰는 자세는 바로, 나머지는 프레임 사이에) */
const WARM_PER_FRAME = 2
/** 안 쓰게 된 방 그림을 지우기 전 기다리는 시간 — 레벨업 연출(2.8초)이 예전 방 그림을 덮어 쓰는 동안은 둔다 */
const ROOM_TEX_KEEP_MS = 4000

// 도우미·백그라운드 작업을 기다리는 직원(idle + isAwaitingTeam)도 화면에서는 일하는 중 — 자리를 지키고 돌아다니지 않는다
const isBusy = (s: Staff) => s.status === 'working' || s.status === 'waiting' || s.status === 'error' || isAwaitingTeam(s)
/** 화면용 '쉬는 중': 실제 idle이고 맡긴 일도 기다리지 않는다 */
const isRestingStatus = (s: Staff) => s.status === 'idle' && !isAwaitingTeam(s)
/** 소품 연출 D의 '일하는 중' — 결재를 기다리는 동안도 일하는 중으로 본다 (끝나면 끝남 효과) */
/** 걸음을 멈추고 하는 한 번짜리 몸동작 (환호·손 흔들기) */
const isPausingMotion = (m: PlMotion) => m === 'cheer' || m === 'wave'
const isAtWork = (s: Staff) => s.status === 'working' || s.status === 'waiting' || isAwaitingTeam(s)

export class IsoOfficeScene extends Phaser.Scene {
  /** 층을 고정한 장면 (미니 뷰 전용, officeStage가 만든다). null이면 지도 장면 — 보고 있는 층 */
  readonly fixedFloor: number | null
  private level = 1
  private companyLevel = 1
  private floor = 1
  private room: Room = { cols: 8, rows: 8 }
  private fixed: FixedTile[] = []
  /** (0,0) 칸 위 꼭짓점의 세계 px */
  private o = { x: 0, y: 0 }
  private world = { w: 1, h: 1 }
  private floorRt?: Phaser.GameObjects.RenderTexture
  private floorKey = ''
  /** 지금 구운 방 마감 (레벨 기본 + 상점 벽지·바닥재) */
  private finish: Finish = finishOf(1)
  /** 지금 구운 방 그림 텍스처 키 — 안 쓰게 된 방 그림을 지울 때 다른 장면이 쓰는지 본다 */
  roomTexKey = ''
  private overlay!: Phaser.GameObjects.Rectangle
  /** 옥상 뒤 배경 (하늘·도시·외벽, roofBackdrop) — 옥상이 아니면 null */
  private backdrop: Phaser.GameObjects.Image | null = null
  private tooltip!: Phaser.GameObjects.Container
  private tooltipText!: Phaser.GameObjects.Text
  private tooltipBg!: Phaser.GameObjects.Graphics
  private hoverId: string | null = null
  /** 이 층에 놓인 가구 (shop.grid + 기본 자리) */
  private items: GridItem[] = []
  private itemsKey = ''
  private parts = new Map<string, FurnPart[]>()
  /** 회의실 칸막이·계단 (바닥과 함께 다시 그린다) */
  private fixedParts: FurnPart[] = []
  private artMeta = new Map<string, ArtMeta>()
  /** 아직 그리지 않은 직원 자세 (프레임 사이에 조금씩) */
  private warmQueue: [number, ...PersonFrame][] = []
  /** 하보식 텍스처 → 내용 맨 윗줄 (머리 꼭대기, 아트 px) */
  private hbTop = new Map<string, number>()
  private walk!: WalkMap
  private seatOf = new Map<string, Seat>()
  /** 세트 의자·앉은 직원을 옮겨 그리는 칸 거리 (의자 uid → [gx, gy]) — 새 그림에서 책상 가운데 바로 뒤 */
  private nudge = new Map<string, [number, number]>()
  /** 가구 uid → 앉은 직원이 쓰는 상점 책상·의자(gear) 품목 id */
  private skinOf = new Map<string, string>()
  /** 직전 자리 배정 (직원 id → 자리) — 의자를 옮기거나 더해도 다른 직원이 자리를 바꾸지 않게 */
  private seatMemory: SeatMemory = new Map()
  /** 층마다 직전 기본 자리 — 가구를 놓아도 남은 기본 자리는 그 자리에 */
  private autoByFloor = new Map<number, GridItem[]>()
  /** 자리 배정 입력(배치·인원·팀) — 그대로면 다시 계산하지 않는다 (직원 상태만 바뀐 경우) */
  private seatInputKey = ''
  private spots: Spot[] = []
  /** 다리를 탁자 밑으로 넣고 앉는 칸 ("gx,gy") — 앉으면 엉덩이 아래를 잘라 그린다 */
  private legsUnderAt = new Set<string>()
  private hereMeetings: Meeting[] = []
  private awayMeeting = new Map<string, number>()
  /** 다른 층에서 놀러 와 이 층에 있는 직원 id */
  private guests = new Set<string>()
  /** 층마다 자리가 있는 직원 id (놀러 갈 층 고르기) */
  private homeIdsByFloor: string[][] = []
  private actors = new Map<string, Actor>()
  private pets = new Map<string, Pet>()
  private petOrigins = new Map<string, [number, number]>()
  private isFirstSync = true
  private isSyncPending = false
  private isUserCamera = false
  /** 장면 내보내기 중 (setExportMode) */
  private isRedacting = false
  /** 업무 모드: 사무실 머리 위 도우미 말풍선을 숨긴다 (카드·머리말 표시는 그대로) */
  private isWorkMode = false
  /** 직원 id → 가장 오래 기다린 대표 응답 대기 일 (카드 목록이 바뀔 때만 다시 만든다) */
  private awaitBy: { tasks: Task[] | null; byStaff: Map<string, Task> } = { tasks: null, byStaff: new Map() }
  private isCameraLocked = false
  /** 사용자 배율 = 전체 보기 배율의 몇 배 (창 크기가 바뀌어도 이 비율을 지킨다) */
  private userZoomRel = 1
  private panFrom: { x: number; y: number } | null = null
  /** 대기 표시를 누른 순간의 직원과 자리 — 걷는 직원이어도 이 직원으로 고정하고, 끌지 않고 떼면 판을 연다 */
  private askPress: { staffId: string; x: number; y: number } | null = null
  private pinchFrom: [{ x: number; y: number }, { x: number; y: number }] | null = null
  private mapViewport: { w: number; h: number; isVisible: boolean } | null = null
  private unsubscribe: (() => void) | null = null
  private frame = 0
  /** 꾸미기 컨트롤러 (지도 장면에만) */
  private decor: DecorController | null = null
  /** 소품 연출 (지도 장면에만 — 미니 뷰는 멈춘 그림) */
  private motion: MotionPlayer | null = null
  /** 꾸미기로 들고 있는 놓인 가구 — 그림을 숨긴다 */
  private hiddenUids: ReadonlySet<string> = new Set()
  /** 상호작용 연출 (지도 장면에만): 쿨다운·직원별 큐 · 도구 위임 기억 · 진행 중인 연출 */
  private director: Director = emptyDirector()
  private ixMemo: DelegateMemo = new Map()
  private ixRuns = new Map<string, IxRun>()

  constructor(opts: { key?: string; floor?: number } = {}) {
    super(opts.key ?? 'office')
    this.fixedFloor = opts.floor ?? null
  }

  create() {
    if (!this.textures.exists('iso-person-shadow')) addArt(this.textures, 'iso-person-shadow', drawPersonShadow())
    // PixelLab 레이어 묶음(약 660KB)을 읽는 동안만 옛 그림 — 다 읽으면 다음 프레임부터 draw()가 새 그림으로 바꾼다
    void preloadPixelLab()
    this.overlay = this.add.rectangle(0, 0, 10, 10, 0x0a1030, 0).setOrigin(0, 0).setDepth(DEPTH.night)
    this.tooltipBg = this.add.graphics()
    this.tooltipText = this.crisp(this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '11px', color: '#e8ecf4', lineSpacing: 3 }))
    this.tooltip = this.add.container(0, 0, [this.tooltipBg, this.tooltipText]).setDepth(DEPTH.tooltip).setVisible(false)
    this.time.addEvent({ delay: TICK_MS, loop: true, callback: () => this.tick() })
    this.scale.on('resize', () => {
      this.applyMapViewport()
      this.fitCamera()
    })
    if (this.fixedFloor === null) {
      // 꾸미기가 포인터를 먼저 받는다 (들고 있으면 화면을 옮기지 않게)
      this.decor = new DecorController(this)
      this.setupCameraControls()
      this.motion = new MotionPlayer(this, {
        parts: () => this.parts,
        isUsed: (uid) => this.isItemUsed(uid),
        isWorking: (item) => workersOf(item, [...this.actors.values()]).some((a) => isAtWork(a.staff)),
      })
    } else {
      this.input.enabled = false
      this.cameras.main.setVisible(false)
    }

    this.sync()
    const syncNow = () => {
      this.isSyncPending = false
      this.sync()
    }
    this.events.on(Phaser.Scenes.Events.WAKE, () => {
      if (this.isSyncPending) syncNow()
    })
    // 새 가구 그림(png)은 officeStage가 게임을 만들기 전에 다 읽어 둔다 — 장면은 처음부터 새 그림으로 그린다
    this.unsubscribe = useOffice.subscribe((st, prev) => {
      const isChanged =
        st.staff !== prev.staff ||
        st.teams !== prev.teams ||
        st.company !== prev.company ||
        st.meetings !== prev.meetings ||
        st.settings !== prev.settings ||
        st.shop !== prev.shop ||
        st.selectedId !== prev.selectedId ||
        st.previewLevel !== prev.previewLevel ||
        st.viewFloor !== prev.viewFloor
      if (!isChanged) return
      if (this.sys.isSleeping()) this.isSyncPending = true
      else syncNow()
    })
    const unsubscribeOffice = this.unsubscribe
    const unsubscribeVisits = useFloorVisits.subscribe(() => {
      if (this.sys.isSleeping()) this.isSyncPending = true
      else syncNow()
    })
    // 상호작용 연출: 위 sync(직원 상태 반영) 뒤에 스냅샷 변화를 비교한다. 지도를 안 보는 동안의 변화는 연출하지 않는다
    const unsubscribeIx =
      this.fixedFloor === null
        ? useOffice.subscribe((st, prev) => {
            if (st.tasks === prev.tasks && st.liveLogs === prev.liveLogs && st.staff === prev.staff && st.company === prev.company && st.selectedId === prev.selectedId) return
            if (this.sys.isSleeping() || st.settings.isWorkMode || !prev.staff.length) return
            this.feedEvents(ixSnapOf(prev), ixSnapOf(st))
          })
        : () => {}
    this.unsubscribe = () => {
      unsubscribeOffice()
      unsubscribeVisits()
      unsubscribeIx()
    }
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.unsubscribe?.())
    this.events.once(Phaser.Scenes.Events.DESTROY, () => this.unsubscribe?.())
    // 캡처·시험 스크립트용: 주소 쿼리로 켰을 때만 지도 장면을 창에 걸어 둔다
    if (this.fixedFloor === null && new URLSearchParams(window.location.search).has('iso')) Object.assign(window, { __isoOffice: this, __officeStore: useOffice, __decorStore: useDecor })
  }

  // ── 상태 맞추기 ───────────────────────────────────────

  private sync() {
    const state = useOffice.getState()
    const { teams, company, meetings, settings } = state
    this.isWorkMode = settings.isWorkMode
    const allStaff = sceneStaffOf(state.staff)
    const isLevelUp = !this.isFirstSync && company.level > this.companyLevel
    this.companyLevel = company.level
    const prev = { level: this.level, room: this.room, finish: this.finish }
    this.level = viewLevelOf(state)
    // 층·직원 층 나누기(buildFloors·teamFloors)도 칸 크기와 같은 LEVEL_TABLE을 따른다
    const office = buildFloors(this.level, allStaff, teams, meetings.filter(isMeetingLive))
    // 옥상은 팀·회의 없는 빈 층으로 맨 끝에 붙인다 (쉬는 직원만 놀러 온다)
    const roofFloor = roofFloorOf(this.level)
    const floors = roofFloor ? [...office, { floor: roofFloor, teams: [], staff: [], meetingRoom: { meetings: [] } }] : office
    const here = floors[(this.fixedFloor ?? state.viewFloor) - 1] ?? floors[0]
    const isFloorChanged = here.floor !== this.floor
    this.floor = here.floor
    const prevMeetingIds = new Set(this.hereMeetings.map((m) => m.id))
    // 소품 연출 F: 같은 층에서 회의가 새로 시작됐다
    const isMeetingStarted = !this.isFirstSync && !isFloorChanged && here.meetingRoom.meetings.some((m) => !prevMeetingIds.has(m.id))
    this.hereMeetings = here.meetingRoom.meetings
    this.awayMeeting = new Map(floors.flatMap((f) => (f.floor === this.floor ? [] : f.meetingRoom.meetings.flatMap((m) => m.participantIds.map((id) => [id, f.floor] as const)))))
    this.room = roomOf(this.level, this.floor)
    this.fixed = fixedTiles(this.level, this.floor)
    // 같은 레벨·층에서 벽지·바닥재만 바꿨으면 다시 굽기만 하고 레벨업 연출·카메라 맞추기는 하지 않는다
    const isRoomChanged = this.bakeFloor(state.shop.surfaces) && !(this.level === prev.level && !isFloorChanged && !this.isFirstSync)
    this.syncBackdrop()

    // 자리는 이 층 직원 몫으로 정하고, 그리는 건 놀러 나간 사람을 빼고 놀러 온 사람을 더한다
    const { visits } = useFloorVisits.getState()
    this.homeIdsByFloor = floors.map((f) => f.staff.map((s) => s.id))
    this.guests = new Set(allStaff.filter((s) => visits[s.id]?.floor === this.floor).map((s) => s.id))
    const staff = here.staff
    this.layoutFurniture(state.shop, staff, teams, allStaff)
    // 밤 덮개는 옥상이면 배경(하늘·도시)까지 덮는다
    const night = this.backdrop ? this.backdrop.getBounds() : new Phaser.Geom.Rectangle(0, 0, this.world.w, this.world.h)
    this.overlay.setPosition(night.x, night.y).setSize(night.width, night.height).setFillStyle(0x0a1030, isNightTime(settings) ? 0.2 : 0)

    const shown = [...staff.filter((s) => !visits[s.id]), ...allStaff.filter((s) => this.guests.has(s.id))]
    const seen = new Set<string>()
    for (const s of shown) {
      seen.add(s.id)
      const actor = this.actors.get(s.id) ?? this.createActor(s)
      const prev = actor.staff
      actor.staff = s
      // 자리 배정이 바뀌었으면(의자를 옮겼거나 팀이 바뀜) 앉아 있던 직원은 새 자리로 간다
      const seat = this.seatOf.get(s.id) ?? null
      const isSeatMoved = seat?.uid !== actor.seat?.uid || seat?.gx !== actor.seat?.gx || seat?.gy !== actor.seat?.gy
      actor.seat = seat
      if (isSeatMoved && (actor.mode === 'desk' || actor.mode === 'wait' || actor.goal?.mode === 'desk')) this.goDesk(actor, true)
      if (s.activity.startsWith('Skill') && prev.activity !== s.activity && !this.isFirstSync) this.showEmote(actor, '📘')
      if (actor.prevStatus !== s.status) {
        const icon = EMOTES[`${actor.prevStatus}>${s.status}`] ?? EMOTES[`*>${s.status}`]
        if (icon && !this.isFirstSync) this.showEmote(actor, icon)
        // 몸동작: 일을 끝냈으면 일어나 한 칸 나와 환호 1회, 다시 바빠지면 하던 동작을 그만둔다
        actor.isCheerDue = !this.isFirstSync && actor.prevStatus === 'working' && isRestingStatus(s)
        if (isBusy(s)) actor.motion = null
        actor.prevStatus = s.status
      }
      const shortName = s.name.length > NAME_MAX ? `${s.name.slice(0, NAME_MAX)}…` : s.name
      const mark = teams.some((t) => t.leadId === s.id) ? '★ ' : ''
      actor.name.setText(`${mark}${shortName}`)
      actor.name.setBackgroundColor(s.kind === 'hired' ? '#2a2230d0' : '#3a4a70d0')
      this.react(actor, prev)
    }
    for (const [id, a] of this.actors) {
      if (seen.has(id)) continue
      this.cancelRun(a)
      if (a.spot) a.spot.takenBy = null
      this.tweens.killTweensOf(a.emote)
      for (const o of [a.container, a.focus, a.shadow, a.label]) o.destroy()
      this.actors.delete(id)
    }
    // 보는 레벨이 올라 방이 바뀌면 레벨업 연출(칸 넓어짐·재질 바뀜), 아니면 화면만 한 번 환하게
    const isGrown = !this.isFirstSync && this.level > prev.level && !isFloorChanged && isRoomChanged
    if (!settings.isWorkMode && this.fixedFloor === null) {
      if (isGrown) this.playLevelUp(prev.level, prev.room, prev.finish)
      else if (isLevelUp) this.cameras.main.flash(600, 255, 240, 200)
    }
    // 보는 레벨이 바뀌면(레벨업·개발용 미리보기) 방 전체가 보이게 다시 맞춘다
    const isLevelChanged = !this.isFirstSync && this.level !== prev.level && isRoomChanged
    if (isLevelChanged && this.fixedFloor === null) {
      this.isUserCamera = false
      this.userZoomRel = 1
    }
    // 층·방 크기가 바뀌면 다시 맞춘다 (사용자가 옮긴 카메라는 사무실 안으로만 당긴다)
    if (isFloorChanged || isRoomChanged || this.isFirstSync) this.fitCamera()
    this.isFirstSync = false
    this.motion?.sync(this.items)
    // 소품 연출 F: 레벨업(위 레벨업 연출과 같은 조건)·회의 시작 때 다 함께
    if ((!settings.isWorkMode && (isGrown || isLevelUp)) || isMeetingStarted) this.motion?.celebrate()
    this.decor?.refresh()
  }

  /** 레벨업 연출 (iso/levelUpFx). 재질이 바뀌었으면 예전 방 그림을 덮어 두고 빛 띠가 걷어 낸다 */
  private playLevelUp(fromLevel: number, from: Room, was: Finish) {
    const now = this.finish
    const oldKey = `iso-${planRoomTextureKey(from, was)}`
    const isFinishChanged = finishKey(was) !== finishKey(now) && this.textures.exists(oldKey)
    const lines: string[] = []
    if (from.cols !== this.room.cols || from.rows !== this.room.rows) lines.push(t('map.tip.grown', { from: `${from.cols}×${from.rows}`, to: `${this.room.cols}×${this.room.rows}` }))
    const floors = officeOf(this.level).floors
    if (floors > officeOf(fromLevel).floors) lines.push(t('map.tip.newFloor', { floor: floors }))
    if (isFinishChanged && (was.floor !== now.floor || was.wall !== now.wall)) lines.push(t('map.tip.newFinish', { finish: finishLabel(now).split(' · ').slice(1).join(' · ') }))
    playLevelUpFx(this, {
      level: this.level,
      o: this.o,
      from,
      to: this.room,
      oldFloor: isFinishChanged ? { texKey: oldKey, anchor: (this.textures.get(oldKey).customData as { anchor: { x: number; y: number } }).anchor } : undefined,
      depth: DEPTH.levelUp,
      floorDepth: DEPTH.floor,
      lines,
    })
  }

  /** 옥상이면 뒤 배경을 깔고(도시 그림을 다 읽으면 한 번 다시 그린다), 아니면 걷는다 */
  private syncBackdrop() {
    const old = this.backdrop?.texture.key
    if (!this.room.roof) {
      this.backdrop?.destroy()
      this.backdrop = null
      if (old) this.dropBackdropTexture(old)
      return
    }
    const withCity = isOfficeArtReady()
    // 도시 블록 그림을 아직 못 읽었으면 땅 안개만 깔고, 읽히면 다시 그린다
    if (!withCity) this.time.delayedCall(1000, () => this.room.roof && this.syncBackdrop())
    const key = `iso-roof-backdrop-${this.room.cols}${withCity ? '-n' : ''}`
    if (!this.textures.exists(key)) {
      const b = drawRoofBackdrop(this.room.cols, withCity)
      addArt(this.textures, key, toCanvas(b.cv, 1))
      this.textures.get(key).customData = { o: b.o }
    }
    if (!this.backdrop || old !== key) {
      this.backdrop?.destroy()
      this.backdrop = this.add.image(0, 0, key).setOrigin(0, 0).setDepth(DEPTH.floor - 1)
      if (old && old !== key) this.dropBackdropTexture(old)
    }
    const { o } = this.textures.get(key).customData as { o: { x: number; y: number } }
    this.backdrop.setPosition(this.o.x - o.x, this.o.y - o.y)
  }

  /** 바닥·벽·고정 칸을 한 장에 굽는다 — 레벨(칸 크기·재질 단계)·층·상점 벽지·바닥재가 바뀔 때만 (기술 설계 1-3절). 새로 구웠으면 true */
  private bakeFloor(surfaces: ShopState['surfaces'] | undefined) {
    const layout = meetingLayoutOf(this.level)
    const meeting = this.fixed.filter((t) => t.kind === 'meeting' || t.kind === 'meetingDoor')
    // 벽 있는 회의실만 뒤쪽 벽에 회의실 벽지 구간이 생긴다
    const meetingX0 = meeting.length && layout.isWalled ? Math.min(...meeting.map((t) => t.gx)) : null
    // 산 벽지·바닥재를 골랐으면 레벨 기본 재질 위에 덮는다 (고르지 않았으면 finishOf 그대로 — 처음 열 때 비용이 같다)
    const { finish, meetingFloor } = withSurfaces(finishOf(this.level), surfaces, meetingX0)
    const texKey = `iso-${planRoomTextureKey(this.room, finish)}`
    const key = `${texKey}:${meetingFloor ?? ''}:f${this.floor}:${this.fixed.length}`
    if (key === this.floorKey && this.floorRt) return false
    this.floorKey = key
    this.finish = finish
    const oldTexKey = this.roomTexKey
    this.roomTexKey = texKey
    if (oldTexKey && oldTexKey !== texKey) this.dropRoomTexture(oldTexKey)
    if (!this.textures.exists(texKey)) {
      const art = drawPlanRoom(this.room, finish)
      addArt(this.textures, texKey, art.canvas)
      this.textures.get(texKey).customData = { anchor: art.anchor, walls: art.walls }
    }
    const tex = this.textures.get(texKey)
    const { anchor, walls: outerWalls = [] } = tex.customData as { anchor: { x: number; y: number }; walls?: PlanEdgePiece[] }
    const src = tex.getSourceImage() as HTMLCanvasElement
    // 옥상은 둘레(하늘·아래 외벽과 도시)가 보이게 카메라 맞춤 범위를 넓힌다
    const pad = this.room.roof
      ? { x: MARGIN + Math.round(src.width * ROOF_VIEW_PAD.x), top: MARGIN + TOP_SPACE + Math.round(src.height * ROOF_VIEW_PAD.top), bottom: MARGIN + Math.round(src.height * ROOF_VIEW_PAD.bottom) }
      : { x: MARGIN, top: MARGIN + TOP_SPACE, bottom: MARGIN }
    this.world = { w: src.width + pad.x * 2, h: src.height + pad.top + pad.bottom }
    this.o = { x: pad.x + anchor.x, y: pad.top + anchor.y }

    this.floorRt?.destroy()
    const rt = this.add.renderTexture(pad.x, pad.top, src.width, src.height).setOrigin(0, 0).setDepth(DEPTH.floor)
    rt.stamp(texKey, undefined, 0, 0, { originX: 0, originY: 0 })
    // 고정 칸: 바닥에 붙는 것(구역 바닥·회의실 바닥·출입구)은 함께 굽고, 서 있는 것(유리 칸막이·계단·테이블·경계 벽)은 가구처럼 깊이 정렬한다
    const bake = (artKey: string, gx: number, gy: number) => {
      const m = this.artMeta.get(artKey)!
      const img = this.textures.get(artKey).getSourceImage() as HTMLCanvasElement
      const p = this.wpt(gx, gy)
      rt.stamp(artKey, undefined, p.x - pad.x - m.ax * img.width, p.y - pad.top - m.ay * img.height, { originX: 0, originY: 0 })
    }
    for (const p of this.fixedParts) p.img.destroy()
    this.fixedParts = []
    this.isStaticDepthDirty = true
    const fixedItem = (itemId: string, gx: number, gy: number, rot: Rot = 0): GridItem => ({ uid: `fixed:${itemId}:${gx},${gy}`, itemId, floor: this.floor, gx, gy, rot })
    const pixels = (key: string, pc: { cv: Parameters<typeof toCanvas>[0]; o: [number, number]; box: ArtBox }) => this.artTexture(key, () => ({ canvas: toCanvas(pc.cv), anchor: { x: pc.o[0] * PIXEL, y: pc.o[1] * PIXEL }, box: pc.box }))
    // 구역 바닥 (벽 없는 구역 — 놓기 판정에는 쓰지 않는다)
    for (const z of this.room.zones ?? []) {
      const kind = z.id.split(':')[0] as ZoneFloor
      if (!ZONE_FLOOR_KINDS.includes(kind)) continue
      bake(pixels(zoneFloorKey(kind, z.w, z.d), artZoneFloor(kind, z.w, z.d)), z.gx, z.gy)
    }
    if (meeting.length) this.bakeMeeting(layout, meetingFloor, bake, fixedItem, pixels)
    const stairs = this.fixed.filter((t) => t.kind === 'stairs')
    if (stairs.length) {
      // 맨 위 사무실 층도 옥상이 있으면 계단이 위로 이어진다. 옥상은 계단실 탑
      const top = officeOf(this.level).floors + (roofFloorOf(this.level) ? 1 : 0)
      const id = this.room.roof ? 'roof-tower' : levelRowOf(this.level).elevator ? 'fixed-elevator' : this.floor <= 1 ? 'fixed-stairs-up' : this.floor >= top ? 'fixed-stairs-down' : 'fixed-stairs-both'
      const it = fixedItem(id, Math.min(...stairs.map((t) => t.gx)), Math.min(...stairs.map((t) => t.gy)))
      const part = this.placeArt(this.itemTexture(id, 0), it)
      // 새 엘리베이터 그림은 얇은 문짝이라 2×2칸 앞쪽에 서면 왼쪽 뒤 벽에서 한 칸 넘게 떠 보인다 — 벽 쪽(−gx)으로 붙인다 (12-08 대표 지적)
      if (id === 'fixed-elevator' && isOfficeArtReady() && officeKeyOf(id)) {
        part.img.x -= ELEVATOR_TO_WALL * (TILE_W / 2)
        part.img.y -= ELEVATOR_TO_WALL * (TILE_H / 2)
      }
      this.fixedParts.push(part)
    }
    // 출입구: 코드 그림은 바닥 매트라 바닥에 굽고, 새 그림(서 있는 문)은 직원과 앞뒤를 가리도록 따로 세운다.
    // 계단·엘리베이터가 있는 건물은 1층에만 문이 있다 — 위층 직원은 엘리베이터·계단 앞에서 나타난다 (12-08 대표 지적)
    // 1층 정문은 문 없이 매트 2칸(출입구 칸과 왼쪽 칸, 12-14 대표 선택) — 앞 테라스 바닥이 굽은 바닥 위에 따로 서 있어 굽지 않고 세운다
    const isStandingDoor = isOfficeArtReady() && !!officeKeyOf('fixed-entrance')
    for (const t of this.fixed)
      if (t.kind === 'entrance' && this.floor <= 1) {
        const i = ENTRANCE_MAT.inset
        this.fixedParts.push(this.placeArt(this.matTexture({ x0: -1 + i, y0: i, x1: 1 - i, y1: 1 - i }), fixedItem('entrance-mat', t.gx, t.gy)))
      } else if (t.kind === 'entrance' && this.hasDoor()) {
        if (isStandingDoor) {
          // 문은 바깥을 본다 — 앞(+gy)이 바깥이면 ↙(r3, 그림 반전), 아니면 ↘(r0). 칸 안쪽 문턱 선으로 물려 세운다
          const isFrontLeft = !isInside(this.room, t.gx, t.gy + 1)
          const part = this.placeArt(this.itemTexture('fixed-entrance', isFrontLeft ? 3 : 0), fixedItem('fixed-entrance', t.gx, t.gy, isFrontLeft ? 3 : 0))
          part.img.x += (isFrontLeft ? 1 : -1) * DOOR_TO_SILL * (TILE_W / 2)
          part.img.y -= DOOR_TO_SILL * (TILE_H / 2)
          this.fixedParts.push(part)
        } else bake(this.itemTexture('fixed-entrance', 0), t.gx, t.gy)
      }
    // 깎인 평면의 안쪽 벽·유리벽·문턱·난간 — 칸마다 따로 깊이 정렬한다 (안쪽 벽은 뒤에 직원이 가려지면 반투명)
    if (this.room.cells)
      for (const pc of artPlanEdges(this.room, finish)) {
        const part = this.placeArt(pixels(pc.key, pc), fixedItem(`plan-${pc.kind}`, pc.gx, pc.gy))
        if (pc.canFade) part.fade = { edge: edgeBox({ gx: pc.gx, gy: pc.gy, side: pc.side, kind: pc.kind }) }
        // 정문 매트 오른쪽 옆 난간: 보는 각도상 매트 오른쪽 뒤 반 칸을 덮는다(이디자 검수 12-14) — 정렬 상자만 화면 가로 자리는 그대로 두고
        // 대각선 한 칸 뒤(−x·−y)로 물려 매트·매트 위 직원보다 먼저 그린다. 대신 그 난간 칸 안에 선 직원은 유리 앞에 그려진다
        const ent = this.room.box && this.floor <= 1 ? this.room.entrance : undefined
        if (ent && pc.kind === 'rail' && pc.side === 'y+' && pc.gx === ent.gx + 1 && pc.gy === ent.gy) part.box = { ...part.box, x: part.box.x - 1, y: part.box.y - 1 }
        this.fixedParts.push(part)
      }
    // 밖에 붙은 방 쪽 바깥 벽 칸 — 구운 벽과 같은 픽셀을 한 번 더 세워 뒤 밖 방·복도의 바닥·가구·직원을 가린다
    for (const pc of outerWalls) this.fixedParts.push(this.placeArt(pixels(pc.key, pc), fixedItem('plan-outerWall', pc.gx, pc.gy)))
    rt.render()
    this.floorRt = rt
    return true
  }

  /** 회의실: 바닥(+유리 칸막이) · 테이블 · 의자 (강당은 단상·좌석 줄). 배치표 meeting.ts의 로컬 칸을 상자의 오른쪽 뒤로 옮겨 그린다 */
  private bakeMeeting(
    l: MeetingLayout,
    meetingFloor: Parameters<typeof artMeetingRoom>[3],
    bake: (artKey: string, gx: number, gy: number) => void,
    fixedItem: (itemId: string, gx: number, gy: number, rot?: Rot) => GridItem,
    pixels: (key: string, pc: { cv: Parameters<typeof toCanvas>[0]; o: [number, number]; box: ArtBox }) => string,
  ) {
    const x0 = Math.min(...this.fixed.filter((t) => t.kind === 'meeting' || t.kind === 'meetingDoor').map((t) => t.gx))
    const doorX = l.door ? l.door.gx : 0
    // 조각마다 따로 깊이 정렬 — 직원이 문으로 드나든다. 트인 자리(접이식·원목)는 바닥 카펫만
    artMeetingRoom(l.w, l.d, doorX, meetingFloor).forEach((pc, i) => {
      if (pc.kind !== 'floor' && !l.isWalled) return
      const k = pixels(`iso-meeting-${l.w}x${l.d}-${doorX}${pc.kind === 'floor' && meetingFloor ? `-${meetingFloor}` : ''}-${i}`, pc)
      if (pc.kind === 'floor') bake(k, x0, 0)
      else this.fixedParts.push(this.placeArt(k, fixedItem('meeting', x0, 0)))
    })
    const kind: MeetingTableKind = l.tier === 'wood' ? 'pine' : (l.tier as MeetingTableKind)
    if (l.table) {
      const t = this.placeArt(pixels(meetingTableKey(kind, l.table.w), artMeetingTable(kind, l.table.w)), fixedItem('meeting-table', x0 + l.table.gx, l.table.gy))
      this.fixedParts.push(t)
    }
    if (l.podium) this.fixedParts.push(this.placeArt(pixels(podiumKey(), artPodium()), fixedItem('meeting-podium', x0 + l.podium.gx, l.podium.gy)))
    if (l.tier === 'hall') {
      // 새 그림은 1석 의자를 좌석마다 한 장 — 단상을 보는 뒷모습이라 앉은 청중 앞(화면 쪽)에 (12-08 65절).
      // 그림이 없으면 좌석 줄 한 줄이 좌석·등받이 두 장 — 앉은 청중을 그 사이에 끼운다
      const hallChair = artHallChair()
      if (hallChair) for (const s of l.seats) this.fixedParts.push(this.placeArt(pixels(HALL_CHAIR_KEY, hallChair), fixedItem(HALL_CHAIR, x0 + s.gx, s.gy)))
      else
        for (const r of l.rows)
          for (const role of ['seat', 'back'] as const) this.fixedParts.push(this.placeArt(pixels(hallRowKey(role, r.n), artHallRow(role, r.n)), fixedItem(`hall-row-${role}`, x0 + r.gx, r.gy)))
    } else {
      const chair = MEETING_CHAIR[kind]
      // 테이블을 보는 의자(뒤·왼쪽)는 받아 둔 새 의자 그림. 테이블을 등진 앞·오른쪽 의자는 뒷모습 그림(-ne)이 들어오면 새 그림, 그 전에는 코드 그림 (12-08 64절)
      // 코드 그림에서 등받이가 카메라 쪽인 의자는 등받이를 낮춘 그림 — 등지고 앉은 직원의 머리·어깨가 보이게
      for (const s of l.seats)
        for (const role of ['seat', 'back'] as const) {
          const face = meetingFaceOf(s, chair)
          const it = fixedItem(chair, x0 + s.gx, s.gy, face)
          const isNew = isNewMeetingChair(l, s, chair)
          this.fixedParts.push(this.placeArt(isNew ? this.itemTexture(chair, face, role) : pixels(`iso-meet-chair-${chair}-r${face}-${role}`, artMeetingChair(chair, face, role)), it))
        }
    }
  }

  /** 안 쓰게 된 방 그림을 지운다 (벽지·바닥재를 바꿀 때마다 큰 텍스처가 쌓이지 않게). 다른 층 장면(미니 뷰)이 쓰고 있으면 둔다 */
  /** 옥상 배경은 커서(한 장 수십 MB) 쓰는 장면이 없으면 지운다 — 다시 옥상에 오면 새로 그린다 */
  private dropBackdropTexture(key: string) {
    this.time.delayedCall(ROOM_TEX_KEEP_MS, () => {
      const isInUse = this.game.scene.getScenes(false).some((sc) => sc instanceof IsoOfficeScene && sc.backdrop?.texture.key === key)
      if (!isInUse && this.textures.exists(key)) this.textures.remove(key)
    })
  }

  private dropRoomTexture(key: string) {
    this.time.delayedCall(ROOM_TEX_KEEP_MS, () => {
      const isInUse = this.game.scene.getScenes(false).some((sc) => sc instanceof IsoOfficeScene && sc.roomTexKey === key)
      if (!isInUse && this.textures.exists(key)) this.textures.remove(key)
    })
  }

  /** 이 층 가구를 맞추고 자리를 배정한다. 배치가 그대로면 그림은 두고 배정만 다시 */
  private layoutFurniture(shop: ShopState, staff: Staff[], teams: Team[], allStaff: Staff[]) {
    // 옮기기(B1) 전 예전 저장값에는 grid가 없을 수 있다
    const grid = shop.grid ?? []
    const floors = officeOf(this.level).floors
    // 층 수·바닥 칸을 넘는 가구는 그리지 않는다 (데이터는 그대로, 기술 설계 2-2절 — 개발용 낮은 레벨 미리보기)
    // 옥상은 저장한 가구 대신 옥상 시설·쉬는 가구를 깐다 (roof.ts — 옮길 수 없다)
    const placed = this.room.roof
      ? roofItemsOf(this.room.cols, this.floor)
      : grid.filter((it) => it.floor === this.floor && it.floor <= floors && cellsOf(it).every((c) => isInside(this.room, c.gx, c.gy)))
    // 내보낸·지운 직원의 자리 기억은 뺀다 (다른 층 직원이어도)
    const alive = new Set(allStaff.map((s) => s.id))
    if ([...this.seatMemory.keys()].some((id) => !alive.has(id))) this.seatMemory = new Map([...this.seatMemory].filter(([id]) => alive.has(id)))
    // 직원 상태(작업 중·대기 등)만 바뀌었으면 배정을 다시 하지 않는다 (C2 측정: 폰에서 4~12ms)
    // 전부 치우기로 비운 사무실은 기본 자리를 깔지 않는다. 건물 어디든 책상·의자가 다시 놓이면 평소대로
    if (useSeatStatus.getState().isAutoOff && grid.some((it) => ['desk', 'chair'].includes(specOf(it.itemId).kind))) setAutoOff(false)
    const isAutoOff = useSeatStatus.getState().isAutoOff
    // 새 가구 그림을 다 읽었는지도 넣는다 — 읽은 뒤 의자 자리(renewalSeatNudge)·가구 그림이 바뀐다
    const seatInput = JSON.stringify([this.floorKey, this.floor, isAutoOff, placed, staff.map((s) => [s.id, s.teamId, s.hiredAt]), teams.map((t) => [t.id, t.kind, t.leadId]), shop.gear ?? {}, isOfficeArtReady()])
    if (seatInput === this.seatInputKey) return
    this.seatInputKey = seatInput
    const state: FloorState = { level: this.level, floor: this.floor, items: placed, room: this.room, fixed: this.fixed }
    let plan = assignSeats(seatsOf(placed), staff, teams, this.seatMemory)
    let items = placed
    let auto: GridItem[] = []
    if (plan.standing.length && !isAutoOff) {
      // 의자가 모자라면 저장하지 않는 기본 자리를 깐다 (직전 기본 자리 먼저, 그다음 뒤쪽 줄부터)
      auto = autoSeats(state, plan.standing.length, this.autoByFloor.get(this.floor))
      items = [...placed, ...auto]
      plan = assignSeats(seatsOf(items), staff, teams, this.seatMemory)
    }
    this.autoByFloor.set(this.floor, auto)
    // 다른 층 직원의 기억은 남겨 둔다 (층을 오가도 자리 그대로)
    this.seatMemory = new Map([...this.seatMemory, ...plan.memory])
    this.seatOf = plan.seats
    this.skinOf = this.gearSkins(items, staff, shop.gear ?? {})
    if (this.fixedFloor === null) {
      const cap = seatCapOf(this.level, this.floor)
      useSeatStatus.setState({ short: staff.filter((s) => !plan.seats.has(s.id)).length, cap, next: nextSeatCap(this.level, this.floor) })
    }
    // 새 가구 그림을 다 읽으면 키가 바뀌어 한 번 다시 그린다
    const art = isOfficeArtReady() ? 'n' : 'o'
    const key = JSON.stringify([this.floorKey, items, [...this.skinOf], art])
    if (key === this.itemsKey) return
    this.itemsKey = key
    this.items = items
    // 그대로인 가구 그림은 둔다. 바닥을 새로 구웠으면(원점이 바뀜) 모두 다시 그린다
    const keep = new Set(items.map((it) => `${this.floorKey}|${art}|${it.uid}|${it.itemId}|${it.gx}|${it.gy}|${it.rot}|${this.skinOf.get(it.uid) ?? ''}`))
    for (const [id, parts] of this.parts) {
      const it = parts[0]?.item
      if (it && keep.has(`${parts[0].floorKey}|${parts[0].art}|${id}|${it.itemId}|${it.gx}|${it.gy}|${it.rot}|${parts[0].skin ?? ''}`)) continue
      for (const p of parts) p.img.destroy()
      this.parts.delete(id)
    }
    for (const it of items) if (!this.parts.has(it.uid)) this.parts.set(it.uid, this.drawFurniture(it, this.skinOf.get(it.uid)))
    // 책상만 옮겨도 의자 그림 자리가 바뀌므로 남겨 둔 의자도 다시 맞춘다
    this.nudge.clear()
    for (const it of items) {
      if (specOf(it.itemId).kind !== 'chair') continue
      const [ox, oy] = renewalSeatNudge(items, it)
      if (ox || oy) this.nudge.set(it.uid, [ox, oy])
      const w = this.wpt(it.gx + ox, it.gy + oy)
      for (const p of this.parts.get(it.uid) ?? []) p.img.setPosition(w.x, w.y)
    }
    this.isStaticDepthDirty = true
    this.setItemHidden([...this.hiddenUids])
    this.walk = buildWalkMap(this.room, items, this.fixed)
    this.buildSpots()
    this.syncPets()
    // 배치가 바뀌면 걷던 길을 다시 찾는다 (막혔거나 목적지가 옮겨졌을 수 있다)
    for (const a of this.actors.values()) {
      a.seat = this.seatOf.get(a.staff.id) ?? null
      if (a.spot && !this.spots.includes(a.spot)) {
        const { gx, gy } = a.spot
        a.spot = this.spots.find((s) => s.gx === gx && s.gy === gy && s.takenBy === a.staff.id) ?? null
      }
      if (a.goal) this.walkTo(a, a.goal)
      else if (a.mode === 'desk') this.goDesk(a, !this.isFirstSync)
    }
  }

  // ── 반려동물 ──────────────────────────────────────────

  /** 동물 텍스처와 발 기준점 — 새 그림을 다 읽으면 키를 바꿔 예전 코드 그림 텍스처를 다시 쓰지 않는다 */
  private petTexture(kind: PetKind, pose: PetPose) {
    const key = `iso-pet-${kind}-${pose}${isOfficeArtReady() ? '-n' : ''}`
    let origin = this.petOrigins.get(key)
    if (!origin || !this.textures.exists(key)) {
      const art = drawPet(kind, pose)
      if (!this.textures.exists(key)) addArt(this.textures, key, art.canvas)
      origin = art.origin
      this.petOrigins.set(key, origin)
    }
    return { key, origin }
  }

  /** 이 층에 놓인 집(캣타워·방석)마다 동물 하나. 집이 없어지면(서랍·판매) 동물도 없앤다. 배치가 바뀌면 집으로 되돌린다 */
  private syncPets() {
    const homes = new Map(this.items.filter((it) => PET_HOMES[it.itemId]).map((it) => [it.uid, it]))
    for (const [uid, p] of this.pets) {
      if (homes.has(uid)) continue
      p.img.destroy()
      p.shadow.destroy()
      this.pets.delete(uid)
    }
    for (const [uid, it] of homes) {
      const { kind } = PET_HOMES[it.itemId]
      // 새 그림 집은 동물 없는 그림이라 동물이 그 위(캣타워 꼭대기 판·방석 쿠션)에 앉는다. 코드 그림 높이에 두면 새 캣타워 몸통에 파묻혔다 (12-15)
      const perch = petPerch(it.itemId, it.rot)
      const z = perch?.z ?? PET_HOMES[it.itemId].z
      // 화면 가로 x px = (gx − gy)·HW — 세로는 그대로 두고 가로로만 민다
      const off = (perch?.x ?? 0) / (TILE_W / PIXEL)
      let p = this.pets.get(uid)
      if (!p) {
        const tex = this.petTexture(kind, 'rest0')
        const img = this.add.image(0, 0, tex.key).setOrigin(...tex.origin)
        const shadow = this.add.image(0, 0, 'iso-person-shadow').setScale(0.55)
        p = { uid, kind, home: { gx: it.gx, gy: it.gy }, homeZ: z, homeOff: { gx: off, gy: -off }, img, shadow, x: 0, y: 0, z, path: [], mode: 'rest', until: 0, flip: false, t: 0 }
        this.pets.set(uid, p)
      }
      p.home = { gx: it.gx, gy: it.gy }
      p.homeZ = z
      p.homeOff = { gx: off, gy: -off }
      this.petRest(p)
    }
  }

  /** 집으로 데려가 쉬게 한다 */
  private petRest(p: Pet) {
    p.x = p.home.gx + 0.5 + p.homeOff.gx
    p.y = p.home.gy + 0.5 + p.homeOff.gy
    p.z = p.homeZ
    p.path = []
    p.mode = 'rest'
    p.until = this.time.now + rand(...PET_HOME_MS)
  }

  /** 집에서 나갈 때만 길을 찾는다 (프레임마다 찾지 않는다). 갈 데가 없으면 더 쉰다 */
  private petPlan(p: Pet) {
    const walkable = (c: Cell) => isInside(this.room, c.gx, c.gy) && !this.walk.blocked[cellKey(this.room, c.gx, c.gy)]
    let path: Cell[] | null = null
    let stay = 0
    if (Math.random() < PET_VISIT_RATE) {
      // 자리에서 일하는 직원 곁: 그 자리 둘레의 지나갈 수 있는 칸
      const workers = [...this.actors.values()].filter((a) => a.mode === 'desk' && a.seat && !a.goal && !a.path.length && a.container.visible)
      const s = workers.length ? pick(workers).seat : null
      if (s) {
        const around = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].map(([dx, dy]) => ({ gx: s.gx + dx, gy: s.gy + dy })).filter(walkable)
        for (const c of around.sort(() => Math.random() - 0.5)) {
          const found = findPath(this.walk, p.home, c)
          if (found?.length) {
            path = found
            stay = rand(...PET_VISIT_MS)
            break
          }
        }
      }
    }
    if (!path) {
      const c = this.randomFreeCell()
      const found = c ? findPath(this.walk, p.home, c) : null
      if (found?.length) {
        path = found
        stay = rand(...PET_STAY_MS)
      }
    }
    if (!path) {
      p.until = this.time.now + rand(...PET_HOME_MS)
      return
    }
    p.mode = 'out'
    p.path = path
    p.until = stay
  }

  private petStep(p: Pet, dt: number) {
    if (p.mode === 'rest') {
      p.t += dt
      if (this.time.now >= p.until && this.walk) this.petPlan(p)
      return
    }
    const next = p.path[0]
    if (!next) {
      if (p.mode === 'back') return this.petRest(p)
      // 도착: 잠깐 머문 뒤 집으로
      p.t += dt
      p.until -= dt * 1000
      if (p.until <= 0) {
        p.path = findPath(this.walk, { gx: Math.floor(p.x), gy: Math.floor(p.y) }, p.home) ?? []
        p.mode = 'back'
        if (!p.path.length) this.petRest(p)
      }
      return
    }
    const dx = next.gx + 0.5 - p.x
    const dy = next.gy + 0.5 - p.y
    const dist = Math.hypot(dx, dy)
    const move = PET_CELLS_PER_S * dt
    if (Math.abs(dx - dy) > 1e-3) p.flip = dx - dy > 0
    p.t += dt
    if (dist <= move) {
      p.x = next.gx + 0.5
      p.y = next.gy + 0.5
      p.path.shift()
    } else {
      p.x += (dx / dist) * move
      p.y += (dy / dist) * move
    }
    // 집 칸에 있을 때만 집 높이 (캣타워에서 내려오고 올라간다)
    const onHome = Math.floor(p.x) === p.home.gx && Math.floor(p.y) === p.home.gy
    const targetZ = onHome ? p.homeZ : 0
    p.z += Math.sign(targetZ - p.z) * Math.min(Math.abs(targetZ - p.z), PET_LIFT_PX_PER_S * dt)
  }

  private updatePets(dt: number) {
    if (!this.pets.size) return
    // 꾸미기 모드에서는 집에서 멈춘다 (가구를 옮기는 데 방해되지 않게)
    const isDecorating = useOffice.getState().isDecorating
    for (const p of this.pets.values()) {
      if (isDecorating) {
        if (p.mode !== 'rest' || p.path.length || p.z !== p.homeZ) this.petRest(p)
        p.until = this.time.now + rand(...PET_HOME_MS)
      } else this.petStep(p, dt)
      const walking = p.path.length > 0
      const frame = Math.floor(p.t / (walking ? PET_FRAME_S : PET_REST_FRAME_S)) % 2
      const pose = `${walking ? 'walk' : 'rest'}${frame}` as PetPose
      const foot = this.wpt(p.x, p.y, p.z)
      const visible = !this.hiddenUids.has(p.uid)
      const tex = this.petTexture(p.kind, pose)
      p.img.setTexture(tex.key).setOrigin(...tex.origin).setFlipX(p.flip).setPosition(foot.x, foot.y).setVisible(visible)
      const ground = this.wpt(p.x, p.y)
      p.shadow.setPosition(ground.x, ground.y).setVisible(visible && p.z < 1)
    }
  }

  /** 쉬는 자리: 놓인 가구의 spots (의자는 근무 자리라 뺀다) */
  private buildSpots() {
    const taken = new Map(this.spots.filter((s) => s.takenBy).map((s) => [`${s.gx},${s.gy}`, s.takenBy]))
    this.spots = []
    this.legsUnderAt.clear()
    for (const it of this.items) {
      const spec = specOf(it.itemId)
      if (spec.kind === 'chair') continue
      for (const s of spotsOf(it)) {
        const act = s.action ? ITEM_ACTIONS[s.action] : undefined
        const category: Category = s.action ? 'fun' : spec.kind === 'seat' ? 'rest' : 'office'
        const zone = (this.room.zones ?? []).find((z) => s.gx >= z.gx && s.gx < z.gx + z.w && s.gy >= z.gy && s.gy < z.gy + z.d)?.id
        if (s.isLegsUnder) this.legsUnderAt.add(`${s.gx},${s.gy}`)
        this.spots.push({ uid: it.uid, gx: s.gx, gy: s.gy, face: s.face, category, zone, isSitting: s.use === 'sit', sitZ: s.sitZ ?? seatHeight(it.itemId) ?? SIT_Z, takenBy: taken.get(`${s.gx},${s.gy}`) ?? null, emote: act?.emote, say: act?.say, action: s.action })
      }
    }
  }

  // ── 그리기 ────────────────────────────────────────────

  /** 출입구 매트 그림 — 칸 (0,0) 꼭짓점 기준 사각형 [x0, x1) × [y0, y1) (칸 단위 실수). 바깥 테두리 띠 + 안쪽 판 (ENTRANCE_MAT.front) */
  private matTexture(r: { x0: number; y0: number; x1: number; y1: number }) {
    const { fill, border, edge } = ENTRANCE_MAT.front
    const { borderW } = ENTRANCE_MAT
    return this.artTexture(`entrance-mat-${[r.x0, r.y0, r.x1, r.y1].map((v) => v.toFixed(2)).join('_')}-${fill}-${border}-${borderW}`, () => {
      const p0 = this.wpt(0, 0)
      const quad = (x0: number, y0: number, x1: number, y1: number) =>
        [
          [x0, y0],
          [x1, y0],
          [x1, y1],
          [x0, y1],
        ].map(([x, y]) => {
          const p = this.wpt(x, y)
          return { x: p.x - p0.x, y: p.y - p0.y }
        })
      const outer = quad(r.x0, r.y0, r.x1, r.y1)
      const ax = -Math.min(...outer.map((q) => q.x)) + 2
      const ay = -Math.min(...outer.map((q) => q.y)) + 2
      const canvas = document.createElement('canvas')
      canvas.width = Math.ceil(ax + Math.max(...outer.map((q) => q.x)) + 2)
      canvas.height = Math.ceil(ay + Math.max(...outer.map((q) => q.y)) + 2)
      const c = canvas.getContext('2d')!
      const path = (pts: { x: number; y: number }[]) => {
        c.beginPath()
        pts.forEach((q, i) => (i ? c.lineTo(q.x + ax, q.y + ay) : c.moveTo(q.x + ax, q.y + ay)))
        c.closePath()
      }
      path(outer)
      c.fillStyle = border
      c.fill()
      c.lineWidth = PIXEL
      c.strokeStyle = edge
      c.stroke()
      path(quad(r.x0 + borderW, r.y0 + borderW, r.x1 - borderW, r.y1 - borderW))
      c.fillStyle = fill
      c.fill()
      return { canvas, anchor: { x: ax, y: ay }, box: { x: 0, y: 0, w: 1, d: 1, z: 0, h: 0 } }
    })
  }

  /** 칸 좌표 → 세계 px (z는 아트 px) */
  private wpt(gx: number, gy: number, z = 0) {
    return toWorld(this.o, gx, gy, z * PIXEL)
  }

  /** 그림 텍스처를 한 번만 만든다. 상자 정보는 텍스처에 붙여 두어, 다른 층 장면(미니 뷰)은 그림을 다시 그리지 않고 읽기만 한다 */
  private artTexture(key: string, make: () => Pick<ItemArt, 'canvas' | 'anchor' | 'box'>) {
    if (this.artMeta.has(key)) return key
    let meta = this.textures.exists(key) ? (this.textures.get(key).customData as { art?: ArtMeta }).art : undefined
    if (!meta) {
      const art = make()
      if (!this.textures.exists(key)) addArt(this.textures, key, art.canvas)
      meta = { ...art.box, ax: art.anchor.x / art.canvas.width, ay: art.anchor.y / art.canvas.height }
      this.textures.get(key).customData = { ...this.textures.get(key).customData, art: meta }
    }
    this.artMeta.set(key, meta)
    return key
  }

  /** 품목 그림 (그림이 없는 품목은 isoArt가 임시 상자로 그린다) */
  private itemTexture(itemId: string, r: Rot, role?: 'seat' | 'back') {
    return this.artTexture(`iso-item-${itemId}-r${r}${role ? `-${role}` : ''}${isOfficeArtReady() ? '-n' : ''}`, () => drawItem(itemId, r, role, false))
  }

  private placeArt(key: string, item: GridItem): FurnPart {
    const m = this.artMeta.get(key)!
    const p = this.wpt(item.gx, item.gy)
    const img = this.add.image(p.x, p.y, key).setOrigin(m.ax, m.ay)
    return { img, box: { x: m.x, y: m.y, w: m.w, d: m.d, z: m.z, h: m.h }, item, floorKey: this.floorKey }
  }

  /** 앉은 직원이 상점에서 산 책상·의자를 배정받았으면 그 의자·마주 보는 책상을 그 그림으로 바꾼다 (한 가구에 여럿이면 먼저 배정된 직원) */
  private gearSkins(items: GridItem[], staff: Staff[], gear: ShopState['gear']) {
    const skins = new Map<string, string>()
    for (const s of staff) {
      const g = gear[s.id]
      const seat = this.seatOf.get(s.id)
      if (!g || !seat) continue
      if (g.chair && !skins.has(seat.uid) && items.some((i) => i.uid === seat.uid)) skins.set(seat.uid, g.chair)
      if (g.desk) {
        const [dx, dy] = FACE_STEP[seat.face]
        const desk = items.find((i) => specOf(i.itemId).kind === 'desk' && cellsOf(i).some((c) => c.gx === seat.gx + dx && c.gy === seat.gy + dy))
        if (desk && !skins.has(desk.uid)) skins.set(desk.uid, g.desk)
      }
    }
    // 의자가 책상 오른쪽(로컬 x 1) 칸에만 붙어 있으면 책상을 뒤집어 그린다 — 모니터·키보드가 늘 앉은 직원 앞에 온다
    const sides = new Map<string, Set<number>>()
    for (const seat of seatsOf(items)) {
      if (!seat.hasDesk) continue
      const [dx, dy] = FACE_STEP[seat.face]
      const desk = items.find((i) => specOf(i.itemId).kind === 'desk' && cellsOf(i).some((c) => c.gx === seat.gx + dx && c.gy === seat.gy + dy))
      if (!desk) continue
      const set = sides.get(desk.uid) ?? new Set<number>()
      set.add(deskCellOf(desk.itemId, desk.rot, desk.gx, desk.gy, seat.gx + dx, seat.gy + dy))
      sides.set(desk.uid, set)
    }
    for (const it of items) {
      const set = sides.get(it.uid)
      if (set && !set.has(0) && set.has(1)) skins.set(it.uid, `${skins.get(it.uid) ?? it.itemId}${DESK_FLIP}`)
    }
    // 붙어 있는 파티션·가벽은 한 판으로 이어 그린다 (일자 → 이어 붙임, 직각 → ㄱ·ㅜ 모서리)
    for (const [uid, join] of partitionJoins(items)) skins.set(uid, `${items.find((i) => i.uid === uid)!.itemId}${join}`)
    // 벽 그림이 있는 액자·시계·TV 등을 뒤 벽에 붙여 놓으면 벽에 건 그림으로 (새 그림을 읽기 전에는 표시만 붙고 코드 그림 그대로)
    for (const it of items) {
      const side = wallSideOf(it.itemId, cellsOf(it))
      if (side) skins.set(it.uid, `${skins.get(it.uid) ?? it.itemId}${WALL_MARK}${side}`)
    }
    return skins
  }

  private drawFurniture(item: GridItem, skin?: string): FurnPart[] {
    // 의자는 좌석·등받이 두 장 — 앉은 직원을 그 사이에 끼운다 (등받이 없는 의자는 한 장)
    const roles: ('seat' | 'back' | undefined)[] = isSplitChair(item.itemId) ? ['seat', 'back'] : [undefined]
    return roles.flatMap((role) => {
      const key = this.itemTexture(skin ?? item.itemId, item.rot, role)
      return role === 'back' && !this.artMeta.get(key)!.h ? [] : [{ ...this.placeArt(key, item), skin, art: isOfficeArtReady() ? 'n' : 'o' }]
    })
  }

  private crisp<T extends Phaser.GameObjects.Text>(t: T): T {
    t.setResolution(TEXT_RESOLUTION)
    t.texture.setFilter(Phaser.Textures.FilterMode.LINEAR)
    // 글자는 도트가 아니다 — 게임 기본인 부드러운 도트 셰이더를 끄고 보통 선형으로
    t.texture.setSmoothPixelArt(false)
    return t
  }

  // ── 직원 ──────────────────────────────────────────────

  /** 직원 그림 키 — PixelLab 그림을 읽었으면 그것(보이는 값이 같은 직원끼리 공유), 아니면 옛 그림 */
  private personKey(avatar: number, pose: PersonPose, dir: PersonDir, step: number, loop: number, body?: PlFrame) {
    return isPixelLabReady() ? plKey(body ?? plFrameOf(pose, step, loop), PL_DIR_OF[dir], avatar) : `iso-${pose}-${avatar}-${dir}`
  }

  /** 직원 그림 한 장 — 쓰는 자세만 바로 그리고, 처음 본 직원의 나머지 자세는 프레임 사이에 그린다 (폰 첫 화면 멈춤) */
  private personTexture(avatar: number, pose: PersonPose, dir: PersonDir, step = 0, loop = 0, body?: PlFrame) {
    const key = this.personKey(avatar, pose, dir, step, loop, body)
    if (this.textures.exists(key)) return key
    if (!this.warmQueue.some((w) => w[0] === avatar) && !this.textures.exists(this.personKey(avatar, 'stand', 'front', 0, 0))) this.warmQueue.push(...PERSON_FRAMES.map((f) => [avatar, ...f] as [number, ...PersonFrame]))
    if (isPixelLabReady()) {
      const cell = plCell(avatar, body ?? plFrameOf(pose, step, loop), PL_DIR_OF[dir])
      if (cell) {
        addArt(this.textures, key, toCanvas(cell))
        // 몸동작은 팔을 머리 위로 들어도 이름표가 뛰지 않게 바탕 자세의 머리 꼭대기로
        const still = body && isPlMotion(body.anim) ? plCell(avatar, MOTION_BASE[body.anim], PL_DIR_OF[dir]) : null
        this.hbTop.set(key, contentTop(still ?? cell))
        return key
      }
    }
    const old = `iso-${pose}-${avatar}-${dir}`
    if (!this.textures.exists(old)) addArt(this.textures, old, drawPerson(pose, dir, isoLook(avatar)))
    return old
  }

  private warmPeople() {
    for (let n = 0; n < WARM_PER_FRAME && this.warmQueue.length; ) {
      const [avatar, pose, dir, step, loop] = this.warmQueue.shift()!
      if (this.textures.exists(this.personKey(avatar, pose, dir, step, loop))) continue
      this.personTexture(avatar, pose, dir, step, loop)
      n++
    }
  }

  /** 머리 꼭대기 (몸 컨테이너 안 y) — PixelLab 칸은 위가 비어 있어 텍스처 높이 대신 내용 윗줄로 */
  /** 자기 의자 칸에 앉아 있으면 의자와 같이 옮겨 그린다 (칸 좌표 a.x·a.y는 그대로 — 도착·타자 판정용) */
  private sitNudge(a: Actor): [number, number] {
    const isOnSeat = a.isSitting && !!a.seat && Math.floor(a.x) === a.seat.gx && Math.floor(a.y) === a.seat.gy
    return (isOnSeat && this.nudge.get(a.seat!.uid)) || [0, 0]
  }

  private headY(a: Actor) {
    const top = this.hbTop.get(a.body.texture.key)
    return top === undefined ? a.body.y - a.body.height : a.body.y - (PL_FOOT_ROW - top) * PIXEL
  }

  /** 캔버스 자체를 누른 것인지 (위에 덮인 HTML을 누른 것은 아니다) */
  private isCanvasPress(pointer: Phaser.Input.Pointer) {
    return pointer.downElement === this.game.canvas
  }

  private createActor(s: Staff): Actor {
    const body = this.add.image(0, 0, this.personTexture(s.avatar, 'stand', 'front')).setOrigin(0.5, 1)
    const ring = this.add.ellipse(0, 0, 40, 18).setStrokeStyle(2, 0xe8925a).setFillStyle(0xe8925a, 0.2)
    const mark = this.crisp(this.add.text(-20, -56, '!', { fontFamily: 'monospace', fontSize: '12px', fontStyle: 'bold', color: '#2a2230', backgroundColor: '#f0c541', padding: { x: 4, y: 0 } }).setOrigin(0.5, 1))
    const container = this.add.container(0, 0, [ring, body, mark])
    const shadow = this.add.image(0, 0, 'iso-person-shadow')
    const name = this.crisp(this.add.text(0, -56, s.name, { fontFamily: FONT, fontSize: '10px', color: '#ffffff', backgroundColor: '#2a2230d0', padding: { x: 4, y: 1 } }).setOrigin(0.5, 1))
    const bubbleText = this.crisp(this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '10px', color: '#2a2230', wordWrap: { width: 140 } }).setOrigin(0.5, 1))
    const bubbleBg = this.add.graphics()
    const bubble = this.add.container(0, -60, [bubbleBg, bubbleText])
    const emote = this.add.image(0, -58, this.emoteTexture('happy')).setOrigin(0.5, 1).setAlpha(0)
    const helper = this.add.image(0, -58, this.helperTexture(2)).setOrigin(0.5, 1).setAlpha(0)
    const awaitImg = this.add.image(0, -58, this.emoteTexture('ask')).setOrigin(0.5, 1).setAlpha(0).setVisible(false)
    // 대기 표시 누르는 영역: 그림보다 넓게(화면 44×44) — 자리·크기는 drawAskHit이 매 프레임 맞추고, 누를 게 없으면 끈다.
    // 마우스를 올리면 몸통처럼 설명 상자(일 이름·대기 시간)를 띄운다
    const askHit = this.add.zone(0, 0, ASK_HIT_PX, ASK_HIT_PX).setInteractive({ useHandCursor: true })
    askHit.input!.enabled = false
    askHit.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (!this.isCanvasPress(pointer) || useOffice.getState().isDecorating) return
      this.askPress = { staffId: s.id, x: pointer.x, y: pointer.y }
    })
    askHit.on('pointerover', () => (this.hoverId = s.id))
    askHit.on('pointerout', () => {
      if (this.hoverId === s.id) this.hoverId = null
    })
    // 한도 보류 말풍선은 몸통처럼 누르면 직원 상세(바로 시작 버튼)를 연다 — 보통 말풍선은 누를 수 없다 (setBubble이 켜고 끈다)
    bubbleBg.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      const st = useOffice.getState()
      if (this.isCanvasPress(pointer) && !st.isDecorating) st.select(s.id)
    })
    bubbleBg.on('pointerover', () => (this.hoverId = s.id))
    bubbleBg.on('pointerout', () => {
      if (this.hoverId === s.id) this.hoverId = null
    })
    // 누르는 영역은 맨 뒤(맨 위)에 — 같은 자리의 직원 몸통·말풍선보다 먼저 눌린다
    const label = this.add.container(0, 0, [name, bubble, helper, awaitImg, emote, askHit]).setDepth(DEPTH.label)
    container.setInteractive({ useHandCursor: true, hitArea: new Phaser.Geom.Rectangle(-18, -90, 36, 94), hitAreaCallback: Phaser.Geom.Rectangle.Contains })
    container.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      // Phaser는 캔버스 밖(위에 덮인 외관 거리·버튼)을 누른 것도 같은 자리로 판정한다 — 캔버스를 직접 누른 것만 받는다
      if (!this.isCanvasPress(pointer)) return
      // 꾸미기 중엔 가구 선택이 우선 — 직원 패널이 열리면 선택창이 밀려 엉뚱한 버튼을 누르게 된다
      const st = useOffice.getState()
      if (!st.isDecorating) st.select(s.id)
    })
    container.on('pointerover', () => (this.hoverId = s.id))
    container.on('pointerout', () => {
      if (this.hoverId === s.id) this.hoverId = null
    })
    const a: Actor = {
      staff: s,
      container,
      focus: this.add.container(0, 0),
      body,
      ring,
      mark,
      shadow,
      label,
      name,
      bubble,
      bubbleText,
      bubbleBg,
      bubbleTone: 'say',
      emote,
      helper,
      helperN: 2,
      await: awaitImg,
      awaitTask: null,
      askHit,
      emoteUntil: 0,
      x: 0,
      y: 0,
      path: [],
      goal: null,
      facing: 0,
      walkT: 0,
      // 아직 아무 데도 없음 — 아래에서 자리·쉬는 곳·회의실에 둔다
      mode: 'away',
      isSitting: false,
      sitZ: SIT_Z,
      seat: this.seatOf.get(s.id) ?? null,
      spot: null,
      nextPlanAt: 0,
      chatUntil: 0,
      chatText: '',
      prevStatus: s.status,
      motion: null,
      isCheerDue: false,
      greetAfter: 0,
      act: null,
    }
    this.actors.set(s.id, a)
    const isGuest = this.guests.has(s.id)
    if (isGuest || takeCameBack(s.id)) {
      // 다른 층에서 왔다(놀러 왔거나 돌아왔다) — 계단에서 나타난다
      const at = this.stairsCell(this.entrance()) ?? this.entrance()
      this.setCell(a, at.gx, at.gy)
      if (isGuest) this.plan(a, true)
      else this.goDesk(a, true)
    } else if (this.isFirstSync || s.kind === 'external') {
      // 처음 그릴 때는 걷지 않고 하던 일 자리에 바로 둔다
      if (s.meetingId && this.meetingOf(s.id)) this.goMeeting(a, false)
      else if (isBusy(s) || this.heldOf(s) || !this.plan(a, false)) this.goDesk(a, false)
    } else {
      // 새로 고용된 직원은 출입구로 들어와 자리로 간다
      const door = this.entrance()
      this.setCell(a, door.gx, door.gy)
      this.goDesk(a, true)
    }
    this.draw(a)
    return a
  }

  /** 이 층에 출입문이 있는가 — 1층이거나 계단·엘리베이터가 없는 단층 */
  private hasDoor() {
    return this.floor <= 1 || !this.fixed.some((t) => t.kind === 'stairs')
  }

  /** 직원이 들어오고 나가는 칸: 문이 있으면 문, 위층이면 엘리베이터·계단 앞 */
  private entrance(): Cell {
    const door = entranceOf(this.room, this.fixed)
    return this.hasDoor() ? door : (this.stairsCell(door) ?? door)
  }

  private setCell(a: Actor, gx: number, gy: number) {
    a.x = gx + 0.5
    a.y = gy + 0.5
    a.path = []
  }

  private meetingOf(staffId: string) {
    return this.hereMeetings.find((m) => m.participantIds.includes(staffId))
  }

  /** 상태 변화: 일이 오면 자리로, 회의는 회의실로, 일이 끝나면 잠시 뒤 쉬러 간다 */
  private react(a: Actor, prev: Staff) {
    const s = a.staff
    // 상호작용 연출 중 새 일·회의가 오면 바로 끊고 아래 규칙대로 자리로 간다. 그 밖에는 연출을 마칠 때까지 둔다
    const isNewWork = (prev.status !== 'working' && s.status === 'working') || (Boolean(s.meetingId) && !prev.meetingId)
    // 막힘(결재 대기·오류)에서 풀렸으면 이 사람을 도우러 가려던 대기 연출을 바로 버린다
    const isStuckStatus = (st: Staff['status']) => st === 'waiting' || st === 'error'
    if (isStuckStatus(prev.status) && !isStuckStatus(s.status)) this.director = dropHelpFor(this.director, s.id)
    // 연출로 걷던 중이면 남은 경로를 버리고 자리(회의실)로 다시 보낸다 — 책상에서 막 출발해 mode가 아직 'desk'여도
    if (isNewWork && this.cancelRun(a) && (a.goal || a.mode !== 'desk') && !this.guests.has(s.id)) this.goBack(a)
    // 놀러 온 직원은 일·회의가 생기면 계단으로 나가 자기 층으로 돌아간다
    if (this.guests.has(s.id)) {
      if (!isRestingStatus(s) || s.meetingId) this.leaveFloor(a)
      return
    }
    if (this.isInvolved(s.id)) return
    if (s.meetingId && this.meetingOf(s.id)) {
      if (a.mode !== 'meeting' && a.goal?.mode !== 'meeting') this.goMeeting(a, true)
      return
    }
    if (a.mode === 'meeting' || a.goal?.mode === 'meeting') {
      a.nextPlanAt = 0
      if (isBusy(s)) this.goDesk(a, true)
      else this.plan(a, true)
      return
    }
    if (isBusy(s) && a.mode === 'home') return this.comeBack(a)
    if (isBusy(s)) {
      if (a.mode !== 'desk' && a.goal?.mode !== 'desk') this.goDesk(a, true)
      return
    }
    if (isBusy(prev) && a.mode === 'desk') a.nextPlanAt = this.time.now + 2600 + 1500
  }

  /** 의자 품목마다 앉는 높이가 다르다 (바 의자 등) */
  private sitZOf(uid: string) {
    const it = this.items.find((x) => x.uid === uid)
    return (it && seatHeight(this.skinOf.get(uid) ?? it.itemId)) ?? SIT_Z
  }

  /** 자기 자리(배정된 의자)로. 자리가 없으면 출입구 옆에서 기다린다 */
  private goDesk(a: Actor, isWalking: boolean) {
    this.release(a)
    const seat = a.seat
    if (!seat) {
      // 자리가 없으면 쉬는 자리(소파 등)에 앉아 노트북으로 일한다 — 쉬러 올 몫 1~2자리만 남기고 (3-5절 C안). 없으면 출입구 옆에서 기다린다
      const spot = this.tempSpot()
      if (spot) {
        spot.takenBy = a.staff.id
        a.spot = spot
        return this.moveTo(a, { gx: spot.gx, gy: spot.gy, mode: 'desk', isSitting: spot.isSitting, sitZ: spot.sitZ, face: spot.face }, isWalking)
      }
      const near = this.waitCell(a) ?? this.entrance()
      return this.moveTo(a, { ...near, mode: 'wait', isSitting: false, face: 2 }, isWalking)
    }
    this.moveTo(a, { gx: seat.gx, gy: seat.gy, mode: 'desk', isSitting: true, sitZ: this.sitZOf(seat.uid), face: seat.face }, isWalking)
  }

  /** 자리 없는 직원이 임시로 앉을 쉬는 자리. 쉬러 올 직원 몫으로 1~2자리(쉬는 자리가 6개 이상이면 2자리)만 남기고 모두 쓴다. 다 찼으면 null */
  private tempSpot(): Spot | null {
    const rest = this.spots.filter((s) => s.category === 'rest')
    const used = [...this.actors.values()].filter((x) => !x.seat && x.spot && (x.mode === 'desk' || x.goal?.mode === 'desk')).length
    if (used >= rest.length - (rest.length >= 6 ? 2 : 1)) return null
    const free = rest.filter((s) => !s.takenBy)
    return free.length ? pick(free) : null
  }

  /** 회의실 의자에 참석 순서대로 앉는다 (participantIds[i] → 배치표 seats[i] — 순서로 정하니 회의 중에 자리가 바뀌지 않는다). 의자가 모자라면 회의실 빈 칸에 선다 */
  private goMeeting(a: Actor, isWalking: boolean) {
    this.release(a)
    const l = meetingLayoutOf(this.level)
    const cells = this.fixed.filter((t) => t.kind === 'meeting' || t.kind === 'meetingDoor')
    const x0 = Math.min(...cells.map((t) => t.gx))
    const order = this.meetingOf(a.staff.id)?.participantIds.indexOf(a.staff.id) ?? -1
    const isFree = (gx: number, gy: number) => !this.walk?.blocked[cellKey(this.room, gx, gy)]
    const seat = meetingSeatFor(l, x0, order, isFree)
    if (seat) {
      const chair = l.tier === 'hall' ? null : MEETING_CHAIR[l.tier === 'wood' ? 'pine' : (l.tier as MeetingTableKind)]
      // 코드 그림으로 남은 의자(테이블을 등졌고 뒷모습이 아직 없음)는 새 그림 높이 보정(renewalSitLift)을 빼야 좌석에 맞는다
      const codeLift = chair && !isNewMeetingChair(l, { gx: seat.gx - x0, gy: seat.gy }, chair) ? renewalSitLift(chair) : 0
      const sitZ = chair ? (seatHeight(chair) ?? SIT_Z) - codeLift : hallSitZ()
      return this.moveTo(a, { gx: seat.gx, gy: seat.gy, mode: 'meeting', isSitting: true, sitZ, face: meetingFaceOf(seat, chair) }, isWalking)
    }
    const taken = new Set([...this.actors.values()].filter((x) => x !== a && (x.mode === 'meeting' || x.goal?.mode === 'meeting')).map((x) => (x.goal ? `${x.goal.gx},${x.goal.gy}` : `${Math.floor(x.x)},${Math.floor(x.y)}`)))
    const solid = new Set(l.solid.map((c) => `${x0 + c.gx},${c.gy}`))
    const seats = new Set(l.seats.map((c) => `${x0 + c.gx},${c.gy}`))
    const cell = cells.find((c) => c.kind === 'meeting' && isFree(c.gx, c.gy) && !solid.has(`${c.gx},${c.gy}`) && !seats.has(`${c.gx},${c.gy}`) && !taken.has(`${c.gx},${c.gy}`))
    if (!cell) return
    const mid = this.meetingCenter()
    this.moveTo(a, { gx: cell.gx, gy: cell.gy, mode: 'meeting', isSitting: false, face: facingOf(mid.gx - (cell.gx + 0.5), mid.gy - (cell.gy + 0.5)) }, isWalking)
  }

  /** 회의실 가운데 (강당은 단상 쪽으로 반 칸 당긴다 — 배치표 focus) */
  private meetingCenter() {
    const cells = this.fixed.filter((t) => t.kind === 'meeting' || t.kind === 'meetingDoor')
    if (!cells.length) return { gx: this.room.cols / 2, gy: this.room.rows / 2 }
    const f = meetingLayoutOf(this.level).focus
    return { gx: Math.min(...cells.map((c) => c.gx)) + f.x, gy: f.y }
  }

  /** 쉬는 직원의 다음 행동. 갈 데가 없으면 false */
  private plan(a: Actor, isWalking: boolean) {
    a.nextPlanAt = this.time.now + rand(STAY_MIN_MS, STAY_MAX_MS)
    const total = PLAN_WEIGHTS.reduce((n, [, w]) => n + w, 0)
    let roll = Math.random() * total
    let choice = PLAN_WEIGHTS[0][0]
    for (const [c, w] of PLAN_WEIGHTS) {
      roll -= w
      if (roll <= 0) {
        choice = c
        break
      }
    }
    const isGuest = this.guests.has(a.staff.id)
    if (choice === 'visit') {
      if (!isGuest && isWalking && this.goVisit(a)) return true
      choice = 'wander'
    }
    // 놀러 온 층에는 자기 자리가 없다 · 일을 끝낸 직원은 일어나 나와서 환호한다
    if (choice === 'desk' && (isGuest || a.isCheerDue)) choice = 'wander'
    if (choice !== 'desk' && choice !== 'wander') {
      const free = this.spots.filter((s) => s.category === choice && !s.takenBy)
      const spot = free.length ? pickZoned(free) : undefined
      if (spot) {
        this.release(a)
        spot.takenBy = a.staff.id
        a.spot = spot
        this.moveTo(a, { gx: spot.gx, gy: spot.gy, mode: 'away', isSitting: spot.isSitting, sitZ: spot.sitZ, face: spot.face, onArrive: () => this.arriveAt(a, spot) }, isWalking)
        return true
      }
      // 그런 가구가 없으면 (빈 사무실) 바닥을 거닌다
      choice = 'wander'
    }
    if (choice === 'wander') {
      const cell = this.randomFreeCell()
      if (cell) {
        this.release(a)
        this.moveTo(a, { ...cell, mode: 'away', isSitting: false, face: null }, isWalking)
        return true
      }
    }
    if (isGuest) return true
    if (a.mode !== 'desk' || a.goal) this.goDesk(a, isWalking)
    return Boolean(a.seat)
  }

  /** 계단·엘리베이터 앞 칸 (from에서 닿는 칸 중 가장 가까운). 층이 하나뿐이면 null */
  private stairsCell(from: Cell): Cell | null {
    const stairs = this.fixed.filter((t) => t.kind === 'stairs')
    if (!stairs.length || !this.walk) return null
    return this.nearestReachable(from, { gx: Math.max(...stairs.map((t) => t.gx)), gy: Math.max(...stairs.map((t) => t.gy)) })
  }

  /** 다른 층에 놀러 간다: 계단까지 걸어가 사라진다. 사람이 가장 적은 층으로 (같으면 아무 데나) */
  private goVisit(a: Actor) {
    if (!isRestingStatus(a.staff) || a.staff.meetingId || this.heldOf(a.staff)) return false
    const { visits } = useFloorVisits.getState()
    const roof = roofFloorOf(this.level)
    const others = this.homeIdsByFloor.map((ids, i) => ({ floor: i + 1, n: headcountOf(i + 1, ids, visits) })).filter((f) => f.floor !== this.floor && f.floor !== roof)
    // 옥상은 늘 비어 있어 '사람이 가장 적은 층'이면 모두 몰린다 — 반쯤만, 한 번에 ROOF_VISIT_CAP명까지 올라간다
    const isRoof = !!roof && roof !== this.floor && headcountOf(roof, [], visits) < ROOF_VISIT_CAP && (!others.length || Math.random() < ROOF_VISIT_CHANCE)
    if (!others.length && !isRoof) return false
    const least = Math.min(...others.map((f) => f.n))
    const to = isRoof ? roof : pick(others.filter((f) => f.n === least)).floor
    return this.leaveFloor(a, () => {
      if (!isRestingStatus(a.staff) || a.staff.meetingId) return this.goDesk(a, true)
      // 계단까지 걷는 사이 다른 직원이 옥상을 채웠으면 사람이 가장 적은 사무실 층으로 (없으면 자리로)
      const isFull = to === roof && headcountOf(roof, [], useFloorVisits.getState().visits) >= ROOF_VISIT_CAP
      const dest = !isFull ? to : others.length ? pick(others.filter((f) => f.n === least)).floor : null
      if (dest === null) this.goDesk(a, true)
      else startVisit(a.staff.id, dest, Date.now() + rand(VISIT_MIN_MS, VISIT_MAX_MS))
    })
  }

  /** 화면에 없는 층에 놀러 간 직원 정리 (지도 장면만): 일·회의가 생겼거나 시간이 지났거나 그 층이 없어졌으면 바로 돌려보낸다 */
  private settleVisits(allStaff: Staff[], visits: Record<string, Visit>) {
    for (const [id, v] of Object.entries(visits)) {
      if (v.floor === this.floor) continue
      const s = allStaff.find((x) => x.id === id)
      if (!s || !isRestingStatus(s) || s.meetingId || Date.now() >= v.until + VISIT_GRACE_MS || v.floor > this.homeIdsByFloor.length) endVisit(id)
    }
  }

  /** 계단으로 걸어가 도착하면 onGone (기본: 놀러 온 직원이 자기 층으로 돌아간다). 이미 가는 중이거나 계단이 없으면 false */
  private leaveFloor(a: Actor, onGone = () => endVisit(a.staff.id)) {
    if (a.goal?.mode === 'leave' || (a.mode === 'leave' && !a.goal)) return true
    const cell = this.stairsCell({ gx: Math.floor(a.x), gy: Math.floor(a.y) })
    if (!cell) {
      if (this.guests.has(a.staff.id)) onGone()
      return false
    }
    this.release(a)
    // 도착한 프레임에 이 직원을 지우면 같은 프레임의 draw가 지운 그림을 만진다 — 다음 프레임으로 미룬다
    this.walkTo(a, { ...cell, mode: 'leave', isSitting: false, face: 1, onArrive: () => this.time.delayedCall(0, onGone) })
    return true
  }

  private arriveAt(a: Actor, spot: Spot) {
    if (spot.emote) this.showEmote(a, spot.emote)
    // 커피머신·책장 앞에 서면 커피 마시기·책 읽기 (머무는 동안 되풀이, 말풍선은 도착할 때 한 번)
    const motion = spot.action ? SPOT_MOTION[spot.action] : undefined
    if (motion && !spot.isSitting) a.motion = { kind: motion, t: 0 }
    // 업무 내용 수다: 쉬는 자리에 앉으면 가끔 최근 업무 제목을 한 줄 (구역 말풍선 대신)
    if (this.fixedFloor === null && spot.category !== 'office' && Math.random() < IX_CHAT_RATE) {
      const text = chatLine(a.staff.id, useOffice.getState().tasks)
      const d = text ? offer(this.director, { kind: 'chat', actor: a.staff.id, text, at: this.time.now }, this.time.now) : this.director
      if (d !== this.director) {
        this.director = d
        return
      }
    }
    // 구역 안이면 그 구역 말풍선, 아니면 가구 동작의 말풍선
    const zoneSay = spot.zone ? ZONE_SAY[spot.zone.split(':')[0]] : undefined
    const say = zoneSay?.length ? zoneSay.map((k) => t(k)) : spot.say
    if (say?.length) {
      a.chatText = pick(say)
      a.chatUntil = this.time.now + CHAT_SHOW_MS
    }
  }

  /** 직원이 이 가구 자리에 도착해 머무는 중 (소품 연출 C) */
  private isItemUsed(uid: string) {
    for (const a of this.actors.values()) if (a.spot?.uid === uid && a.spot.takenBy === a.staff.id && !a.goal && a.mode === 'away') return true
    return false
  }

  private release(a: Actor) {
    if (a.spot && a.spot.takenBy === a.staff.id) a.spot.takenBy = null
    a.spot = null
    if (a.motion && !isPausingMotion(a.motion.kind)) a.motion = null
  }

  /** 걸어가거나(isWalking) 바로 그 자리에 둔다 */
  private moveTo(a: Actor, goal: Goal, isWalking: boolean) {
    if (!isWalking) {
      this.setCell(a, goal.gx, goal.gy)
      a.goal = goal
      return this.arrive(a)
    }
    this.walkTo(a, goal)
  }

  /** 칸 길찾기(4방향 A*). 못 가면 가장 가까운 닿는 칸까지 걷고 할 일은 취소한다 (순간이동 없음) */
  private walkTo(a: Actor, goal: Goal) {
    if (!this.walk) return
    const from = { gx: Math.floor(a.x), gy: Math.floor(a.y) }
    let path = findPath(this.walk, from, goal)
    a.goal = goal
    if (!path) {
      const near = this.nearestReachable(from, goal)
      path = near ? findPath(this.walk, from, near) : null
      a.goal = { ...(near ?? from), mode: 'away', isSitting: false, face: null }
      this.release(a)
    }
    a.path = path ?? []
    a.isSitting = false
  }

  /** 도착: 앉거나 서서 방향을 맞춘다 */
  private arrive(a: Actor) {
    const g = a.goal
    a.goal = null
    a.path = []
    if (!g) return
    a.mode = g.mode
    a.isSitting = g.isSitting
    a.sitZ = g.sitZ ?? SIT_Z
    if (g.face !== null) a.facing = g.face
    if (g.mode === 'home') a.container.setVisible(false)
    g.onArrive?.()
  }

  private nearestReachable(from: Cell, goal: Cell): Cell | null {
    const seen = reachable(this.walk, from)
    let best: Cell | null = null
    let bestD = Infinity
    for (let gy = this.room.y0 ?? 0; gy < this.room.rows; gy++)
      for (let gx = this.room.x0 ?? 0; gx < this.room.cols; gx++) {
        const k = cellKey(this.room, gx, gy)
        if (!seen[k] || this.walk.blocked[k]) continue
        const d = Math.abs(gx - goal.gx) + Math.abs(gy - goal.gy)
        if (d < bestD) {
          bestD = d
          best = { gx, gy }
        }
      }
    return best
  }

  /** 자리가 없는 직원이 기다릴 칸: 출입구에서 가까운 빈 칸 중 다른 직원이 서 있거나 가려는 칸은 뺀다 (예전에는 모두 한 칸에 겹쳤다) */
  private waitCell(me: Actor): Cell | null {
    const occupied = new Set<number>()
    for (const x of this.actors.values()) {
      if (x === me) continue
      const at = x.goal ?? { gx: Math.floor(x.x), gy: Math.floor(x.y) }
      if (isInside(this.room, at.gx, at.gy)) occupied.add(cellKey(this.room, at.gx, at.gy))
    }
    return waitCellFor(this.walk, this.fixed, occupied)
  }

  private randomFreeCell(): Cell | null {
    const seen = reachable(this.walk, this.entrance())
    for (let i = 0; i < 30; i++) {
      const gx = (this.room.x0 ?? 0) + Math.floor(Math.random() * widthOf(this.room))
      const gy = (this.room.y0 ?? 0) + Math.floor(Math.random() * heightOf(this.room))
      const k = cellKey(this.room, gx, gy)
      if (seen[k] && !this.walk.blocked[k] && !this.walk.region[k]) return { gx, gy }
    }
    return null
  }

  private goHome(a: Actor) {
    this.release(a)
    this.walkTo(a, { ...this.entrance(), mode: 'home', isSitting: false, face: 0 })
  }

  private comeBack(a: Actor) {
    a.container.setVisible(true)
    const door = this.entrance()
    this.setCell(a, door.gx, door.gy)
    a.mode = 'away'
    a.nextPlanAt = 0
    if (isBusy(a.staff)) this.goDesk(a, true)
  }

  private isOffHours(settings: Settings) {
    const wh = settings.workHours
    if (!wh?.isEnabled) return false
    const d = new Date()
    const hhmm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
    return wh.start <= wh.end ? hhmm < wh.start || hhmm >= wh.end : hhmm < wh.start && hhmm >= wh.end
  }

  /** 행동 정하기 (예전 장면 tick과 같은 박자) */
  private tick() {
    this.frame++
    const now = this.time.now
    const state = useOffice.getState()
    const isOffHours = this.isOffHours(state.settings)
    const { visits } = useFloorVisits.getState()
    if (this.fixedFloor === null) this.settleVisits(sceneStaffOf(state.staff), visits)
    for (const a of this.actors.values()) {
      const s = a.staff
      // 상호작용 연출 중이면 연출이 끝날 때까지 행동을 정하지 않는다
      if (this.isInvolved(s.id)) {
        this.applyLook(a, s.id === state.selectedId)
        continue
      }
      const isResting = !isBusy(s) && !s.meetingId && a.mode !== 'meeting'
      const isWalking = a.path.length > 0
      const visit = this.guests.has(s.id) ? visits[s.id] : undefined
      // 한도로 보류된 일이 있는 직원은 놀러 다니지 않고 자리에서 시작을 기다린다 (퇴근 시간엔 그대로 퇴근)
      const isHeldHere = isResting && !isOffHours && !visit && a.mode !== 'home' && Boolean(this.heldOf(s))
      if (visit && (isOffHours || Date.now() >= visit.until)) this.leaveFloor(a)
      else if (isResting && isOffHours && a.mode !== 'home' && a.goal?.mode !== 'home') this.goHome(a)
      else if (a.mode === 'home' && !isOffHours) this.comeBack(a)
      else if (isHeldHere) {
        const isThere = (m?: Mode) => m === 'desk' || m === 'wait'
        if (!isThere(a.mode) && !isThere(a.goal?.mode) && a.mode !== 'leave' && a.chatUntil < now) this.goDesk(a, true)
      } else if (isResting && a.mode !== 'home' && a.mode !== 'leave' && !isWalking && !a.goal && now >= a.nextPlanAt && a.chatUntil < now) this.plan(a, true)
      this.applyLook(a, s.id === state.selectedId)
    }
    if (this.fixedFloor === null) this.greet(now)
    this.updateTooltip()
  }

  private applyLook(a: Actor, isSelected: boolean) {
    const s = a.staff
    a.awaitTask = this.awaitingOf(s.id)
    // 대표 응답 대기 말풍선이 떠 있으면 같은 뜻의 노란 '!' 표시는 겹치지 않게 숨긴다 (오류 표시는 그대로)
    a.mark.setVisible(s.status === 'error' || (s.status === 'waiting' && !a.awaitTask))
    a.mark.setBackgroundColor(s.status === 'error' ? '#e0533c' : '#f0c541')
    a.ring.setVisible(isSelected)
    const atDesk = a.mode === 'desk' && !a.goal
    const held = this.heldOf(s)
    a.name.setVisible(atDesk || isSelected || s.id === this.hoverId || Boolean(held))
    let text = ''
    let tone: BubbleTone = 'say'
    if (a.chatUntil > this.time.now) text = a.chatText
    else if (a.mode === 'meeting') {
      // 그 직원의 마지막 발언 — 뒤에서부터 찾는다 (매 프레임 배열을 복사·뒤집지 않게)
      const messages = this.meetingOf(s.id)?.messages ?? []
      let last: (typeof messages)[number] | undefined
      for (let i = messages.length - 1; i >= 0 && !last; i--) if (messages[i].staffId === s.id) last = messages[i]
      if (last && Date.now() - last.ts < 7000) text = last.text
    } else if (this.awayMeeting.has(s.id)) text = t('map.say.meetingFloor', { floor: this.awayMeeting.get(s.id) ?? '' })
    else if (held && !this.isWorkMode) {
      // 쉬는 중으로 보이지 않게: 주황 말풍선 '⌛ 오후 6:30 시작' (업무 모드에서는 다른 말풍선처럼 숨긴다)
      text = holdShortText(held)
      tone = 'hold'
    } else if (atDesk && s.activity && (isSelected || s.status === 'waiting')) text = s.activity
    this.setBubble(a, text, tone)
  }

  /** 쉬는 중으로 보일 직원에게 요금제 한도로 보류된 일이 있으면 그 항목 — 직원 목록과 같은 판정(shownHold): 결재가 남았거나 일하는 중이면 보류 표시를 하지 않는다 */
  private heldOf(s: Staff): HeldItem | null {
    return shownHold(s, heldOfStaff(useOffice.getState().planHold?.items, s.id))
  }

  /**
   * 장면 내보내기 중: 말풍선 글을 ···로 가리고(모양·이름표는 남김) 마우스 정보창을 끄고, 카메라 이동·확대를 막는다.
   * 녹화는 이 캔버스를 그대로 찍으므로 그동안 사용자 화면에도 같이 적용된다 (gif-export-tech.md 1-3)
   */
  setExportMode(mode: { isRedacting: boolean; isCameraLocked: boolean }) {
    this.isRedacting = mode.isRedacting
    this.isCameraLocked = mode.isCameraLocked
    // 다음 박자를 기다리지 않고 바로 — 첫 프레임부터 가려져 있어야 한다
    const { selectedId } = useOffice.getState()
    for (const a of this.actors.values()) this.applyLook(a, a.staff.id === selectedId)
    this.updateTooltip()
  }
  /**
   * tone hold: 한도 보류 — 주황 바탕·글 + 왼쪽에 모래시계(앱 아이콘 lucide Hourglass와 같은 모양을 선으로 그림).
   * 캔버스(Phaser)라 DOM 아이콘을 못 넣어 말풍선 그래픽에 같이 그린다. 이 말풍선만 누를 수 있다
   */
  private setBubble(a: Actor, text: string, tone: BubbleTone = 'say') {
    a.bubble.setVisible(Boolean(text))
    if (!text) {
      if (a.bubbleTone === 'hold') a.bubbleBg.disableInteractive()
      a.bubbleTone = 'say'
      a.bubbleText.setText('')
      return
    }
    const label = this.isRedacting ? '···' : text.length > BUBBLE_TEXT_MAX ? `${text.slice(0, BUBBLE_TEXT_MAX)}…` : text
    if (a.bubbleText.text === label && a.bubbleTone === tone) return
    const isHold = tone === 'hold'
    a.bubbleTone = tone
    a.bubbleText.setText(label).setColor(isHold ? HOLD_INK_CSS : '#2a2230')
    const iconW = isHold ? HOLD_ICON_W + HOLD_ICON_GAP : 0
    a.bubbleText.setX(iconW / 2)
    const b = a.bubbleText.getBounds()
    const w = b.width + iconW
    const pad = 5
    const fill = isHold ? HOLD_BG : 0xffffff
    a.bubbleBg.clear()
    a.bubbleBg.fillStyle(OUTLINE).fillRoundedRect(-w / 2 - pad - 1, -b.height - pad - 1, w + pad * 2 + 2, b.height + pad * 1.6 + 2, 5)
    a.bubbleBg.fillStyle(fill).fillRoundedRect(-w / 2 - pad, -b.height - pad, w + pad * 2, b.height + pad * 1.6, 4)
    a.bubbleBg.fillStyle(fill).fillTriangle(-4, pad * 0.6, 4, pad * 0.6, 0, pad * 0.6 + 5)
    if (!isHold) {
      a.bubbleBg.disableInteractive()
      return
    }
    // 모래시계: lucide Hourglass (24칸: 위·아래 막대 5~19, 몸통 7~17이 가운데 12,12에서 만남)를 7×10px로
    const x0 = -w / 2
    const y0 = -b.height / 2 - 5
    const p = (x: number, y: number) => new Phaser.Math.Vector2(x0 + ((x - 5) / 14) * HOLD_ICON_W, y0 + ((y - 2) / 20) * 10)
    a.bubbleBg.lineStyle(1.2, HOLD_INK)
    a.bubbleBg.lineBetween(p(5, 2).x, p(5, 2).y, p(19, 2).x, p(19, 2).y)
    a.bubbleBg.lineBetween(p(5, 22).x, p(5, 22).y, p(19, 22).x, p(19, 22).y)
    a.bubbleBg.strokePoints([p(7, 2), p(7, 6), p(12, 12), p(7, 18), p(7, 22)])
    a.bubbleBg.strokePoints([p(17, 2), p(17, 6), p(12, 12), p(17, 18), p(17, 22)])
    // 아래쪽에 쌓인 모래
    a.bubbleBg.fillStyle(HOLD_INK).fillTriangle(p(8, 21).x, p(8, 21).y, p(16, 21).x, p(16, 21).y, p(12, 16).x, p(12, 16).y)
    const hit = new Phaser.Geom.Rectangle(-w / 2 - pad - 1, -b.height - pad - 1, w + pad * 2 + 2, b.height + pad * 1.6 + 7)
    if (a.bubbleBg.input) {
      a.bubbleBg.input.hitArea = hit
      a.bubbleBg.setInteractive()
    } else a.bubbleBg.setInteractive({ useHandCursor: true, hitArea: hit, hitAreaCallback: Phaser.Geom.Rectangle.Contains })
  }

  /** 감정 도트 말풍선 그림 (처음 쓸 때 한 번 그린다) */
  private emoteTexture(kind: EmoteKind) {
    const key = `iso-emote-${kind}`
    if (!this.textures.exists(key)) addArt(this.textures, key, drawEmote(kind))
    return key
  }

  /** icon = 이모지 (가구 행동·상태 변화) → 감정 도트 말풍선으로 띄운다 */
  private showEmote(a: Actor, icon: string) {
    this.tweens.killTweensOf(a.emote)
    const y = this.labelTop(a) - 2
    a.emote.setTexture(this.emoteTexture(emoteKindOf(icon))).setAlpha(1).setY(y)
    a.emoteUntil = this.time.now + EMOTE_MS
    this.tweens.add({ targets: a.emote, y: y - 14, alpha: 0, delay: EMOTE_MS * 0.5, duration: EMOTE_MS * 0.5 })
  }

  /** 이 직원이 맡은 대표 응답 대기 일 중 가장 오래 기다린 것 */
  private awaitingOf(staffId: string): Task | null {
    const tasks = useOffice.getState().tasks
    if (this.awaitBy.tasks !== tasks) {
      const byStaff = new Map<string, Task>()
      // 오래된 순이라 직원마다 처음 만난 일이 가장 오래 기다린 일
      for (const tk of awaitingTasks(tasks)) if (tk.assigneeId && !byStaff.has(tk.assigneeId)) byStaff.set(tk.assigneeId, tk)
      this.awaitBy = { tasks, byStaff }
    }
    return this.awaitBy.byStaff.get(staffId) ?? null
  }

  private updateTooltip() {
    const a = this.hoverId && !this.isRedacting ? this.actors.get(this.hoverId) : undefined
    this.tooltip.setVisible(Boolean(a))
    if (!a) return
    const s = a.staff
    const activity = s.activity.length > 42 ? `${s.activity.slice(0, 42)}…` : s.activity
    const held = this.heldOf(s)
    const status = held ? holdText(held) : t(s.awaitingTeam ? 'status.awaitingTeam' : STATUS_LABEL[s.status])
    const lines = [`${s.name} · ${roleLabel(s.role)}`, t('map.tip.status', { status }), t('map.tip.activity', { activity: activity || '—' })]
    if (s.kind === 'hired') lines.push(t('map.tip.level', { level: s.stats.level, done: s.stats.tasksDone }))
    if (a.awaitTask) {
      const w = waitTime(a.awaitTask.work?.waitingSince, Date.now())
      const title = a.awaitTask.title.length > 42 ? `${a.awaitTask.title.slice(0, 42)}…` : a.awaitTask.title
      lines.push(`${s.name} · ${t('workStatus.state.awaitingUser')}`, w ? t('workStatus.mapTip', { task: title, time: waitLabel(w) }) : title)
    }
    this.tooltipText.setText(lines.join('\n'))
    const b = this.tooltipText.getBounds()
    const pad = 8
    this.tooltipBg.clear()
    this.tooltipBg.fillStyle(0x1a1d28, 0.94).fillRoundedRect(-pad, -pad, b.width + pad * 2, b.height + pad * 2, 6)
    this.tooltipBg.lineStyle(1, 0x5a6aa4).strokeRoundedRect(-pad, -pad, b.width + pad * 2, b.height + pad * 2, 6)
    this.tooltip.setPosition(Math.min(a.container.x + 26, this.world.w - b.width - pad * 2), a.container.y - 70)
  }

  /** 걷기 한 프레임 (칸 단위, 가는 방향으로 r0~r3) */
  private step(a: Actor, dt: number) {
    // 환호·손 흔들기는 걸음을 멈추고 한다. 커피·책은 걷기 시작하면 그만둔다
    if (a.motion) {
      if (isPausingMotion(a.motion.kind)) {
        if (motionFrameAt(a.motion.kind, a.motion.t) !== null) return
        a.motion = null
      } else if (a.path.length) a.motion = null
    }
    const next = a.path[0]
    if (!next) {
      if (a.goal && Math.floor(a.x) === a.goal.gx && Math.floor(a.y) === a.goal.gy) this.arrive(a)
      return
    }
    const tx = next.gx + 0.5
    const ty = next.gy + 0.5
    const dx = tx - a.x
    const dy = ty - a.y
    const dist = Math.hypot(dx, dy)
    const move = WALK_CELLS_PER_S * dt
    if (dist > 1e-3) a.facing = facingOf(dx, dy)
    a.walkT += dt
    if (dist <= move) {
      a.x = tx
      a.y = ty
      a.path.shift()
      // 소품 연출 E: 새 칸에 들어왔다 — 바로 옆 소품이 반응
      this.motion?.passBy(next)
      // 일을 끝내고 자리에서 한 칸 나왔다 — 환호 1회
      if (a.isCheerDue) {
        a.isCheerDue = false
        a.motion = { kind: 'cheer', t: 0 }
      }
      if (!a.path.length) this.arrive(a)
    } else {
      a.x += (dx / dist) * move
      a.y += (dy / dist) * move
    }
  }

  private draw(a: Actor) {
    const isWalking = a.path.length > 0
    // 보는 방향: r0 ↙ · r1 ↖ · r2 ↗ · r3 ↘ — 방향마다 따로 그린 그림 (반전 없음)
    // 클릭 반응: 앉은 채 앞(↙)으로 돌아본다
    const isTurned = a.act?.anim === 'turn' && a.isSitting
    const dir = isTurned ? 'front' : personDirOf(a.facing)
    // 책상 자리에 앉았으면 키보드 치는 자세 (무릎이 책상 위로 비어져 나오지 않는다)
    const isTyping = !isTurned && a.isSitting && !!a.seat?.hasDesk && Math.floor(a.x) === a.seat.gx && Math.floor(a.y) === a.seat.gy
    const walkFrame = Math.floor(a.walkT / WALK_FRAME_S) % 2
    // PixelLab 걷기 8장 · 대기 숨쉬기·타자 되풀이 (직원마다 박자를 조금씩 어긋나게)
    const step = Math.floor(a.walkT / PL_WALK_FRAME_S) % 8
    const loop = Math.floor(this.time.now / 1000 / PL_LOOP_FRAME_S + (a.staff.avatar % 5) * 1.7) % 8
    const actPose = !a.isSitting && a.act ? this.actPose(a.act, isWalking, walkFrame) : null
    const body = this.bodyMotion(a, isTurned)
    const pose = actPose ?? (isTyping ? 'type' : a.isSitting ? 'sit' : isWalking && !body ? (walkFrame ? 'walk2' : 'walk1') : 'stand')
    const key = this.personTexture(a.staff.avatar, pose, dir, step, loop, actPose ? undefined : body)
    const isSheet = this.hbTop.has(key)
    a.body.setTexture(key).setOrigin(0.5, isSheet ? PL_FOOT_ROW / PL_SIZE : 1)
    // 탁자 밑으로 다리를 넣는 자리(긴 탁자 앞 벤치): 다리·신발이 벤치 앞으로 보이지 않게 엉덩이 줄 아래를 잘라 그린다
    const isLegsUnder = isSheet && a.isSitting && this.legsUnderAt.has(`${Math.floor(a.x)},${Math.floor(a.y)}`)
    if (isLegsUnder) a.body.setCrop(0, 0, PL_SIZE * PIXEL, (PL_FOOT_ROW - sitRaiseOf(a.staff.avatar, dir)) * PIXEL)
    else if (a.body.isCropped) a.body.setCrop()
    const [nx, ny] = this.sitNudge(a)
    const [fx, fy] = isLegsUnder ? FACE_STEP[a.facing] : [0, 0]
    const [ox, oy] = [nx + fx * LEGS_UNDER_PULL, ny + fy * LEGS_UNDER_PULL]
    const foot = this.wpt(a.x + ox, a.y + oy)
    const lift = a.isSitting ? a.sitZ * PIXEL : 0
    a.container.setPosition(foot.x, foot.y)
    const sitY = isSheet ? PIXEL - (a.sitZ - sitRaiseOf(a.staff.avatar, dir)) * PIXEL : PIXEL - (a.sitZ + SIT_HIP - (isTyping ? TYPE_DROP : SIT_DROP)[dir]) * PIXEL
    a.body.setY(a.isSitting ? sitY : PIXEL)
    a.ring.setY(-lift)
    // 이름표는 머리 위에 — 발밑에 두면 앉았을 때 앞줄 책상 위에 떠서 옆 사람 이름처럼 읽힌다. 말풍선·이모티콘은 그 위
    const head = this.headY(a)
    a.mark.setY(head + 14)
    a.name.setY(head - NAME_GAP)
    a.shadow.setPosition(foot.x, foot.y).setVisible(!a.isSitting && a.container.visible)
    a.label.setPosition(foot.x, foot.y).setVisible(a.container.visible)
    a.bubble.setY(this.labelTop(a) - 8)
    this.drawAwait(a)
    this.drawAskHit(a)
    this.drawHelper(a)
    // 퇴근하면 몸통이 입구에 숨어 있다 — 미니 뷰는 빈 자리를 비춘다
    const at = !a.container.visible && a.seat ? { x: a.seat.gx + 0.5, y: a.seat.gy + 0.5 } : a
    // 앞 변으로 당긴 점이 깎인 자리(ㄷ자 안뜰 등)에 떨어지면 당기지 않고 그 칸 그대로 — 미니 뷰가 빈 칸을 비추지 않게
    const pulled = miniFocus(this.room, at.x, at.y)
    const f = isInside(this.room, Math.floor(pulled.x), Math.floor(pulled.y)) ? pulled : at
    const fp = this.wpt(f.x, f.y)
    a.focus.setPosition(fp.x, fp.y)
  }

  /**
   * 도우미 말풍선: 도우미 2명 이상이 도는 동안 떠 있고(위아래 2px, 1.6초 주기), 0~1명이 되면 서서히 사라진다.
   * 감정 말풍선·말 풍선이 떠 있으면 바로 숨겼다가 끝나면 돌아온다. 업무 모드에서는 숨긴다
   */
  private drawHelper(a: Actor) {
    const n = this.isWorkMode ? 0 : helperBadgeCount(a.staff)
    const now = this.time.now
    // 대표 응답 대기 말풍선이 같은 자리를 쓴다 — 그쪽이 먼저
    const isCovered = a.bubble.visible || now < a.emoteUntil || a.await.visible
    if (n && n !== a.helperN) {
      a.helper.setTexture(this.helperTexture(n))
      a.helperN = n
    }
    const alpha = isCovered ? 0 : n ? Math.min(1, a.helper.alpha + 0.15) : Math.max(0, a.helper.alpha - 0.06)
    a.helper.setAlpha(alpha).setVisible(alpha > 0)
    if (alpha > 0) a.helper.setY(this.labelTop(a) - 2 - (1 - Math.cos((now / HELPER_BOB_MS) * Math.PI * 2)))
  }

  /**
   * 대표 응답 대기 말풍선 '!': 대기하는 동안 사라지지 않고 떠 있다(도우미 말풍선처럼 살짝 위아래).
   * 감정 말풍선·말 풍선이 뜨는 동안만 비켜 주고, 업무 모드에서는 숨긴다
   */
  private drawAwait(a: Actor) {
    const now = this.time.now
    const isOn = Boolean(a.awaitTask) && !this.isWorkMode
    const isCovered = a.bubble.visible || now < a.emoteUntil
    const alpha = isOn && !isCovered ? Math.min(1, a.await.alpha + 0.15) : Math.max(0, a.await.alpha - (isCovered ? 1 : 0.06))
    a.await.setAlpha(alpha).setVisible(alpha > 0)
    if (alpha > 0) a.await.setY(this.labelTop(a) - 2 - (1 - Math.cos((now / HELPER_BOB_MS) * Math.PI * 2)))
  }

  /**
   * 대기 표시 누르는 영역: 지금 보이는 대기 표시(느낌표 말풍선 → 말풍선 → 노란 '!') 가운데에 화면 44×44.
   * 캔버스는 기기 픽셀이라 44 × 배율(dpr) ÷ 카메라 확대. 지도 장면에서만, 꾸미기·업무 모드·내보내기 중엔 끈다
   */
  private drawAskHit(a: Actor) {
    const zone = a.askHit
    const s = a.staff
    const isAskable =
      this.fixedFloor === null && !this.isWorkMode && !this.isRedacting && a.label.visible && canOpenOfficeAsk(s, Boolean(a.awaitTask)) && !useOffice.getState().isDecorating
    let at: { x: number; y: number } | null = null
    if (isAskable) {
      if (a.await.visible && a.await.alpha > 0.3) at = { x: a.await.x, y: a.await.y - a.await.displayHeight / 2 }
      // 말이 떠 있으면 느낌표가 비켜 준다 — 그 말풍선(예: '대표 답변 대기')을 누르면 된다
      else if (a.bubble.visible) at = { x: 0, y: a.bubble.y - a.bubbleText.height / 2 }
      else if (a.mark.visible && s.status === 'waiting') at = { x: a.mark.x, y: a.mark.y - a.mark.height / 2 }
    }
    if (!zone.input) return
    if (!at) {
      zone.input.enabled = false
      return
    }
    const size = ((getLayoutState().isPhone ? ASK_HIT_PX_PHONE : ASK_HIT_PX) * (window.devicePixelRatio || 1)) / Math.max(1e-3, this.cameras.main.zoom)
    if (Math.abs(zone.width - size) > 0.01) zone.setSize(size, size)
    zone.setPosition(at.x, at.y)
    zone.input.enabled = true
  }

  private helperTexture(n: number) {
    const key = `iso-helper-${Math.min(99, n)}`
    if (!this.textures.exists(key)) addArt(this.textures, key, drawHelperBubble(n))
    return key
  }

  /** 머리 위 이름표의 윗변 (이름이 숨어 있으면 머리) — 말풍선·이모티콘을 이 위에 띄운다 */
  private labelTop(a: Actor) {
    const head = this.headY(a)
    return a.name.visible ? head - NAME_GAP - a.name.height : head
  }

  update(_t: number, deltaMs: number) {
    const dt = Math.min(deltaMs, 100) / 1000
    this.runInteractions()
    for (const a of this.actors.values()) {
      if (a.act) a.act.t += dt
      if (a.motion) a.motion.t += dt
      this.step(a, dt)
      this.draw(a)
    }
    this.updatePets(dt)
    this.motion?.update(deltaMs)
    this.sortDepth()
    this.warmPeople()
  }

  /**
   * 가구 부품·직원을 뒤 → 앞으로 깊이를 매긴다 (기술 설계 1-2절).
   * 가구 순서는 배치가 바뀔 때만 정렬하고(깊이 10·20·30…), 매 프레임은 직원만 그 사이(+1~+9)에 끼운다.
   * 끼울 자리가 없는 드문 프레임만 전체를 정렬한다. 측정: docs/specs/office-iso-prototype.md 6절
   */
  /** 정렬해 둔 가구 순서 (배치가 바뀌면 다시) */
  private staticDepth: { list: DepthBox[]; ordered: DepthBox[]; isApplied: boolean } | null = null
  /** 가구 부품(parts·fixedParts)이 바뀌었음 — 다음 프레임에 가구 깊이 목록을 다시 만든다. 부품을 바꾸는 곳은 모두 이 값을 세운다 */
  private isStaticDepthDirty = true

  private sortDepth() {
    if (this.isStaticDepthDirty || !this.staticDepth) {
      this.isStaticDepthDirty = false
      const list: DepthBox[] = []
      for (const parts of [...this.parts.values(), this.fixedParts])
        for (const { img, box, item } of parts) list.push({ x: item.gx + box.x, y: item.gy + box.y, w: box.w, d: box.d, z: box.z, h: box.h, obj: img, isTallWall: specOf(item.itemId).isTallWall })
      this.staticDepth = { list, ordered: depthOrder(list), isApplied: false }
    }
    const cache = this.staticDepth
    const statics = cache.list
    const movers: DepthBox[] = []
    for (const a of this.actors.values()) if (a.container.visible) movers.push({ x: a.x - 0.18, y: a.y - 0.18, w: 0.36, d: 0.36, z: a.isSitting ? a.sitZ + SIT_HIP : 0, h: isPixelLabReady() ? PL_PERSON_H : 30, obj: a.container })
    for (const p of this.pets.values()) if (p.img.visible) movers.push({ x: p.x - 0.18, y: p.y - 0.18, w: 0.36, d: 0.36, z: p.z, h: 8, obj: p.img })
    if (!cache.isApplied) {
      cache.ordered.forEach((it, i) => it.obj.setDepth(10 + i * 10))
      cache.isApplied = true
    }
    // 안쪽 벽: 뒤에 직원이 가려지면 그 칸 조각만 반투명 (G3 A)
    for (const parts of [this.fixedParts]) for (const p of parts) if (p.fade) p.img.setAlpha(hidesMover({ ...p.fade.edge, z: p.fade.edge.z, h: p.fade.edge.h }, movers) ? WALL_FADE_ALPHA : 1)
    // 높은 가벽(isTallWall)도 같은 규칙 — 가구 한 장이라 통째로. 깜빡이는 중(flashItem)이면 건드리지 않는다
    for (const s of statics) if (s.isTallWall && !this.tweens.isTweening(s.obj)) s.obj.setAlpha(hidesMover(s, movers) ? WALL_FADE_ALPHA : 1)
    const slots = placeMovers(cache.ordered, movers)
    if (slots) {
      for (const s of slots) s.item.obj.setDepth(10 + s.after * 10 + 1 + (8 * s.rank) / Math.max(1, movers.length))
    } else {
      // 끼울 자리가 없음: 이 프레임만 전체 정렬. 가구 깊이가 바뀌었으니 다음 프레임에 정렬해 둔 가구 순서를 다시 매긴다
      depthOrder([...statics, ...movers]).forEach((it, i) => it.obj.setDepth(10 + i * 10))
      cache.isApplied = false
    }
    // 그림자는 그 직원 바로 밑 — 고정 깊이(바닥 위)면 러그(flat)에 가려진다. 직원은 뒤 가구보다 1 이상 위라 0.01을 빼도 가구 아래로 내려가지 않는다
    for (const a of this.actors.values()) a.shadow.setDepth(a.container.depth - SHADOW_BELOW)
    for (const p of this.pets.values()) p.shadow.setDepth(p.img.depth - SHADOW_BELOW)
  }

  // ── 상호작용 연출 (shared/iso/interactions) ───────────────────

  /** 스냅샷 변화 → 연출을 직원별 큐에 넣는다. 막힌 직원은 가장 가까운 쉬는 동료가 도우러 간다 */
  private feedEvents(prev: IxSnap, next: IxSnap) {
    const { events, memo } = detectEvents(prev, next, this.ixMemo, Date.now())
    this.ixMemo = memo
    const now = this.time.now
    for (const e of events) {
      if (e.kind === 'stuck') this.offerHelp(e.target)
      else this.offerIx({ ...e, at: now })
    }
  }

  /** 연출을 받는다. 상대가 다른 층이면 걸어가지 않고 이 층에 있는 쪽에 말풍선만 띄운다 */
  private offerIx(ix: Interaction) {
    const now = this.time.now
    const actor = this.actors.get(ix.actor)
    const target = ix.target ? this.actors.get(ix.target) : undefined
    if (actor && (!ix.target || target)) {
      this.director = offer(this.director, ix, now)
      return
    }
    // 이 층에 있는 쪽의 큐에 넣는다 (같은 쿨다운·큐 규칙). 꺼낼 때 startRun이 말풍선만 띄운다
    const here = actor ?? target
    if (here) this.director = offer(this.director, ix, now, here.staff.id)
  }

  /** 말풍선만 띄우는 연출 — 띄워 둔 동안은 다음 연출을 꺼내지 않아 말풍선이 겹치지 않는다 */
  private bubbleRun(a: Actor, ix: Interaction, b: { emote?: string; say?: string }) {
    if (!b.emote && !b.say) {
      this.director = finishIx(this.director, a.staff.id)
      return
    }
    const run: IxRun = { ix, steps: [{ do: 'act', anim: 'keep', ms: CHAT_SHOW_MS, ...b }], i: -1, until: 0, isBubble: true }
    this.ixRuns.set(a.staff.id, run)
    this.nextStep(a, run)
  }

  /** 도움 받을 직원이 아직 막혀 있다 (결재 대기·오류) */
  private isStuck(id?: string) {
    const s = (id && this.actors.get(id)?.staff) || useOffice.getState().staff.find((x) => x.id === id)
    return s?.status === 'waiting' || s?.status === 'error'
  }

  private bubbleOnly(a: Actor, b: { emote?: string; say?: string }) {
    if (!b.emote && !b.say) return
    if (b.emote) this.showEmote(a, b.emote)
    if (b.say) {
      a.chatText = b.say
      a.chatUntil = this.time.now + CHAT_SHOW_MS
    }
  }

  /** 막힌 직원(결재 대기·오류)에게 이 층의 가장 가까운 쉬는 동료를 보낸다 */
  private offerHelp(targetId: string) {
    const t = this.actors.get(targetId)
    if (!t || !t.container.visible) return
    const free = [...this.actors.values()].filter((x) => x !== t && this.isIdleHere(x) && !this.director.queue[x.staff.id])
    const helper = pickHelper(this.cellOf(t), free.map((x) => ({ id: x.staff.id, ...this.cellOf(x) })))
    if (helper) this.offerIx({ kind: 'help', actor: helper, target: targetId, at: this.time.now })
  }

  /** 쉬고 있고 연출·회의·퇴근·층 이동 중이 아닌 직원 */
  private isIdleHere(a: Actor) {
    const s = a.staff
    const leaving = (m?: Mode) => m === 'meeting' || m === 'home' || m === 'leave'
    return isRestingStatus(s) && !s.meetingId && !this.heldOf(s) && a.container.visible && !leaving(a.mode) && !leaving(a.goal?.mode) && !this.isInvolved(s.id)
  }

  private cellOf(a: Actor): Cell {
    return { gx: Math.floor(a.x), gy: Math.floor(a.y) }
  }

  /** 연출 중이다 (주인공이거나 하이파이브 상대) */
  private isInvolved(id: string) {
    if (this.ixRuns.has(id)) return true
    for (const r of this.ixRuns.values()) if (r.partner?.staff.id === id) return true
    return false
  }

  /** 연출을 시작할 수 있는 상태 (회의·퇴근·층 이동·꾸미기 중이 아님) */
  private canStartIx(a: Actor) {
    const busyMode = (m?: Mode) => m === 'meeting' || m === 'home' || m === 'leave'
    return a.container.visible && !busyMode(a.mode) && !busyMode(a.goal?.mode) && !a.staff.meetingId && !this.isInvolved(a.staff.id) && !useOffice.getState().isDecorating
  }

  /** 매 프레임: 진행 중인 연출의 단계를 넘기고, 쉬는 직원의 큐에서 다음 연출을 꺼낸다 */
  private runInteractions() {
    if (this.fixedFloor !== null) return
    const now = this.time.now
    for (const [id, run] of [...this.ixRuns]) {
      const a = this.actors.get(id)
      if (!a) {
        this.ixRuns.delete(id)
        this.director = finishIx(this.director, id)
        continue
      }
      const step = run.steps[run.i]
      // 도우러 가는 중에 막힌 직원이 일로 돌아갔으면 접고 돌아간다 (이미 돌아가는 길이면 그대로)
      if (run.ix.kind === 'help' && !run.isBubble && !run.ix.isPreview && !this.isStuck(run.ix.target) && !(step?.do === 'walk' && step.to === 'home')) {
        this.endRun(a)
        this.goBack(a)
        continue
      }
      const isStill = (x: Actor) => !x.goal && !x.path.length
      if (now >= run.until || (step?.do === 'walk' && isStill(a) && (!run.partner || isStill(run.partner)))) this.nextStep(a, run)
    }
    for (const id of Object.keys(this.director.queue)) {
      const a = this.actors.get(id)
      if (!a) {
        this.director = cancelIx(this.director, id)
        continue
      }
      if (!this.canStartIx(a)) continue
      const { d, ix } = startNext(this.director, id, now)
      this.director = d
      if (ix) this.startRun(a, ix)
    }
  }

  private startRun(a: Actor, given: Interaction) {
    let ix = given
    // 그새 막힌 직원이 일로 돌아갔으면 도우러 가지 않는다
    if (ix.kind === 'help' && !ix.isPreview && !this.isStuck(ix.target)) {
      this.director = finishIx(this.director, a.staff.id)
      return
    }
    // 이 층의 상대 쪽이 받은 연출(주인공이 다른 층): 말풍선만
    if (a.staff.id !== ix.actor) {
      const name = useOffice.getState().staff.find((s) => s.id === ix.actor)?.name ?? ''
      return this.bubbleRun(a, ix, fallbackOf(ix, 'target', name))
    }
    // 커피 심부름: 가끔 일하는 동료 자리에 컵을 놓아 준다
    if (ix.kind === 'coffee' && !ix.target && Math.random() < CUP_SHARE_RATE) {
      const mates = [...this.actors.values()].filter((x) => x !== a && x.mode === 'desk' && !x.goal && x.seat && x.container.visible)
      if (mates.length) ix = { ...ix, target: pick(mates).staff.id }
    }
    const target = ix.target ? this.actors.get(ix.target) : undefined
    const isPartnerFree = (x?: Actor) => x && this.canStartIx(x) && !isBusy(x.staff)
    if ((ix.target && !target) || (PARTNER_KINDS.has(ix.kind) && !isPartnerFree(target))) {
      // 상대가 없어졌거나(층 이동) 바쁘면 걸어가지 않고 말풍선만
      const name = target?.staff.name ?? useOffice.getState().staff.find((s) => s.id === ix.target)?.name ?? ''
      const fb = fallbackOf(ix, 'actor', name)
      if (target) this.bubbleOnly(target, fb)
      return this.bubbleRun(a, ix, fb)
    }
    const run: IxRun = { ix, steps: stepsOf(ix, { isSitting: a.isSitting }), i: -1, until: 0, partner: PARTNER_KINDS.has(ix.kind) ? target : undefined }
    this.ixRuns.set(a.staff.id, run)
    this.nextStep(a, run)
  }

  /** 다음 단계로. 단계가 끝나면 연출을 마친다 */
  private nextStep(a: Actor, run: IxRun): void {
    const now = this.time.now
    if (run.partner && run.steps[run.i]?.do === 'act') run.partner.act = null
    run.i++
    const step = run.steps[run.i]
    if (!step) return this.endRun(a)
    const target = run.ix.target ? this.actors.get(run.ix.target) : undefined
    if (step.do === 'act') {
      // 앉은 채 하는 연출(수다·박수 대신 🎉·돌아보기)은 방향을 바꾸지 않는다
      if (target && target !== a && !a.isSitting) a.facing = facingOf(target.x - a.x, target.y - a.y)
      a.act = step.anim === 'keep' ? null : { anim: step.anim, t: 0 }
      if (step.emote) this.showEmote(a, step.emote)
      if (step.say) {
        a.chatText = step.say
        a.chatUntil = now + step.ms
      }
      if (target && step.partnerEmote) this.showEmote(target, step.partnerEmote)
      const p = run.partner
      if (p && step.partnerAnim) {
        p.facing = facingOf(a.x - p.x, a.y - p.y)
        p.act = { anim: step.partnerAnim, t: 0 }
        // 하이파이브: 가로로 붙은 두 칸에서 서로 조금 다가서야 손이 맞닿는다
        if (step.anim === 'highFive' && Math.abs(p.y - a.y) < 0.01 && Math.abs(Math.abs(p.x - a.x) - 1) < 0.01) {
          const s = Math.sign(p.x - a.x) * HIGH_FIVE_NUDGE
          a.x += s
          p.x -= s
        }
      }
      run.until = now + step.ms
      return
    }
    a.act = step.carry ? { anim: step.carry === 'paper' ? 'carry' : 'cup', t: 0, carry: step.carry } : null
    run.until = now + IX_WALK_GIVE_UP_MS
    if (step.to === 'home') {
      // 일하는 중이면 자리로, 쉬는 중이면 다시 쉬러. 하이파이브 상대도 함께 돌아간다
      if (run.partner) {
        this.goBack(run.partner)
        run.partner = undefined
      }
      return this.goBack(a)
    }
    const goal = this.ixGoal(a, run, step.to, target)
    if (!goal) {
      // 커피 머신이 없으면 그 자리에서 마신다. 상대 옆에 갈 칸이 없으면 연출을 접고 돌아간다
      if (step.to === 'coffee') return this.nextStep(a, run)
      run.i = run.steps.length - 2
      return this.nextStep(a, run)
    }
    this.release(a)
    this.walkTo(a, { ...goal, mode: 'away', isSitting: false, face: goal.face })
  }

  /** 연출에서 걸어갈 칸 (상대 옆·의자 뒤·하이파이브 칸·커피 머신). 하이파이브는 상대도 옆 칸으로 보낸다 */
  private ixGoal(a: Actor, run: IxRun, to: Exclude<IxPlace, 'home'>, target?: Actor): (Cell & { face: Rot | null }) | null {
    if (!this.walk) return null
    const occupied = new Set<string>()
    for (const x of this.actors.values()) {
      if (x === a || x === run.partner) continue
      const at = x.goal ?? this.cellOf(x)
      occupied.add(`${at.gx},${at.gy}`)
    }
    const isFree = (c: Cell) => isInside(this.room, c.gx, c.gy) && !this.walk.blocked[cellKey(this.room, c.gx, c.gy)] && !occupied.has(`${c.gx},${c.gy}`)
    const from = this.cellOf(a)
    if (to === 'coffee') {
      const itemOf = (uid: string) => this.items.find((it) => it.uid === uid)?.itemId ?? ''
      const machines = this.spots.filter((s) => (s.emote === '☕' || COFFEE_ITEMS.has(itemOf(s.uid))) && (!s.takenBy || s.takenBy === a.staff.id) && !s.isSitting)
      machines.sort((p, q) => Math.abs(p.gx - from.gx) + Math.abs(p.gy - from.gy) - (Math.abs(q.gx - from.gx) + Math.abs(q.gy - from.gy)))
      const m = machines[0]
      return m ? { gx: m.gx, gy: m.gy, face: m.face } : null
    }
    if (!target) return null
    const tc = this.cellOf(target)
    if (to === 'meet') {
      const mid = { gx: Math.round((from.gx + tc.gx) / 2), gy: Math.round((from.gy + tc.gy) / 2) }
      const pair = meetPair(mid, isFree)
      if (!pair || !run.partner) return null
      const p = run.partner
      this.release(p)
      p.act = null
      this.walkTo(p, { ...pair[1], mode: 'away', isSitting: false, face: 1 })
      return { ...pair[0], face: 3 }
    }
    const atDesk = target.seat && target.mode === 'desk' && !target.goal && tc.gx === target.seat.gx && tc.gy === target.seat.gy
    const cell = to === 'behind' && atDesk && target.seat ? behindCell(target.seat, from, isFree) : besideCell(tc, from, isFree)
    return cell ? { ...cell, face: null } : null
  }

  /** 연출이 끝난 사람: 일하는 중이면 자리로, 쉬는 중이면 다음 쉬는 행동 */
  private goBack(a: Actor) {
    a.act = null
    if (isBusy(a.staff) || a.staff.meetingId) {
      if (a.staff.meetingId && this.meetingOf(a.staff.id)) this.goMeeting(a, true)
      else this.goDesk(a, true)
    } else this.plan(a, true)
  }

  private endRun(a: Actor) {
    const run = this.ixRuns.get(a.staff.id)
    this.ixRuns.delete(a.staff.id)
    this.director = finishIx(this.director, a.staff.id)
    a.act = null
    if (run?.partner) this.goBack(run.partner)
  }

  /** 새 일이 왔다(또는 사라졌다): 하던 연출·기다리던 연출을 버린다. 하이파이브 상대였으면 그 연출도 접는다. 연출 중이었으면 true */
  private cancelRun(a: Actor): boolean {
    const wasInvolved = this.isInvolved(a.staff.id)
    this.director = cancelIx(this.director, a.staff.id)
    const run = this.ixRuns.get(a.staff.id)
    this.ixRuns.delete(a.staff.id)
    a.act = null
    if (run?.partner) this.goBack(run.partner)
    for (const [id, r] of [...this.ixRuns]) {
      if (r.partner !== a) continue
      const owner = this.actors.get(id)
      r.partner = undefined
      if (owner) {
        this.endRun(owner)
        this.goBack(owner)
      }
    }
    return wasInvolved
  }

  /**
   * 몸동작 한 장 (PixelLab 그림일 때만). 자기 자리에 앉아 있으면 상태로 — 결재·확인 대기 손 들기 · 오류 머리 긁기 (직원마다 박자를 어긋나게 되풀이).
   * 서 있으면 시작한 동작(환호·커피·책·손 흔들기)
   */
  private bodyMotion(a: Actor, isTurned: boolean): PlFrame | undefined {
    if (!isPixelLabReady() || isTurned) return undefined
    if (a.isSitting) {
      const isOnSeat = a.mode === 'desk' && !!a.seat && Math.floor(a.x) === a.seat.gx && Math.floor(a.y) === a.seat.gy
      const m = isOnSeat ? deskMotionOf(a.staff.status, Boolean(a.awaitTask)) : null
      const f = m && motionFrameAt(m, this.time.now / 1000 + (a.staff.avatar % 7) * 0.37)
      return m && f !== null ? { anim: m, frame: f } : undefined
    }
    if (!a.motion || a.act) return undefined
    const f = motionFrameAt(a.motion.kind, a.motion.t)
    return f === null ? undefined : { anim: a.motion.kind, frame: f }
  }

  /** 마주친 쉬는 직원끼리 손 흔들기 — 둘 중 하나는 걷는 중, 앉았거나 다른 동작·연출 중이면 빼고, 한 번 흔들면 한동안 쉰다. 말풍선은 먼저 본 쪽에 한 번 */
  private greet(now: number) {
    if (!isPixelLabReady()) return
    const free = [...this.actors.values()].filter((a) => a.container.visible && isRestingStatus(a.staff) && !a.isSitting && !a.motion && !a.act && now >= a.greetAfter && !this.isInvolved(a.staff.id))
    for (let i = 0; i < free.length; i++)
      for (let j = i + 1; j < free.length; j++) {
        const [a, b] = [free[i], free[j]]
        if (a.motion || b.motion || (!a.path.length && !b.path.length) || !isGreetClose(a, b)) continue
        for (const [me, you] of [[a, b], [b, a]]) {
          me.motion = { kind: 'wave', t: 0 }
          me.greetAfter = now + GREET_COOLDOWN_MS
          me.facing = facingOf(you.x - me.x, you.y - me.y)
        }
        this.showEmote(a, '👋')
      }
  }

  /** 연출 자세 → 그림 자세 (iso/personArt FIGURE_ANIMS). 들고 걸으면 들기 걷기, 한 번만 하는 자세는 마지막 프레임에서 멈춘다 */
  private actPose(act: NonNullable<Actor['act']>, isWalking: boolean, walkFrame: number): PersonPose | null {
    if (isWalking) {
      if (!act.carry) return null
      return (act.carry === 'paper' ? FIGURE_ANIMS.carryWalk : FIGURE_ANIMS.cupWalk)[walkFrame]
    }
    switch (act.anim) {
      case 'keep':
      case 'turn':
        return null
      case 'stand':
      case 'carry':
      case 'cup':
      case 'peek':
        return act.anim
      default: {
        const frames: readonly PersonPose[] = FIGURE_ANIMS[act.anim]
        const n = Math.floor(act.t / (ACT_FRAME_S[act.anim] ?? 0.3))
        return frames[ACT_LOOPS.has(act.anim) ? n % frames.length : Math.min(n, frames.length - 1)]
      }
    }
  }

  /**
   * 개발용 미리보기: 상호작용 7종을 이 층 직원으로 바로 실행한다 (쿨다운 무시).
   * 팀장이 있으면 팀장이 주인공, 다른 한 명이 상대. 직원이 없으면 false
   */
  previewInteraction(kind: 'handoff' | 'review' | 'help' | 'celebrate' | 'chat' | 'coffee' | 'wave') {
    const list = [...this.actors.values()].filter((a) => a.container.visible && a.mode !== 'meeting' && a.goal?.mode !== 'meeting')
    if (!list.length) return false
    const { teams, tasks } = useOffice.getState()
    const lead = list.find((a) => teams.some((t) => t.leadId === a.staff.id)) ?? list[0]
    const other = list.find((a) => a !== lead)
    for (const a of list) this.cancelRun(a)
    this.director = { ...this.director, last: {} }
    const add = (k: InteractionKind, actor: Actor, target?: Actor, text?: string) => {
      const now = this.time.now
      this.director = offer(this.director, { kind: k, actor: actor.staff.id, ...(target ? { target: target.staff.id } : {}), ...(text ? { text } : {}), at: now, isPreview: true }, now)
    }
    if (kind === 'wave') add('wave', lead)
    else if (kind === 'chat') add('chat', other ?? lead, undefined, chatLine((other ?? lead).staff.id, tasks) ?? t('map.say.planning'))
    else if (kind === 'coffee') add('coffee', other ?? lead, other ? lead : undefined)
    else if (!other) return false
    else if (kind === 'handoff') {
      // 넘겨주기를 마친 뒤 보고 (실제로도 맡긴 일이 끝나야 보고한다)
      add('handoff', lead, other)
      this.time.delayedCall(9000, () => this.actors.has(other.staff.id) && this.actors.has(lead.staff.id) && add('report', other, lead))
    } else if (kind === 'review') {
      add('review', lead, other)
      add('approve', lead, other)
    } else if (kind === 'help') add('help', other, lead)
    else {
      add('highFive', lead, other)
      for (const a of list) add('clap', a)
    }
    return true
  }

  // ── 카메라 ────────────────────────────────────────────

  private fitZoom() {
    const cam = this.cameras.main
    return Math.min(cam.width / this.world.w, cam.height / this.world.h, MAX_ZOOM * window.devicePixelRatio)
  }

  /**
   * 사용자가 움직이기 전에는 늘 방 전체 보기 — 창 크기·모양이 달라도 같은 구도.
   * 사용자가 확대했으면 '전체 보기의 몇 배'를 지킨다 (창을 줄여도 방이 상대적으로 커지지 않게, 건물 밖과 같은 규칙)
   */
  private fitCamera() {
    const cam = this.cameras.main
    const fit = this.fitZoom()
    if (this.isUserCamera) {
      const c = cam.getWorldPoint(cam.width / 2, cam.height / 2)
      cam.setZoom(Math.min(fit * this.userZoomRel, ZOOM_MAX * window.devicePixelRatio))
      cam.centerOn(c.x, c.y)
      return this.clampCamera()
    }
    cam.setZoom(fit)
    cam.centerOn(this.world.w / 2, this.world.h / 2)
  }

  /** 전체 보기로 돌아가기. 지도를 열 때 officeStage가 setMapViewport 바로 뒤에 부르고, 지도의 "전체 보기" 버튼도 부른다 */
  fitView() {
    if (this.isCameraLocked) return
    this.isUserCamera = false
    this.userZoomRel = 1
    this.fitCamera()
  }

  zoomBy(factor: number, at?: { x: number; y: number }) {
    if (this.isCameraLocked) return
    const cam = this.cameras.main
    const next = Phaser.Math.Clamp(cam.zoom * factor, this.fitZoom() * ZOOM_MIN_OF_FIT, ZOOM_MAX * window.devicePixelRatio)
    const anchor = at ?? { x: cam.width / 2, y: cam.height / 2 }
    const before = cam.getWorldPoint(anchor.x, anchor.y)
    cam.setZoom(next)
    const after = cam.getWorldPoint(anchor.x, anchor.y)
    cam.scrollX += before.x - after.x
    cam.scrollY += before.y - after.y
    this.isUserCamera = true
    this.userZoomRel = next / this.fitZoom()
    this.clampCamera()
  }

  private panBy(dx: number, dy: number) {
    if (this.isCameraLocked) return
    const cam = this.cameras.main
    cam.scrollX += dx / cam.zoom
    cam.scrollY += dy / cam.zoom
    this.isUserCamera = true
    this.clampCamera()
  }

  /** 화면 가운데를 사무실 안에 둔다 */
  private clampCamera() {
    const cam = this.cameras.main
    const c = cam.getWorldPoint(cam.width / 2, cam.height / 2)
    const cx = Phaser.Math.Clamp(c.x, 0, this.world.w)
    const cy = Phaser.Math.Clamp(c.y, 0, this.world.h)
    if (cx !== c.x || cy !== c.y) cam.centerOn(cx, cy)
  }

  /** 트랙패드 핀치·⌘/Ctrl+휠 = 확대, 두 손가락 스크롤 = 이동, 빈 곳 드래그 = 이동. 터치는 두 손가락 벌리기 = 확대 */
  private setupCameraControls() {
    this.input.addPointer(1)
    this.input.on('wheel', (pointer: Phaser.Input.Pointer, _objs: unknown, dx: number, dy: number) => {
      const ev = pointer.event as WheelEvent
      if (ev.ctrlKey || ev.metaKey) this.zoomBy(Math.exp(-dy * WHEEL_ZOOM_SPEED), { x: pointer.x, y: pointer.y })
      else this.panBy(dx * window.devicePixelRatio, dy * window.devicePixelRatio)
    })
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer, objs: unknown[]) => {
      this.panFrom = this.isCanvasPress(pointer) && objs.length === 0 && !this.decor?.isCapturing ? { x: pointer.x, y: pointer.y } : null
    })
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      const [p1, p2] = [this.input.pointer1, this.input.pointer2]
      if (p1?.isDown && p2?.isDown) {
        const now: [{ x: number; y: number }, { x: number; y: number }] = [
          { x: p1.x, y: p1.y },
          { x: p2.x, y: p2.y },
        ]
        if (this.pinchFrom) {
          const { factor, center } = pinchStep(this.pinchFrom, now)
          this.zoomBy(factor, center)
          // 두 손가락으로 끌면 이동 (꾸미기 중 한 손가락은 가구를 끈다)
          const mid = (p: typeof now) => ({ x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2 })
          const [a, b] = [mid(this.pinchFrom), mid(now)]
          this.panBy(a.x - b.x, a.y - b.y)
        }
        this.pinchFrom = now
        this.panFrom = null
        return
      }
      this.pinchFrom = null
      if (!this.panFrom || !pointer.isDown || this.decor?.isCapturing) return
      this.panBy(this.panFrom.x - pointer.x, this.panFrom.y - pointer.y)
      this.panFrom = { x: pointer.x, y: pointer.y }
    })
    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      this.panFrom = null
      this.pinchFrom = null
      // 대기 표시를 눌렀다 뗐다 — 끌었으면(지도 이동) 열지 않는다. 누른 순간 고정한 직원의 판을 연다
      const press = this.askPress
      this.askPress = null
      const dpr = window.devicePixelRatio || 1
      if (!press || Math.hypot(pointer.x - press.x, pointer.y - press.y) > ASK_DRAG_PX * dpr || useOffice.getState().isDecorating) return
      const box = this.game.canvas.getBoundingClientRect()
      openOfficeAsk(press.staffId, box.left + press.x / dpr, box.top + press.y / dpr)
    })
  }

  // ── 미니 뷰 계약 (officeStage) — 예전 OfficeScene과 같은 이름·뜻 ──

  /** 지금 이 장면에 그려지는 층 */
  get currentFloor() {
    return this.floor
  }

  /** 다른 층 회의에 간 직원의 미니 뷰가 비출 곳: 회의실에 있는 사람들 가운데 (없으면 회의실 칸 가운데) */
  get meetingFocus() {
    const inRoom = [...this.actors.values()].filter((a) => a.mode === 'meeting')
    if (inRoom.length === 0) {
      // 빈 회의실: 바닥 가운데보다 반 칸 위 (칸막이·탁자가 보이게)
      const c = this.meetingCenter()
      const p = this.wpt(c.gx, c.gy)
      return { x: p.x, y: p.y - TILE_H / 2 }
    }
    // 선 사람 키가 52px — 가슴께(발밑 위 26px)를 가운데로 (미니 뷰 회의 화면은 일반보다 0.75배 멀리서 본다)
    const avg = (f: (a: Actor) => number) => inRoom.reduce((n, a) => n + f(a), 0) / inRoom.length
    return { x: avg((a) => a.container.x), y: avg((a) => a.container.y) - 26 }
  }

  /** 이 장면에 있는 직원의 미니 뷰 기준점 (발밑 — 방 안으로 당김, 퇴근이면 자기 자리). 없으면 null */
  actorTarget(staffId: string): Phaser.GameObjects.Container | null {
    return this.actors.get(staffId)?.focus ?? null
  }

  /** 미니 뷰에 그리지 않을 것 (마우스 정보창) */
  get miniIgnore(): Phaser.GameObjects.GameObject[] {
    return [this.tooltip]
  }

  /** 지도 영역: 캔버스 아래쪽에 미니 뷰 칸이 붙어 있어 메인 카메라는 지도 영역만 그린다 */
  setMapViewport(width: number, height: number, isVisible: boolean) {
    this.mapViewport = { w: Math.max(1, width), h: Math.max(1, height), isVisible }
    this.applyMapViewport()
    this.fitCamera()
  }

  private applyMapViewport() {
    const v = this.mapViewport
    if (!v) return
    const cam = this.cameras.main
    cam.setViewport(0, 0, v.w, v.h)
    cam.setVisible(v.isVisible && this.fixedFloor === null)
  }

  // ── 꾸미기 컨트롤러(iso/decor)가 쓰는 것 ──────────────────

  /** 세계 좌표의 칸 */
  cellAt(wx: number, wy: number) {
    return toGrid(this.o, wx, wy)
  }

  /** 칸 꼭짓점의 세계 좌표 */
  worldOf(gx: number, gy: number) {
    return this.wpt(gx, gy)
  }

  /** 품목 그림 텍스처와 기준점 (들고 있는 가구 그림) */
  itemArt(itemId: string, rot: Rot) {
    const key = this.itemTexture(itemId, rot)
    const m = this.artMeta.get(key)!
    return { key, ax: m.ax, ay: m.ay }
  }

  /** 들어 옮기는 가구는 제자리 그림을 숨긴다 (세트면 여럿, null이면 모두 보임) */
  setItemHidden(uids: string | string[] | null) {
    this.hiddenUids = new Set(uids === null ? [] : Array.isArray(uids) ? uids : [uids])
    for (const [id, parts] of this.parts) for (const p of parts) p.img.setVisible(!this.hiddenUids.has(id))
  }

  /** 이 층에 보이는 가구 (기본 자리 포함) */
  get floorItemsShown() {
    return this.items
  }

  /** 세계 좌표 아래 가구 그림 — 그림의 투명하지 않은 점을 눌렀을 때. 겹치면 앞(깊이가 큰) 것 */
  itemAtPoint(wx: number, wy: number): GridItem | null {
    let best: { item: GridItem; depth: number } | null = null
    for (const [id, parts] of this.parts) {
      if (this.hiddenUids.has(id)) continue
      for (const { img, item } of parts) {
        if (!img.visible || item.floor !== this.floor) continue
        const x = Math.floor(wx - (img.x - img.originX * img.width))
        const y = Math.floor(wy - (img.y - img.originY * img.height))
        if (x < 0 || y < 0 || x >= img.width || y >= img.height) continue
        if (this.textures.getPixelAlpha(x, y, img.texture.key) < 24) continue
        if (!best || img.depth > best.depth) best = { item, depth: img.depth }
      }
    }
    return best?.item ?? null
  }

  /** 자리 기억의 의자를 새 의자로 옮긴다 (기본 자리를 저장 가구로 바꿀 때 직원이 그 자리에 그대로 앉도록) */
  moveSeatMemory(fromUid: string, toUid: string) {
    this.seatMemory = new Map([...this.seatMemory].map(([id, m]) => [id, m.seat.startsWith(`${fromUid}#`) ? { ...m, seat: `${toUid}${m.seat.slice(fromUid.length)}` } : m]))
  }

  /** 놓인 가구를 몇 번 깜빡인다 (서랍의 "모두 놓음" 카드) */
  flashItem(uid: string) {
    const imgs = (this.parts.get(uid) ?? []).map((p) => p.img)
    if (!imgs.length) return
    this.tweens.killTweensOf(imgs)
    this.tweens.add({ targets: imgs, alpha: 0.25, duration: 180, yoyo: true, repeat: 2, onComplete: () => imgs.forEach((i) => i.setAlpha(1)) })
  }

  /** 의자가 모자라 깐 기본 자리 수 (의자 수 — 기본 자리는 책상·의자 한 벌) */
  get autoSeatCount() {
    return this.items.filter((it) => it.uid.startsWith('auto:') && specOf(it.itemId).kind === 'chair').length
  }

  /** 이 층 직원 수 (자리 모자람 확인) */
  get staffHere() {
    return this.actors.size
  }

  // ── 개발·캡처용 ───────────────────────────────────────

  /** 시험·캡처용 요약 */
  debugState() {
    const actors = [...this.actors.values()]
    return {
      level: this.level,
      floor: this.floor,
      room: this.room,
      items: this.items.length,
      autoSeats: this.items.filter((it) => isAutoSeat(it.uid)).length,
      staff: actors.length,
      seated: actors.filter((a) => a.isSitting).length,
      walking: actors.filter((a) => a.path.length > 0).length,
      zoom: this.cameras.main.zoom,
    }
  }
}
