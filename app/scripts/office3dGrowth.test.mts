// 3D 사무실의 계절 행사·회사 방침·동네 성장·도전 과제 규칙과 저장
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { register } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import { after, test } from 'node:test'
import { EMPTY_OFFICE_3D, extra3d, EXTRAS_3D, type Office3dDoc } from '../src/shared/office3d.ts'
import { dropOf, eventsOf, isGift3d, rewardOf, SEASON_ITEM, withGot } from '../src/shared/office3dEvents.ts'
import { canClaim, GOAL_ITEMS, goal3d, goalCounts, GOALS_3D, goalsNow, nextGoalItem, withGoalDone } from '../src/shared/office3dGoals.ts'
import { MOOD_LINES, POLICIES_3D, POLICY_COLORS } from '../src/shared/office3dPolicy.ts'
import { seasonKey, seasonOf, SEASONS_3D } from '../src/shared/office3dSeasons.ts'
import { talkText, type ShortSay } from '../src/shared/office3dTalk.ts'
import { TOWN_MAX, townOf } from '../src/shared/office3dTown.ts'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'office3d-growth-'))
process.env.HOME = path.join(root, 'home')
fs.mkdirSync(process.env.HOME)
const g = globalThis as unknown as { __electron: unknown }
g.__electron = {
  app: { getPath: () => root, getVersion: () => '0.0.0', getLocale: () => 'ko', getAppPath: () => process.cwd(), isPackaged: false, on() {} },
  net: { isOnline: () => true, fetch: () => assert.fail('시험에서는 AI 서버에 묻지 않는다') },
}
register('./officeLoaderHooks.mjs', import.meta.url)
const { Office } = await import('../src/main/office.ts')
const db = await import('../src/main/db.ts')
db.openDb()
const office = new Office({ isNetBack: async () => true })
office.start()
after(() => {
  office.stop()
  db.closeDb()
  fs.rmSync(root, { recursive: true, force: true })
})
const saved = () => office.snapshot().office3d as Office3dDoc
const funds = () => office.snapshot().funds
const NONE = { pals: 0, town: 0 }

test('계절 행사는 정한 날에만 열리고, 해를 넘긴 연말 행사는 한 이름이다', () => {
  const cases: [string, string | null][] = [['2026-03-24', null], ['2026-03-25', 'spring'], ['2026-04-16', 'spring'], ['2026-04-17', null], ['2026-08-16', 'summer'], ['2026-10-16', 'autumn'], ['2026-12-17', null], ['2026-12-31', 'winter'], ['2027-01-08', 'winter'], ['2027-01-09', null]]
  for (const [day, season] of cases) assert.equal(seasonOf(day), season, day)
  assert.deepEqual([seasonKey('2026-12-31'), seasonKey('2027-01-01'), seasonKey('2026-05-01')], ['2026-winter', '2026-winter', null])
})

test('계절 선물은 행사 날에만 열리고 그 철의 가구를 한 번만 준다', () => {
  const day = '2026-12-30'
  assert.ok(eventsOf({ day, tier: 0, isParty: false }).includes('season'))
  assert.ok(!eventsOf({ day: '2026-05-01', tier: 0, isParty: false }).includes('season'))
  assert.ok(rewardOf('season', { day, tier: 0 }) > 0)
  assert.equal(dropOf('season', day, 0, {}), SEASON_ITEM.winter)
  assert.equal(dropOf('season', day, 0, { [SEASON_ITEM.winter]: 1 }), null)
  assert.equal(new Set(SEASONS_3D.map((s) => SEASON_ITEM[s])).size, SEASONS_3D.length)
  assert.deepEqual(withGot(withGot(EMPTY_OFFICE_3D, 'season', day), 'season', '2026-12-31').seasons, ['winter'])
})

test('방침과 계절마다 혼잣말이 있고, 깃발 색이 있다', () => {
  for (const key of [...POLICIES_3D.filter((p) => p !== 'free'), ...SEASONS_3D])
    for (let n = 0; n < MOOD_LINES; n++) {
      const text = talkText(`mood.${key}.${n}` as ShortSay)
      assert.ok(text && !text.includes('mood.'), text)
    }
  assert.equal(Object.keys(POLICY_COLORS).length, POLICIES_3D.length - 1)
})

