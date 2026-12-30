// 바탕화면 비서: 위치 보정·펼침 창 배치·끌기/클릭 구분·결재 중복 처리·질문 답하기·말풍선 우선순위·표정 단위 테스트 — pnpm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { EventEmitter } from 'node:events'
import {
  FLASH_MS,
  nextFaceChange,
  PET_FACE,
  pickFace,
  type PetFaceState,
  canPetMove,
  clampToArea,
  defaultPetBounds,
  isDragMove,
  listenAll,
  mergeAct,
  nextIdleDelay,
  PANEL_SIZE,
  petAlignFor,
  petCharRect,
  petLayout,
  PET_IDLE_ANIM,
  idleBlinkGap,
  petOpacity,
  petSize,
  pickBubble,
  pickIdleAct,
  PET_MOTION,
  petMotionVars,
  placePanel,
  REFIT_EVENTS,
  resizePet,
  SCREEN_MARGIN,
  settlePet,
  SNAP_DISTANCE,
  type PetApproval,
  type Rect,
} from '../src/shared/deskPet.ts'
import { DEFAULT_SETTINGS, type Approval, type AutoHandled, type Staff, type StaffQuestion } from '../src/shared/types.ts'
import { collectAnswers, isCompleteAnswer, togglePick } from '../src/shared/questionAnswer.ts'

const PET_SIZE = petLayout(112).window

const AREA = { x: 0, y: 25, width: 1440, height: 875 }

test('위치 보정: 화면 밖으로 나간 창을 안으로 되돌린다', () => {
  const b = { x: 2000, y: -50, ...PET_SIZE }
  assert.deepEqual(clampToArea(b, AREA), { ...b, x: 1440 - PET_SIZE.width, y: 25 })
  // 안에 있으면 그대로
  const inside = { x: 100, y: 200, ...PET_SIZE }
  assert.deepEqual(clampToArea(inside, AREA), inside)
  // 모니터를 빼서 왼쪽 음수 좌표에 남은 경우
  assert.equal(clampToArea({ x: -1800, y: 300, ...PET_SIZE }, AREA).x, 0)
})

test('위치 보정: 기본 위치는 오른쪽 아래 여백 안', () => {
  const b = defaultPetBounds(AREA, 112)
  assert.equal(b.x + b.width, AREA.x + AREA.width - SCREEN_MARGIN)
  assert.equal(b.y + b.height, AREA.y + AREA.height - SCREEN_MARGIN)
})

test('펼침 창: 왼쪽에 자리가 있으면 왼쪽, 없으면 오른쪽', () => {
  const right = placePanel({ x: 1100, y: 600, ...PET_SIZE }, AREA)
  assert.equal(right.x, 1100 - PANEL_SIZE.width - SCREEN_MARGIN)
  const left = placePanel({ x: 20, y: 600, ...PET_SIZE }, AREA)
  assert.equal(left.x, 20 + PET_SIZE.width + SCREEN_MARGIN)
})

test('펼침 창: 화면 안·여백 12px 안에 들어가고, 낮은 화면이면 높이를 줄인다', () => {
  for (const pet of [{ x: 1100, y: 30, ...PET_SIZE }, { x: 0, y: 700, ...PET_SIZE }, { x: 600, y: 400, ...PET_SIZE }]) {
    const p = placePanel(pet, AREA)
    assert.ok(p.x >= AREA.x + SCREEN_MARGIN && p.x + p.width <= AREA.x + AREA.width - SCREEN_MARGIN, `x ${p.x}`)
    assert.ok(p.y >= AREA.y + SCREEN_MARGIN && p.y + p.height <= AREA.y + AREA.height - SCREEN_MARGIN, `y ${p.y}`)
  }
  const low = { x: 0, y: 0, width: 1440, height: 400 }
  assert.equal(placePanel({ x: 1100, y: 100, ...PET_SIZE }, low).height, 400 - SCREEN_MARGIN * 2)
})

test('작은 창: 화면이 넉넉하면 정해 둔 높이 그대로', () => {
  assert.equal(placePanel({ x: 1100, y: 600, ...PET_SIZE }, { x: 0, y: 0, width: 1440, height: 1000 }).height, PANEL_SIZE.height)
})

