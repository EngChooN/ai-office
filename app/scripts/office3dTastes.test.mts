// 직원 취향: 정해지는 법·바꾸기·저장 확인·소원, 그리고 AI에게 보내는 글에 섞이지 않는 것
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { register } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import { after, test } from 'node:test'
import { EXTRAS_3D, type Office3dDoc } from '../src/shared/office3d.ts'
import { checkTastes, isClash, LIKES, likesItem, TASTES, tasteAt, tastesOf, withTaste, type Taste, type TastePair } from '../src/shared/office3dTastes.ts'
import { MURMURS } from '../src/shared/office3dTalk.ts'
import { wishOrder } from '../src/shared/office3dWishes.ts'
import { REST_MENU, STAND_MENU } from '../src/renderer/map/office3d/acts3d.ts'
import { catOf } from '../src/renderer/map/office3d/catalog3d.ts'
import { TOYS } from '../src/renderer/map/office3d/toys3d.ts'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'office3d-tastes-'))
process.env.HOME = path.join(root, 'home')
fs.mkdirSync(process.env.HOME)
let userData = root
const g = globalThis as unknown as { __electron: unknown }
g.__electron = {
  app: { getPath: () => userData, getVersion: () => '0.0.0', getLocale: () => 'ko', getAppPath: () => process.cwd(), isPackaged: false, on() {} },
  safeStorage: { isEncryptionAvailable: () => false },
  net: { isOnline: () => true, fetch: () => assert.fail('시험에서는 AI 서버에 묻지 않는다') },
}
register('./officeLoaderHooks.mjs', import.meta.url)
const { Office } = await import('../src/main/office.ts')
const db = await import('../src/main/db.ts')
const { DICT } = await import('../src/shared/i18n/dict/index.ts')
const { startLocalMcp, stopLocalMcp } = await import('../src/main/mcp/localMcp.ts')
await startLocalMcp()
after(() => {
  stopLocalMcp()
  fs.rmSync(root, { recursive: true, force: true })
})
const IDS = Array.from({ length: 200 }, (_, i) => `staff-${i}`)

test('정하지 않은 직원도 늘 같은 두 가지를 갖고, 열두 가지가 고루 나온다', () => {
  const count = new Map<Taste, number>()
  for (const id of IDS) {
    const [a, b] = tastesOf(id)
    assert.ok(!isClash(a, b))
    assert.deepEqual(tastesOf(id), [a, b])
    for (const k of [a, b]) count.set(k, (count.get(k) ?? 0) + 1)
  }
  assert.equal(count.size, TASTES.length)
  assert.ok(Math.min(...count.values()) >= 15, JSON.stringify([...count]))
  assert.deepEqual(tastesOf('a', { a: ['nap', 'book'] }), ['nap', 'book'])
})

test('새로 고르면 먼저 고른 것이 빠지고, 어울리지 않는 둘은 함께 남지 않는다', () => {
  assert.deepEqual(withTaste(['plant', 'nap'], 'book'), ['nap', 'book'])
  assert.deepEqual(withTaste(['plant', 'nap'], 'nap'), ['plant', 'nap'])
  assert.deepEqual(withTaste(['plant', 'morning'], 'night'), ['plant', 'night'])
  for (const a of TASTES) for (const b of TASTES) if (!isClash(a, b)) for (const k of TASTES) assert.ok(!isClash(...withTaste([a, b], k)))
})

test('저장하기 전에 이상한 취향은 거른다', () => {
  assert.deepEqual(checkTastes({ a: ['nap', 'book'] }), { a: ['nap', 'book'] })
  for (const bad of [null, [], { a: ['nap'] }, { a: ['nap', 'nap'] }, { a: ['morning', 'night'] }, { a: ['nap', '없는 것'] }, { a: 'nap' }]) assert.equal(checkTastes(bad), null)
})

test('취향마다 실제로 있는 기구·몸짓·말만 쓰고, 좋아하는 가구가 하나는 있다', () => {
  const acts = new Set([...REST_MENU, ...STAND_MENU].map(([k]) => k as string))
  for (const k of TASTES) {
    const { toys = [], acts: mine = [] } = LIKES[k]
    assert.deepEqual(toys.filter((m) => !TOYS[m]), [], k)
    assert.deepEqual(mine.filter((m) => !acts.has(m)), [], k)
    assert.ok(EXTRAS_3D.some((e) => likesItem([k], e.model, catOf(e.id))), k)
    for (let i = 0; i < MURMURS[`like_${k}`]; i++) assert.ok(`d3.talk.me.like_${k}.${i}` in DICT)
    for (const part of ['', '.rest', '.like']) assert.ok(`d3.taste.${k}${part}` in DICT)
  }
  assert.deepEqual(tasteAt(['morning', 'nap'], 9), ['morning', 'nap'])
  assert.deepEqual(tasteAt(['morning', 'night'], 2), ['night'])
  assert.deepEqual(tasteAt(['morning', 'nap'], 15), ['nap'])
})

test('취향이 정한 소원을 먼저 빈다', () => {
  assert.deepEqual(wishOrder('a', { a: ['plant', 'sporty'] }).slice(0, 2), ['plant', 'fun'])
  assert.equal(new Set(wishOrder('a')).size, wishOrder('a').length)
})

/** 새 회사에서 취향을 정하고 일을 시켰을 때 AI에게 간 것 전부 */
function sentWith(pair: TastePair) {
  userData = fs.mkdtempSync(path.join(root, 'ud-'))
  db.openDb()
  const office = new Office({ isNetBack: async () => true })
  office.start()
  try {
    const { id } = office.hire({ name: '윤서', role: '개발', avatar: 0, provider: 'claude', model: 'default', cwd: root, systemPrompt: '꼼꼼히 일한다', approvalMode: 'default', teamId: null })
    const doc = () => office.snapshot().office3d as Office3dDoc
    assert.ok(office.saveOffice3d({ ...doc(), tastes: { [id]: pair } }).ok)
    // 옛 화면이 취향을 빼고 보내도 지워지지 않는다
    const { tastes: _, ...old } = doc()
    assert.ok(office.saveOffice3d(old as Office3dDoc).ok)
    assert.deepEqual(doc().tastes, { [id]: pair })
    const sent: unknown[] = []
    const { rt } = (office as unknown as { manager: { workers: Map<string, { rt: { start(o: unknown): void; send(...a: unknown[]): void } }> } }).manager.workers.get(id)!
    rt.start = (o) => void sent.push(o)
    rt.send = (...a) => void sent.push(a)
    office.instruct(id, '화면 고치기', { kind: 'user' }, [], '', true)
    return JSON.stringify(sent).replaceAll(id, '직원').replaceAll(userData, '폴더').replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, 'id').replace(/\d{1,2}:\d{2}(:\d{2})?/g, '시각').replace(/Bearer [0-9a-f]+/g, '접속할 때마다 새로 만드는 값')
  } finally {
    office.stop()
    db.closeDb()
  }
}
test('취향을 바꿔도 AI에게 보내는 글은 한 글자도 달라지지 않는다', () => {
  const plant = sentWith(['plant', 'nap'])
  assert.ok(plant.includes('꼼꼼히 일한다') && plant.includes('화면 고치기'))
  assert.equal(sentWith(['music', 'game']), plant)
})