test('동네는 레벨·평판·땅이 늘면 자라고 줄지 않으며, 다음 점수를 알려 준다', () => {
  assert.deepEqual(townOf({ level: 1, tier: 0, land: 0 }), { stage: 0, next: 2 })
  assert.deepEqual(townOf({ level: 20, tier: 4, land: 3 }), { stage: TOWN_MAX, next: null })
  let last = 0
  for (let level = 1; level <= 20; level++) {
    const { stage } = townOf({ level, tier: Math.floor(level / 5), land: 0 })
    assert.ok(stage >= last)
    last = stage
  }
})

test('도전 과제는 이룬 만큼만 받고 한 번만 받는다. 정한 수를 이루면 가구가 온다', () => {
  assert.equal(new Set(GOALS_3D.map((x) => x.id)).size, GOALS_3D.length)
  const goal = goal3d('dex.3')!
  const from = EXTRAS_3D.filter((e) => e.from && e.from !== 'goal').map((e) => e.id)
  const doc: Office3dDoc = { ...EMPTY_OFFICE_3D, owned: Object.fromEntries(from.slice(0, 3).map((id) => [id, 1])) }
  assert.equal(canClaim(EMPTY_OFFICE_3D, goal, goalCounts(EMPTY_OFFICE_3D, NONE)), false)
  assert.equal(canClaim(doc, goal, goalCounts(doc, NONE)), true)
  assert.equal(goalsNow(doc)[0].id, 'dex.3')
  const once = withGoalDone(doc, goal.id).doc
  assert.equal(canClaim(once, goal, goalCounts(once, NONE)), false)
  assert.equal(goalsNow(once)[0].id, 'dex.8')
  assert.equal(withGoalDone(once, goal.id).doc, once)
  // 보상 가구는 도감 수에 들지 않는다
  let all: Office3dDoc = EMPTY_OFFICE_3D
  const items: string[] = []
  for (const x of GOALS_3D) {
    const r = withGoalDone(all, x.id)
    all = r.doc
    if (r.itemId) items.push(r.itemId)
  }
  assert.deepEqual(items, GOAL_ITEMS.map(([, id]) => id))
  assert.ok(items.every((id) => all.owned[id] === 1 && extra3d(id)))
  assert.deepEqual([goalCounts(all, NONE).dex, nextGoalItem(all)], [0, null])
})

test('메인은 이루지 못한 과제의 보상을 주지 않고, 화면이 보낸 기록도 받지 않는다', () => {
  assert.ok(isGift3d('goal:yard.5'))
  const before = funds()
  assert.equal(office.office3dGift('goal:yard.5').ok, false)
  assert.equal(office.office3dGift('goal:없는것').ok, false)
  assert.equal(funds(), before)
  office.saveOffice3d({ ...saved(), goals: ['yard.5'], seasons: ['winter'] })
  assert.equal(saved().goals?.length ?? 0, 0)
  assert.equal(saved().seasons?.length ?? 0, 0)
})

test('이룬 과제는 한 번만 코인을 주고, 방침과 함께 다시 켜도 남는다', () => {
  const items = Array.from({ length: 5 }, (_, i) => ({ uid: `g${i}`, itemId: 'd3-yard-bench', floor: 0, x: -20 + i * 3, z: 9, rot: 0 as const }))
  db.addLedger(1_000_000_000, 'bonus', '시험')
  for (let i = 0; i < 5; i++) assert.ok(office.buyItem('d3-yard-bench').ok)
  assert.equal(office.saveOffice3d({ ...saved(), items, policy: 'talk' }).ok, true)
  const before = funds()
  assert.equal(office.office3dGift('goal:yard.5').ok, true)
  assert.equal(funds() - before, goal3d('yard.5')!.coins)
  assert.equal(office.office3dGift('goal:yard.5').ok, false)
  assert.equal(funds() - before, goal3d('yard.5')!.coins)
  const again = new Office({ isNetBack: async () => true })
  again.start()
  const doc = again.snapshot().office3d as Office3dDoc
  again.stop()
  assert.deepEqual([doc.goals, doc.policy], [['yard.5'], 'talk'])
})