test('펼침 창: 좁은 화면(양옆 모두 400px이 안 남음)에서도 화면 안에 들어간다', () => {
  const narrow = { x: 0, y: 0, width: 700, height: 600 }
  for (const x of [0, 250, 300, 628]) {
    const p = placePanel({ x, y: 400, ...PET_SIZE }, narrow)
    assert.equal(p.width, PANEL_SIZE.width)
    assert.ok(p.x >= SCREEN_MARGIN && p.x + p.width <= narrow.width - SCREEN_MARGIN, `x ${p.x}`)
  }
})

test('끌기와 클릭: 기준 거리 이하면 클릭, 넘으면 끌기', () => {
  assert.equal(isDragMove(0, 0), false)
  assert.equal(isDragMove(3, 3), false)
  assert.equal(isDragMove(5, 0), false)
  assert.equal(isDragMove(6, 0), true)
  assert.equal(isDragMove(-4, -4), true)
})

const approval = (id: string, extra: Partial<Approval> = {}): Approval => ({ id, staffId: 's1', toolName: 'Bash', summary: 'ls', createdAt: 1, ...extra })
const staffWith = (approvals: Approval[], kind: Staff['kind'] = 'hired') => [{ id: 's1', kind, name: '김직원', approvals } as unknown as Staff]

const opt = (label: string, description = '') => ({ label, description })
const q = (question: string, n = 2, extra: Partial<StaffQuestion> = {}): StaffQuestion => ({ question, header: '', options: Array.from({ length: n }, (_, i) => opt(`선택${i + 1}`)), multiSelect: false, ...extra })

test('질문 답 묶기(앱과 같은 규칙): 하나 고르기는 바꾸고 다시 누르면 풀림, 여러 개는 쉼표로, 직접 적은 답이 우선', () => {
  let p = togglePick({}, 'A?', 'x', false)
  p = togglePick(p, 'A?', 'y', false)
  assert.deepEqual(p['A?'], ['y'])
  assert.deepEqual(togglePick(p, 'A?', 'y', false)['A?'], [])
  let m = togglePick({}, 'B?', 'x', true)
  m = togglePick(m, 'B?', 'y', true)
  const qs = [q('A?'), q('B?', 2, { multiSelect: true })]
  assert.deepEqual(collectAnswers(qs, { ...p, ...m }, {}), { 'A?': 'y', 'B?': 'x, y' })
  assert.deepEqual(collectAnswers(qs, { ...p, ...m }, { 'A?': '  직접  ' }), { 'A?': '직접', 'B?': 'x, y' })
  // 하나라도 비면 보낼 수 없다 (빈칸만 적은 기타도 빈 답)
  assert.equal(collectAnswers(qs, m, { 'A?': '   ' }), null)
})

test('질문 답 확인: 질문마다 빈칸 없는 문자열 하나, 모르는 질문·빠진 질문·문자열 아닌 값은 거른다', () => {
  const qs = [q('A?'), q('B?')]
  assert.equal(isCompleteAnswer(qs, { 'A?': '1', 'B?': '2' }), true)
  assert.equal(isCompleteAnswer(qs, { 'A?': '1' }), false)
  assert.equal(isCompleteAnswer(qs, { 'A?': '1', 'B?': ' ' }), false)
  assert.equal(isCompleteAnswer(qs, { 'A?': '1', 'C?': '2' }), false)
  assert.equal(isCompleteAnswer(qs, { 'A?': '1', 'B?': '2', 'C?': '3' }), false)
  assert.equal(isCompleteAnswer(qs, { 'A?': '1', 'B?': 2 }), false)
  for (const bad of [null, 'A', ['A?'], undefined]) assert.equal(isCompleteAnswer(qs, bad), false)
})

test('말풍선 우선순위: 대답 중 → 답 → 새 결재 → 직원 업무', () => {
  const base = { isBusy: false, reply: null, newApproval: null, workingCount: 0, isWorkShown: false }
  assert.equal(pickBubble(base), null)
  assert.deepEqual(pickBubble({ ...base, workingCount: 2, isWorkShown: true }), { kind: 'working', count: 2 })
  assert.equal(pickBubble({ ...base, workingCount: 2, isWorkShown: false }), null)
  const na = { count: 1, title: 't' }
  assert.equal(pickBubble({ ...base, newApproval: na, workingCount: 2, isWorkShown: true })?.kind, 'approval')
  assert.equal(pickBubble({ ...base, reply: { text: 'r', isError: false }, newApproval: na })?.kind, 'reply')
  assert.equal(pickBubble({ ...base, isBusy: true, reply: { text: 'r', isError: false }, newApproval: na })?.kind, 'thinking')
})

