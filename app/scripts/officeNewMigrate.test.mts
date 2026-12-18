// 새 사무실 1단계: 서랍 이전 (tech-design 4-6 검증 방법) — 이전 전후 owned 동일·grid 비어 있음·서랍 = owned·백업 복구 바이트 동일·스위치
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
import { drawerCount, EMPTY_SHOP, type ShopState } from '../src/shared/economy.ts'
import { drawerCountV2, emptyOfficeState } from '../src/shared/officeNew/state.ts'
import { isOfficeV2On, OFFICE_BACKUP_KEY, OFFICE_V2_KEY, restoreOfficeMigration, runOfficeMigration } from '../src/main/officeV2Migrate.ts'

// 옛 저장 데이터 모양 그대로 (칸 배치·두 방향 이전을 마친 schema 2 + 켜 둔 소품 + 책상·의자 + 구역 벽지·바닥)
const OLD_SHOP: ShopState = {
  owned: { desk: 4, chair: 4, 'partition-low-fabric': 2, 'partition-wall-glass': 1, 'plant-big': 3, 'wall-brick': 1, 'floor-parquet': 1, 'desk-wood': 1, 'lv-coffee': 1 },
  surfaces: { work: { wallpaper: 'wall-brick', floor: 'floor-parquet' } },
  placed: [],
  grid: [
    { uid: 'd1', itemId: 'desk', floor: 1, gx: 2, gy: 2, rot: 0 },
    { uid: 'd2', itemId: 'desk', floor: 1, gx: 4, gy: 2, rot: 3 },
    { uid: 'c1', itemId: 'chair', floor: 1, gx: 2, gy: 3, rot: 0 },
    { uid: 'p1', itemId: 'partition-low-fabric', floor: 1, gx: 6, gy: 1, rot: 0 },
    { uid: 'p2', itemId: 'partition-wall-glass', floor: 2, gx: 1, gy: 1, rot: 3 },
    { uid: 'k1', itemId: 'lv-coffee', floor: 1, gx: 8, gy: 8, rot: 0, isOn: true },
    { uid: 'g1', itemId: 'plant-big', floor: 2, gx: 3, gy: 5, rot: 0 },
  ],
  gear: { s1: { desk: 'desk-wood' }, s2: { chair: 'chair' } },
  schema: 2,
}

function memDb(shopRaw?: string) {
  const db = new DatabaseSync(':memory:')
  db.exec('CREATE TABLE setting (key TEXT PRIMARY KEY, value TEXT NOT NULL)')
  if (shopRaw !== undefined) db.prepare("INSERT INTO setting (key, value) VALUES ('shop', ?)").run(shopRaw)
  db.prepare("INSERT INTO setting (key, value) VALUES ('companyLevelMax', '7')").run()
  return db
}
const raw = (db: DatabaseSync, key: string) => (db.prepare('SELECT value FROM setting WHERE key = ?').get(key) as { value: string } | undefined)?.value
const keys = (db: DatabaseSync) => (db.prepare('SELECT key FROM setting ORDER BY key').all() as { key: string }[]).map((r) => r.key)
const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0)

test('이전 전후: owned 그대로, grid 비어 있음, 서랍 개수 = owned, 나머지 저장값 그대로', () => {
  const before = JSON.stringify(OLD_SHOP, null, 1) // 들여쓰기가 있는 원문도 그대로 보관되는지 함께 본다
  const db = memDb(before)
  const { shop, office } = runOfficeMigration(db)
  const saved = JSON.parse(raw(db, 'shop')!) as ShopState
  for (const s of [shop, saved]) {
    assert.deepEqual(s.owned, OLD_SHOP.owned)
    assert.equal(sum(s.owned), sum(OLD_SHOP.owned))
    assert.deepEqual(s.grid, [])
    assert.deepEqual(s.placed, [])
    assert.deepEqual(s.surfaces, OLD_SHOP.surfaces)
    assert.deepEqual(s.gear, OLD_SHOP.gear)
    assert.equal(s.schema, 2)
    for (const id of Object.keys(OLD_SHOP.owned)) assert.equal(drawerCount(s, id), OLD_SHOP.owned[id], id)
  }
  assert.deepEqual(office, emptyOfficeState())
  assert.deepEqual(JSON.parse(raw(db, OFFICE_V2_KEY)!), emptyOfficeState())
  for (const id of Object.keys(OLD_SHOP.owned)) assert.equal(drawerCountV2(shop.owned, office, id), OLD_SHOP.owned[id], id)
  // 이전과 상관없는 키는 그대로
  assert.equal(raw(db, 'companyLevelMax'), '7')
  assert.equal(JSON.parse(raw(db, OFFICE_BACKUP_KEY)!).raw, before)
})

