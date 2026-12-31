// 목표 고르기를 실제 Office로 돌려 본다 — 준비·할 일 고치기·보상·무료 방·이달의 직원
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { register } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import { after, test } from 'node:test'
import { EMPTY_OFFICE_3D, type Office3dDoc } from '../src/shared/office3d.ts'
import { sitesOf } from '../src/shared/office3dSites.ts'
import { START_DONE_COINS, START_PLANS, START_STEP_COINS } from '../src/shared/office3dStarts.ts'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'office3d-start-'))
process.env.HOME = path.join(root, 'home')
fs.mkdirSync(process.env.HOME)
const g = globalThis as unknown as { __electron: unknown }
g.__electron = {
  app: { getPath: () => root, getVersion: () => '0.0.0', getLocale: () => 'ko', getAppPath: () => process.cwd(), isPackaged: false, on() {} },
  systemPreferences: { isTrustedAccessibilityClient: () => false, getMediaAccessStatus: () => 'denied' },
  net: { isOnline: () => true, fetch: () => assert.fail('시험에서는 AI 서버에 묻지 않는다') },
}
register('./officeLoaderHooks.mjs', import.meta.url)
const { Office } = await import('../src/main/office.ts')
const { startGoal } = await import('../src/main/officeStart.ts')
const db = await import('../src/main/db.ts')
db.openDb()
const office = new Office({ isNetBack: async () => true })
office.start()
after(() => {
  office.stop()
  db.closeDb()
  fs.rmSync(root, { recursive: true, force: true })
})
const snap = () => office.snapshot()
const saved = () => snap().office3d as Office3dDoc
const coinsOf = (labId: string) => [...db.ledgerKeys(`start3d:${labId}:`)].reduce((n, key) => n + (key.endsWith(':done') ? START_DONE_COINS : START_STEP_COINS), 0)
/** 직원이 끝낸 것처럼 결과를 적고 승인한다 */
const finish = (id: string) => {
  const map = (office as unknown as { tasks: Map<string, { result: string | null }> }).tasks
  map.get(id)!.result = '끝낸 결과'
  office.updateTask(id, { status: 'review' })
  office.updateTask(id, { status: 'done' })
}

test('목표를 고르면 담당 직원·프로젝트·할 일이 준비되고 일은 시작하지 않는다', () => {
  const before = snap().staff.length
  const res = startGoal(office, { key: 'app', what: '빵집 예약 앱', who: '단골손님' })
  assert.ok(res.ok && res.labId, res.message)
  const steps = snap().tasks.filter((x) => x.labId === res.labId)
  assert.equal(steps.length, 5)
  assert.ok(steps.every((x) => x.status === 'todo' && x.assigneeId))
  assert.ok(snap().staff.length > before)
  assert.ok(snap().staff.every((s) => s.status !== 'working'))
  assert.equal(sitesOf(snap().labs, snap().tasks, saved())[0].stage, 0)
  // 맞는 직원이 있으면 새로 뽑지 않는다
  const crew = snap().staff.length
  assert.ok(startGoal(office, { key: 'app', what: '두 번째 앱', who: '' }).ok)
  assert.equal(snap().staff.length, crew)
  assert.equal(startGoal(office, { key: 'app', what: '  ', who: '' }).ok, false)
})

test('할 일을 더하고 빼고, 끝낼 때마다 한 번씩만 보상과 단계를 받는다', () => {
  const { labId = '' } = startGoal(office, { key: 'free', what: '발표회', who: '', steps: ['장소 고르기', '순서 짜기', '초대장 쓰기'], staffId: snap().staff.find((s) => s.kind === 'hired')!.id })
  const before = snap().funds
  assert.ok(office.editGoalStep(labId, { add: '포스터 만들기' }).ok)
  const ids = () => saved().starts![labId].steps
  assert.equal(ids().length, 4)
  const [a, b, c, d] = ids()
  assert.ok(office.editGoalStep(labId, { remove: d }).ok)
  assert.equal(snap().tasks.some((x) => x.id === d), false)
  finish(a)
  assert.equal(coinsOf(labId), START_STEP_COINS)
  assert.equal(office.editGoalStep(labId, { remove: a }).ok, false)
  // 다시 열었다 끝내도 두 번 받지 않는다
  office.updateTask(a, { status: 'todo' })
  finish(a)
  assert.equal(coinsOf(labId), START_STEP_COINS)
  finish(b)
  finish(c)
  assert.equal(coinsOf(labId), START_STEP_COINS * 3 + START_DONE_COINS)
  assert.ok(snap().funds - before >= START_STEP_COINS * 3 + START_DONE_COINS)
  assert.ok(saved().starts![labId].isDone)
  assert.equal(sitesOf(snap().labs, snap().tasks, saved()).find((x) => x.id === labId)!.steps?.done, 3)
})

test('이용권으로 방을 한 번만 무료로 짓고, 화면이 보낸 목표 기록은 받지 않는다', () => {
  const kind = START_PLANS.free.room
  const room = (id: string, x: number) => ({ id, floor: 1, kind, r: [x, -10, x + 5, -6] as [number, number, number, number], isFree: true as const })
  const { starts, ...doc } = saved()
  const before = snap().funds
  const ok = office.saveOffice3d({ ...EMPTY_OFFICE_3D, ...doc, rooms: [room('built:a', 0)] })
  assert.ok(ok.ok, ok.message)
  assert.equal(snap().funds, before)
  assert.deepEqual(saved().starts, starts)
  assert.equal(office.saveOffice3d({ ...saved(), rooms: [room('built:a', 0), room('built:b', 8)] }).ok, false)
  // 거짓 기록을 보내도 이용권이 생기지 않는다
  const fake = { x: { key: 'free' as const, steps: [], paid: ['1', '2', '3'], at: 1 } }
  assert.equal(office.saveOffice3d({ ...saved(), starts: { ...starts, ...fake }, rooms: [room('built:a', 0), room('built:b', 8)] }).ok, false)
  assert.equal(saved().starts!.x, undefined)
})

test('건물 모습은 저장되고, 빠뜨리고 보내도 남는다', () => {
  const id = Object.keys(saved().starts!)[0]
  assert.ok(office.saveOffice3d({ ...saved(), sites: { look: { [id]: { kind: 'stars' } }, seen: { [id]: 1 }, off: [id] } }).ok)
  const { sites, ...rest } = saved()
  assert.equal(sites?.look[id].kind, 'stars')
  assert.deepEqual(sites?.off, [id])
  assert.ok(office.saveOffice3d(rest).ok)
  assert.deepEqual(saved().sites, sites)
})

test('이달의 직원은 결과를 가장 많이 낸 직원이고, 다음 두 명이 따라온다', () => {
  const ids = snap().staff.filter((s) => s.kind === 'hired').map((s) => s.id)
  while (ids.length < 4) ids.push(...(startGoal(office, { key: ids.length < 3 ? 'shop' : 'write', what: '새 직원', who: '' }).ok ? snap().staff.filter((s) => s.kind === 'hired' && !ids.includes(s.id)).map((s) => s.id) : []))
  ids.slice(0, 4).forEach((id, i) => {
    for (let n = 0; n <= i; n++) db.insertLog(id, 'result', '끝')
  })
  const { best, runners } = saved()
  assert.deepEqual([best, ...(runners ?? [])], [3, 2, 1].map((i) => ({ staffId: ids[i], n: i + 1 })))
})
