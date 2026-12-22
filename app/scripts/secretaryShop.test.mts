// 비서: 상점·꾸미기 (docs/design-refresh/v2-asks-2026-12/plan-secretary.md 2-1 묶음 3·2-2)
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { EMPTY_SHOP, isInSeason, priceOf, SHOP_ITEMS, type MissionsView, type ShopState } from '../src/shared/economy.ts'
import type { OfficeSnapshot, SecretaryCard } from '../src/shared/types.ts'
import { BATCH_METHOD } from '../src/shared/secretaryTools.ts'
import { SecretaryDesk } from '../src/main/secretaryCore.ts'
import { failedResult, guardStep } from '../src/main/secretaryGuard.ts'
import { freeSpot, shopText } from '../src/main/secretaryShop.ts'
import * as shopGrid from '../src/main/shopGrid.ts'

const LEVEL = 6 // 2층이 생기는 레벨
const buyable = (category: string) => SHOP_ITEMS.filter((i) => i.category === category && i.minLevel <= LEVEL && isInSeason(i)).sort((a, b) => a.price - b.price)
const wall = buyable('wallpaper')[0]
const chair = buyable('chair')[0]
const sofa = buyable('furniture').find((i) => /소파/.test(i.name))!
const missions = { daily: [{ key: 'mission:x', label: '말 걸기', reward: 100, target: 1, progress: 1, isClaimed: false }, { key: 'mission:y', label: '덜 함', reward: 1, target: 2, progress: 1, isClaimed: false }], achievements: [], titles: [{ id: 'open', label: '열림', from: '' }], titleId: null } as unknown as MissionsView

/** 실제 앱처럼 사고 놓는 작은 회사 */
function setup(funds: number, shop: ShopState = structuredClone(EMPTY_SHOP)) {
  const snap = { shop, funds, company: { level: LEVEL }, staff: [{ id: 's1', name: '가', kind: 'hired', approvals: [] }], tasks: [] } as unknown as OfficeSnapshot
  const calls: string[] = []
  let n = 0
  let buyFails = ''
  const desk = new SecretaryDesk({
    call: (method, args) => {
      calls.push(method)
      const id = String(args[0])
      if (method === 'buyItem') {
        if (buyFails) return { ok: false, message: buyFails }
        snap.funds -= priceOf(SHOP_ITEMS.find((i) => i.id === id)!)
        snap.shop = { ...snap.shop, owned: { ...snap.shop.owned, [id]: (snap.shop.owned[id] ?? 0) + 1 } }
        return { ok: true, message: '' }
      }
      if (method === 'placeGridItem') snap.shop = shopGrid.placeGridItem(snap.shop, LEVEL, `u${++n}`, id, ...(args.slice(1) as [number, number, number, number]))
      return undefined
    },
    now: () => Date.now(),
    newId: () => `c${++n}`,
    currentText: () => null,
    applyEdit: () => ({ method: 'updateStaff', args: [] }),
    funds: () => snap.funds,
    guard: (m, a, planned) => guardStep(snap, m, a, planned, () => missions),
    cardChanged: () => {},
  })
  return { desk, snap, calls, failBuy: (m: string) => (buyFails = m), propose: (...steps: [string, ...unknown[]][]) => desk.propose({ steps: steps.map(([method, ...args]) => ({ method, args })) }) }
}
const cardOf = (r: ReturnType<SecretaryDesk['propose']>): SecretaryCard => (assert.ok('card' in r, JSON.stringify(r)), r.card)
const errorOf = (r: ReturnType<SecretaryDesk['propose']>): string => (assert.ok('error' in r, JSON.stringify(r)), r.error)

test('"2층에 소파 사서 놔 줘": 값·남는 돈이 보이는 주의 카드 하나로 되고, [실행]하면 사서 놓인다', async () => {
  const s = setup(1_000_000_000)
  const spot = freeSpot(s.snap.shop, LEVEL, sofa.id, 2)!
  assert.ok(shopText(s.snap, { query: '소파', floor: 2 }).includes(`placeGridItem("${sofa.id}", 2, ${spot.gx}, ${spot.gy}, ${spot.rot})`))
  const card = cardOf(s.propose(['buyItem', sofa.id], ['placeGridItem', sofa.id, 2, spot.gx, spot.gy, spot.rot]))
  assert.equal(card.risk, 'caution')
  assert.equal(card.status, 'pending')
  assert.deepEqual(s.calls, [], '[실행] 전에는 사지 않는다')
  const won = (v: number) => v.toLocaleString('ko-KR')
  assert.ok(card.steps[0].detail.includes(won(priceOf(sofa))) && card.steps[0].detail.includes(won(1_000_000_000 - priceOf(sofa))), card.steps[0].detail)
  assert.ok(card.impact?.some((l) => l.key === 'secretary.impact.spend') && !card.impact.some((l) => l.key === 'secretary.impact.noMoney'))
  assert.equal((await s.desk.run(card.id))?.status, 'done')
  assert.deepEqual(s.snap.shop.grid.map((g) => [g.itemId, g.floor]), [[sofa.id, 2]])
})

