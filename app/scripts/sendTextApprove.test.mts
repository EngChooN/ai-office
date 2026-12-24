// 보낼 글(Approval.sendText)이 있는 결재는 전문이 안 보이는 화면에서 승인할 수 없고, 없는 보통 결재는 전처럼 승인된다 (PC 쪽 경로) — pnpm test
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import type { MenuItemConstructorOptions } from 'electron'
import { SecretaryDesk, type ProposeInput } from '../src/main/secretaryCore.ts'
import { buildTrayMenu, type TrayMenuActions } from '../src/main/trayMenu.ts'
import { isTypedTextCut } from '../src/shared/approvalEffectUi.ts'
import { BROWSER_TOOL_PREFIX } from '../src/shared/browserTools.ts'
import { petOpenFocus } from '../src/shared/deskPet.ts'
import { t } from '../src/shared/i18n/index.ts'
import { BATCH_METHOD } from '../src/shared/secretaryTools.ts'
import { bulkApprovable, pendingQueue } from '../src/shared/todayQueue.ts'
import { APPROVALS_FOCUS_PREFIX, approvalsFromFocus, AUTO_APPROVE_OFF, PLAN_FOCUS_PREFIX, SECRETARY_PAGE_FOCUS, viewFromFocus, type Approval, type OfficeSnapshot, type SecretaryCard, type Staff } from '../src/shared/types.ts'

const NOW = 1_800_000_000_000
const TYPE = `${BROWSER_TOOL_PREFIX}browser_type`
const read = (p: string) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const approval = (id: string, o: Partial<Approval> = {}): Approval => ({ id, staffId: 's1', toolName: 'Bash', summary: 'ls', createdAt: 1, ...o })
const staffWith = (approvals: Approval[]) => [{ id: 's1', name: '김직원', kind: 'hired', status: 'waiting', statusSince: 0, labIds: [], teamId: null, approvals }] as unknown as Staff[]

// ── 메뉴 막대

function trayNeed(a: Approval) {
  const calls: string[] = []
  const log = (name: string) => (...args: unknown[]) => void calls.push([name, ...args].join(':'))
  const actions: TrayMenuActions = {
    open: log('open'),
    openView: log('view'),
    installUpdate: log('update'),
    decide: log('decide'),
    setAutoFull: log('full'),
    askAutoFull: log('askFull'),
    stopAll: log('stopAll'),
    quickTask: log('quickTask'),
    talkToSecretary: log('secretary'),
    setRemoteEnabled: log('remote'),
  }
  const snap = { staff: staffWith([a]), teams: [], labs: [], settings: { isDeskPetOn: false }, autoApprove: AUTO_APPROVE_OFF } as unknown as OfficeSnapshot
  const menu = buildTrayMenu(snap, { now: NOW, version: '1.0.0', update: null, today: { done: 0, costUsd: 0 }, remote: null }, actions)
  const need = menu.find((i) => i.label === t('tray.need', { n: 1 }))?.submenu as MenuItemConstructorOptions[]
  const click = (label: string) => (need.find((i) => i.label === label)!.click as () => void)()
  return { labels: need.map((i) => i.label), click, calls }
}

test('메뉴 막대: 보낼 글이 있으면 제목이 짧아도 승인·반려 없이 열기만, 없으면 승인이 decide(id, true)', () => {
  const base = { toolName: 'x', summary: 'y' }
  const blocked = trayNeed(approval('a1', { ...base, sendText: '고객에게 보낼 긴 글' }))
  // 제목이 잘리지 않았으니 길이 때문에 막힌 것이 아니다
  assert.equal(blocked.labels[0], '김직원 · x y')
  assert.ok(!blocked.labels.includes(t('tray.approve')))
  assert.ok(!blocked.labels.includes(t('tray.reject')))
  blocked.click(t('tray.openInOffice'))
  assert.deepEqual(blocked.calls, ['open:s1'])

  const plain = trayNeed(approval('a1', base))
  assert.equal(plain.labels[0], '김직원 · x y')
  plain.click(t('tray.approve'))
  plain.click(t('tray.reject'))
  assert.deepEqual(plain.calls, ['decide:a1:true', 'decide:a1:false'])
})

// ── 한꺼번에 승인

test('한꺼번에 승인: 보낼 글이 있는 결재는 묶음에서 빠지고, 모두 있으면 묶음이 없다', () => {
  const bulk = (texts: (string | undefined)[]) => {
    const approvals = texts.map((sendText, i) => approval(`${i + 1}`, { toolName: TYPE, createdAt: i, ...(sendText ? { sendText } : {}) }))
    return bulkApprovable(pendingQueue({ staff: staffWith(approvals), tasks: [], runs: [], meetings: [] }))?.items.map((x) => x.approval.id) ?? null
  }
  assert.deepEqual(bulk([undefined, undefined, undefined]), ['1', '2', '3'])
  assert.deepEqual(bulk([undefined, '보낼 글', undefined]), ['1', '3'])
  assert.equal(bulk(['글 1', '글 2', '글 3']), null)
})

