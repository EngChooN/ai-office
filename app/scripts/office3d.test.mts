// 3D 사무실의 계산 부분: 층·방 배치, 생김새 연결, 상태 → 자리, 길 찾기 — npm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { windowMove, windowWidthOf } from '../src/renderer/features/officeWindowRule.ts'

const { planOffice, insideFoot, NO_TEAM_ROOM } = await import('../src/renderer/map/office3d/plan3d.ts')
const { personLook, HAIR_3D, TOP_3D, BOTTOMS_3D, SHOES_3D, HEAD_3D } = await import('../src/renderer/map/office3d/look3d.ts')
const { actOf, roomFor } = await import('../src/renderer/map/office3d/state3d.ts')
const { makeNav } = await import('../src/renderer/map/office3d/nav3d.ts')
const { PL_SLOTS } = await import('../src/shared/pixelLabLook.ts')
const { officeOf } = await import('../src/shared/officeLevel.ts')

type Size = number[]
/** 층마다 팀 인원 수를 주면 층 자료를 만든다 (맨 끝 none명은 소속 없음) */
const floorsOf = (sizes: Size[], none = 0) =>
  sizes.map((teams, i) => ({
    floor: i + 1,
    teams: teams.map((_, k) => ({ id: `t${i}-${k}`, kind: 'hired' as const, floor: i + 1 })),
    staff: [
      ...teams.flatMap((n, k) => Array.from({ length: n }, (_, m) => ({ id: `s${i}-${k}-${m}`, teamId: `t${i}-${k}` }))),
      ...(i === 0 ? Array.from({ length: none }, (_, m) => ({ id: `n${m}`, teamId: null })) : []),
    ],
  }))
type Plan = ReturnType<typeof planOffice>
const overlaps = (a: readonly number[], b: readonly number[]) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]

function checkPlan(plan: Plan, input: ReturnType<typeof floorsOf>, name: string) {
  for (const f of plan.floors) {
    const staff = input.find((x) => x.floor === f.floor)!.staff.map((s) => s.id).sort()
    assert.deepEqual(f.rooms.flatMap((r) => r.staffIds).sort(), staff, `${name} ${f.floor}층: 직원이 한 번씩만 배정된다`)
    f.rooms.forEach((a, i) => {
      for (const b of f.rooms.slice(i + 1)) assert.ok(!overlaps(a.r, b.r), `${name} ${f.floor}층: ${a.id}·${b.id} 겹침`)
      for (let x = a.r[0]; x < a.r[2]; x++) for (let z = a.r[1]; z < a.r[3]; z++) assert.ok(insideFoot(f.foot, x, z), `${name} ${f.floor}층: ${a.id}가 건물 밖`)
      assert.ok(a.isOpen || a.door, `${name}: ${a.id}에 문이 없다`)
    })
    assert.equal(f.rooms.filter((r) => r.kind === 'meet').length, 1, `${name} ${f.floor}층: 회의실은 하나`)
    if (f.floor > 1) {
      const below = plan.floors.find((x) => x.floor === f.floor - 1)!
      for (const r of f.foot) for (let x = r[0]; x < r[2]; x++) for (let z = r[1]; z < r[3]; z++) assert.ok(insideFoot(below.foot, x, z), `${name} ${f.floor}층이 떠 있다 (${x},${z})`)
    }
  }
}

const CASES: [string, Size[], number][] = [
  ['빈 회사', [[]], 0],
  ['한 팀', [[3]], 0],
  ['작은 팀 여럿', [[1, 1, 1, 1, 1]], 2],
  ['큰 팀', [[24]], 0],
  ['팀 열둘', [[4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4]], 3],
  ['고르게', [[6, 4], [5, 5], [8], [3, 3, 3], [2]], 1],
  ['위층이 큼', [[2], [12, 12, 12], [20, 8], [9, 9, 9, 9], [30]], 0],
]

test('모든 레벨·팀 구성에서 방이 겹치지 않고 직원이 빠지지 않는다', () => {
  for (let level = 1; level <= 20; level++)
    for (const [name, sizes, none] of CASES) {
      const n = officeOf(level).floors
      const input = floorsOf(Array.from({ length: n }, (_, i) => sizes[i] ?? []), none)
      checkPlan(planOffice(level, input), input, `Lv.${level} ${name}`)
    }
})

test('소속 없는 직원은 따로 방을 쓰고, 1층에는 늘 로비와 대표실이 있다', () => {
  const plan = planOffice(7, floorsOf([[2], []], 2))
  assert.deepEqual(plan.floors[0].rooms.find((r) => r.id === NO_TEAM_ROOM)?.staffIds, ['n0', 'n1'])
  for (const level of [1, 4, 5, 20]) {
    const kinds = planOffice(level, floorsOf(Array.from({ length: officeOf(level).floors }, () => [1]))).floors[0].rooms.map((r) => r.kind)
    assert.ok(kinds.includes('lobby') && kinds.includes('boss'), `Lv.${level}`)
  }
})