// ── Round 2: 크기·가장자리 붙기·모니터/배율/복귀·처리 결과 ──────────────

const inside = (b: Rect, area: Rect) => b.x >= area.x && b.y >= area.y && b.x + b.width <= area.x + area.width && b.y + b.height <= area.y + area.height

test('설정 기본값: 설치하면 켜져 있고 크기 112·투명도 100', () => {
  assert.equal(DEFAULT_SETTINGS.isDeskPetOn, true)
  assert.equal(DEFAULT_SETTINGS.deskPetSize, 112)
  assert.equal(DEFAULT_SETTINGS.deskPetOpacity, 100)
})

test('크기·투명도 설정값은 범위·단계에 맞추고 잘못된 값은 기본값', () => {
  assert.equal(petSize(undefined), 112)
  assert.equal(petSize('big'), 112)
  assert.equal(petSize(40), 80)
  assert.equal(petSize(500), 160)
  assert.equal(petSize(115), 112)
  assert.equal(petSize(117), 120)
  assert.equal(petOpacity(10), 40)
  assert.equal(petOpacity(Number.NaN), 100)
})

test('크기: 80·112·160에서 그림·창·장식이 함께 커지고 비율이 원본(40×102)과 같다', () => {
  const [s, m, l] = [80, 112, 160].map(petLayout)
  assert.deepEqual(m.char, { width: 44, height: 112 })
  assert.equal(s.char.height, 80)
  assert.equal(l.char.height, 160)
  for (const x of [s, m, l]) {
    assert.ok(Math.abs(x.char.width / x.char.height - 40 / 102) < 0.01)
    // 캐릭터와 장식이 창 안에, 창 높이는 캐릭터 + 말풍선 자리
    assert.ok(x.char.width + x.pad * 2 <= x.window.width)
    assert.equal(x.window.height, x.char.height + 128)
  }
  assert.ok(s.pad < m.pad && m.pad < l.pad)
  assert.ok(s.scale < 1 && l.scale > 1)
})

test('평소 동작: 숨쉬기 한 바퀴 2.4초, 깜빡이는 바퀴에만 감은 눈(3·4), 두세 바퀴에 한 번', () => {
  const total = (c: readonly (readonly [number, number])[]) => c.reduce((a, [, ms]) => a + ms, 0)
  assert.equal(total(PET_IDLE_ANIM.breathe), 2400)
  assert.equal(PET_IDLE_ANIM.breathe[0][0], 0)
  assert.equal(PET_IDLE_ANIM.blink[0][0], 0)
  assert.ok(!PET_IDLE_ANIM.breathe.some(([n]) => n === 3 || n === 4))
  assert.deepEqual(PET_IDLE_ANIM.blink.map(([n]) => n), [0, 1, 2, 3, 4, 5, 6, 7])
  assert.equal(idleBlinkGap(0), 1)
  assert.equal(idleBlinkGap(0.99), 2)
})

test('크기 바꾸기: 캐릭터가 선 쪽 가장자리·아래쪽을 지키고 화면 밖으로 나가지 않는다', () => {
  const right = defaultPetBounds(AREA, 112)
  const big = resizePet(right, AREA, 160, 'right')
  assert.equal(big.x + big.width, right.x + right.width)
  assert.equal(big.y + big.height, right.y + right.height)
  const left = { ...petLayout(112).window, x: 0, y: 25 }
  const leftBig = resizePet(left, AREA, 160, 'left')
  assert.equal(leftBig.x, 0)
  // 화면 위쪽 끝에서 키우면 아래로 밀지 않고 화면 안으로
  assert.ok(inside(leftBig, AREA))
  for (const size of [80, 112, 160]) for (const b of [right, left, { ...right, x: 1300, y: 800 }]) for (const align of ['left', 'right'] as const) assert.ok(inside(resizePet(b, AREA, size, align), AREA), `${size}`)
})

test('캐릭터 위치: 가까운 가장자리 쪽에 서고, 펼침 창은 창이 아니라 캐릭터 옆 12px', () => {
  const b = defaultPetBounds(AREA, 112)
  assert.equal(petAlignFor(b, AREA), 'right')
  const char = petCharRect(b, 112, 'right')
  const { pad } = petLayout(112)
  assert.equal(char.x + char.width, b.x + b.width - pad)
  assert.equal(char.y + char.height, b.y + b.height - 4)
  const panel = placePanel(char, AREA)
  assert.equal(panel.x + panel.width, char.x - SCREEN_MARGIN)
  const leftChar = petCharRect({ ...b, x: 0 }, 112, 'left')
  assert.equal(leftChar.x, pad)
  assert.equal(placePanel(leftChar, AREA).x, leftChar.x + leftChar.width + SCREEN_MARGIN)
})

