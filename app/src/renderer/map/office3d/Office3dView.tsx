// 3D 사무실 화면 — 그림(scene3d) 위에 이름표·층 막대·기능 막대를 얹는다. 직원·업무는 앱의 실제 자료를 읽기만 하고,
// 답하기·결재·설정은 모두 앱의 기존 판과 화면이 맡는다
import { useEffect, useMemo, useRef, useState, type ReactNode, useLayoutEffect, type CSSProperties, type RefObject } from 'react'
import { create } from 'zustand'
import { createPortal } from 'react-dom'
import { AwardIcon, NewspaperIcon, ChevronLeftIcon, CoinsIcon, GiftIcon, HammerIcon, HeartIcon, LayersIcon, LockIcon, RotateCcwIcon, RotateCwIcon, UsersIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { FloatLayer } from '@/components/ui/layer'
import { Segmented } from '@/components/ui/segmented'
import { FirstHint } from '@/features/FirstHint'
import { NAV_GROUPS, useNavBadges } from '@/features/nav'
import { groupOfView } from '@/features/navGroups'
import { catchOfficeMoves, closeOfficeWindow, selectFromOffice, useIsWindowFull, useOfficeWindow } from '@/features/officeWindow'
import { staffStatusText } from '@/features/staffPanel/staffTone'
import { coinSigned } from '@/features/shop/coin'
import { useNow } from '@/features/status'
import { isReducedMotion } from '@/lib/reducedMotion'
import { keyName } from '@/lib/keyName'
import { cn } from '@/lib/utils'
import { useBackLayer } from '@/mobile/backStack'
import { IS_POCKET, IS_TOUCH } from '@/shell'
import { OfficeMenu } from '@/layout/OfficeMenu'
import { useOffice, useViewLevel, type View } from '@/store'
import { t, type TKey } from '@shared/i18n'
import { awaitingTasks } from '@shared/workWait'
import { canOpenOfficeAsk } from '@shared/officeAskUi'
import { buildFloors, roofFloorOf } from '@shared/officeLevel'
import { TASK_BONUS, todayKey } from '@shared/economy'
import { extra3d, fullDoc, LAND_EDGES, type Office3dDoc } from '@shared/office3d'
import { shownDoc, stepOf, workOf, type Work3d } from '@shared/office3dWorks'
import { eventsOf, giftsLeft, hasGot, isPartyDay, yearOf, type Event3d } from '@shared/office3dEvents'
import { bondsOf, friendsOf } from '@shared/office3dBonds'
import { isMeetingLive } from '@shared/types'
import { showToast } from '@/lib/toast'
import { useDecor } from '../iso/decor'
import { openOfficeAsk } from '../officeAskOpen'
import { OfficeAskPanel } from '../OfficeAskPanel'
import { EmptyStage, floorName, nextFloorUnlock, usePhase, ZoomButtons, type ZoomHandle } from '../OfficeMap'
import { OfficeSettingsButton } from '../OfficeSettings'
import { useOfficeSettingsOpen } from '../officeSettingsOpen'
import { OfficeStaffList, useOfficeStaff, useStaffFloors } from '../OfficeStaffList'
import { personLook } from './look3d'
import type { PropCounts } from './furniture'
import { openTalk, openWord, useLife, useLifeUi } from '@/features/life/lifeUi'
import { checkedBy, checkerOf, type Check3d, type CheckSay, type Person3d, type Say3d, type Script3d } from './people3d'
import { SHELF_MAX, type ShelfItem } from './furniture'
import { openResult, useResults, useResultsSync } from '@/features/results/useResults'
import { useSimpleOpened, useSimpleView } from '@/features/simpleView'
import { mainKind } from '@shared/resultsView'
import { checkStage } from '@shared/checks'
import { planGroups } from '@shared/planHandoff'
import { useAlbumShots } from './Album3d'
import { applyDoc, countStars, fameOf, roomKey, starsOf, WANTS } from './build3d'
import { SiteWindows3d } from './SiteWindows3d'
import { useWhatsNewStore } from '@/features/whatsNewStore'
import { openSiteWindow, projectOf, stageName, useFirstStart, useGoalPay, useSiteGrowth, useSites, useSiteWindow } from './sitesUi3d'
import { Star3d } from './Star3d'
import { unreadPapers } from '@shared/office3dPaper'
import { PaperWindow } from './Paper3d'
import { PrintWindow } from './Prints3d'
import { loadPapers, openPaper, usePaperPhoto, useSpotCounts } from './papers3d'
import { useAdviceSpot } from '@/features/adviceBand'
import { Biz3d, goGrant, type Fame, type WishRow } from './Biz3d'
import { modelRefOf, wantOf } from './catalog3d'
import { handleTool, holdThing, resetDecor3d, selectThing, takeGift, toolOf, turnHold, undo, useDecor3d } from './decor3d'
import { eraOf } from './company3d'
import { CROWD_MAX, type Guest3d } from './move3d'
import { PcPill } from '@/features/PcLine'
import { CompanyPill } from './CompanyPill'
import { heatOf, type HeatMode } from './heat3d'
import { HeatPanel, heatText, useMonthCosts } from './HeatPanel'
import { Dock3d } from './Dock3d'
import { DecorDrawer3d, noText, PickedMenu, Stars, tierName } from './DecorDrawer3d'
import type { Project3d } from './projects3d'
import { planOffice, type Plan3d, type Room3d } from './plan3d'
import { Office3dScene, type Best3dView, type Pick3d, type ToolEvent3d } from './scene3d'
import { useShownLevel, useWorksNow, WorkLeft } from './shown3d'
import { canClaim, goalCounts, GOALS_3D } from '@shared/office3dGoals'
import { seasonOf } from '@shared/office3dSeasons'
import type { Site3dInfo } from '@shared/office3dSites'
import { talkText } from '@shared/office3dTalk'
import { tastesOf } from '@shared/office3dTastes'
import { townOf } from '@shared/office3dTown'
import { townName } from './Goals3d'
import { actOf, isOffHours, roomFor } from './state3d'
import type { Visitor3d } from './visitors'
import { isWishMet } from './wish3d'
import { groundSites, type Site3d } from './works3d'

const CLOCK_MS = 60_000
/** 꾸미기를 마친 뒤 직원이 보러 가기까지와, 한 번에 반기는 가구 수 */
const WELCOME_MS = 900
const WELCOME_MAX = 3
/** 기능 칸이 열려 사무실 폭이 바뀐 뒤에 카메라 자리를 본다 */
const WINDOW_SETTLE_MS = 80
/** 소속 팀이 없는 직원의 옷 색 */
const NO_TEAM_COLOR = '#8fa3bf'
/** 이름표끼리 비우는 거리 (px) */
const TAG_GAP = 3

const words = () => ({
  today: t('v3office.d3.sign.today'),
  inbox: t('v3office.d3.sign.inbox'),
  memo: t('v3office.d3.sign.memo'),
  org: t('v3office.d3.sign.org'),
  cost: t('v3office.d3.sign.cost'),
  settings: t('v3office.d3.sign.settings'),
  month: (m: number) => t('v3office.d3.sign.month', { m }),
  poster: [t('v3office.d3.sign.poster1'), t('v3office.d3.sign.poster2')] as const,
})

const ROOM_NAMES: Partial<Record<Room3d['kind'], TKey>> = { lounge: 'v3office.d3.room.lounge', archive: 'v3office.d3.room.archive', cafe: 'v3office.d3.room.cafe', play: 'v3office.d3.room.play', gym: 'd3.room.gym', garden: 'd3.room.garden', lab: 'd3.room.lab', studio: 'd3.room.studio', nap: 'd3.room.nap', hall: 'd3.room.hall', sky: 'd3.room.sky', trophies: 'd3.room.trophies', free: 'd3.room.free', meet: 'v3office.d3.room.meet', boss: 'v3office.d3.room.boss', lobby: 'v3office.d3.room.lobby' }

/** 하고 있는 공사를 배치에 표시한다 */
function siteOf(doc: Office3dDoc, plan: Plan3d, now: number, nextPlan: (() => Plan3d) | null): { plan: Plan3d; site: Site3d } {
  const level = nextPlan && workOf(doc, 'level', now)
  const next = level ? nextPlan() : null
  const rooms: Site3d['rooms'] = []
  const floors = plan.floors.map((f) => ({
    ...f,
    rooms: f.rooms.map((r) => {
      const isNew = workOf(doc, `room:${r.id}`, now)
      const work = isNew ?? workOf(doc, `grade:${roomKey(f.floor, r)}`, now)
      if (!work) return r
      rooms.push({ floor: f.floor, id: r.id, r: r.r, step: stepOf(work, now), isGrade: !isNew })
      return { ...r, site: isNew ? ('new' as const) : ('grade' as const) }
    }),
  }))
  const lands: Site3d['lands'] = []
  let edge = plan.lot[0]
  LAND_EDGES.forEach((x, i) => {
    const work = workOf(doc, `land:${i + 1}`, now)
    if (!work) return
    lands.push({ r: [x, plan.lot[1], edge, plan.lot[3]], step: stepOf(work, now) })
    edge = x
  })
  const site: Site3d = { level: level && next && { next, step: stepOf(level, now) }, lands, rooms }
  if (!site.level && !lands.length && !rooms.length) return { plan, site }
  // 넓어질 자리까지 미리 땅을 고른다
  const [a, b, c, d] = plan.lot
  const lot = next ? ([Math.min(a, next.lot[0]), b, Math.max(c, next.lot[2]), d] as const) : plan.lot
  const out: Plan3d = { ...plan, lot, floors: rooms.length ? floors : plan.floors }
  return { plan: { ...out, sites: groundSites(plan, site) }, site }
}

/** 실제 회사 → 배치·직원 자리 */
function useOffice3dData() {
  const level = useShownLevel()
  const goal = useViewLevel()
  const worksNow = useWorksNow()
  const staff = useOfficeStaff()
  const teams = useOffice((s) => s.teams)
  const meetings = useOffice((s) => s.meetings)
  const workHours = useOffice((s) => s.settings.workHours)
  const viewFloor = useOffice((s) => s.viewFloor)
  const isInside = useOffice((s) => s.isInside)
  const { floors } = useStaffFloors()
  const now = useNow(CLOCK_MS)
  const saved = useOffice((s) => s.office3d)
  const real = useMemo(() => fullDoc(saved), [saved])
  // 공사가 끝나지 않은 땅과 방 단계는 아직 예전 모습
  const doc = useMemo(() => shownDoc(real, worksNow), [real, worksNow])
  const basePlan = useMemo(() => planOffice(level, floors), [level, floors])
  const { plan, hidden, site } = useMemo(() => {
    const now = applyDoc(basePlan, doc)
    const works = siteOf(real, now.plan, worksNow, goal > level ? () => applyDoc(planOffice(goal, buildFloors(goal, staff, teams, meetings.filter(isMeetingLive))), doc).plan : null)
    return { ...works, hidden: now.hidden }
  }, [basePlan, doc, real, worksNow, goal, level, staff, teams, meetings])
  // 막 끝난 이사 (앨범에 사진이 없으면 밖을 볼 때 장면을 보여 준다)
  const work = real.works?.level
  const from = work?.from && !workOf(real, 'level', worksNow) && work.from < level ? work.from : null
  const move = useMemo(() => {
    if (from === null) return null
    const before = planOffice(from, buildFloors(from, staff, teams, []))
    return eraOf(basePlan) > eraOf(before) ? { era: eraOf(basePlan), before } : null
    // 건물 모습은 레벨만으로 정해진다 (직원이 바뀔 때마다 새로 만들지 않는다)
  }, [from, level])
  // 옥상은 건물 밖에서 내려다본다
  const isRoof = viewFloor === roofFloorOf(level)
  const floor = isInside && !isRoof ? Math.min(viewFloor, plan.floors.length) : null
  const people = useMemo(() => {
    const f = floor === null ? undefined : plan.floors[floor - 1]
    if (!f) return []
    const live = meetings.filter(isMeetingLive)
    const off = isOffHours(workHours, new Date(now))
    const byId = new Map(staff.map((s) => [s.id, s]))
    const out: Person3d[] = []
    let resting = 0
    for (const home of f.rooms)
      home.staffIds.forEach((id, seat) => {
        const s = byId.get(id)
        if (!s) return
        const { act, mark } = actOf(s, live)
        if (off && (act === 'rest' || act === 'off')) return
        const room = roomFor(f, id, act, act === 'rest' ? resting++ : 0) ?? home
        out.push({ id, look: personLook(s.avatar), color: teams.find((x) => x.id === s.teamId)?.color ?? NO_TEAM_COLOR, act, mark, roomId: room.id, homeId: home.id, seat, tastes: tastesOf(id, doc.tastes) })
      })
    return out
  }, [floor, plan, staff, teams, meetings, workHours, now, doc.tastes])
  const today = new Date(now)
  return { level, goal, staff, teams, doc, real, move, site, plan, basePlan, hiddenCount: hidden.length, floor, isRoof, people, now, month: today.getMonth() + 1, day: today.getDate() }
}

export function Office3dView({ onFail }: { onFail: () => void }) {
  const isLoaded = useOffice((s) => s.isLoaded)
  const hasStaff = useOfficeStaff().length > 0
  if (!isLoaded) return null
  if (!hasStaff)
    return (
      <div className="@container/page h-full overflow-y-auto p-6">
        <EmptyStage onStart={() => openSiteWindow({ kind: 'start' })} />
        <SiteWindows3d />
      </div>
    )
  return (
    <>
      <Stage onFail={onFail} />
      <SiteWindows3d />
    </>
  )
}

function Stage({ onFail }: { onFail: () => void }) {
  const { level, goal, staff, teams, doc, real, move, site, plan, basePlan, hiddenCount, floor, isRoof, people, now, month, day } = useOffice3dData()
  const gear = useOffice((s) => s.shop.gear)
  const isDecorating = useOffice((s) => s.isDecorating)
  const hold = useDecor3d((s) => s.hold)
  const picked = useDecor3d((s) => s.selected)
  const [isBizOpen, setIsBizOpen] = useState(false)
  const tasks = useOffice((s) => s.tasks)
  const selectedId = useOffice((s) => s.selectedId)
  const badges = useNavBadges()
  const phase = usePhase()
  const [isListOpen, setIsListOpen] = useState(false)
  const [heatMode, setHeatMode] = useState<HeatMode | null>(null)
  const pageRef = useRef<HTMLDivElement>(null)
  const isNarrow = useIsNarrow(pageRef)
  const stageRef = useRef<HTMLDivElement>(null)
  const tagsRef = useRef<HTMLDivElement>(null)
  const footRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<Office3dScene | null>(null)
  const zoomRef = useRef<ZoomHandle | null>(null)
  const isSettingsOpen = useOfficeSettingsOpen((s) => s.open !== null)
  const isInsideWanted = useOffice((s) => s.isInside)
  useBackLayer(isInsideWanted, () => useOffice.getState().setInside(false), 'page')
  useBackLayer(isDecorating, stepBack, 'page')
  useBackLayer(isListOpen || isBizOpen || heatMode !== null, () => {
    setHeatMode(null)
    setIsListOpen(false)
    setIsBizOpen(false)
  })

  const awaiting = useMemo(() => new Set(awaitingTasks(tasks).map((x) => x.assigneeId)), [tasks])
  const canAsk = (id: string) => {
    const s = staff.find((x) => x.id === id)
    return s !== undefined && canOpenOfficeAsk(s, awaiting.has(id))
  }
  const doing = staff.filter((s) => s.status === 'working').length
  const doneToday = staff.reduce((n, s) => n + (s.todayDone || 0), 0)
  const mine = badges.today ?? 0
  const inbox = badges.inbox ?? 0
  const shelf = useShelf()
  const counts = useMemo(
    () => ({
      inbox,
      memo: 3,
      date: [month, day] as const,
      board: [
        [t('v3office.d3.sign.mine'), mine, '#fdebd0', '#8a4b00'],
        [t('v3office.d3.sign.doing'), doing, '#dfebfc', '#0a55b5'],
        [t('v3office.d3.sign.done'), doneToday, '#ddf1e2', '#1b6a32'],
      ] satisfies PropCounts['board'],
      shelf,
    }),
    [inbox, mine, doing, doneToday, month, day, shelf],
  )

  const fame = useMemo(() => fameOf(plan, real, wantOf), [plan, real])
  const { tier } = fame
  const date = todayKey(new Date(now))
  const season = seasonOf(date)
  const isParty = useMemo(() => isPartyDay(tasks, doneToday, new Date(now)), [tasks, doneToday, now])
  // 간단히 보기: 직원과 일만 — 손님 선물·행사·소원·별은 그리지 않는다 (기록은 그대로)
  const isSimple = useSimpleView()
  useSimpleOpened()
  const gifts = isSimple ? 0 : giftsLeft(doc, tier, date)
  // 이미 받은 택배·견학단은 돌아가고, 잔칫상은 그날 내내 둔다
  const eventKey = isSimple ? '' : eventsOf({ day: date, tier, founded: doc.founded, isParty }).filter((e) => e === 'party' || e === 'year' || e === 'season' || !hasGot(doc, e, date)).join()
  const events = useMemo(() => (eventKey ? (eventKey.split(',') as Event3d[]) : []), [eventKey])
  const openEvents = events.filter((e) => !hasGot(doc, e, date))
  const takeFrom = async (id: string) => {
    sceneRef.current?.thankGuest(id)
    if (!(await takeGift('gift'))) sceneRef.current?.thankGuest(null)
  }
  const takeEvent = async (event: Event3d) => {
    if (hasGot(doc, event, date)) return
    if ((await takeGift(event)) && (event === 'party' || event === 'year')) sceneRef.current?.celebrate()
  }
  const star = doc.best && staff.find((s) => s.id === doc.best?.staffId)
  const starColor = star && (teams.find((x) => x.id === star.teamId)?.color ?? NO_TEAM_COLOR)
  const starCount = doc.best?.n
  const best = useMemo((): Best3dView | null => (star && starColor && starCount ? { title: t('d3.biz.best'), name: star.name, count: t('d3.biz.bestCount', { n: starCount }), look: personLook(star.avatar), color: starColor } : null), [star?.name, star?.avatar, starColor, starCount])

  const meetings = useOffice((s) => s.meetings)
  const bonds = useMemo(() => bondsOf(staff.map((s) => s.id), tasks, meetings), [staff, tasks, meetings])
  const friends = useMemo(() => friendsOf(bonds), [bonds])
  const wishes = useMemo(() => (isSimple ? [] : (real.wishes?.open ?? [])).flatMap((w): WishRow[] => {
    const s = staff.find((x) => x.id === w.id)
    return s ? [{ ...w, name: s.name, isMet: isWishMet(w, plan, real, gear) }] : []
  }), [real, staff, plan, gear, isSimple])
  const takeWish = async (id: string) => {
    if (await takeGift(`wish:${id}`)) sceneRef.current?.rejoice(id)
  }
  const town = useMemo(() => townOf({ level: plan.level, tier, land: real.land }), [plan.level, tier, real.land])
  const goals = useMemo(() => goalCounts(real, { pals: bonds.length, town: town.stage }), [real, bonds, town])
  const canClaimGoal = GOALS_3D.some((g) => canClaim(real, g, goals))
  const takeGoal = async (id: string) => {
    if (await takeGift(`goal:${id}`)) sceneRef.current?.celebrate()
  }
  const [isStarOpen, setIsStarOpen] = useState(false)
  const newestPaper = unreadPapers(real.news)[0]
  const unread = isSimple ? undefined : newestPaper
  useEffect(() => void loadPapers(), [newestPaper, real.news?.written])
  const countSpot = useSpotCounts()
  const openBiz = () => {
    setIsBizOpen(true)
    setIsListOpen(false)
  }

  const sites = useSites(real)
  const viewOf = (x: Site3dInfo, stage: number) => projectOf(x, stage, staff, (s) => teams.find((y) => y.id === s.teamId)?.color ?? NO_TEAM_COLOR)
  const seen = real.sites?.seen
  const projectsKey = JSON.stringify(sites.shown.map((x) => viewOf(x, seen ? Math.min(x.stage, seen[x.id] ?? 0) : x.stage)))
  const projects = useMemo(() => JSON.parse(projectsKey) as Project3d[], [projectsKey])
  const crowdKey = JSON.stringify(staff.slice(0, CROWD_MAX).map((s): Guest3d => ({ ...personLook(s.avatar), top: teams.find((x) => x.id === s.teamId)?.color ?? NO_TEAM_COLOR })))
  const crowd = useMemo(() => JSON.parse(crowdKey) as Guest3d[], [crowdKey])

  const { costs, isFailed: isCostFailed } = useMonthCosts(heatMode === 'cost')
  const heat = useMemo(() => heatMode && heatOf(heatMode, plan.floors, { staff, awaiting, costs }), [heatMode, plan, staff, awaiting, costs])
  const spotRoom = useSpotRoom(plan, sceneRef)
  const costNonce = useAdviceSpot((s) => (s.isCost ? s.nonce : 0))
  useEffect(() => {
    if (!costNonce) return
    setHeatMode('cost')
    useOffice.getState().setInside(true)
  }, [costNonce])
  const heatRooms = !isDecorating && floor !== null && heat ? (heat.floors.find((f) => f.floor === floor)?.rooms ?? []) : null
  const toggleHeat = () => {
    setHeatMode((v) => (v && floor !== null ? null : (v ?? 'busy')))
    if (floor !== null) return
    const st = useOffice.getState()
    st.setViewFloor(1)
    st.setInside(true)
  }

  const handlePick = (pick: Pick3d, x: number, y: number) => {
    if (pick.kind === 'building') {
      const st = useOffice.getState()
      st.setViewFloor(1)
      st.setInside(true)
    } else if (pick.kind === 'paper') void openPaper()
    else if (pick.kind === 'best') setIsStarOpen(!!doc.best && !isSimple)
    else if (pick.kind === 'project') openSiteWindow({ kind: 'site', id: pick.id })
    else if (pick.kind === 'guest') void takeFrom(pick.id)
    else if (pick.kind === 'event') void takeEvent(pick.event)
    else if (pick.kind === 'prop') useOffice.getState().setView(pick.view)
    else if (pick.kind === 'result') openResult(pick.id)
    else if (checkedBy(pick.id)) selectFromOffice(checkedBy(pick.id)!)
    else if (canAsk(pick.id)) openOfficeAsk(pick.id, x, y)
    else selectFromOffice(pick.id)
  }
  const pickRef = useRef(handlePick)
  pickRef.current = handlePick
  const toolRef = useRef<(e: ToolEvent3d) => void>(() => {})
  toolRef.current = (e) => handleTool(e, plan)
  const failRef = useRef(onFail)
  failRef.current = onFail

  useEffect(() => {
    const host = stageRef.current
    if (!host) return
    let scene: Office3dScene
    try {
      scene = new Office3dScene(host, {
        words: words(),
        // 켜 둔 동안 시스템 설정을 바꿔도 따라간다
        get isCalm() {
          return isReducedMotion()
        },
        isTouch: IS_TOUCH,
        isLight: IS_TOUCH || IS_POCKET,
        foot: footRef.current,
        onPick: (pick, x, y) => pickRef.current(pick, x, y),
        onTool: (e) => toolRef.current(e),
        onVisitors: (visitors) => useTalk.setState({ visitors }),
        onPlay: (model) => countSpot(model),
        onSay: (says) => useTalk.setState({ says }),
        onTold: (id) => void window.office.talkTold(id).catch(() => {}),
        onFrame: () => tagsRef.current && placeTags(scene, tagsRef.current),
        onLost: () => failRef.current(),
      })
    } catch {
      failRef.current()
      return
    }
    sceneRef.current = scene
    zoomRef.current = { zoom: (f) => scene.zoomBy(f), fit: () => scene.fit() }
    // 개발 화면과 소개 사진용 미리보기 빌드에서만
    if (import.meta.env.DEV || import.meta.env.MODE === 'preview') (window as { office3d?: Office3dScene }).office3d = scene
    return () => {
      sceneRef.current = null
      zoomRef.current = null
      scene.dispose()
    }
  }, [])
  // 직원을 먼저 알려야 새 층이 처음부터 제자리에 앉은 모습으로 열린다
  useEffect(() => sceneRef.current?.setStaff(people), [people])
  // 데모데이 발표장도 사무실을 다 가린다
  const isStageOpen = useOffice((s) => s.demoStageId !== null)
  const isCovered = useIsWindowFull() || isStageOpen
  useEffect(() => sceneRef.current?.setCovered(isCovered), [isCovered])
  const isSecretaryBusy = useOffice((s) => s.secretary?.isBusy ?? false)
  useEffect(() => sceneRef.current?.setSecretaryBusy(isSecretaryBusy), [isSecretaryBusy])
  useEffect(() => sceneRef.current?.setWorld({ plan, floor, doc, colorOf: (id) => teams.find((x) => x.id === id)?.color, gearOf: (id) => gear[id], counts, best, site, town: town.stage, projects, crowd }), [plan, floor, doc, teams, gear, counts, best, site, town.stage, projects, crowd])
  // 2.1 안내의 첫 장면: 밖에서 새 건물의 천을 걷는다
  const isIntro = useWhatsNewStore((x) => x.isOpen && x.isIntro)
  useEffect(() => {
    if (isIntro && floor === null) void sceneRef.current?.unveil()
  }, [isIntro, floor])
  useEffect(() => sceneRef.current?.setPaper(!!unread), [!!unread])
  useEffect(() => sceneRef.current?.setPhase(phase), [phase])
  // 실제 확인 과정만 보인다 — 값이 같으면 다시 알리지 않는다
  const checkKey = JSON.stringify(staff.flatMap((s): Check3d[] => {
    const stage = checkStage(s.checks)
    return stage ? [{ id: s.id, stage }] : []
  }))
  useEffect(() => sceneRef.current?.setChecks(JSON.parse(checkKey) as Check3d[]), [checkKey])
  useHandOvers(sceneRef)

  useEffect(() => sceneRef.current?.setDay(gifts, events, season), [gifts, events, season])
  const policy = real.policy ?? 'free'
  useEffect(() => sceneRef.current?.setPolicy(policy), [policy])
  useFirstStart()
  const isSiteOpen = useSiteWindow((s) => s.open !== null)
  useSiteGrowth(sceneRef, real, sites, viewOf, floor === null || floor === 1, !isDecorating && !isSiteOpen)
  // 보고 있는 동안 동네가 자라면 알린다
  const townSeen = useRef(town.stage)
  useEffect(() => {
    if (town.stage > townSeen.current && !isSimple) {
      showToast({ kind: 'ok', title: t('d3.town.up', { name: townName(town.stage) }) })
      sceneRef.current?.celebrate()
    }
    townSeen.current = town.stage
  }, [town.stage, isSimple])
  useEffect(() => sceneRef.current?.setFriends(friends), [friends])
  useStaffLife(sceneRef, floor !== null && !isDecorating)
  const paintRooms = heatRooms ?? (spotRoom && spotRoom.floor === floor && !isDecorating ? spotRoom.rooms : null)
  useEffect(() => sceneRef.current?.setHeat(paintRooms), [paintRooms])
  useAlbumShots(sceneRef, { plan, doc, tier, town: town.stage, floor, events, day: date, isPaused: isDecorating || heatRooms !== null, move })
  const builtId = doc.rooms.findLast((r) => r.floor === floor)?.id ?? null
  usePaperPhoto(sceneRef, builtId && (floor === null ? [] : (plan.floors[floor - 1]?.rooms ?? [])).some((r) => r.id === builtId) ? builtId : null, isDecorating || heatRooms !== null || isSimple)
  useEffect(() => sceneRef.current?.setTool(isDecorating ? toolOf(hold) : null), [isDecorating, hold])
  useEffect(() => sceneRef.current?.setSelected(isDecorating ? picked : null), [isDecorating, picked])

  useWelcome(sceneRef, doc, isDecorating, !isSimple)

  // 상점 '놓기'로 왔으면 그 물건을 들고 시작한다
  const pendingTake = useDecor((s) => s.pendingTake)
  useEffect(() => {
    if (!isDecorating) return resetDecor3d()
    if (!pendingTake) return
    closeOfficeWindow()
    useDecor.setState({ pendingTake: null })
    if (!modelRefOf(pendingTake)) return
    useDecor3d.setState({ tab: extra3d(pendingTake)?.isYard ? 'out' : 'in' })
    holdThing({ kind: 'item', itemId: pendingTake, rot: 0 })
  }, [isDecorating, pendingTake])
  // 사무실을 떠나면 꾸미기도 끝난다
  useEffect(() => () => useOffice.getState().setDecorating(false), [])
  useEffect(() => {
    if (!isDecorating) return
    const handleKey = (e: KeyboardEvent) => {
      const isTyping = e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]') !== null
      // 기능 창이 떠 있으면 단축키는 그 창의 것이다
      if (e.defaultPrevented || isTyping || useOfficeWindow.getState().view) return
      const key = keyName(e)
      if (key === 'Escape') {
        stepBack()
      } else if (key === 'z' && (e.metaKey || e.ctrlKey) && !e.shiftKey) {
        e.preventDefault()
        undo()
      } else if (key === 'r' && !e.metaKey && !e.ctrlKey) {
        const { selected } = useDecor3d.getState()
        if (useDecor3d.getState().hold) turnHold()
        else if (selected) sceneRef.current?.turnInPlace(selected)
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [isDecorating])

  // 다른 화면으로 가는 이동은 창으로 받는다. 사무실 설정을 열면 창을 비켜 준다
  useEffect(() => catchOfficeMoves(), [])
  useEffect(() => {
    if (isSettingsOpen) closeOfficeWindow()
  }, [isSettingsOpen])
  // 칸이 열려 사무실이 좁아지면, 그 기능의 물건이 남은 자리 밖으로 나갔을 때만 카메라가 따라간다
  const windowView = useOfficeWindow((s) => s.view)
  useEffect(() => {
    if (!windowView) return
    // 묶음의 다른 탭(지식·보드 등)을 열어도 물건은 하나다
    const views = groupOfView(NAV_GROUPS, windowView)?.tabs.map((x) => x.view) ?? [windowView]
    const timer = setTimeout(() => sceneRef.current?.keepProp(views), WINDOW_SETTLE_MS)
    return () => clearTimeout(timer)
  }, [windowView])

  // 고른 직원이 다른 층에 있으면 그 층으로, 같은 층이면 그 직원 쪽으로
  const { floorOf } = useStaffFloors()
  const homeFloor = selectedId ? floorOf.get(selectedId) : undefined
  useEffect(() => {
    if (homeFloor !== undefined) useOffice.getState().setViewFloor(homeFloor)
  }, [selectedId, homeFloor])
  useEffect(() => {
    if (selectedId && floor === homeFloor) sceneRef.current?.focusStaff(selectedId)
  }, [selectedId, floor, homeFloor])

  useWorkDone(real, eraOf(plan))
  useGoalPay(real)
  const coins = useCoinPops(staff)
  const rooms = floor === null ? [] : (plan.floors[floor - 1]?.rooms ?? [])
  const nameOfRoom = (r: Room3d) => doc.names?.[roomKey(floor ?? 1, r)] ?? roomName(r, teams)
  const meetRoom = rooms.find((r) => r.kind === 'meet')
  return (
    <div ref={pageRef} {...(isNarrow && { 'data-layout': 'phone', 'data-slim': '', 'data-pane': '', style: narrowVars(isDecorating) })} className="@container/page relative h-full" data-tour="hud" data-office3d>
      <div ref={stageRef} aria-label={t(floor === null ? 'v3office.exteriorLabel' : 'v3office.mapLabel')} className="relative isolate size-full overflow-hidden bg-(--surface-2)">
        {/* 떠 있는 아래 탭이 가리는 만큼: 카메라와 이름표가 이 자리를 피한다 */}
        <div ref={footRef} data-hud aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-0 phone:h-(--phone-foot)" />
        <div data-hud aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-(--hud-top,0px)" />
        <div ref={tagsRef} data-tag-layer className="pointer-events-none absolute inset-0 overflow-hidden">
          {/* 회의실은 화면(물건) 이름표가 방 이름을 겸한다 */}
          {rooms.filter((r) => r.kind !== 'meet').map((r) => (
            <span key={r.id} data-tag={`room:${r.id}`} data-rank={heatRooms ? 0 : r.site ? 12 : r.kind === 'work' ? 40 : 60} className={cn(TAG, GLASS_TAG, 'text-muted-foreground', r.site && 'max-w-64')}>
              <TagText>{nameOfRoom(r)}</TagText>
              <HeatValue mode={heatMode} rooms={heatRooms} id={r.id} />
              {floor !== null && !isSimple && <Stars n={countStars(starsOf(floor, r, doc, wantOf))} />}
              {floor !== null && r.site && <RoomWork doc={real} id={r.site === 'new' ? `room:${r.id}` : `grade:${roomKey(floor, r)}`} />}
              {floor !== null && doc.grades[roomKey(floor, r)] && <span className="text-(--wait)">{t('d3.grade', { n: doc.grades[roomKey(floor, r)] })}</span>}
            </span>
          ))}
          {(floor === null || floor === 1) && site.lands.map((l, i) => (
            <SiteTag key={l.r[0]} doc={real} work={`land:${doc.land + i + 1}`} tag={`land:${i}`} label={t('d3.work.land')} />
          ))}
          {floor === null && site.level && <SiteTag doc={real} work="level" tag="level:" label={t('d3.work.level', { level: goal })} />}
          {floor !== null && !isDecorating && !heatRooms && <PropTags onOpen={(view) => useOffice.getState().setView(view)} badges={badges} floor={floor} meetName={meetRoom && nameOfRoom(meetRoom)} />}
          {isDecorating && <PickedMenu plan={plan} floor={floor} nameOfRoom={nameOfRoom} sceneRef={sceneRef} />}
          {isDecorating && <GhostNote />}
          {!isDecorating && <GuestTags rooms={rooms} doc={doc} onTake={takeFrom} />}
          {!isDecorating && openEvents.map((e) => (
            <Button key={e} variant="ghost" size="sm" data-tag={`event:${e}`} data-rank={4} title={t('d3.event.open', { name: eventName(e, doc, date) })} onClick={() => void takeEvent(e)} className={cn(TAG, GLASS_TAG, 'text-primary pointer-events-auto max-w-64 cursor-pointer')}>
              <GiftIcon aria-hidden className="size-3.5" /> <TagText>{eventName(e, doc, date)}</TagText>
            </Button>
          ))}
          {!isDecorating && !heatRooms && wishes.filter((w) => people.some((p) => p.id === w.id)).map((w) =>
            w.isMet ? (
              <Button key={w.id} variant="ghost" size="sm" data-tag={`wish:${w.id}`} data-rank={4} title={t('d3.wish.met.open', { name: w.name })} aria-label={t('d3.wish.met.open', { name: w.name })} onClick={() => void takeWish(w.id)} className={cn(TAG, GLASS_TAG, 'text-primary pointer-events-auto max-w-64 cursor-pointer')}>
                <HeartIcon aria-hidden className="size-3.5 fill-current" /> {t('d3.wish.met')}
              </Button>
            ) : (
              <Button key={w.id} variant="ghost" size="sm" data-tag={`wish:${w.id}`} data-rank={36} title={`${w.name} · ${t(`d3.wish.${w.kind}`)}`} aria-label={`${w.name} · ${t(`d3.wish.${w.kind}`)}`} onClick={openBiz} className={cn(TAG, SAY_TAG, 'pointer-events-auto cursor-pointer px-1.5')}>
                <HeartIcon aria-hidden className="size-3.5 text-(--err)" />
              </Button>
            ),
          )}
          {!isDecorating && !heatRooms && floor === 1 && unread && (
            <Button variant="ghost" size="sm" data-tag="paper:" data-rank={3} onClick={() => void openPaper(unread)} className={cn(TAG, GLASS_TAG, 'text-primary pointer-events-auto cursor-pointer font-semibold')}>
              <NewspaperIcon aria-hidden className="size-3.5" /> {t(unread.startsWith('x:') ? 'd3.paper.extra' : 'd3.paper.new')}
            </Button>
          )}
          {!isDecorating && !isSimple && floor === 1 && best && doc.best && (
            <Button variant="ghost" size="sm" data-tag="best:" data-rank={45} onClick={() => setIsStarOpen(true)} className={cn(TAG, GLASS_TAG, 'pointer-events-auto cursor-pointer')}>
              <AwardIcon aria-hidden className="size-3.5 text-(--wait)" /> {t('d3.biz.best')}
            </Button>
          )}
          {!isDecorating && !heatRooms && (floor === null || floor === 1) && sites.shown.map((x) => (
            <Button key={x.id} variant="ghost" size="sm" data-tag={`project:${x.id}`} data-rank={floor === null ? 8 : 25} title={stageName(x.kind, x.stage)} onClick={() => openSiteWindow({ kind: 'site', id: x.id })} className={cn(TAG, GLASS_TAG, 'pointer-events-auto max-w-48 cursor-pointer')}>
              <TagText>{real.sites?.isNameHidden ? t('d3.site.hidden') : x.name}</TagText>
              {x.steps && <span className="text-muted-foreground shrink-0 tabular-nums">{x.steps.done}/{x.steps.total}</span>}
            </Button>
          ))}
          {coins.map((c) => (
            <span key={c.key} data-tag={`coin:${c.id}`} data-rank={-1} className={cn(TAG, 'bg-(--wait) text-white shadow-lg dark:text-black')}>
              <CoinsIcon aria-hidden className="size-3.5" /> {coinSigned(TASK_BONUS)}
            </span>
          ))}
          {!isDecorating && !heatRooms && <SayTags people={people} staff={staff} />}
          {!isDecorating && people.map((p) => {
            const s = staff.find((x) => x.id === p.id)
            if (!s) return null
            const isSelected = p.id === selectedId
            const isAsking = canAsk(p.id)
            // 색 지도를 볼 때는 방 숫자가 보이게 급한 직원만 남긴다
            if (heatRooms && !isSelected && !isAsking && p.mark !== 'stop') return null
            const pal = selectedId ? friends.get(selectedId)?.get(p.id) : undefined
            const rank = isSelected ? 0 : isAsking ? 1 : p.mark === 'stop' ? 2 : p.act === 'rest' || p.act === 'off' ? 50 : 30
            const label = isAsking ? t('v3office.d3.ask', { name: s.name }) : [s.name, staffStatusText(s), ...(pal ? [t('d3.bond.of', { name: staff.find((x) => x.id === selectedId)?.name ?? '', level: t(`d3.bond.${pal}`) })] : [])].join(' · ')
            return (
              <Button
                key={p.id}
                variant="ghost"
                size="sm"
                data-tag={`staff:${p.id}`}
                data-tour="office-staff"
                data-rank={rank}
                aria-label={label}
                title={label}
                onClick={(e) => handlePick({ kind: 'staff', id: p.id }, e.clientX, e.clientY)}
                className={cn(TAG, 'pointer-events-auto cursor-pointer', isAsking ? ASK_TAG : p.mark === 'stop' ? STOP_TAG : GLASS_TAG, isSelected && 'ring-primary ring-2')}
              >
                {isAsking ? <b aria-hidden>?</b> : p.mark === 'stop' ? <b aria-hidden>!</b> : <i aria-hidden className={cn('size-1.5 rounded-full', p.act === 'work' || p.act === 'meet' ? 'bg-primary' : 'bg-(--text-3)')} />}
                <TagText>{s.name}</TagText>
                {pal && <HeartIcon aria-hidden className={cn('size-3 shrink-0 text-(--err)', pal === 2 && 'fill-current')} />}
              </Button>
            )
          })}
        </div>
        <TopBar isSimple={isSimple} level={level} work={site.level ? (real.works?.level ?? null) : null} goal={goal} nextFloors={site.level?.next.floors.length ?? 0} isRoof={isRoof} fame={fame} hasGoal={canClaimGoal} isBizOpen={isBizOpen} isListOpen={isListOpen}
          onToggleBiz={() => {
            setIsBizOpen((v) => !v)
            setIsListOpen(false)
          }}
          onToggleList={() => {
            setIsListOpen((v) => !v)
            setIsBizOpen(false)
          }} onTurn={(dir) => sceneRef.current?.turn(dir)} />
        {isListOpen && !isDecorating && (
          <div data-hud className="absolute top-[calc(64px+var(--hud-top,0px))] right-3 bottom-[204px] z-10 flex w-[290px] flex-col justify-start phone:inset-x-2 phone:ml-auto phone:max-w-md phone:top-auto phone:bottom-[max(8px,var(--phone-foot,0px))] phone:z-20 phone:max-h-[calc(80%-var(--phone-foot,0px))] phone:w-auto short:right-20 short:bottom-2 short:max-h-[96%]">
            <OfficeStaffList className="max-h-full shadow-(--shadow-dialog)" />
          </div>
        )}
        {isBizOpen && !isDecorating && !isSimple && (
          <div className="absolute top-[calc(64px+var(--hud-top,0px))] right-3 bottom-[204px] z-10 flex flex-col justify-start phone:inset-x-2 phone:ml-auto phone:max-w-md phone:top-auto phone:bottom-[max(8px,var(--phone-foot,0px))] phone:z-20 phone:max-h-[calc(80%-var(--phone-foot,0px))] short:right-20 short:bottom-2 short:max-h-[96%]">
            <Biz3d fame={fame} gifts={gifts} events={events.map((e) => ({ kind: e, name: eventName(e, doc, date), isOpen: openEvents.includes(e) }))} onTake={(e) => void takeEvent(e)} best={best} onBest={() => setIsStarOpen(true)} wishes={wishes} onWish={(id) => void takeWish(id)} bonds={bonds} doc={real} counts={goals} town={town} onGoal={(id) => void takeGoal(id)} sceneRef={sceneRef} staff={staff} teams={teams} onClose={() => setIsBizOpen(false)} />
          </div>
        )}
        {isDecorating && <PrintWindow plan={plan} tier={tier} sceneRef={sceneRef} />}
        <PaperWindow openWishes={wishes} onWish={goGrant} />
        {isStarOpen && doc.best && (
          <Star3d
            best={doc.best}
            runners={doc.runners ?? []}
            staff={staff}
            tasks={tasks}
            bonds={bonds}
            onClap={() => doc.best && sceneRef.current?.rejoice(doc.best.staffId)}
            onTalk={() => {
              setIsStarOpen(false)
              if (doc.best) selectFromOffice(doc.best.staffId)
            }}
            onClose={() => setIsStarOpen(false)}
          />
        )}
        {/* 처음 한 번: 직원과 물건을 눌러 보라고 알린다 */}
        {createPortal(<FirstHint id="office" target="office-prop-today|office-staff" sides={['below', 'right', 'left']} isOn={floor !== null && !isDecorating && !windowView} />, document.body)}
        {isDecorating ? <DecorDrawer3d plan={plan} basePlan={basePlan} floor={floor} hiddenCount={hiddenCount} sceneRef={sceneRef} onClose={() => useOffice.getState().setDecorating(false)} /> : isNarrow ? <OfficeMenu hasHelp={false} /> : <Dock3d badges={badges} />}
        {/* 폰: 오른쪽 아래는 ⋯ 메뉴 자리라 왼쪽에, ⋯ 과 가운데를 맞춘다 */}
        {!isDecorating && <ZoomButtons zoom={zoomRef} className="@max-[639px]/page:flex-col phone:flex-row! short:hidden phone:right-auto phone:left-4 phone:bottom-[calc(23px+env(safe-area-inset-bottom,0px))]">
          <Button variant="ghost" size="icon" data-tour="office-heat" aria-pressed={heatRooms !== null} aria-label={t('d3.map')} title={t('d3.map')} onClick={toggleHeat} className={cn('glass-field text-foreground size-10 rounded-full phone:size-10', heatRooms && 'text-primary')}>
            <LayersIcon className="size-5" />
          </Button>
        </ZoomButtons>}
        {heat && heatMode && heatRooms && floor !== null && !isBizOpen && !isListOpen && (
          <HeatPanel mode={heatMode} heat={heat} floor={floor} isFailed={heatMode === 'cost' && isCostFailed} onMode={setHeatMode} onClose={() => setHeatMode(null)} className="absolute top-[calc(64px+var(--hud-top,0px))] left-3 z-10 w-[268px] phone:inset-x-2 phone:top-auto phone:bottom-[max(8px,var(--phone-foot,0px))] phone:w-auto phone:max-w-md" />
        )}
      </div>
      {floor !== null && <OfficeAskPanel mapRef={stageRef} />}
    </div>
  )
}

const SPOT_MS = 9000
/** 조언을 눌러 온 직원의 방: 그 층으로 옮겨 가 방을 잠시 색으로 표시한다. 예산이면 비용이 있는 방을 색으로 본다 */
function useSpotRoom(plan: Plan3d, sceneRef: RefObject<Office3dScene | null>) {
  const { staffId, nonce } = useAdviceSpot()
  const [room, setRoom] = useState<{ floor: number; rooms: { r: Room3d['r']; step: number }[] } | null>(null)
  const seen = useRef(nonce)
  useEffect(() => {
    if (nonce === seen.current) return
    seen.current = nonce
    const f = plan.floors.find((x) => x.rooms.some((r) => r.staffIds.includes(staffId ?? '')))
    const r = f?.rooms.find((x) => x.staffIds.includes(staffId ?? ''))
    if (!f || !r || !staffId) return setRoom(null)
    const st = useOffice.getState()
    st.setViewFloor(f.floor)
    st.setInside(true)
    setRoom({ floor: f.floor, rooms: [{ r: r.r, step: 2 }] })
  }, [nonce])
  useEffect(() => {
    if (!room) return
    // 층이 바뀌면 직원이 새로 앉은 뒤에 따라간다
    const look = window.setTimeout(() => staffId && sceneRef.current?.focusStaff(staffId), 350)
    const end = window.setTimeout(() => setRoom(null), SPOT_MS)
    return () => {
      window.clearTimeout(look)
      window.clearTimeout(end)
    }
  }, [room])
  return room
}

/** 꾸미기에서 한 단계 물러난다: 든 것 → 고른 것 → 꾸미기 */
function stepBack() {
  const { hold, selected } = useDecor3d.getState()
  if (hold) holdThing(null)
  else if (selected) selectThing(null)
  else useOffice.getState().setDecorating(false)
}

function eventName(e: Event3d, doc: Office3dDoc, day: string): string {
  const season = e === 'season' ? seasonOf(day) : null
  if (season) return t(`d3.season.${season}`)
  const year = e === 'year' ? yearOf(doc.founded, day) : null
  if (!year) return t(`d3.event.${e}`)
  return 'years' in year ? t('d3.event.years', { n: year.years }) : t('d3.event.days', { n: year.days })
}
/** 손님의 한마디: 별이 많은 방은 칭찬하고, 모자란 방은 무엇이 있으면 좋을지 귀띔한다 */
function sayOf(v: Visitor3d, room: Room3d, doc: Office3dDoc): string | null {
  if (room.kind === 'meet' || room.kind === 'boss') return null
  const nth = [...v.id].reduce((a, c) => a + c.charCodeAt(0), 0) % 4
  if (v.id === 'tour' && nth % 2 === 0 && room.kind === 'lobby') return t('d3.say.event')
  if (doc.grades[roomKey(1, room)]) return t('d3.say.grade')
  const stars = starsOf(1, room, doc, wantOf)
  const no = WANTS.find((k) => !stars[k] && k !== 'base')
  if (no && no !== 'base' && nth === 0) return t(`d3.say.no.${no}`)
  return nth === 1 && !no ? t('d3.say.photo') : t(`d3.say.${room.kind}`)
}

/** 놓을 수 없는 까닭을 마우스 가까이에 보인다 */
/** 꾸미기를 마치면 새로 놓은 가구를 좋아하는 직원이 먼저 와서 쓴다 */
function useWelcome(sceneRef: RefObject<Office3dScene | null>, doc: Office3dDoc, isDecorating: boolean, isOn: boolean) {
  const seen = useRef<Set<string> | null>(null)
  const docRef = useRef(doc)
  docRef.current = doc
  useEffect(() => {
    const uids = docRef.current.items.map((i) => i.uid)
    if (isDecorating) {
      seen.current = new Set(uids)
      return
    }
    const fresh = uids.filter((id) => seen.current && !seen.current.has(id)).slice(-WELCOME_MAX)
    seen.current = null
    if (!isOn || !fresh.length) return
    const timer = setTimeout(() => fresh.forEach((id) => sceneRef.current?.welcome(id)), WELCOME_MS)
    return () => clearTimeout(timer)
  }, [isDecorating, isOn, sceneRef])
}
function GhostNote() {
  const no = useDecor3d((s) => s.no)
  return no ? (
    <span data-tag="ghost:" data-rank={-2} className={cn(TAG, 'max-w-72 bg-(--err) text-white shadow-lg dark:text-black')}>
      {noText(no)}
    </span>
  ) : null
}

/** 색 지도를 켰을 때 방 이름 옆의 값 — 색만으로 구별하지 않게 */
function HeatValue({ mode, rooms, id }: { mode: HeatMode | null; rooms: readonly { id: string; value: number }[] | null; id: string }) {
  const room = rooms?.find((r) => r.id === id)
  return mode && room ? <b className="text-foreground shrink-0 tabular-nums">{heatText(mode, room.value)}</b> : null
}
function RoomWork({ doc, id }: { doc: Office3dDoc; id: string }) {
  const work = doc.works?.[id]
  return work ? <WorkLeft work={work} className="text-(--wait)" /> : null
}
/** 바깥 공사장 이름표 */
function SiteTag({ doc, work, tag, label }: { doc: Office3dDoc; work: string; tag: string; label: string }) {
  const w = doc.works?.[work]
  return w ? (
    <span data-tag={`site-${tag}`} data-rank={3} className={cn(TAG, GLASS_TAG, 'max-w-64')}>
      <WorkLeft work={w} label={label} className="text-(--wait)" />
    </span>
  ) : null
}
/** 보고 있는 동안 공사가 끝나면 알린다. 되돌려서 사라진 공사는 알리지 않는다 */
function useWorkDone(doc: Office3dDoc, era: number) {
  const eraSeen = useRef(era)
  const now = useWorksNow()
  const seen = useRef<string[]>([])
  useEffect(() => {
    const live = Object.keys(doc.works ?? {}).filter((k) => workOf(doc, k, now))
    const done = seen.current.filter((k) => doc.works?.[k] && !live.includes(k))
    seen.current = live
    if (done.includes('level') && era > eraSeen.current) {
      eraSeen.current = era
      const isInside = useOffice.getState().isInside
      showToast({ kind: 'ok', title: t('d3.era.moved', { name: t(`d3.era.${era}` as TKey) }), actions: isInside ? [{ label: t('v3office.outside'), onClick: () => useOffice.getState().setInside(false) }] : undefined })
    } else if (done.length) showToast({ kind: 'ok', title: t(done.includes('level') ? 'd3.work.done.level' : done.some((k) => k.startsWith('land:')) ? 'd3.work.done.land' : 'd3.work.done.room') })
  }, [doc, now, era])
}

type CheckLine = Say3d & { say: CheckSay }
const isCheckSay = (q: Say3d): q is CheckLine => q.say.startsWith('check.') || q.say === 'hand.give'
const checkText = (say: CheckSay, n: number) => (say === 'check.found' ? t('d3.check.found', { n }) : t(`d3.${say}`))
const foundIn = (s: { checks?: readonly { issues?: number | null }[] }) => s.checks?.at(-1)?.issues ?? 0

/** 진열대에 놓을 최근 결과물 */
function useShelf(): readonly ShelfItem[] {
  useResultsSync(true)
  const entries = useResults((s) => s.entries)
  const key = JSON.stringify(
    [...entries]
      .sort((a, b) => b.finishedAt - a.finishedAt)
      .slice(0, SHELF_MAX)
      .map((e): ShelfItem => {
        const kind = mainKind(e)
        return { id: e.id, kind: kind === 'docFile' ? (e.artifacts?.length || e.docs?.length ? 'doc' : 'file') : kind }
      }),
  )
  return useMemo(() => JSON.parse(key) as ShelfItem[], [key])
}

/** 여럿이 나눠 하는 일에서 다음 단계가 실제로 시작되면, 앞 단계를 끝낸 직원이 결과물을 들고 간다 */
function useHandOvers(sceneRef: RefObject<Office3dScene | null>) {
  const tasks = useOffice((s) => s.tasks)
  const seen = useRef<Set<string> | null>(null)
  useEffect(() => {
    const now = new Set(tasks.filter((x) => x.parentId && x.work?.state === 'working').map((x) => x.id))
    const old = seen.current
    seen.current = now
    if (!old) return
    for (const id of now) {
      if (old.has(id)) continue
      const task = tasks.find((x) => x.id === id)
      const plan = tasks.find((x) => x.id === task?.parentId)?.plan
      const ids = plan?.childIds ?? []
      const groups = planGroups(plan?.subtasks, ids.length)
      const at = groups.findIndex((g) => g.includes(ids.indexOf(id)))
      if (!task?.assigneeId || at < 1) continue
      for (const i of groups[at - 1]) {
        const before = tasks.find((x) => x.id === ids[i])
        if (before?.assigneeId && before.assigneeId !== task.assigneeId && (before.status === 'review' || before.status === 'done')) sceneRef.current?.handOver(before.assigneeId, task.assigneeId)
      }
    }
  }, [tasks, sceneRef])
}

const POP_MS = 2200
/** 직원이 일을 끝낼 때마다 머리 위에 코인을 띄운다 (보상은 이미 들어와 있다) */
function useCoinPops(staff: readonly { id: string; todayDone: number }[]) {
  const [pops, setPops] = useState<{ key: string; id: string }[]>([])
  const seen = useRef<Map<string, number> | null>(null)
  useEffect(() => {
    const now = new Map(staff.map((s) => [s.id, s.todayDone || 0]))
    const old = seen.current
    seen.current = now
    if (!old) return
    const fresh = [...now].filter(([id, n]) => old.has(id) && n > (old.get(id) ?? 0)).map(([id, n]) => ({ id, key: `${id}:${n}` }))
    if (!fresh.length) return
    setPops((list) => [...list, ...fresh])
    window.setTimeout(() => setPops((list) => list.filter((p) => !fresh.includes(p))), POP_MS)
  }, [staff])
  return pops
}

// 처음에는 숨긴다 — placeTags가 자리를 정해 보이게 하기 전에 왼쪽 위 구석에 잠깐 보이지 않게
const TAG = 'invisible absolute top-0 left-0 inline-flex h-auto max-w-32 items-center gap-1 overflow-hidden rounded-(--r-pill) px-2 py-0.5 text-[11px] leading-4 font-semibold whitespace-nowrap will-change-transform phone:h-auto phone:min-h-7 phone:min-w-0 phone:px-2.5 phone:text-xs'
/** 직원의 말풍선: 이름표와 구분되게 꼬리가 있는 흰 말풍선 */
const SAY_TAG = 'w-max max-w-60 whitespace-normal rounded-[10px] rounded-bl-[3px] bg-white hover:bg-white active:bg-white text-[#1f2937] font-medium shadow-md'
/** 누르면 전체 대화·답하기가 열리는 말풍선 */
const AI_SAY = 'pointer-events-auto max-w-64 cursor-pointer flex-col items-start justify-start gap-0.5 text-left text-xs hover:text-[#1f2937]'
const GLASS_TAG = 'glass-field text-foreground'
// 버튼 기본 호버색은 비치는 회색이라, 칠한 이름표는 올려도 제 색을 지킨다 (2027-01-02)
const ASK_TAG = 'bg-(--wait) hover:bg-(--wait) text-white hover:text-white shadow-lg hover:brightness-110 dark:text-black dark:hover:text-black dark:hover:bg-(--wait)'
const STOP_TAG = 'bg-(--err) hover:bg-(--err) text-white hover:text-white shadow-lg hover:brightness-110 dark:text-black dark:hover:text-black dark:hover:bg-(--err)'
/** 이름표 글자: 앞에서부터 보이고 길면 끝을 …로 줄인다 (가운데 맞춤인 버튼에 글자를 바로 넣으면 앞뒤가 함께 잘린다) */
const TagText = ({ children }: { children: ReactNode }) => <span className="min-w-0 truncate">{children}</span>

const roomName = (r: Room3d, teams: readonly { id: string; name: string }[]) => {
  const key = ROOM_NAMES[r.kind]
  if (key) return t(key)
  const names = r.teamIds.map((id) => teams.find((x) => x.id === id)?.name).filter(Boolean)
  return names.length ? names.join(' · ') : t('v3office.d3.room.none')
}

const PROP_VIEWS: Partial<Record<View, TKey>> = { today: 'v3office.d3.sign.today', memo: 'v3office.d3.sign.memo', schedule: 'nav.schedule', org: 'v3office.d3.sign.org', payroll: 'v3office.d3.sign.cost', settings: 'v3office.d3.sign.settings', inbox: 'v3office.d3.sign.inbox', secretary: 'nav.secretary', gallery: 'navGroup.results', manuals: 'nav.manuals', meeting: 'v3office.d3.room.meet', chat: 'nav.chat' }

/** 눌러서 기능을 여는 물건의 이름표. 그 층에 없는 물건은 placeTags가 숨긴다 */
function PropTags({ badges, floor, meetName, onOpen }: { badges: Partial<Record<View, number>>; floor: number; meetName?: string; onOpen: (view: View) => void }) {
  return (Object.entries(PROP_VIEWS) as [View, TKey][]).map(([view, key]) => {
    const n = badges[view] ?? 0
    return (
      <Button key={`${floor}:${view}`} variant="ghost" size="sm" data-tag={`prop:${view}`} data-tour={`office-prop-${view}`} data-rank={n > 0 ? 10 : 20} onClick={() => onOpen(view)} className={cn(TAG, GLASS_TAG, 'text-primary pointer-events-auto cursor-pointer')}>
        <TagText>{(view === 'meeting' && meetName) || t(key)}</TagText>
        {n > 0 && <span className="bg-primary text-primary-foreground rounded-full px-1.5 tabular-nums">{n}</span>}
      </Button>
    )
  })
}

// 말풍선과 손님 이름표는 몇 초마다 바뀐다. 사무실 화면 전체(막대·단추까지)를 다시 그리지 않게 여기만 따로 본다
const useTalk = create<{ says: readonly Say3d[]; visitors: readonly Visitor3d[] }>(() => ({ says: [], visitors: [] }))

function GuestTags({ rooms, doc, onTake }: { rooms: readonly Room3d[]; doc: Office3dDoc; onTake: (id: string) => Promise<void> }) {
  const visitors = useTalk((s) => s.visitors)
  return (
    <>
      {visitors.map((v) => {
        const room = v.room && rooms.find((r) => r.id === v.room)
        const say = room ? sayOf(v, room, doc) : null
        if (v.id === 'tour' ? !say : !v.hasGift && !say) return null
        // 견학단은 받기 단추가 따로 있어 말풍선만 얹는다
        if (!v.hasGift)
          return (
            <span key={v.id} data-tag={`guest:${v.id}`} data-rank={35} className={cn(TAG, GLASS_TAG, 'max-w-64')}>
              {say}
            </span>
          )
        return (
          <Button key={v.id} variant="ghost" size="sm" data-tag={`guest:${v.id}`} data-rank={5} aria-label={t('d3.guest')} title={t('d3.guest')} onClick={() => void onTake(v.id)} className={cn(TAG, GLASS_TAG, 'pointer-events-auto max-w-64 cursor-pointer')}>
            <GiftIcon aria-hidden className="text-primary size-3.5" /> <TagText>{say ?? t('d3.guest')}</TagText>
          </Button>
        )
      })}
    </>
  )
}

const PREPARE_MS = 60_000
/** AI가 쓴 이야기를 장면에 넘기고, 사무실을 보는 동안 모자라면 더 써 두게 한다. 칭찬받은 직원은 기뻐한다 */
function useStaffLife(sceneRef: RefObject<Office3dScene | null>, isOn: boolean) {
  const { talks } = useLife()
  const key = JSON.stringify(talks.filter((x) => x.toldAt === null).map(({ id, a, b, act, lines }): Script3d => ({ id, a, b, act, lines })))
  useEffect(() => sceneRef.current?.setScripts(JSON.parse(key) as Script3d[]), [key])
  useEffect(() => {
    if (!isOn || isReducedMotion()) return
    const ask = () => document.visibilityState === 'visible' && void window.office.prepareTalks().catch(() => {})
    const first = window.setTimeout(ask, 4000)
    const timer = window.setInterval(ask, PREPARE_MS)
    return () => {
      window.clearTimeout(first)
      window.clearInterval(timer)
    }
  }, [isOn])
  const cheer = useLifeUi((s) => s.cheer)
  const seen = useRef(cheer)
  useEffect(() => {
    if (!cheer || cheer === seen.current) return
    seen.current = cheer
    sceneRef.current?.rejoice(cheer.staffId)
  }, [cheer])
}

function SayTags({ people, staff }: { people: readonly Person3d[]; staff: ReturnType<typeof useOfficeStaff> }) {
  const { words } = useLife()
  const open = words.filter((w) => people.some((p) => p.id === w.staffId))
  const says = useTalk((s) => s.says).filter((q) => isCheckSay(q) || !open.some((w) => w.staffId === q.id))
  const nameOf = (id: string) => staff.find((s) => s.id === id)?.name ?? ''
  return (
    <>
      {open.map((w) => (
        <Button key={w.id} variant="ghost" size="sm" data-tag={`say:${w.staffId}`} data-rank={3} onClick={() => openWord(w.id)} className={cn(TAG, SAY_TAG, AI_SAY)}>
          <b className="text-[10px] leading-3 text-[#1d4ed8]">{nameOf(w.staffId)}</b>
          <span>{w.text}</span>
        </Button>
      ))}
      {says.map((q) => q.talk && (
        <Button key={q.id} variant="ghost" size="sm" data-tag={`say:${q.id}`} data-rank={2} onClick={() => q.talk && openTalk(q.talk.id)} className={cn(TAG, SAY_TAG, AI_SAY)}>
          <b className="text-[10px] leading-3 text-[#1d4ed8]">{nameOf(q.id)}</b>
          <span>{q.talk.text}</span>
        </Button>
      ))}
      {says.filter(isCheckSay).map((q) => {
        const maker = staff.find((s) => s.id === (checkedBy(q.id) ?? q.id))
        if (!maker) return null
        const isChecker = checkedBy(q.id) !== null
        return (
          <Button key={q.id} variant="ghost" size="sm" data-tag={`say:${q.id}`} data-rank={1} title={isChecker ? t('d3.check.open', { name: maker.name }) : maker.name} onClick={() => selectFromOffice(maker.id)} className={cn(TAG, SAY_TAG, 'pointer-events-auto max-w-72 cursor-pointer')}>
            {isChecker && <b className="text-primary shrink-0">{t('d3.check.name')}</b>}
            <span>{checkText(q.say, foundIn(maker))}</span>
          </Button>
        )
      })}
      {/* 찾은 문제를 고치는 동안 (확인 담당이 돌아간 뒤에도) */}
      {people.map((p) => {
        const s = staff.find((x) => x.id === p.id)
        if (!s || p.act !== 'work' || checkStage(s.checks) !== 'found' || says.some((q) => q.id === checkerOf(s.id))) return null
        return (
          <span key={`fix:${s.id}`} data-tag={`say:${s.id}`} data-rank={6} className={cn(TAG, SAY_TAG)}>
            {t('d3.check.fixing', { n: foundIn(s) })}
          </span>
        )
      })}
      {says.filter((q) => !isCheckSay(q) && !q.talk).map((q) => (
        <span key={q.id} aria-hidden={q.say === 'dots' || q.say === 'zzz' || undefined} data-tag={`say:${q.id}`} data-rank={29} className={cn(TAG, SAY_TAG)}>
          {q.say === 'dots' ? <span className="tracking-widest">···</span> : q.say === 'zzz' ? 'Zzz' : talkText(q.say as Parameters<typeof talkText>[0])}
        </span>
      ))}
    </>
  )
}

type Box = [x0: number, y0: number, x1: number, y1: number]

/** 말풍선이 막혔을 때 반 칸씩 올려 보는 횟수 */
const SAY_LIFTS = 4

/** 이름표를 그림에 맞춘다: 급한 것부터 놓고, 먼저 놓인 것과 겹치면 숨긴다 */
function placeTags(scene: Office3dScene, host: HTMLElement) {
  const props = new Map<string, readonly [number, number]>(scene.propPoints().map((p) => [p.view, p.at]))
  // 막대·단추 밑에는 이름표를 깔지 않는다
  const base = host.getBoundingClientRect()
  const placed: Box[] = [...(host.parentElement?.querySelectorAll('[data-hud]') ?? []), ...document.querySelectorAll('[data-dock-layer] [data-hud]')].map((el) => {
    const b = el.getBoundingClientRect()
    return [b.left - base.left, b.top - base.top, b.right - base.left, b.bottom - base.top]
  })
  // 누르고 있는 이름표는 그대로 둔다 — 걷는 직원을 따라가거나 가려져 마우스 밑에서 빠지면 눌림이 사라진다
  const pressed = host.querySelector<HTMLElement>('[data-tag]:active')
  if (pressed) {
    const b = pressed.getBoundingClientRect()
    placed.push([b.left - base.left, b.top - base.top, b.right - base.left, b.bottom - base.top])
  }
  const tags = [...host.querySelectorAll<HTMLElement>('[data-tag]')].filter((el) => el !== pressed).sort((a, b) => Number(a.dataset.rank) - Number(b.dataset.rank))
  // 크기를 먼저 모두 잰 다음 옮긴다 (재고 옮기기를 번갈아 하면 매번 배치를 다시 계산한다)
  const sizes = tags.map((el) => [el.offsetWidth, el.offsetHeight])
  tags.forEach((el, i) => {
    const [kind, ...rest] = (el.dataset.tag ?? '').split(':')
    const id = rest.join(':')
    const at = kind === 'site-level' || kind === 'site-land' ? scene.sitePoint(kind === 'site-land' ? Number(id) : null) : kind === 'staff' ? scene.staffPoint(id) : kind === 'prop' ? (props.get(id) ?? null) : kind === 'coin' || kind === 'say' || kind === 'wish' ? scene.staffPoint(id, 1.75) : kind === 'guest' ? scene.guestPoint(id, id === 'tour' ? 2.2 : 1.4) : kind === 'event' ? scene.eventPoint(id as Event3d) : kind === 'best' ? scene.bestPoint() : kind === 'paper' ? scene.paperPoint() : kind === 'project' ? scene.projectPoint(id) : kind === 'picked' ? scene.selectedPoint() : kind === 'ghost' ? scene.ghostPoint() : scene.roomPointById(id)
    const [w, h] = sizes[i]
    let box: Box | null = at && [at[0] - w / 2, at[1] - h, at[0] + w / 2, at[1]]
    // 고른 물건의 메뉴는 숨기지 않고 화면 안으로 밀어 넣는다
    const isPinned = kind === 'picked' || kind === 'ghost'
    if (box && isPinned) {
      const left = Math.max(8, Math.min(base.width - w - 8, box[0]))
      const top = Math.max(8, Math.min(base.height - h - 8, box[1]))
      box = [left, top, left + w, top + h]
    }
    const isClear = (b: Box) => !placed.some((q) => b[0] < q[2] + TAG_GAP && q[0] < b[2] + TAG_GAP && b[1] < q[3] + TAG_GAP && q[1] < b[3] + TAG_GAP)
    let isFree = box !== null && (isPinned || isClear(box))
    // 말풍선은 막히면 조금씩 올려 본다 — 사람이 모인 곳에서는 이름표에 가려 말하는 것이 거의 안 보였다
    for (let n = 1; box && !isFree && kind === 'say' && n <= SAY_LIFTS; n++) {
      const lift = n * (h + TAG_GAP) * 0.5
      const up: Box = [box[0], at![1] - h - lift, box[2], at![1] - lift]
      if (!isClear(up)) continue
      box = up
      isFree = true
    }
    el.style.visibility = isFree ? 'visible' : 'hidden'
    if (!isFree || !box) return
    placed.push(box)
    // transform이 아니라 translate: 누를 때의 scale(.mo-press)이 transform 자리까지 줄여 이름표가 마우스 밑에서 밀려났다
    el.style.translate = `${Math.round(box[0])}px ${Math.round(box[1])}px`
  })
}

/** 위 막대: 왼쪽 층 고르기·회사 레벨, 오른쪽 돌리기·직원 목록·설정 */
function TopBar({ isSimple, level, work, goal, nextFloors, isRoof, fame, hasGoal, isBizOpen, isListOpen, onToggleBiz, onToggleList, onTurn }: { isSimple: boolean; level: number; /** 회사가 커지는 공사 */ work: Work3d | null; goal: number; nextFloors: number; isRoof: boolean; fame: Fame; /** 받을 도전 과제 보상이 있다 */ hasGoal: boolean; isBizOpen: boolean; isListOpen: boolean; onToggleBiz: () => void; onToggleList: () => void; onTurn: (dir: 1 | -1) => void }) {
  const isInside = useOffice((s) => s.isInside)
  const viewFloor = useOffice((s) => s.viewFloor)
  const setInside = useOffice((s) => s.setInside)
  const isDecorating = useOffice((s) => s.isDecorating)
  const setViewFloor = useOffice((s) => s.setViewFloor)
  const { floors } = useStaffFloors()
  const roof = roofFloorOf(level)
  const lock = nextFloorUnlock(level)
  return (
    <FloatLayer className="@container/floorbar pointer-events-none absolute inset-x-3 top-[calc(12px+var(--hud-top,0px))] z-10 flex items-start justify-between gap-2 *:pointer-events-auto phone:inset-x-2 phone:top-[calc(8px+var(--hud-top,0px))] portrait:flex-col-reverse">
      <div className="flex min-w-0 flex-wrap items-center gap-2 portrait:w-full">
        {isInside ? (
          <div data-hud data-tour="office-floors" className="flex max-w-full min-w-0 items-center gap-2">
            <Button variant="secondary" className="px-3 text-[13px]" aria-label={t('v3office.outside')} onClick={() => setInside(false)}>
              <ChevronLeftIcon /> <span className="@max-[759px]/floorbar:sr-only phone:hidden">{t('v3office.outside')}</span>
            </Button>
            <Segmented
              size="bar"
              aria-label={t('v3office.floors')}
              value={String(isRoof ? roof : viewFloor)}
              onValueChange={(v) => setViewFloor(Number(v))}
              options={[...floors.map((f) => ({ value: String(f.floor), label: floorName(f) })), ...(roof ? [{ value: String(roof), label: t('v3office.floorRoof') }] : [])]}
            />
            {nextFloors > floors.length && (
              <Button variant="secondary" title={t('d3.work.see')} className="@max-[699px]/floorbar:hidden" onClick={() => setInside(false)}>
                <HammerIcon /> {t('d3.work.floor', { n: nextFloors })}
              </Button>
            )}
            {lock && nextFloors <= floors.length && (
              <span aria-label={t('v3office.floorLockAria', lock)} title={t('v3office.floorLock', lock)} className="glass-field text-muted-foreground inline-flex h-10 shrink-0 items-center gap-1 rounded-(--r-pill) px-3.5 text-[13px] @max-[879px]/floorbar:hidden">
                <LockIcon aria-hidden className="size-3.5" /> {t('v3office.floorLockShort', lock)}
              </span>
            )}
          </div>
        ) : (
          // 옆 회사 알약과 글자·여백·가장자리까지 같게 — 파란 버튼 기본 그림자는 안쪽 테두리가 짙어 같은 40이어도 작아 보인다 (12-30 대표)
          <Button
            className="px-3.5 text-[13px] font-semibold!"
            style={{ boxShadow: 'var(--lgx-edge)' }}
            onClick={() => {
              setViewFloor(1)
              setInside(true)
            }}
          >
            {t('v3office.out.enter')}
          </Button>
        )}
        <div data-hud data-tour="office-level" className="phone:hidden">
          <CompanyPill work={work} goal={goal} />
        </div>
      </div>
      <div data-hud className="flex shrink-0 items-center gap-2 phone:gap-1.5 portrait:w-full">
        {!isDecorating && (
          <>
            {!isSimple && <Button variant="secondary" data-tour="office-biz" aria-pressed={isBizOpen} title={t('d3.biz')} onClick={onToggleBiz}>
              <span className="phone:inline hidden">Lv.{level}</span> <span className="@max-[759px]/floorbar:hidden portrait:hidden">{tierName(fame.tier)}</span> <Stars n={fame.stars} isRoom={false} />
              {hasGoal && <i role="img" aria-label={t('d3.biz.tab.goal')} className="bg-primary size-1.5 rounded-full" />}
            </Button>}
            <PcPill className="hidden phone:flex phone:w-[150px] portrait:w-auto portrait:flex-1" />
            <Button variant="secondary" data-tour="office-decor" aria-label={t('d3.decor')} className="phone:size-10 phone:p-0 portrait:ml-auto" onClick={() => useOffice.getState().setDecorating(true)}>
              <HammerIcon /> <span className="@max-[759px]/floorbar:hidden phone:hidden">{t('d3.decor')}</span>
            </Button>
          </>
        )}
        <Button variant="secondary" size="icon" className={isDecorating ? 'portrait:ml-auto' : undefined} aria-label={t('v3office.d3.turnLeft')} title={t('v3office.d3.turnLeft')} onClick={() => onTurn(-1)}>
          <RotateCcwIcon />
        </Button>
        <Button variant="secondary" size="icon" className="phone:hidden" aria-label={t('v3office.d3.turnRight')} title={t('v3office.d3.turnRight')} onClick={() => onTurn(1)}>
          <RotateCwIcon />
        </Button>
        {!isDecorating && (
          <Button variant="secondary" size="icon" aria-pressed={isListOpen} aria-label={t('v3office.d3.staffList')} title={t('v3office.d3.staffList')} onClick={onToggleList}>
            <UsersIcon />
          </Button>
        )}
        {/* 설정 창은 안쪽 화면에서만 열린다 (officeSettingsOpen) */}
        {isInside && (
          <div data-tour="office-settings" className="phone:hidden shrink-0">
            <OfficeSettingsButton />
          </div>
        )}
      </div>
    </FloatLayer>
  )
}

/** 사무실 자리가 이보다 좁으면 모바일 사무실과 같은 배치로 그린다 — 위 단추 줄이 한 줄에 다 들어가는 폭 (12-30 대표) */
const NARROW_WIDTH = 620
/** 폰 틀이 알려 주던 위·아래 막대 높이를 대신 준다: 아래는 ⋯ 단추 자리(바닥 16 + 54 + 숨 8), 꾸밀 때는 단추가 없다 */
const narrowVars = (isDecorating: boolean) => ({ '--phone-head': '0px', '--phone-foot': isDecorating ? '0px' : '78px' }) as CSSProperties

/** 옆 칸에 밀려 사무실이 좁아졌는지. 진짜 폰 틀 안에서는 틀이 이미 폰 배치라 늘 거짓 */
function useIsNarrow(ref: RefObject<HTMLElement | null>) {
  const [isNarrow, setNarrow] = useState(false)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || el.parentElement?.closest('[data-layout=phone]')) return
    const measure = () => setNarrow(el.offsetWidth > 0 && el.offsetWidth < NARROW_WIDTH)
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(el)
    return () => watch.disconnect()
  }, [ref])
  return isNarrow
}