test('돈은 카드 전체 합계로 본다 — 하나씩은 살 수 있어도 합쳐서 모자라면 거절, 묶음도 같다', () => {
  const s = setup(priceOf(sofa) * 2 - 1)
  cardOf(s.propose(['buyItem', sofa.id]))
  assert.match(errorOf(s.propose(['buyItem', sofa.id], ['buyItem', sofa.id])), /모자라요/)
  assert.match(errorOf(s.desk.propose({ steps: [{ method: BATCH_METHOD, items: [{ method: 'buyItem', args: [sofa.id] }, { method: 'buyItem', args: [sofa.id] }] }] })), /모자라요/)
  const two = cardOf(setup(priceOf(sofa) * 2).propose(['buyItem', sofa.id], ['buyItem', sofa.id]))
  assert.match(two.steps[1].detail, /→ 코인 0$/m)
})

test('안 가진 것·종류가 다른 것·없는 직원·잠긴 칭호는 카드가 되지 않고, 앞 단계에서 사면 된다', () => {
  const s = setup(1_000_000_000)
  const no: [string, ...unknown[]][] = [
    ['buyItem', 'nope'], ['applySurface', 'work', 'wallpaper', wall.id], ['applySurface', 'lounge', 'floor', null], ['applySurface', 'work', 'wallpaper'], ['setGear', 's1', 'chair', chair.id], ['setGear', 'zz', 'chair', null],
    ['claimMission', 'mission:y'], ['claimMission', 'zz'], ['setTitle', 'locked'], ['placeGridItem', sofa.id, 1, 3, 3, 0], ['placeItem', sofa.id], ['placeItem', wall.id],
  ]
  for (const step of no) errorOf(s.propose(step))
  errorOf(s.propose(['buyItem', wall.id], ['applySurface', 'work', 'floor', wall.id]))
  assert.equal(cardOf(s.propose(['buyItem', wall.id], ['applySurface', 'work', 'wallpaper', wall.id], ['applySurface', 'meeting', 'wallpaper', wall.id])).steps.length, 3)
  cardOf(s.propose(['buyItem', chair.id], ['setGear', 's1', 'chair', chair.id]))
  assert.equal(cardOf(s.propose(['claimMission', 'mission:x'])).risk, 'normal')
  cardOf(s.propose(['setTitle', 'open']))
  // 벽지·의자는 두 번 사지 않는다
  assert.match(errorOf(s.propose(['buyItem', wall.id], ['buyItem', wall.id])), /이미/)
  assert.deepEqual(s.calls, [])
})

test('막힌 자리면 놓을 수 있는 자리를 알려 주고, 같은 카드에서 먼저 놓은 가구와 겹치지 않는다', () => {
  const s = setup(1_000_000_000)
  const spot = freeSpot(s.snap.shop, LEVEL, sofa.id, 1)!
  const at = [1, spot.gx, spot.gy, spot.rot] as const
  const e = errorOf(s.propose(['buyItem', sofa.id], ['buyItem', sofa.id], ['placeGridItem', sofa.id, ...at], ['placeGridItem', sofa.id, ...at]))
  const m = /placeGridItem\("[^"]+", (\d+), (\d+), (\d+), (\d)\)/.exec(e)
  assert.ok(m, e)
  cardOf(s.propose(['buyItem', sofa.id], ['buyItem', sofa.id], ['placeGridItem', sofa.id, ...at], ['placeGridItem', sofa.id, ...m.slice(1).map(Number)]))
  assert.match(errorOf(s.propose(['buyItem', sofa.id], ['placeGridItem', sofa.id, 99, 1, 1, 0])), /층/)
})

test('안 됐는데 "완료"로 보이지 않는다: 사기 실패 · 그사이 돈이 줄거나 값이 오른 때', async () => {
  assert.equal(failedResult('buyItem', { ok: false, message: '모자라요' }), '모자라요')
  assert.equal(failedResult('claimMission', { ok: true, message: '받았어요' }), null)
  const a = setup(1_000_000_000)
  const card = cardOf(a.propose(['buyItem', wall.id], ['applySurface', 'work', 'wallpaper', wall.id]))
  a.failBuy('지금은 못 사요')
  const failed = (await a.desk.run(card.id))!
  assert.deepEqual([failed.status, failed.steps[0].error, failed.steps[1].status], ['failed', '지금은 못 사요', 'skipped'])

  const b = setup(priceOf(sofa))
  const poor = cardOf(b.propose(['buyItem', sofa.id]))
  b.snap.funds = 0
  assert.equal((await b.desk.run(poor.id))?.status, 'failed')
  assert.deepEqual(b.calls, [])

  const c = setup(1_000_000_000)
  const cheap = cardOf(c.propose(['buyItem', sofa.id]))
  cheap.steps[0].price = 1 // 카드에 보인 값이 더 쌌던 것처럼 (특가가 끝남)
  assert.match((await c.desk.run(cheap.id))?.steps[0].error ?? '', /값이 올라/)
  assert.deepEqual(c.calls, [])
})