// ── 비서 확인 카드

function setupDesk(fullTextIds: string[] = []) {
  const needs = new Set(fullTextIds)
  const calls: { method: string; args: unknown[] }[] = []
  const changed: SecretaryCard[] = []
  let n = 0
  const desk = new SecretaryDesk({
    call: (method, args) => {
      calls.push({ method, args })
      return true
    },
    now: () => NOW,
    newId: () => `card-${++n}`,
    currentText: () => null,
    applyEdit: () => ({ method: 'updateStaff', args: [] }),
    needsFullText: (id) => needs.has(id),
    cardChanged: (card) => void changed.push(card),
  })
  return { desk, calls, changed, needs }
}
type Steps = ProposeInput['steps']
const APPROVALS: [string, Steps][] = [
  ['승인', [{ method: 'decide', args: ['a1', true] }]],
  ['앞으로 자동 승인', [{ method: 'approveAlways', args: ['a1'] }]],
  ['묶음 안 승인', [{ method: BATCH_METHOD, items: [{ method: 'decide', args: ['plain', true] }, { method: 'decide', args: ['a1', true] }] }]],
  ['묶음 안 자동 승인', [{ method: BATCH_METHOD, items: [{ method: 'approveAlways', args: ['a1'] }] }]],
]

test('비서 제안: 전문을 읽어야 하는 결재의 승인은 카드를 만들지 않고 show_approvals로 돌린다 (묶음 안도)', () => {
  for (const [name, steps] of APPROVALS) {
    const { desk, calls, changed } = setupDesk(['a1'])
    const r = desk.propose({ steps })
    assert.ok('error' in r, name)
    assert.match(r.error, /show_approvals/, name)
    assert.deepEqual(changed, [], name)
    assert.equal(desk.get('card-1'), undefined, name)
    assert.deepEqual(calls, [], name)
  }
})

test('비서 제안: 전문을 읽어야 하는 결재도 반려는 카드가 생기고 실행된다', async () => {
  const { desk, calls } = setupDesk(['a1'])
  const r = desk.propose({ steps: [{ method: 'decide', args: ['a1', false] }] })
  assert.ok('card' in r)
  assert.equal((await desk.run(r.card.id))?.status, 'done')
  assert.deepEqual(calls, [{ method: 'decide', args: ['a1', false] }])
})

test('비서 제안: 보통 결재는 전처럼 카드가 생기고 실행하면 승인된다 (묶음 안도)', async () => {
  for (const [name, steps] of APPROVALS) {
    const { desk, calls } = setupDesk(['other'])
    const r = desk.propose({ steps })
    assert.ok('card' in r, name)
    assert.deepEqual(calls, [], name)
    assert.equal((await desk.run(r.card.id))?.status, 'done', name)
    assert.deepEqual(calls, steps.flatMap((s) => s.items ?? [s]).map(({ method, args }) => ({ method, args })), name)
  }
})

test('비서 실행: 카드를 만든 뒤 전문을 읽어야 하게 되면 그 단계는 실패하고 승인하지 않는다 (되살린 카드도)', async () => {
  for (const isRestored of [false, true])
    for (const [name, steps] of APPROVALS) {
      const where = `${name}${isRestored ? ' · 되살린 카드' : ''}`
      const made = setupDesk()
      const r = made.desk.propose({ steps })
      assert.ok('card' in r, where)
      const { desk, calls, needs } = isRestored ? setupDesk() : made
      if (isRestored) desk.restore(structuredClone(r.card))
      needs.add('a1')
      const done = await desk.run(r.card.id)
      assert.equal(done?.status, 'failed', where)
      assert.equal(done?.steps[0].status, 'failed', where)
      assert.ok(done?.steps[0].error, where)
      assert.ok(!calls.some((c) => c.args[0] === 'a1'), where)
    }
})

// ── 요약만 보이는 곳에서 글이 잘렸는지

test('isTypedTextCut: 입력할 글이 요약에서 잘렸을 때만 true', () => {
  const SUMMARY_CUT = 80
  const cut = (name: string, input: unknown, o: Partial<Approval> = {}) => {
    const summary = JSON.stringify(input).slice(0, SUMMARY_CUT)
    return isTypedTextCut({ toolName: name, summary, ...o })
  }
  const browser = (name: string) => `${BROWSER_TOOL_PREFIX}${name}`
  const long = { element: '가'.repeat(SUMMARY_CUT), ref: 'e1', text: '안녕' }
  const form = { fields: [{ name: '제목', type: 'textbox', ref: 'e1', value: '나'.repeat(SUMMARY_CUT) }] }

  assert.equal(cut(TYPE, { element: '검색', ref: 'e1', text: '안녕' }), false, '온전한 JSON')
  assert.equal(cut(TYPE, long), true, '긴 칸 설명에 밀려 잘림')
  assert.equal(cut(browser('browser_press_sequentially'), long), true, '한 글자씩 입력도 같다')
  assert.equal(cut(browser('browser_fill_form'), form), true, '폼이 잘림')
  assert.equal(cut(TYPE, long, { sendText: '안녕' }), false, '전문이 따로 있음')
  assert.equal(cut(browser('browser_fill_form'), form, { sendText: '제목: 나' }), false, '폼 전문이 따로 있음')
  assert.equal(cut('Bash', { command: 'a'.repeat(200) }), false, '브라우저 도구가 아님')
  assert.equal(cut(browser('browser_click'), long), false, '글을 입력하지 않는 조작')
})