test('가장자리 붙기: 가까이 놓으면 붙고, 멀면 그 자리, 화면 밖이면 안으로', () => {
  const w = petLayout(112).window
  const near = settlePet({ ...w, x: AREA.width - w.width - SNAP_DISTANCE + 1, y: 300 }, AREA, 112, 'right')
  assert.equal(near.bounds.x, AREA.width - w.width)
  assert.equal(near.align, 'right')
  const nearBottom = settlePet({ ...w, x: 600, y: AREA.y + AREA.height - w.height - 10 }, AREA, 112, 'right')
  assert.equal(nearBottom.bounds.y, AREA.y + AREA.height - w.height)
  const nearLeft = settlePet({ ...w, x: 20, y: 300 }, AREA, 112, 'left')
  assert.equal(nearLeft.bounds.x, 0)
  const free = settlePet({ ...w, x: 400, y: 300 }, AREA, 112, 'left')
  assert.deepEqual(free.bounds, { ...w, x: 400, y: 300 })
  const out = settlePet({ ...w, x: -500, y: 2000 }, AREA, 112, 'right')
  assert.ok(inside(out.bounds, AREA))
})

test('가장자리 붙기: 서는 쪽이 바뀌어도 캐릭터는 놓은 자리에 있다 (창만 옮긴다)', () => {
  const w = petLayout(112).window
  // 오른쪽에 서 있던 캐릭터를 화면 왼쪽 절반 가운데쯤에 놓음
  const dropped = { ...w, x: 400, y: 300 }
  const before = petCharRect(dropped, 112, 'right')
  const r = settlePet(dropped, AREA, 112, 'right')
  assert.equal(r.align, 'left')
  assert.equal(petCharRect(r.bounds, 112, r.align).x, before.x)
})

test('가장자리 붙기: 화면 가운데를 가로질러 놓아도 캐릭터가 튀지 않고, 창 위치와 서는 쪽이 맞는다', () => {
  const area = { x: 0, y: 0, width: 1440, height: 900 }
  for (const size of [80, 112, 160]) {
    const w = petLayout(size).window
    for (const prevAlign of ['left', 'right'] as const) {
      // 화면 왼쪽 끝에서 오른쪽 끝까지 끌어 놓기 (가운데 근처는 촘촘히)
      for (let x = -w.width; x <= area.width; x += 4) {
        const dropped = { ...w, x, y: 300 }
        const before = petCharRect(dropped, size, prevAlign)
        const r = settlePet(dropped, area, size, prevAlign)
        const after = petCharRect(r.bounds, size, r.align)
        const msg = `${size}px ${prevAlign} x=${x}`
        // 가장자리 붙기·화면 안으로 넣기 말고는 캐릭터가 놓은 자리에 있다 (붙기는 SNAP_DISTANCE 안)
        const isAdjusted = r.bounds.x === area.x || r.bounds.x === area.width - w.width
        if (!isAdjusted) assert.equal(after.x, before.x, msg)
        else assert.ok(Math.abs(after.x - before.x) <= SNAP_DISTANCE || dropped.x < 0 || dropped.x > area.width - w.width, msg)
        // 서는 쪽은 캐릭터가 화면 어느 쪽 절반에 있는지와 같다
        assert.equal(r.align, after.x + after.width / 2 < area.width / 2 ? 'left' : 'right', msg)
        // 다시 맞춰도(화면 변경·잠자기 복귀) 그대로 — 두 번째 보정에서 튀지 않는다
        assert.deepEqual(settlePet(r.bounds, area, size, r.align), r, msg)
      }
    }
  }
  // 리뷰 재현값: 오른쪽에 서 있던 캐릭터를 가운데 조금 왼쪽에 놓음
  const w = petLayout(112).window
  const dropped = { ...w, x: 580, y: 300 }
  const r = settlePet(dropped, area, 112, 'right')
  assert.equal(petCharRect(r.bounds, 112, r.align).x, petCharRect(dropped, 112, 'right').x)
})