test('앱에서 고를 수 있는 머리·옷·신발·모자가 모두 3D 모형에 이어져 있다', () => {
  const maps = { hair: HAIR_3D, top: TOP_3D, bottoms: BOTTOMS_3D, shoes: SHOES_3D, head: HEAD_3D }
  for (const gender of ['female', 'male'] as const)
    for (const [part, map] of Object.entries(maps)) for (const id of PL_SLOTS[gender][part as keyof typeof maps]) if (id) assert.ok(map[gender][id], `${gender} ${part} ${id}`)
  assert.match(personLook(0).hair, /^#/)
})

const idle = { id: 'a', status: 'idle' as const, approvals: [], progress: undefined, awaitingTeam: undefined, backgroundWaiting: undefined }
type In = Parameters<typeof actOf>[0]
const as = (o: object) => ({ ...idle, ...o }) as unknown as In

test('상태가 자리를 정한다: 회의 > 확인 필요 > 문제 > 일 > 쉼', () => {
  const live = [{ status: 'running' as const, participantIds: ['a'] }]
  assert.deepEqual(actOf(as({}), []), { act: 'rest', mark: null })
  assert.equal(actOf(as({ status: 'offline' }), []).act, 'off')
  assert.equal(actOf(as({ status: 'netWait' }), []).act, 'work')
  assert.deepEqual(actOf(as({ status: 'error' }), []), { act: 'stop', mark: 'stop' })
  assert.deepEqual(actOf(as({ approvals: [{}] }), []), { act: 'wait', mark: 'ask' })
  assert.deepEqual(actOf(as({ status: 'working', approvals: [{}] }), live), { act: 'meet', mark: 'ask' }, '회의 중에도 묻는 표시는 남는다')
  assert.equal(actOf(as({ status: 'working' }), [{ status: 'done' as never, participantIds: ['a'] }]).act, 'work', '끝난 회의에는 남지 않는다')
})

test('정문에서 모든 방으로, 방에서 회의실로 걸어갈 수 있다', () => {
  for (const level of [1, 5, 7, 13, 20]) {
    const plan = planOffice(level, floorsOf(Array.from({ length: officeOf(level).floors }, () => [4, 4])))
    for (const f of plan.floors) {
      const entry = f.floor === 1 ? [-2, -1, 0, 1].map((x) => `h${x},${plan.gate[1]}`) : []
      const nav = makeNav(f, [], entry)
      const mid = (r: Plan['floors'][0]['rooms'][0]) => [(r.r[0] + r.r[2]) / 2 + 0.1, (r.r[1] + r.r[3]) / 2 + 0.1] as const
      const meet = f.rooms.find((r) => r.kind === 'meet')!
      for (const r of f.rooms) {
        if (r !== meet) assert.ok(nav.route(mid(r), mid(meet)), `Lv.${level} ${f.floor}층 ${r.id} → 회의실`)
        if (f.floor === 1) assert.ok(nav.route([plan.gate[0], 12.6], mid(r)), `Lv.${level} 정문 → ${r.id}`)
      }
    }
  }
  assert.ok(roomFor(planOffice(7, floorsOf([[2], [2]])).floors[1], 's1-0-0', 'wait', 0)?.staffIds.includes('s1-0-0'), '위층은 제 자리에서 기다린다')
})

test('사무실에서 다른 화면은 창으로 열고, 메뉴판·안내·업무 모드는 본문을 바꾼다', () => {
  const move = { from: 'map', to: 'inbox', isWorkMode: false, isGuide: false, isDirect: false } as const
  assert.equal(windowMove(move), 'window')
  assert.equal(windowMove({ ...move, isDirect: true }), 'page')
  assert.equal(windowMove({ ...move, isGuide: true }), 'page')
  assert.equal(windowMove({ ...move, isWorkMode: true }), 'page')
  assert.equal(windowMove({ ...move, to: 'map' }), 'none')
  assert.equal(windowMove({ ...move, from: 'today' }), 'none', '사무실이 아닌 화면에서는 끼어들지 않는다')
})

test('기능 칸은 대화처럼 읽는 화면은 좁게, 상점·설정처럼 펼치는 화면은 넓게 연다', () => {
  assert.ok(windowWidthOf('talk') < windowWidthOf('shop'))
  assert.equal(windowWidthOf('config'), windowWidthOf('shop'))
  assert.equal(windowWidthOf(undefined), windowWidthOf('talk'))
})
