// 새 사무실 1단계: 목록(JSON) 검사·레벨 표 확장·legacy 아이템·저장 상태 읽기 (tech-design 4-2~4-4)
import assert from 'node:assert/strict'
import { test } from 'node:test'
import ribbon from '../../docs/design-refresh/office-new/ribbon-pixellab/manifest.json' with { type: 'json' }
import { SHOP_ITEMS } from '../src/shared/economy.ts'
import { DICT } from '../src/shared/i18n/dict/index.ts'
import { solve, worldOf } from '../src/shared/iso/partitionJoin.ts'
import { LEVEL_TABLE } from '../src/shared/officeLevel.ts'
import { CATALOG, footOf, legacyItemIds, officeLevels, resolveItem, shopItemsV2, unlockedItemIds, type Catalog } from '../src/shared/officeNew/catalog.ts'
import { drawerV2, emptyOfficeState, parseOfficeState, partitionsOf } from '../src/shared/officeNew/state.ts'
import { validateCatalog, type ValidateEnv } from '../src/shared/officeNew/validate.ts'
import { MATERIALS } from '../src/renderer/map/iso/partitionArt.ts'

const ENV: ValidateEnv = {
  nameKeys: new Set(Object.keys(DICT)),
  art: { 'partition-temp': new Set(Object.keys(MATERIALS)), ribbon: new Set(Object.keys(ribbon.parts)) },
  maxLevel: LEVEL_TABLE.length,
}
const clone = (): Catalog => structuredClone(CATALOG)

test('앱에 들어 있는 목록 전체가 검사를 통과한다', () => {
  assert.deepEqual(validateCatalog(CATALOG, ENV), [])
})

test('목록 검사가 일부러 넣은 오류를 모두 잡는다', () => {
  const cases: [string, (c: Catalog) => void, RegExp][] = [
    ['아이템 id 중복', (c) => c.items.push({ ...c.items[0] }), /id 중복/],
    ['없는 번역 키', (c) => (c.items[0].nameKey = 'office.item.nope'), /번역 키 없음/],
    ['없는 그림', (c) => (c.items[0].art = { sheet: 'partition-temp', frame: 'marble' }), /그림 없음/],
    ['파티션 두 칸', (c) => (c.items[0].size = [2, 1]), /한 칸/],
    ['파티션 높이 오타', (c) => (c.items[0].partition = { height: 'mid' as 'low', material: 'fabric' }), /partition 값/],
    ['목록에 legacy 아이템', (c) => (c.items[0].acquire = { shop: false, legacy: true }), /상점 아이템/],
    ['레벨 범위 밖', (c) => c.levels.push({ level: 21, unlockItems: [], unlockRooms: [] }), /범위 밖/],
    ['레벨 표에 없는 아이템', (c) => c.levels[0].unlockItems.push('ghost'), /없는 아이템/],
    ['레벨 표와 unlockLevel 어긋남', (c) => (c.items[0].unlockLevel = 2), /unlockLevel/],
    ['파츠 id 중복', (c) => c.parts.push({ ...c.parts[0] }), /id 중복/],
    ['파츠 없는 부위 그림', (c) => (c.parts[0].art = { sheet: 'ribbon', part: 'cape' }), /그림 없음/],
    ['파츠 해금 값 오타', (c) => (c.parts[0].acquire = { type: 'gift' } as never), /acquire.type/],
    ['상점 파츠 가격 0', (c) => (c.parts[6].acquire = { type: 'shop', price: 0 }), /shop price/],
    ['레벨 파츠 레벨 99', (c) => (c.parts[6].acquire = { type: 'level', level: 99 }), /level 값/],
    ['필수 부위 기본 파츠 없음', (c) => (c.parts[1].acquire = { type: 'level', level: 3 }), /기본 지급 파츠가 하나도 없음/],
    ['변환 표 빈칸', (c) => delete c.lookMap.look.top['4'], /look.top.4: 빈칸/],
    ['변환 표가 잠긴 파츠', (c) => (c.lookMap.look.head['5'] = 'head_beret'), /기본 지급이 아님/],
    ['변환 표 부위 어긋남', (c) => (c.lookMap.choice.top['0'] = 'hair_ribbon'), /hair 부위/],
    ['변환 표 필수 부위 비움', (c) => (c.lookMap.choice.shoes['1'] = null), /필수 부위를 비울 수 없음/],
    ['발 기준점 표 열 범위 밖', (c) => (c.style.footMeasured['13']['9'] = 56), /열 9 범위 밖/],
    ['발 기준점 값 튐', (c) => (c.style.footMeasured['13']['5'] = 40), /3점 넘게/],
  ]
  for (const [name, mutate, re] of cases) {
    const c = clone()
    mutate(c)
    const errs = validateCatalog(c, ENV)
    assert.ok(errs.some((e) => re.test(e)), `${name}: ${JSON.stringify(errs)}`)
  }
})

test('레벨 표는 LEVEL_TABLE 값을 그대로 쓰고 새 필드만 붙인다', () => {
  const rows = officeLevels()
  assert.equal(rows.length, LEVEL_TABLE.length)
  rows.forEach((r, i) => {
    const { level, unlockItems, unlockRooms, ...rest } = r
    assert.equal(level, i + 1)
    assert.deepEqual(rest, LEVEL_TABLE[i])
    assert.ok(Array.isArray(unlockItems) && Array.isArray(unlockRooms))
  })
  assert.deepEqual([...unlockedItemIds(1)], ['partition_fabric_low'])
  assert.equal(unlockedItemIds(4).size, 4)
})

