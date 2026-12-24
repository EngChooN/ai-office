// 두 방향으로 옮기기 (office-renewal/design-final.md 3단계) — 순수 함수 toTwoDir + 시작 시 1회 DB 옮기기
// DB는 실제 sqlite(메모리)로 트랜잭션까지 돌린다
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
import { drawerCount, EMPTY_SHOP, type ShopState } from '../src/shared/economy.ts'
import { cellsOf, specOf, type GridItem, type Rot } from '../src/shared/iso/furniture.ts'
import { canPlace } from '../src/shared/iso/place.ts'
import { seatSetOf, seatsOf } from '../src/shared/iso/seats.ts'
import { toTwoDir } from '../src/shared/iso/twoDir.ts'
import { runTwoDirMigration, TWO_DIR_BACKUP_KEY, TWO_DIR_FLAG_KEY } from '../src/main/isoTwoDirMigrate.ts'

// Lv.1 = 8×8, 회의실 (4..7, 0..3), 출입구 (4,7)
const L1 = 1
// Lv.10 1층 = 19×18, 회의실 (7..15, 0..3), 계단 (0..1, 0..1), 출입구 (7,17)
const L10 = 10
const g = (uid: string, itemId: string, gx: number, gy: number, rot: Rot): GridItem => ({ uid, itemId, floor: 1, gx, gy, rot })
const pose = (items: readonly GridItem[]) => items.map(({ uid, gx, gy, rot }) => [uid, gx, gy, rot])
const isTwoDir = (items: readonly GridItem[]) => items.every((it) => it.rot === 0 || it.rot === 3)

/** 같은 층·같은 layer끼리 칸이 겹치는 쌍 */
function overlaps(items: readonly GridItem[]) {
  const seen = new Map<string, string>()
  const out: string[] = []
  for (const it of items)
    for (const c of cellsOf(it)) {
      const k = `${it.floor}:${specOf(it.itemId).layer}:${c.gx},${c.gy}`
      if (seen.has(k)) out.push(`${seen.get(k)}×${it.uid}`)
      else seen.set(k, it.uid)
    }
  return out
}

test('r1→r3 · r2→r0, gx·gy 그대로. 이미 r0·r3인 것은 손대지 않는다', () => {
  const grid = [g('p1', 'prop-plant', 0, 5, 1), g('p2', 'prop-trash', 2, 5, 2), g('p3', 'prop-lamp', 0, 6, 0), g('p4', 'prop-plant', 2, 6, 3)]
  const r = toTwoDir(grid, L1)
  assert.deepEqual(r.stowed, [])
  assert.deepEqual(pose(r.grid), [['p1', 0, 5, 3], ['p2', 2, 5, 0], ['p3', 0, 6, 0], ['p4', 2, 6, 3]])
  assert.equal(r.grid[2], grid[2])
  assert.equal(r.grid[3], grid[3])
})

test('멱등: 두 번 돌려도 같고, 두 번째는 서랍에 넣는 것이 없다', () => {
  const grid = [g('p1', 'prop-plant', 0, 6, 1), g('d', 'desk', 0, 4, 2), g('c', 'chair', 1, 5, 2), g('p2', 'prop-trash', 3, 6, 2)]
  const once = toTwoDir(grid, L1)
  assert.ok(isTwoDir(once.grid))
  const twice = toTwoDir(once.grid, L1)
  assert.deepEqual(twice.grid, once.grid)
  assert.deepEqual(twice.stowed, [])
})

test('책상 세트 180°: 의자 r2→r0·r1→r3, 책상 짝·홀 정리, 의자는 계속 책상을 본다', () => {
  // r2 의자가 아래에서 위 책상을 봄 → 위아래가 바뀌고 의자가 위에서 아래 책상을 봄
  const a = toTwoDir([g('d', 'desk', 0, 4, 2), g('c', 'chair', 1, 5, 2)], L1)
  assert.deepEqual(pose(a.grid), [['d', 0, 5, 0], ['c', 0, 4, 0]])
  // r1 의자가 오른쪽에서 세로 책상을 봄 → 의자가 왼쪽에서 r3으로
  const b = toTwoDir([g('d', 'desk', 1, 4, 1), g('c', 'chair', 2, 4, 1)], L1)
  assert.deepEqual(pose(b.grid), [['d', 2, 4, 3], ['c', 1, 5, 3]])
  // r1 의자 + 가로 책상(r0) → 책상은 r2가 됐다가 r0으로
  const c = toTwoDir([g('d', 'desk', 0, 5, 0), g('c', 'chair', 2, 5, 1)], L1)
  assert.deepEqual(pose(c.grid), [['d', 1, 5, 0], ['c', 0, 5, 3]])
  for (const r of [a, b, c]) {
    assert.deepEqual(r.stowed, [])
    assert.ok(isTwoDir(r.grid))
    assert.deepEqual(seatSetOf(r.grid, 'c').map((it) => it.uid).sort(), ['c', 'd'])
    assert.equal(seatsOf(r.grid)[0].hasDesk, true)
  }
  // 의자는 r0·r3인데 책상만 r2 → 책상만 r0 (발자국 같음), 세트 그대로
  const d = toTwoDir([g('d', 'desk', 0, 5, 2), g('c', 'chair', 0, 4, 0)], L1)
  assert.deepEqual(pose(d.grid), [['d', 0, 5, 0], ['c', 0, 4, 0]])
})

