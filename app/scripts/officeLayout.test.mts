import test from 'node:test'
import assert from 'node:assert/strict'
import { backupOf, layoutFileOf, parseLayoutFile, planLayout, restoreLayout, LAYOUT_KIND, LAYOUT_VERSION } from '../src/main/officeLayout.ts'
import { drawerCount, EMPTY_SHOP, type ShopState } from '../src/shared/economy.ts'
import { InvalidArgsError } from '../src/shared/errors.ts'
import { canPlace } from '../src/shared/iso/place.ts'

const LEVEL = 1
/** 1층의 놓을 수 있는 칸을 찾아 가구를 놓은 상태 */
function withItems(shop: ShopState, ids: string[]): ShopState {
  let cur = shop
  for (const itemId of ids) {
    let done = false
    for (let gy = 0; gy < 40 && !done; gy++)
      for (let gx = 0; gx < 40 && !done; gx++) {
        const it = { itemId, gx, gy, rot: 0 as const }
        if (canPlace({ level: LEVEL, floor: 1, items: cur.grid, owned: cur.owned }, it).ok) {
          cur = { ...cur, grid: [...cur.grid, { uid: `u${cur.grid.length}`, floor: 1, ...it }] }
          done = true
        }
      }
    assert.ok(done, `${itemId} 놓을 칸`)
  }
  return cur
}
let n = 0
const uid = () => `new${++n}`
const shopA = (): ShopState => withItems({ ...EMPTY_SHOP, owned: { fern: 2, cactus: 1 } }, ['fern', 'fern', 'cactus'])

test('저장 → 파일 글 → 읽기 → 같은 배치', () => {
  const file = layoutFileOf(shopA(), LEVEL, 123)
  assert.equal(file.kind, LAYOUT_KIND)
  assert.equal(file.version, LAYOUT_VERSION)
  assert.equal(file.items.length, 3)
  const back = parseLayoutFile(JSON.stringify(file))
  assert.deepEqual(back.items, file.items)
  const plan = planLayout({ ...EMPTY_SHOP, owned: { fern: 2, cactus: 1 } }, LEVEL, back, uid)
  assert.equal(plan.placed, 3)
  assert.deepEqual(plan.missing, [])
  assert.equal(plan.blocked, 0)
  assert.deepEqual(plan.shop.grid.map((g) => `${g.itemId}@${g.gx},${g.gy}`).sort(), shopA().grid.map((g) => `${g.itemId}@${g.gx},${g.gy}`).sort())
})

test('안 가진 가구는 빼고 놓는다 — 산 개수보다 많이 놓이지 않는다', () => {
  const file = layoutFileOf(shopA(), LEVEL, 1)
  const mine: ShopState = { ...EMPTY_SHOP, owned: { fern: 1 } }
  const plan = planLayout(mine, LEVEL, file, uid)
  assert.equal(plan.placed, 1)
  assert.deepEqual(plan.missing.map((m) => [m.itemId, m.count]).sort(), [['cactus', 1], ['fern', 1]])
  assert.equal(plan.shop.grid.length, 1)
  assert.deepEqual(plan.shop.owned, { fern: 1 }, '산 물건은 그대로 (공짜 가구 없음)')
  assert.ok(drawerCount(plan.shop, 'fern') >= 0)
  // 아무것도 안 가졌으면 하나도 안 놓인다
  assert.equal(planLayout(EMPTY_SHOP, LEVEL, file, uid).shop.grid.length, 0)
})

test('층·칸이 안 맞는 가구는 못 놓은 수로 센다 (내 사무실이 더 작을 때)', () => {
  const file = layoutFileOf(shopA(), LEVEL, 1)
  file.items.push({ itemId: 'fern', floor: 9, gx: 1, gy: 1, rot: 0 })
  const plan = planLayout({ ...EMPTY_SHOP, owned: { fern: 3, cactus: 1 } }, LEVEL, file, uid)
  assert.equal(plan.blocked, 1)
  assert.equal(plan.placed, 3)
})

test('종류가 다른·깨진·새 버전 파일은 거절한다', () => {
  for (const bad of ['', 'not json', '[]', 'null', '{}', JSON.stringify({ kind: 'other', version: 1, items: [] }), JSON.stringify({ kind: LAYOUT_KIND, version: 1 }), JSON.stringify({ kind: LAYOUT_KIND, version: 99, items: [] })]) {
    assert.throws(() => parseLayoutFile(bad), InvalidArgsError, bad)
  }
  assert.throws(() => parseLayoutFile('x'.repeat(2_000_000)), InvalidArgsError)
  assert.throws(() => parseLayoutFile(undefined), InvalidArgsError)
})

