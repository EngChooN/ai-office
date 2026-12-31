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
const { ALBUM_MAX, BUILD_LABEL, GIFTS, GRADE_PRICE, LAND_PRICES, roomCost, extra3d } = await import('../src/shared/office3d.ts')
const { WISH_COINS } = await import('../src/shared/office3dWishes.ts')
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
  assert.equal(funds(), start - roomCost(room) - LAND_PRICES[0])
  // 같은 내용을 다시 저장해도 돈은 그대로다
  assert.ok(office.saveOffice3d(doc()).ok)
  assert.equal(funds(), start - roomCost(room) - LAND_PRICES[0])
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

test('방 단계는 값만큼 빠지고, 되돌리면 같은 값이 돌아온다', () => {
  const start = funds()
  assert.ok(office.saveOffice3d({ ...doc(), grades: { lobby: 3 } }).ok)
  assert.equal(funds(), start - GRADE_PRICE[2] - GRADE_PRICE[3])
  assert.ok(office.saveOffice3d({ ...doc(), grades: {} }).ok)
  assert.equal(funds(), start)
})

test('평판이 모자라면 평판 물건을 살 수 없다', () => {
  const before = funds()
  assert.equal(office.buyItem('d3-goldTree').ok, false)
  assert.equal(funds(), before)
})

test('손님 선물은 하루 손님 수만큼이고, 저장해 둔 꾸미기는 다시 켜도 남는다', () => {
  const before = funds()
  assert.ok(office.office3dGift().ok)
  assert.equal(office.office3dGift().ok, false)
  assert.equal(funds(), before + GIFTS[0])
  // 없는 사건과 모르는 이름은 받지 않는다
  assert.equal(office.office3dGift('party').ok, false)
  assert.equal(office.office3dGift('nope' as 'gift').ok, false)
  assert.equal(funds(), before + GIFTS[0])
  assert.match(doc().founded ?? '', /^\d{4}-\d{2}-\d{2}$/)
  assert.deepEqual(db.loadOffice3d(), doc())
})

test('선물 가구는 살 수 없고, 이뤄지지 않은 소원은 받을 수 없다', () => {
  const before = funds()
  assert.equal(office.buyItem('d3-luckyCat').ok, false)
  assert.equal(office.office3dGift('wish:nobody').ok, false)
  assert.equal(funds(), before)
})

test('소원을 들어주면 코인을 한 번만 받는다', () => {
  const id = office.hire({ name: '하나', role: '담당', avatar: 0, model: 'sonnet', cwd: '', systemPrompt: '', approvalMode: 'ask', teamId: null, labIds: [] } as never).id
  const fresh = office as unknown as { office3d: ReturnType<typeof doc>; freshenWishes(): void }
  fresh.freshenWishes()
  assert.equal(doc()?.wishes?.open.length, 1)
  fresh.office3d = { ...doc()!, wishes: { day: doc()!.wishes!.day, open: [{ id, kind: 'yard' }], done: {} } }
  const before = funds()
  assert.equal(office.office3dGift(`wish:${id}`).ok, false)
  // 화면이 보낸 소원은 받지 않는다
  assert.ok(office.saveOffice3d({ ...doc()!, wishes: undefined }).ok)
  assert.equal(doc()?.wishes?.open[0].kind, 'yard')
  assert.ok(office.buyItem('d3-yard-bench').ok)
  const spent = funds()
  const at = { x: -4, z: 11, rot: 0 as const }
  assert.ok(office.saveOffice3d({ ...doc()!, items: [...doc()!.items, { uid: 'bench', itemId: 'd3-yard-bench', floor: 0, ...at }] }).ok)
  assert.ok(office.office3dGift(`wish:${id}`).ok)
  assert.equal(funds(), spent + WISH_COINS)
  assert.equal(office.office3dGift(`wish:${id}`).ok, false)
  assert.ok(spent < before)
  assert.deepEqual(doc()?.wishes?.done, { [id]: ['yard'] })
})

test('앨범: 사진만 받고, 같은 순간은 한 번만, 가득 차면 오래된 것부터 비운다', () => {
  const image = 'data:image/jpeg;base64,/9j/4AAQ'
  assert.equal(office.saveOffice3dPhoto('level:3', 'https://example.com/a.jpg').ok, false)
  assert.equal(office.saveOffice3dPhoto('nope', image).ok, false)
  assert.equal(office.saveOffice3dPhoto('move:1', image).ok, false)
  assert.ok(office.saveOffice3dPhoto('move:4', image).ok)
  assert.ok(office.saveOffice3dPhoto('move:4', null).ok)
  assert.ok(office.saveOffice3dPhoto('level:3', image).ok)
  const [first] = office.office3dAlbum()
  office.saveOffice3dPhoto('level:3', `${image}AAAA`)
  assert.deepEqual(office.office3dAlbum(), [first])
  for (let i = 0; i < ALBUM_MAX; i++) office.saveOffice3dPhoto(`shot:${1e12 + i}`, image)
  assert.equal(office.office3dAlbum().length, ALBUM_MAX)
  assert.equal(office.office3dAlbum().some((p) => p.key === 'level:3'), false)
  assert.ok(office.saveOffice3dPhoto(`shot:${1e12}`, null).ok)
  assert.equal(office.office3dAlbum().length, ALBUM_MAX - 1)
})

test('본뜬 방을 놓으면 물어본 값만큼만 빠지고, 다시 놓을 때는 모자란 것만 산다', async () => {
  const { layPrint, quotePrint, quoteTotal, STARTER_PRINTS } = await import('../src/shared/office3dPrints.ts')
  const [print] = STARTER_PRINTS
  let seq = 0
  const leftOf = (id: string) => (doc().owned[id] ?? 0) - doc().items.filter((i) => i.itemId === id).length
  const lay = (x: number) => {
    const q = quotePrint(print, { leftOf, hasFinish: () => false, level: office.snapshot().company.level, tier: 0, isFree: false })
    const before = funds()
    for (const i of q.need) assert.ok(office.buyItem(print.items[i].itemId).ok)
    const laid = layPrint(print, 1, [x, 0, 0, 0], [...q.have, ...q.need], () => `print${seq++}`, false)
    assert.ok(office.saveOffice3d({ ...doc(), rooms: [...doc().rooms, laid.room], items: [...doc().items, ...laid.items] }).ok)
    assert.equal(before - funds(), quoteTotal(q))
    return { q, laid }
  }
  db.addLedger(5e8, 'bonus', '시험')
  const first = lay(-20)
  assert.equal(first.q.need.length, print.items.length)
  // 첫 방의 가구를 거두면 두 번째 방은 가진 것으로 채운다
  const uids = new Set(first.laid.items.map((i) => i.uid))
  assert.ok(office.saveOffice3d({ ...doc(), items: doc().items.filter((i) => !uids.has(i.uid)) }).ok)
  assert.equal(lay(-10).q.need.length, 0)
})
