// 3D 사무실 저장: 방·땅 값, 3D 물건 사기, 손님 선물, 다시 켰을 때
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { register } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import { after, test } from 'node:test'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'office3d-save-'))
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
const { BUILD_LABEL, GIFT_COINS, LAND_PRICE, roomCost, extra3d } = await import('../src/shared/office3d.ts')
db.openDb()
const office = new Office({ isNetBack: async () => true })
office.start()
after(() => {
  office.stop()
  db.closeDb()
  fs.rmSync(root, { recursive: true, force: true })
})
const doc = () => office.snapshot().office3d
const funds = () => office.snapshot().funds
const room = { id: 'built:a', floor: 1, kind: 'lounge' as const, r: [0, 0, 4, 5] as [number, number, number, number] }

test('코인이 모자라면 방을 짓지 못하고 아무것도 바뀌지 않는다', () => {
  const before = funds()
  db.addLedger(-before, 'purchase', '비우기')
  assert.equal(office.saveOffice3d({ ...doc(), rooms: [room] }).ok, false)
  assert.deepEqual([doc().rooms.length, funds()], [0, 0])
})

test('방과 땅은 값만큼 빠지고, 허물면 같은 값이 돌아온다', () => {
  db.addLedger(5e8, 'bonus', '시험')
  const start = funds()
  assert.ok(office.saveOffice3d({ ...doc(), rooms: [room], land: 1 }).ok)
  assert.equal(funds(), start - roomCost(room) - LAND_PRICE)
  // 같은 내용을 다시 저장해도 돈은 그대로다
  assert.ok(office.saveOffice3d(doc()).ok)
  assert.equal(funds(), start - roomCost(room) - LAND_PRICE)
  assert.ok(office.saveOffice3d({ ...doc(), rooms: [], land: 0 }).ok)
  assert.equal(funds(), start)
  // 짓고 허문 것은 '상점에서 사기' 미션에 들지 않는다
  assert.equal(db.countLedgerKind('purchase', 0, BUILD_LABEL), 1)
})

test('3D 물건은 사야 놓을 수 있고 저장 내용으로 개수를 늘릴 수 없다', () => {
  const item = { uid: 'a', itemId: 'd3-yard-oak', floor: 0, x: 0, z: 0, rot: 0 as const }
  assert.equal(office.saveOffice3d({ ...doc(), owned: { 'd3-yard-oak': 9 }, items: [item] }).ok, false)
  const before = funds()
  assert.ok(office.buyItem('d3-yard-oak').ok)
  assert.equal(funds(), before - extra3d('d3-yard-oak')!.price)
  assert.ok(office.saveOffice3d({ ...doc(), items: [item] }).ok)
  assert.equal(office.saveOffice3d({ ...doc(), items: [item, { ...item, uid: 'b' }] }).ok, false)
})

test('손님 선물은 하루 한 번이고, 저장해 둔 꾸미기는 다시 켜도 남는다', () => {
  const before = funds()
  assert.ok(office.office3dGift().ok)
  assert.equal(office.office3dGift().ok, false)
  assert.equal(funds(), before + GIFT_COINS)
  assert.deepEqual(db.loadOffice3d(), doc())
})
