// 프로젝트 건물(벽돌·단계)과 목표 고르기(보상·이용권) 규칙
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { checkDoc, docCost, EMPTY_OFFICE_3D, type Office3dDoc } from '../src/shared/office3d.ts'
import { BRICKS, checkSites, grownSites, KIND_OF_START, shownSites, SITE_KINDS, sitesOf, SITE_STEPS, sizeOf, START_KEYS, stageOfBricks } from '../src/shared/office3dSites.ts'
import { arePassesOk, checkStart, passesLeft, payStarts, START_DONE_COINS, START_PLANS, START_STEP_COINS, type Start3d } from '../src/shared/office3dStarts.ts'
import { STAFF_MARKET } from '../src/shared/staffPack.ts'
import { DICT } from '../src/shared/i18n/dict/index.ts'
import type { Lab, Task } from '../src/shared/types.ts'

const lab = (id: string, more: Partial<Lab> = {}): Lab => ({ id, name: id, color: '#fff', goal: '', cwd: null, leadId: null, memberIds: [], refDocs: [], ...more })
let n = 0
const task = (more: Partial<Task> = {}): Task => ({ id: `t${n++}`, title: 't', detail: '', status: 'done', assigneeId: 'a', teamId: null, labId: 'L', result: '했어요', createdAt: 0, updatedAt: n, ...more })
const doc = (more: Partial<Office3dDoc> = {}): Office3dDoc => ({ ...EMPTY_OFFICE_3D, ...more })
const file = [{ id: 'f' }] as never