test('모니터: 왼쪽 보조 모니터(음수 좌표)에서도 그 화면 안에 붙고, 모니터를 빼면 남은 화면 안으로', () => {
  const left = { x: -1920, y: 0, width: 1920, height: 1050 }
  const w = petLayout(112).window
  const r = settlePet({ ...w, x: -1910, y: 500 }, left, 112, 'left')
  assert.equal(r.bounds.x, -1920)
  assert.equal(r.align, 'left')
  assert.ok(inside(r.bounds, left))
  // 보조 모니터를 빼면 main은 getDisplayMatching으로 남은 화면을 찾아 같은 함수로 보정한다
  const back = settlePet({ ...w, x: -1500, y: 500 }, AREA, 112, 'left')
  assert.ok(inside(back.bounds, AREA))
})

test('배율·해상도 변경: 작업 영역이 줄어도 세 크기 모두 화면 안', () => {
  const small = { x: 0, y: 25, width: 1024, height: 640 }
  for (const size of [80, 112, 160]) {
    const was = { ...petLayout(size).window, x: 1300, y: 700 }
    assert.ok(inside(settlePet(was, small, size, 'right').bounds, small), `${size}`)
    assert.ok(inside(placePanel(petCharRect(settlePet(was, small, size, 'right').bounds, size, 'right'), small), small))
  }
})

test('화면·전원 이벤트: 켤 때 모두 걸고(모니터 연결·분리·배율·잠자기 복귀·잠금 해제), 끌 때 빠짐없이 뗀다', () => {
  const screen = new EventEmitter()
  const power = new EventEmitter()
  let n = 0
  const off = listenAll(
    [
      [screen, REFIT_EVENTS.screen],
      [power, REFIT_EVENTS.power],
    ],
    () => n++,
  )
  for (const ev of ['display-added', 'display-removed', 'display-metrics-changed']) screen.emit(ev)
  for (const ev of ['resume', 'unlock-screen']) power.emit(ev)
  assert.equal(n, 5)
  off()
  for (const ev of REFIT_EVENTS.screen) assert.equal(screen.listenerCount(ev), 0)
  for (const ev of REFIT_EVENTS.power) assert.equal(power.listenerCount(ev), 0)
  screen.emit('display-removed')
  power.emit('resume')
  assert.equal(n, 5)
})

const pa = (id: string): PetApproval => ({ ...approval(id), staffName: '김직원', staffRole: '개발' })

test('움직임: 가끔 동작은 15~30초 사이, 두리번·폴짝 반반', () => {
  assert.equal(nextIdleDelay(0), 15_000)
  assert.ok(nextIdleDelay(0.9999) < 30_000)
  assert.equal(nextIdleDelay(0.5), 22_500)
  assert.equal(pickIdleAct(0), 'look')
  assert.equal(pickIdleAct(0.49), 'look')
  assert.equal(pickIdleAct(0.5), 'hop')
  assert.equal(pickIdleAct(0.99), 'hop')
  // 숨쉬기는 대표 지시 2~3초 안
  assert.ok(PET_MOTION.breatheMs >= 2000 && PET_MOTION.breatheMs <= 3000)
  // 결재 알림은 폴짝 두 번, 약 0.7초
  assert.equal(PET_MOTION.alertHopMs * PET_MOTION.alertHops, 700)
  // CSS는 PET_MOTION 값을 변수로 받는다 (시간 값이 두 곳에서 어긋나지 않게)
  assert.deepEqual(petMotionVars(), { '--pet-breathe': '2400ms', '--pet-look': '900ms', '--pet-hop': '400ms', '--pet-alert-hop': '350ms', '--pet-alert-hops': '2' })
})

test('움직임: 겹치면 결재 알림이 이기고, 동작 중 가끔 동작은 버리며, 결재가 연달아 와도 알림은 하나', () => {
  assert.equal(mergeAct(null, 'hop'), 'hop')
  assert.equal(mergeAct(null, 'alert'), 'alert')
  assert.equal(mergeAct('look', 'alert'), 'alert')
  assert.equal(mergeAct('hop', 'alert'), 'alert')
  assert.equal(mergeAct('alert', 'look'), 'alert')
  assert.equal(mergeAct('look', 'hop'), 'look')
  assert.equal(mergeAct('alert', 'alert'), 'alert')
})