test('파일 안의 엉뚱한 줄(좌표가 글자 등)은 버리고 나머지만 읽는다', () => {
  const f = parseLayoutFile(JSON.stringify({ kind: LAYOUT_KIND, version: 1, items: [{ itemId: 'fern', floor: 1, gx: 'a', gy: 1, rot: 0 }, { itemId: 'fern', floor: 1, gx: 1, gy: 1, rot: 7 }, null, { itemId: 'fern', floor: 1, gx: 2, gy: 2, rot: 1 }] }))
  assert.equal(f.items.length, 1)
})

test('가구가 아닌 품목 이름은 놓지 않는다', () => {
  const f = parseLayoutFile(JSON.stringify({ kind: LAYOUT_KIND, version: 1, items: [{ itemId: 'wall-cream', floor: 1, gx: 1, gy: 1, rot: 0 }, { itemId: '없는물건', floor: 1, gx: 1, gy: 1, rot: 0 }] }))
  const plan = planLayout({ ...EMPTY_SHOP, owned: { 'wall-cream': 1 } }, LEVEL, f, uid)
  assert.equal(plan.placed, 0)
  assert.equal(plan.blocked, 2)
})

test('벽지·바닥: 산 것만, 칸 종류가 맞을 때만', () => {
  const f = parseLayoutFile(JSON.stringify({ kind: LAYOUT_KIND, version: 1, items: [], surfaces: { work: { wallpaper: 'wall-cream', floor: 'wall-cream' }, lounge: { wallpaper: 'wall-brick' } } }))
  const plan = planLayout({ ...EMPTY_SHOP, owned: { 'wall-cream': 1 } }, LEVEL, f, uid)
  assert.equal(plan.shop.surfaces.work?.wallpaper, 'wall-cream')
  assert.equal(plan.shop.surfaces.work?.floor, undefined, '벽지를 바닥 칸에 못 쓴다')
  assert.equal(plan.shop.surfaces.lounge?.wallpaper, undefined)
  assert.equal(plan.surfacesSkipped, 2)
})

test('되돌리기: 방금 전 배치로 — 그사이 없어진 가구는 건너뛴다', () => {
  const before = shopA()
  const backup = backupOf(before, 5)
  const changed = planLayout(before, LEVEL, layoutFileOf(withItems({ ...EMPTY_SHOP, owned: { fern: 2, cactus: 1 } }, ['cactus']), LEVEL, 1), uid).shop
  assert.equal(changed.grid.length, 1)
  const restored = restoreLayout(changed, LEVEL, backup)
  assert.deepEqual(restored.grid.map((g) => g.itemId).sort(), ['cactus', 'fern', 'fern'])
  const poorer = restoreLayout({ ...changed, owned: { fern: 1, cactus: 1 } }, LEVEL, backup)
  assert.equal(poorer.grid.filter((g) => g.itemId === 'fern').length, 1, '산 개수를 넘겨 되돌리지 않는다')
})

test('산 것 없이 놓여 있던 가구(예전 기본 책상·의자)도 저장했다 그대로 불러오면 빠지지 않는다 — 놓여 있던 개수까지만', () => {
  // owned에 없는 desk·chair가 놓여 있는 사무실 (예전 버전 기본 자리)
  const legacy = { ...withItems({ ...EMPTY_SHOP, owned: { fern: 1, desk: 1, chair: 1 } }, ['desk', 'chair', 'fern']), owned: { fern: 1 } }
  const file = layoutFileOf(legacy, LEVEL, 1)
  const plan = planLayout(legacy, LEVEL, file, uid)
  assert.deepEqual(plan.missing, [], '지금 놓여 있는 기본 책상·의자는 없는 가구가 아니다')
  assert.equal(plan.placed, 3)
  // 파일에 책상이 더 있어도 놓여 있던 개수(1)를 넘겨 생기지 않는다
  file.items.push({ itemId: 'desk', floor: 1, gx: 30, gy: 30, rot: 0 })
  const more = planLayout(legacy, LEVEL, file, uid)
  assert.equal(more.shop.grid.filter((g) => g.itemId === 'desk').length, 1)
  assert.deepEqual(more.missing, [{ itemId: 'desk', count: 1 }])
  // 바꾼 뒤 되돌리기도 그대로 돌아온다
  const backup = backupOf(legacy, 9)
  const emptied = planLayout(legacy, LEVEL, { ...file, items: [] }, uid).shop
  assert.equal(emptied.grid.length, 0)
  const restored = restoreLayout(emptied, LEVEL, backup)
  assert.deepEqual(restored.grid.map((g) => g.itemId).sort(), ['chair', 'desk', 'fern'])
})