test('벽돌은 업무의 크기로 센다', () => {
  assert.equal(sizeOf(task()), 'small')
  assert.equal(sizeOf(task({ resultFiles: file })), 'normal')
  assert.equal(sizeOf(task({ plan: {} as never })), 'big')
  const p = task()
  assert.equal(sizeOf(p, [task({ parentId: p.id }), task({ parentId: p.id, assigneeId: 'b' })]), 'big')
  assert.equal(sizeOf(p, [task({ parentId: p.id }), task({ parentId: p.id })]), 'small')
})
test('단계는 모은 벽돌로 정해진다', () => {
  assert.deepEqual([0, 2, 3, 4, 5, 14, 15, 35, 70, 119, 120, 999].map(stageOfBricks), [-1, -1, 0, 0, 1, 1, 2, 3, 4, 4, 5, 5])
  assert.deepEqual([...SITE_STEPS], [3, 5, 15, 35, 70, 120])
})
test('간단한 일만으로는 천천히 자라고, 프로젝트 없는 일·연습·손으로 옮긴 카드·나눠 맡긴 일은 세지 않는다', () => {
  const tasks = [...Array.from({ length: 14 }, () => task()), task({ labId: null }), task({ isPractice: true }), task({ result: '' }), task({ parentId: 't0' }), task({ status: 'review' })]
  const [s] = sitesOf([lab('L')], tasks, doc())
  assert.equal(s.bricks, 14 * BRICKS.small)
  assert.equal(s.stage, 1)
  assert.equal(s.left, 1)
  assert.equal(sitesOf([lab('L')], [task(), task()], doc()).length, 0)
})
test('목표로 시작하면 할 일 하나에 한 단계씩, 할 일 수를 바꿔도 마지막은 5단계다', () => {
  for (const total of [3, 5, 7]) {
    const cards = Array.from({ length: total }, () => task({ status: 'todo', result: '' }))
    const d = doc({ starts: { L: { key: 'app', steps: cards.map((c) => c.id), paid: [], at: 1 } } })
    const stages = Array.from({ length: total + 1 }, (_, k) => sitesOf([lab('L')], cards.map((c, i) => (i < k ? { ...c, status: 'done' as const, result: 'x' } : c)), d)[0].stage)
    assert.equal(stages[0], 0)
    assert.equal(stages[total], 5)
    if (total === 5) assert.deepEqual(stages, [0, 1, 2, 3, 4, 5])
  }
})
test('직접 적은 할 일이 간단하면 벽돌로만 센다', () => {
  const cards = [task(), task({ resultFiles: file })]
  const at = (list: Task[]) => sitesOf([lab('L')], list, doc({ starts: { L: { key: 'free', steps: list.map((c) => c.id), paid: [], at: 1 } } }))[0].stage
  assert.equal(at([cards[0], task({ status: 'todo' })]), 0)
  assert.equal(at([cards[1], task({ status: 'todo' })]), 2)
})
test('한 번 자란 건물은 작아지지 않고, 3단계를 넘긴 프로젝트를 끝내면 마지막 장면이 된다', () => {
  const sites = (stage: number, endedAt?: number) => sitesOf([lab('L', { endedAt })], [], doc({ sites: { look: {}, seen: { L: stage } } }))[0].stage
  assert.equal(sites(4), 4)
  assert.equal(sites(2, 9), 2)
  assert.equal(sites(3, 9), 6)
  // 마지막 장면을 본 뒤 다시 열면 5단계로 돌아온다
  assert.equal(sites(6), 5)
})
test('길가에는 여섯 채: 직접 고른 것이 먼저, 나머지는 최근 순서', () => {
  const labs = Array.from({ length: 9 }, (_, i) => lab(`L${i}`))
  const tasks = labs.flatMap((l) => Array.from({ length: 5 }, () => task({ labId: l.id })))
  const all = sitesOf(labs, tasks, doc())
  assert.deepEqual(shownSites(all, doc()).map((s) => s.id), ['L8', 'L7', 'L6', 'L5', 'L4', 'L3'])
  assert.deepEqual(shownSites(all, doc({ sites: { look: {}, seen: {}, pins: ['L0', '없음'] } })).map((s) => s.id), ['L0', 'L8', 'L7', 'L6', 'L5', 'L4'])
  // 처음 켠 날은 옛 기록을 한꺼번에 보여 주지 않는다
  assert.equal(grownSites(all, doc()).length, 0)
  assert.equal(grownSites(all, doc({ sites: { look: {}, seen: { L0: 1 } } })).length, 8)
})
test('건물 모습은 아는 값만 저장한다', () => {
  assert.deepEqual(checkSites({ look: { a: { kind: 'rocket', color: 'coral', x: 1 } }, seen: { a: 2 }, pins: ['a', 'a'], isNameHidden: true }), { look: { a: { kind: 'rocket', color: 'coral' } }, seen: { a: 2 }, pins: ['a'], isNameHidden: true })
  for (const bad of [null, {}, { look: { a: { kind: 'castle' } }, seen: {} }, { look: {}, seen: { a: 9 } }, { look: {}, seen: {}, pins: Array(7).fill('a') }]) assert.equal(checkSites(bad), null)
  const shop = { owned: {} }
  const prev = doc({ sites: { look: {}, seen: { a: 1 } }, starts: { a: { key: 'app', steps: [], paid: [], at: 1 } } })
  // 옛 화면이 모르고 보내도 남고, 화면은 목표 기록을 바꾸지 못한다
  const { sites: _, ...old } = prev
  assert.deepEqual(checkDoc({ ...old, starts: {} }, prev, shop)?.sites, prev.sites)
  assert.deepEqual(checkDoc({ ...old, starts: {} }, prev, shop)?.starts, prev.starts)
})
test('보상은 할 일마다 한 번, 다 이루면 한 번', () => {
  const cards = Array.from({ length: 5 }, () => task())
  const start: Start3d = { key: 'app', steps: cards.map((c) => c.id), paid: [], at: 1 }
  const map = (k: number) => new Map(cards.map((c, i) => [c.id, i < k ? c : { ...c, status: 'todo' as const }]))
  const one = payStarts({ L: start }, map(1))!
  assert.deepEqual(one.pays.map((p) => p.coins), [START_STEP_COINS])
  assert.equal(payStarts(one.starts, map(1)), null)
  const all = payStarts(one.starts, map(5))!
  assert.deepEqual(all.pays.map((p) => p.coins), [START_STEP_COINS, START_STEP_COINS, START_STEP_COINS, START_STEP_COINS, START_DONE_COINS])
  assert.equal(payStarts(all.starts, map(5)), null)
  // 할 일을 하나만 남겨도 다 이룬 것으로 치지 않고, 여섯째 할 일부터는 코인이 없다
  assert.equal(payStarts({ L: { ...start, steps: [cards[0].id] } }, map(1))!.pays.length, 1)
  const extra = task()
  assert.equal(payStarts({ L: { ...all.starts.L, steps: [...start.steps, extra.id] } }, new Map([...map(5), [extra.id, extra]])), null)
  // 손으로 완료에 옮긴 카드는 보상이 없다
  assert.equal(payStarts({ L: start }, new Map([[cards[0].id, { ...cards[0], result: '' }]])), null)
})
test('이용권: 세 가지를 끝내면 정해진 방 하나를 8×6칸까지 무료로 짓고, 허물면 다시 쓴다', () => {
  const starts = { L: { key: 'app' as const, steps: [], paid: ['a', 'b', 'c'], at: 1 } }
  const room = (id: string, r: [number, number, number, number], kind: 'lab' | 'cafe' = 'lab') => ({ id: `built:${id}`, floor: 1, kind, r, isFree: true as const })
  assert.equal(passesLeft(doc({ starts }), 'lab'), 1)
  const free = doc({ starts, rooms: [room('1', [0, 0, 6, 8])] })
  assert.ok(arePassesOk(free))
  assert.equal(docCost(free), 0)
  assert.equal(passesLeft(free, 'lab'), 0)
  assert.ok(!arePassesOk(doc({ starts, rooms: [room('1', [0, 0, 4, 4]), room('2', [5, 0, 9, 4])] })))
  assert.ok(!arePassesOk(doc({ starts, rooms: [room('1', [0, 0, 9, 5])] })))
  assert.ok(!arePassesOk(doc({ starts, rooms: [room('1', [0, 0, 4, 4], 'cafe')] })))
})
test('목표마다 담당·할 일·건물이 있고, 말은 네 언어에 다 있다', () => {
  assert.equal(new Set(START_KEYS.map((k) => KIND_OF_START[k])).size, SITE_KINDS.length)
  const dict = DICT as Record<string, { ko: string; en: string; ja: string; zh: string }>
  for (const k of START_KEYS) {
    for (const c of START_PLANS[k].crew) {
      const m = STAFF_MARKET.find((x) => x.id === c.market)
      assert.ok(m && c.roles.includes(m.role), c.market)
    }
    if (k !== 'free') for (let i = 1; i <= 5; i++) for (const s of ['', '.do', '.done']) assert.ok(dict[`d3.start.${k}.${i}${s}`]?.zh)
  }
  for (const k of SITE_KINDS) for (let i = 1; i <= 6; i++) assert.ok(dict[`d3.site.${k}.${i}`])
  for (const [key, v] of Object.entries(dict)) if (/^d3\.(start|site|era)/.test(key)) for (const s of [v.en, v.ja, v.zh]) assert.deepEqual([...s.matchAll(/\{\w+\}/g)].map(String).sort(), [...v.ko.matchAll(/\{\w+\}/g)].map(String).sort(), key)
})
test('빈 목표는 받지 않는다', () => {
  assert.equal(checkStart({ key: 'app', what: ' ' }), null)
  assert.equal(checkStart({ key: 'zoo', what: 'x' }), null)
  assert.equal(checkStart({ key: 'free', what: 'x', steps: [' '] }), null)
  assert.deepEqual(checkStart({ key: 'free', what: ' 발표\n회 ', who: '', steps: ['a', ''], staffId: 3 }), { key: 'free', what: '발표 회', who: '', steps: ['a'], staffId: null })
})