test('움직임: 움직임 줄이기·창이 안 보임·끄는 중 하나라도면 멈춘다', () => {
  assert.equal(canPetMove({ isReduced: false, isHidden: false, isDragging: false }), true)
  for (const k of ['isReduced', 'isHidden', 'isDragging'] as const) assert.equal(canPetMove({ isReduced: false, isHidden: false, isDragging: false, [k]: true }), false)
})

const calm = (over: Partial<PetFaceState> = {}): PetFaceState => ({
  now: 1_000_000,
  until: { surprised: 0, happy: 0, worried: 0 },
  isThinking: false,
  isWorking: false,
  hasApproval: false,
  quietSince: 1_000_000,
  ...over,
})

test('표정: 상황마다 맞는 표정, 아무 일 없으면 평소', () => {
  const now = 1_000_000
  assert.equal(pickFace(calm()), 'idle')
  assert.equal(pickFace(calm({ until: { surprised: now + 1, happy: 0, worried: 0 } })), 'surprised')
  assert.equal(pickFace(calm({ until: { surprised: 0, happy: now + 1, worried: 0 } })), 'happy')
  assert.equal(pickFace(calm({ until: { surprised: 0, happy: 0, worried: now + 1 } })), 'worried')
  assert.equal(pickFace(calm({ isThinking: true })), 'thinking')
  assert.equal(pickFace(calm({ isWorking: true })), 'focused')
  assert.equal(pickFace(calm({ quietSince: now - PET_FACE.sleepyMs })), 'sleepy')
})

test('표정: 겹치면 놀람 → 걱정 → 기쁨 → 생각 중 → 집중 → 졸림 순', () => {
  const now = 1_000_000
  const on = (faces: string[]) =>
    calm({
      until: { surprised: faces.includes('surprised') ? now + 1 : 0, happy: faces.includes('happy') ? now + 1 : 0, worried: faces.includes('worried') ? now + 1 : 0 },
      isThinking: faces.includes('thinking'),
      isWorking: faces.includes('focused'),
      quietSince: faces.includes('sleepy') ? now - PET_FACE.sleepyMs : now,
    })
  const order = ['surprised', 'worried', 'happy', 'thinking', 'focused', 'sleepy'] as const
  for (let i = 0; i < order.length - 1; i++) assert.equal(pickFace(on([order[i], order[i + 1]])), order[i], `${order[i]} > ${order[i + 1]}`)
  assert.equal(pickFace(on([...order])), 'surprised')
})

test('표정: 잠깐 표정은 정해진 시간이 지나면 아래 표정으로 돌아간다', () => {
  const at = 1_000_000
  const s = (now: number) => calm({ now, isWorking: true, until: { surprised: at + FLASH_MS.surprised, happy: 0, worried: at + FLASH_MS.worried } })
  assert.equal(FLASH_MS.surprised, 1500)
  assert.equal(FLASH_MS.worried, 3000)
  assert.equal(pickFace(s(at + 1499)), 'surprised')
  assert.equal(pickFace(s(at + 1500)), 'worried')
  assert.equal(pickFace(s(at + 2999)), 'worried')
  assert.equal(pickFace(s(at + 3000)), 'focused')
  assert.equal(nextFaceChange(s(at)), at + 1500)
  assert.equal(nextFaceChange(s(at + 1500)), at + 3000)
  assert.equal(nextFaceChange(s(at + 3000)), null, '일하는 중이면 졸 때가 없다')
})

test('표정: 10분 조용하면 졸고, 결재·대답·직원 작업이 있으면 졸지 않는다', () => {
  const now = 1_000_000
  assert.equal(pickFace(calm({ quietSince: now - PET_FACE.sleepyMs + 1 })), 'idle')
  assert.equal(pickFace(calm({ quietSince: now - PET_FACE.sleepyMs })), 'sleepy')
  assert.equal(nextFaceChange(calm({ quietSince: now - 1000 })), now - 1000 + PET_FACE.sleepyMs)
  assert.equal(nextFaceChange(calm({ quietSince: now - PET_FACE.sleepyMs })), null, '이미 졸고 있으면 더 바뀔 때가 없다')
  const long = now - PET_FACE.sleepyMs * 2
  assert.equal(pickFace(calm({ quietSince: long, hasApproval: true })), 'idle')
  assert.equal(pickFace(calm({ quietSince: long, isThinking: true })), 'thinking')
  assert.equal(pickFace(calm({ quietSince: long, isWorking: true })), 'focused')
  assert.equal(nextFaceChange(calm({ hasApproval: true })), null)
})