test('옛 품목은 모두 legacy(서랍 전용)로 읽히고 상점에는 절대 나오지 않는다', () => {
  const ids = legacyItemIds()
  assert.ok(ids.size >= SHOP_ITEMS.length)
  for (const id of ids) {
    const def = resolveItem(id)
    assert.ok(def, id)
    if (CATALOG.items.some((i) => i.id === id)) continue
    assert.equal(def.acquire.legacy, true, id)
    assert.equal(def.acquire.shop, false, id)
    assert.equal(def.nameKey, `item.${id}.name`)
  }
  const shop = shopItemsV2(20)
  assert.ok(shop.every((i) => !i.acquire.legacy))
  assert.equal(shopItemsV2(1).length, 1)
  assert.equal(resolveItem('없는-품목'), undefined)
})

test('서랍 목록: 개수 = owned − 놓인 수, 새 그림 없는 것은 legacy 표시', () => {
  const office = { ...emptyOfficeState(), placed: [{ uid: 'a', itemId: 'partition_fabric_low', floor: 1, x: 2, y: 2, rot: 0 as const }] }
  const d = drawerV2({ partition_fabric_low: 3, 'partition-low-fabric': 1, 'wall-cream': 1, gone: 0 }, office)
  assert.deepEqual(d.find((x) => x.itemId === 'partition_fabric_low'), { itemId: 'partition_fabric_low', count: 2, legacy: false })
  assert.deepEqual(d.find((x) => x.itemId === 'partition-low-fabric'), { itemId: 'partition-low-fabric', count: 1, legacy: true })
  assert.equal(d.find((x) => x.itemId === 'gone'), undefined)
})

test('놓인 파티션이 이음 규칙(partitionJoin) 입력으로 그대로 이어진다', () => {
  const office = emptyOfficeState()
  const put = (uid: string, itemId: string, x: number, y: number, floor = 1) => office.placed.push({ uid, itemId, floor, x, y, rot: 0 })
  put('1', 'partition_fabric_low', 0, 0)
  put('2', 'partition_fabric_low', 1, 0)
  put('3', 'partition_glass_low', 0, 1)
  put('4', 'partition_wood_tall', 5, 5)
  put('5', 'partition_fabric_low', 0, 0, 2)
  put('6', 'desk', 3, 3)
  const list = partitionsOf(office, 1)
  assert.equal(list.length, 4)
  const solved = solve(worldOf(list), list, 'layered')
  const at = (gx: number, gy: number) => solved.find((s) => s.p.gx === gx && s.p.gy === gy)!
  assert.equal(at(0, 0).shape, 'corner') // 천 + 천(동) + 유리(남): 높이가 같으면 재질이 달라도 이어짐
  assert.equal(at(5, 5).shape, 'single') // 높이가 다른 높은 파티션은 따로
})

test('발 기준점: 기본은 모든 칸 (36,57), 실측 보정은 켤 때만', () => {
  assert.deepEqual(footOf(13, 5), [36, 57])
  assert.deepEqual(footOf(13, 5, { useMeasured: true }), [36, 56])
  assert.deepEqual(footOf(16, 8, { useMeasured: true }), [36, 58])
  assert.deepEqual(footOf(17, 0, { useMeasured: true }), [36, 57])
  const n = Object.values(CATALOG.style.footMeasured).reduce((s, cols) => s + Object.keys(cols).length, 0)
  assert.equal(n, 14) // 걷기 10장 + 착석 4장 (asset-rules 4-4)
  assert.deepEqual(CATALOG.style.staffFoot, ribbon.anchor)
  assert.equal(CATALOG.style.staffCell, ribbon.canvas[0])
})

test('저장 상태 읽기: 빈 칸 채우기, 모양이 틀리거나 모르는 버전이면 거절', () => {
  assert.deepEqual(parseOfficeState({ v: 1 }), emptyOfficeState())
  const good = { ...emptyOfficeState(), rev: 3, placed: [{ uid: 'u', itemId: 'x', floor: 2, x: 1, y: 1, rot: 3 }], staffLook: { s1: { parts: { hair: 'hair_ribbon' }, colors: {} } } }
  assert.deepEqual(parseOfficeState(JSON.parse(JSON.stringify(good))), good)
  assert.throws(() => parseOfficeState({ v: 2 }), /모르는 형식 버전/)
  assert.throws(() => parseOfficeState(null), /객체가 아님/)
  assert.throws(() => parseOfficeState({ v: 1, placed: [{ uid: 'u', itemId: 'x', floor: 0, x: 0, y: 0, rot: 0 }] }), /placed\[0\]/)
  assert.throws(() => parseOfficeState({ v: 1, placed: [{ uid: 'u', itemId: 'x', floor: 1, x: 0, y: 0, rot: 5 }] }), /placed\[0\]/)
  const dupUid = { uid: 'u', itemId: 'x', floor: 1, x: 0, y: 0, rot: 0 }
  assert.throws(() => parseOfficeState({ v: 1, placed: [dupUid, { ...dupUid, x: 1 }] }), /uid 중복/)
  assert.throws(() => parseOfficeState({ v: 1, unlockedParts: [1] }), /unlockedParts/)
  assert.throws(() => parseOfficeState({ v: 1, surfaces: { floorTiles: {} } }), /surfaces/)
})