test('두 번 돌려도 같다: 새 사무실에서 놓은 배치·첫 백업을 지킨다', () => {
  const db = memDb(JSON.stringify(OLD_SHOP))
  runOfficeMigration(db)
  const backup = raw(db, OFFICE_BACKUP_KEY)
  const placedOffice = { ...emptyOfficeState(), rev: 1, placed: [{ uid: 'n1', itemId: 'partition_fabric_low', floor: 1, x: 1, y: 1, rot: 0 }] }
  db.prepare('UPDATE setting SET value = ? WHERE key = ?').run(JSON.stringify(placedOffice), OFFICE_V2_KEY)
  const again = runOfficeMigration(db)
  assert.deepEqual(again.office, placedOffice)
  assert.equal(raw(db, OFFICE_BACKUP_KEY), backup)
  assert.deepEqual(JSON.parse(raw(db, 'shop')!).owned, OLD_SHOP.owned)
})

test('되돌리기: shop이 이전 전 원문과 바이트까지 같고, 새 키는 지워진다', () => {
  const before = JSON.stringify(OLD_SHOP, null, 2)
  const db = memDb(before)
  const keysBefore = keys(db)
  runOfficeMigration(db)
  assert.notEqual(raw(db, 'shop'), before)
  assert.equal(restoreOfficeMigration(db), true)
  assert.equal(raw(db, 'shop'), before)
  assert.deepEqual(keys(db), keysBefore)
  assert.equal(restoreOfficeMigration(db), false) // 백업이 없으면 아무것도 안 함
  assert.equal(raw(db, 'shop'), before)
  // 되돌린 뒤 다시 이전해도 같은 결과
  runOfficeMigration(db)
  assert.deepEqual(JSON.parse(raw(db, 'shop')!).grid, [])
  assert.equal(JSON.parse(raw(db, OFFICE_BACKUP_KEY)!).raw, before)
})

test('shop 줄이 없던 새 사용자: 빈 상점으로 이전, 되돌리면 shop 줄도 없어진다', () => {
  const db = memDb()
  const { shop } = runOfficeMigration(db)
  assert.deepEqual(shop, { ...EMPTY_SHOP, grid: [], placed: [] })
  assert.equal(JSON.parse(raw(db, OFFICE_BACKUP_KEY)!).raw, null)
  assert.equal(restoreOfficeMigration(db), true)
  assert.equal(raw(db, 'shop'), undefined)
  assert.equal(raw(db, OFFICE_V2_KEY), undefined)
})

test('망가진 저장값이면 던지고 아무 키도 바뀌지 않는다(ROLLBACK), 트랜잭션도 닫힌다', () => {
  const db = memDb('{망가진 JSON')
  const before = keys(db)
  assert.throws(() => runOfficeMigration(db))
  assert.deepEqual(keys(db), before)
  assert.equal(raw(db, 'shop'), '{망가진 JSON')
  db.prepare("INSERT INTO setting (key, value) VALUES ('after', '1')").run() // 다음 쓰기가 된다
  // officeV2가 나중 버전 형식이면 덮어쓰지 않고 던진다
  const db2 = memDb(JSON.stringify(OLD_SHOP))
  db2.prepare('INSERT INTO setting (key, value) VALUES (?, ?)').run(OFFICE_V2_KEY, '{"v":2}')
  assert.throws(() => runOfficeMigration(db2), /모르는 형식 버전/)
  assert.equal(raw(db2, OFFICE_V2_KEY), '{"v":2}')
  assert.deepEqual(JSON.parse(raw(db2, 'shop')!).grid, OLD_SHOP.grid)
})

test('실험 스위치: AI_OFFICE_V2=1 일 때만 켜짐 (기본 꺼짐 → 이전이 돌지 않아 옛 사무실 그대로)', () => {
  assert.equal(isOfficeV2On({}), false)
  assert.equal(isOfficeV2On({ AI_OFFICE_V2: '0' }), false)
  assert.equal(isOfficeV2On({ AI_OFFICE_V2: 'true' }), false)
  assert.equal(isOfficeV2On({ AI_OFFICE_V2: '1' }), true)
  assert.equal(isOfficeV2On(), process.env.AI_OFFICE_V2 === '1')
})