// ── 화면 파일 (원문 확인)

test('바탕화면 비서 카드: 보낼 글이 있으면 승인 대신 열기, 앞으로 자동 승인도 뺀다', () => {
  const src = read('src/renderer/deskPet/parts/ApprovalCard.tsx')
  const branch = src.match(/\{\s*hasSendText\(a\)\s*\?\s*\(([\s\S]*?)\)\s*:\s*\(\s*(<Button[\s\S]*?<\/Button>)\s*\)\s*\}/)
  assert.ok(branch, '승인 버튼이 hasSendText(a)로 갈린다')
  assert.match(branch[1], /open\(\{\s*kind:\s*["']staff["']/)
  assert.doesNotMatch(branch[1], /decide\(/)
  assert.match(branch[2], /actions\.decide\(\s*a,\s*true\s*\)/)
  // 갈림 밖에 다른 승인 버튼이 없다
  assert.equal(src.match(/decide\(\s*a,\s*true\s*\)/g)?.length, 1)
  assert.match(src, /offer\s*&&[^?]*(?:\?\.[^?]*)*&&\s*!hasSendText\(a\)\s*\?\s*\[\s*\{\s*key:\s*["']always["'][\s\S]*?approveAlways\(\s*a\.id\s*\)[\s\S]*?\]\s*:\s*\[\s*\]/)
  assert.equal(src.match(/approveAlways\(/g)?.length, 1)
})

test('조직 화면: 승인 버튼은 보낼 글이 없을 때만 보인다', () => {
  const src = read('src/renderer/features/OrgPage.tsx')
  assert.match(src, /\{\s*!hasSendText\(\s*it\.approval\s*\)\s*&&\s*\(\s*<Button\b(?:(?!<\/Button>)[\s\S])*?decide\(\s*true\s*\)(?:(?!<\/Button>)[\s\S])*<\/Button>\s*\)\s*\}/)
  assert.equal(src.match(/\bdecide\(\s*true\s*\)/g)?.length, 1)
})

test('비서: needsFullText는 보낼 글이 있거나 요약에서 글이 잘린 결재를 막는다', () => {
  const src = read('src/main/secretary.ts')
  assert.match(src, /needsFullText:\s*\(id\)\s*=>[^\n]*(?:\n(?!\s*\w+:)[^\n]*)*?hasSendText\(\s*a\s*\)\s*\|\|\s*isTypedTextCut\(\s*a\s*\)/)
})

test("바탕화면 비서 '앱에서 열기': 결재 카드에서 열면 결재 탭, 그 밖에는 하던 대로", () => {
  assert.equal(petOpenFocus({ kind: 'staff', staffId: 's1', tab: 'approvals' }), `${APPROVALS_FOCUS_PREFIX}s1`)
  assert.equal(petOpenFocus({ kind: 'staff', staffId: 's1' }), 's1')
  assert.equal(petOpenFocus({ kind: 'secretary' }), SECRETARY_PAGE_FOCUS)
  assert.equal(petOpenFocus({ kind: 'app' }), undefined)

  assert.equal(approvalsFromFocus(`${APPROVALS_FOCUS_PREFIX}s1`), 's1')
  for (const other of ['s1', APPROVALS_FOCUS_PREFIX, SECRETARY_PAGE_FOCUS, `${PLAN_FOCUS_PREFIX}t1`]) assert.equal(approvalsFromFocus(other), null, other)
  assert.equal(viewFromFocus(`${APPROVALS_FOCUS_PREFIX}s1`), null, '화면 이동 표시와 겹치지 않는다')

  // 카드의 여는 곳(질문·보낼 글·⋯ 메뉴)은 모두 결재 탭으로
  const card = read('src/renderer/deskPet/parts/ApprovalCard.tsx')
  const opens = card.match(/\bopen\(\{[^}]*\}\)/g) ?? []
  assert.equal(opens.length, 3)
  for (const o of opens) assert.match(o, /tab:\s*["']approvals["']/)
  assert.match(read('src/renderer/store.ts'), /approvalsFromFocus\(id\)\)[^\n]*openStaffApprovals\(/)
})