test('겹침 없음: 앞서 옮긴 결과 위에서 하나씩 검사 — 세트가 새로 차지할 칸에 다른 가구가 있으면 세트는 서랍, 그 가구는 옮겨진다', () => {
  // 세트 (d,c): 180° 돌면 책상이 (0..1, 5)로 내려와 (0,5)가 새 칸. 거기에 r1 화분 — 화분은 제자리 r3, 세트는 서랍
  const grid = [g('d', 'desk', 0, 4, 2), g('c', 'chair', 1, 5, 2), g('p', 'prop-plant', 0, 5, 1)]
  const r = toTwoDir(grid, L1)
  assert.deepEqual(r.stowed.map((it) => it.uid), ['d', 'c'])
  assert.deepEqual(pose(r.grid), [['p', 0, 5, 3]])
  assert.deepEqual(overlaps(r.grid), [])
})

test('겹침 없음: 섞인 rot이 빽빽한 배치도 옮긴 뒤 칸이 겹치지 않고, 남은 가구마다 놓기 검사 통과', () => {
  const grid = realistic()
  const r = toTwoDir(grid, L10)
  assert.ok(isTwoDir(r.grid))
  assert.deepEqual(overlaps(r.grid), [])
  for (const it of r.grid) assert.deepEqual(canPlace({ level: L10, floor: it.floor, items: r.grid }, it, it.uid), { ok: true }, it.uid)
})

test('방 밖으로 나가면 서랍(삭제 아님): 맨 아래 줄 r2 책장은 r0이면 서는 자리가 방 밖', () => {
  const grid = [g('b', 'bookshelf', 0, 11, 2), g('p', 'prop-plant', 0, 5, 1)]
  assert.deepEqual(canPlace({ level: L1, floor: 1, items: [] }, grid[0]), { ok: true })
  const shop: ShopState = { ...EMPTY_SHOP, owned: { bookshelf: 1, 'prop-plant': 1 }, grid }
  assert.equal(drawerCount(shop, 'bookshelf'), 0)
  const r = toTwoDir(grid, L1)
  assert.deepEqual(r.stowed, [grid[0]])
  assert.deepEqual(pose(r.grid), [['p', 0, 5, 3]])
  const after: ShopState = { ...shop, grid: r.grid }
  assert.deepEqual(after.owned, shop.owned)
  assert.equal(drawerCount(after, 'bookshelf'), 1)
})

/** 실제에 가까운 배치 (Lv.10 1층): 마주 보는 섬·세로 세트·r0/r3 세트·책상 없는 의자·소파 */
function realistic(): GridItem[] {
  return [
    // 마주 보는 섬: 위는 r0 세트, 아래는 r2 세트
    g('d1', 'desk', 3, 8, 0), g('c1', 'chair', 3, 7, 0),
    g('d2', 'desk', 3, 9, 2), g('c2', 'chair', 4, 10, 2),
    g('d3', 'desk', 5, 8, 0), g('c3', 'chair', 6, 7, 0),
    g('d4', 'lv-folding-desk', 5, 9, 2), g('c4', 'lv-folding-chair', 5, 10, 2),
    // 세로 세트: r1 의자 (오른쪽에서 왼쪽 책상을 봄) · r3 의자
    g('d5', 'desk', 10, 8, 1), g('c5', 'chair', 11, 8, 1),
    g('d6', 'desk', 13, 8, 3), g('c6', 'chair', 12, 9, 3),
    // r2 세트
    g('d7', 'desk', 14, 12, 2), g('c7', 'chair', 14, 13, 2),
    // r1 의자 + 가로 책상
    g('d8', 'desk', 5, 14, 0), g('c8', 'chair', 7, 14, 1),
    // 책상 없는 의자 · 소파 · 소품
    g('c9', 'chair', 16, 16, 1),
    g('s1', 'sofa-green', 2, 16, 2),
    g('p1', 'prop-plant', 17, 7, 1),
  ]
}

