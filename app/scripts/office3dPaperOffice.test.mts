// 주간 신문을 실제 Office로 돌려 본다 — 만들기·한 번만·읽음·이용 수·사진·가판대
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { register } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import { after, test } from 'node:test'
import type { Office3dDoc } from '../src/shared/office3d.ts'
import { mondayOf, STAND_ITEM, unreadPapers } from '../src/shared/office3dPaper.ts'
import type { Task } from '../src/shared/types.ts'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'office3d-paper-'))
process.env.HOME = path.join(root, 'home')
fs.mkdirSync(process.env.HOME)
const g = globalThis as unknown as { __electron: unknown }
g.__electron = {
  app: { getPath: () => root, getVersion: () => '0.0.0', getLocale: () => 'ko', getAppPath: () => process.cwd(), isPackaged: false, on() {} },
  systemPreferences: { isTrustedAccessibilityClient: () => false, getMediaAccessStatus: () => 'denied' },
  net: { isOnline: () => true, fetch: () => assert.fail('신문은 AI 서버에 묻지 않는다') },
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
const inner = office as unknown as { tasks: Map<string, Task>; paperKey: string; printPapers(): void; office3d: Office3dDoc; papers?: unknown }
const print = () => {
  inner.paperKey = ''
  inner.printPapers()
}
const news = () => (office.snapshot().office3d as Office3dDoc).news!
/** 연말처럼 계절 호외가 함께 나오는 날에도 같은 것을 본다 */
const weekly = () => office.office3dPapers().filter((p) => p.kind !== 'extra')
const DAY = 86_400_000
const lastWeek = mondayOf(mondayOf(Date.now()) - 1)

test('새 회사에는 나오지 않는다', () => {
  print()
  assert.deepEqual(office.office3dPapers(), [])
})

test('지난주에 끝낸 일로 한 부만 만들고, 저장해 둔 것을 다시 읽는다', () => {
  assert.ok(startGoal(office, { key: 'app', what: '예약 앱', who: '' }).ok)
  const [base] = inner.tasks.values()
  for (let i = 0; i < 4; i++) inner.tasks.set(`p${i}`, { ...base, id: `p${i}`, title: `끝낸 일 ${i}`, labId: null, status: 'done', result: '끝', createdAt: lastWeek, updatedAt: lastWeek + (1 + i) * DAY - 3_600_000 })
  print()
  const [paper, ...rest] = weekly()
  assert.equal(rest.length, 0)
  assert.equal(paper.done, 4)
  assert.ok(news().unread.includes(paper.id))
  const all = office.office3dPapers().length
  print()
  assert.equal(office.office3dPapers().length, all)
  assert.deepEqual(db.loadPapers3d(), office.office3dPapers())
})

test('AI가 글을 쓰는 동안은 알리지 않고, 다 쓰거나 못 쓰면 알린다', () => {
  const [paper] = weekly()
  const inner3 = inner as unknown as { office3d: Office3dDoc }
  const was = news()
  inner3.office3d = { ...inner3.office3d, news: { ...was, unread: [paper.id], writing: [paper.id] } }
  assert.deepEqual(unreadPapers(news()), [])
  office.finishPaper(paper.id, null)
  assert.deepEqual(unreadPapers(news()), [paper.id])
  assert.equal(news().writing, undefined)
  const ai = { lang: 'ko' as const, head: '제목', story: ['글'], interviews: [] }
  office.finishPaper(paper.id, ai)
  assert.equal(news().written, paper.id)
  assert.deepEqual(db.loadPapers3d().find((p) => p.id === paper.id)?.ai, ai)
  inner3.office3d = { ...inner3.office3d, news: was }
})

test('화면이 보낸 꾸미기 저장은 신문 기록을 지우거나 바꾸지 못한다', () => {
  const doc = office.snapshot().office3d as Office3dDoc
  const before = news()
  office.saveOffice3d({ ...doc, news: undefined })
  assert.deepEqual(news(), before)
  office.saveOffice3d({ ...doc, news: { ...before, hasStand: true, unread: [] } })
  assert.deepEqual(news(), before)
})

test('펴 보면 읽음이 되고, 네 특집과 호외를 다 모은 때 가판대를 한 번만 준다', () => {
  const [paper] = weekly()
  assert.equal(office.editOffice3dNews({ read: '없는 신문' }).ok, false)
  assert.ok(office.editOffice3dNews({ read: paper.id }).ok)
  assert.equal(news().unread.includes(paper.id), false)
  // 마지막 한 종류만 남은 것처럼 두고 편다
  const all = ['work', 'people', 'office', 'record', 'extra'] as const
  inner.office3d = { ...inner.office3d, news: { ...news(), kinds: all.filter((k) => k !== 'extra') } }
  db.savePapers3d([{ ...paper, id: 'x:test', kind: 'extra' }, paper])
  inner.papers = undefined
  assert.equal(office.office3dPapers()[0].id, 'x:test')
  assert.equal(office.editOffice3dNews({ read: 'x:test' }).itemId, STAND_ITEM)
  assert.equal((office.snapshot().office3d as Office3dDoc).owned[STAND_ITEM], 1)
  assert.equal(office.editOffice3dNews({ read: 'x:test' }).itemId, undefined)
  assert.equal((office.snapshot().office3d as Office3dDoc).owned[STAND_ITEM], 1)
})

test('놀이 기구 이용 수는 더해지고, 사진은 그림 한 장만 받는다', () => {
  office.editOffice3dNews({ spots: { 'lv-pingpong': 3 } })
  office.editOffice3dNews({ spots: { 'lv-pingpong': 2 } })
  assert.equal(news().spots['lv-pingpong'], 5)
  const { id } = weekly()[0]
  assert.equal(office.editOffice3dNews({ photo: { id, image: 'https://example.com/a.png' } }).ok, false)
  const image = `data:image/jpeg;base64,${'A'.repeat(64)}`
  assert.ok(office.editOffice3dNews({ photo: { id, image } }).ok)
  assert.equal(office.editOffice3dNews({ photo: { id, image } }).ok, false)
})