test('자리 잃은 직원 0: 섞인 rot 책상 세트 배치에서 자리 수·책상 자리 수가 옮기기 전후 같다', () => {
  const grid = realistic()
  for (const it of grid) assert.deepEqual(canPlace({ level: L10, floor: 1, items: grid }, it, it.uid), { ok: true }, `처음 배치 ${it.uid}`)
  const before = seatsOf(grid)
  const r = toTwoDir(grid, L10)
  const after = seatsOf(r.grid)
  assert.deepEqual(r.stowed, [])
  assert.equal(after.length, before.length)
  assert.equal(after.filter((s) => s.hasDesk).length, before.filter((s) => s.hasDesk).length)
  assert.equal(before.filter((s) => s.hasDesk).length, 8)
  // 같은 의자가 그대로 자리 (uid 기준)
  assert.deepEqual(after.map((s) => s.uid).sort(), before.map((s) => s.uid).sort())
  for (const s of after) assert.ok(s.face === 0 || s.face === 3, s.uid)
  for (const c of ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8']) assert.equal(seatSetOf(r.grid, c).length, 2, c)
})

// ── 시작 시 1회 (DB 트랜잭션) ───────────────────────────

function memDb(shop: unknown) {
  const db = new DatabaseSync(':memory:')
  db.exec('CREATE TABLE setting (key TEXT PRIMARY KEY, value TEXT NOT NULL)')
  if (shop !== undefined) db.prepare("INSERT INTO setting (key, value) VALUES ('shop', ?)").run(typeof shop === 'string' ? shop : JSON.stringify(shop))
  return db
}
const read = (db: DatabaseSync, key: string) => {
  const row = db.prepare('SELECT value FROM setting WHERE key = ?').get(key) as { value: string } | undefined
  return row ? JSON.parse(row.value) : undefined
}
const OLD: ShopState = { ...EMPTY_SHOP, owned: { desk: 1, chair: 1, 'prop-plant': 1 }, grid: [g('d', 'desk', 0, 4, 2), g('c', 'chair', 1, 5, 2), g('p', 'prop-plant', 2, 6, 1)], schema: 2 }

test('옮기기 DB: 백업(shop.backup.v2-rot)에 옛 shop, 플래그 남김, 두 번 돌려도 같음', () => {
  const db = memDb(OLD)
  const first = runTwoDirMigration(db, { level: L1 })
  assert.deepEqual(read(db, 'shop'), first)
  assert.ok(isTwoDir(first.grid))
  assert.deepEqual(first.owned, OLD.owned)
  assert.deepEqual(read(db, TWO_DIR_BACKUP_KEY).shop, OLD)
  assert.ok(read(db, TWO_DIR_FLAG_KEY))
  // 두 번째: 플래그가 있어 아무것도 안 함 (r1이 새로 생겨도 건드리지 않는다 — 1회)
  const backup = read(db, TWO_DIR_BACKUP_KEY)
  const tampered = { ...first, grid: [...first.grid, g('x', 'prop-plant', 0, 6, 1)] }
  db.prepare("UPDATE setting SET value = ? WHERE key = 'shop'").run(JSON.stringify(tampered))
  assert.deepEqual(runTwoDirMigration(db, { level: L1 }), tampered)
  assert.deepEqual(read(db, TWO_DIR_BACKUP_KEY), backup)
})

test('옮기기 DB: 칸 배치 전(schema 없음)이면 플래그도 안 남김, 실패하면 되돌린다', () => {
  const pre = memDb({ ...OLD, schema: undefined })
  assert.equal(runTwoDirMigration(pre, { level: L1 }).grid[0].rot, 2)
  assert.equal(read(pre, TWO_DIR_FLAG_KEY), undefined)
  assert.equal(read(pre, TWO_DIR_BACKUP_KEY), undefined)

  const broken = memDb('{망가진 JSON')
  assert.throws(() => runTwoDirMigration(broken, { level: L1 }))
  assert.equal(read(broken, TWO_DIR_BACKUP_KEY), undefined)
  assert.equal(read(broken, TWO_DIR_FLAG_KEY), undefined)
  // 트랜잭션이 닫혀 다음 쓰기가 된다
  broken.exec(`UPDATE setting SET value = '${JSON.stringify(OLD)}' WHERE key = 'shop'`)
  assert.ok(isTwoDir(runTwoDirMigration(broken, { level: L1 }).grid))
})
