// 비서: 설정 바꾸기·칸 바로 열기·매일 쓰는 조작 (docs/design-refresh/v2-asks-2026-12/plan-secretary.md 1·2·6절)
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { DICT } from '../src/shared/i18n/dict/index.ts'
import { LANGS } from '../src/shared/i18n/index.ts'
import { EXCLUDE_WHY, SECRETARY_TOOLS, cannotGuide, excludeMessage, methodsOfKind } from '../src/shared/secretaryTools.ts'
import { OPEN_TARGETS, OPEN_VIEWS, isPcOnlyPlace, openTargetGuide, openTargetOf, staffTargetOf } from '../src/shared/openTargets.ts'
import { SECRETARY_SETTINGS, settingsGuide } from '../src/shared/secretarySettings.ts'
import { DEFAULT_SETTINGS, type OfficeSnapshot, type SecretaryCard, type Settings } from '../src/shared/types.ts'
import { SecretaryDesk } from '../src/main/secretaryCore.ts'
import { failedResult, guardStep } from '../src/main/secretaryGuard.ts'
import { REMOTE_BLOCKED_METHODS, REMOTE_BLOCKED_SETTINGS } from '../src/main/remoteGuard.ts'
import { runAsRemote } from '../src/main/remoteContext.ts'
import { FOLD_SECTIONS, SECTION_ID } from '../src/renderer/features/settingsSections.ts'

const src = (p: string) => fs.readFileSync(path.join(import.meta.dirname, '..', p), 'utf8')

function setup(over: { isRemote?: boolean; snap?: OfficeSnapshot } = {}) {
  let settings: Settings = structuredClone(DEFAULT_SETTINGS)
  const calls: { method: string; args: unknown[] }[] = []
  let n = 0
  const desk = new SecretaryDesk({
    call: (method, args) => {
      calls.push({ method, args })
      if (method === 'updateSettings') settings = { ...settings, ...(args[0] as Partial<Settings>) }
      return undefined
    },
    now: () => Date.now(),
    newId: () => `c${++n}`,
    currentText: () => null,
    applyEdit: () => ({ method: 'updateStaff', args: [] }),
    currentSettings: () => settings,
    isRemote: () => over.isRemote ?? false,
    ...(over.snap ? { guard: (m, a) => guardStep(over.snap!, m, a) } : {}),
    cardChanged: () => {},
  })
  const propose = (method: string, ...args: unknown[]) => desk.propose({ steps: [{ method, args }] })
  return { desk, calls, propose, now: () => settings, patch: (p: Partial<Settings>) => (settings = { ...settings, ...p }) }
}
const cardOf = (r: ReturnType<SecretaryDesk['propose']>): SecretaryCard => (assert.ok('card' in r, JSON.stringify(r)), r.card)
const errorOf = (r: ReturnType<SecretaryDesk['propose']>): string => (assert.ok('error' in r, JSON.stringify(r)), r.error)

test('막은 기능마다 까닭과 열 곳이 있다', () => {
  for (const m of methodsOfKind('exclude')) {
    const { why, open } = SECRETARY_TOOLS[m]
    assert.ok(why && EXCLUDE_WHY[why].why.length > 5, `${m}: 까닭이 없다`)
    assert.ok(open && (open in OPEN_TARGETS || open in OPEN_VIEWS), `${m}: 열 곳이 없다`)
    assert.match(excludeMessage(m), /\(#view=[a-z:-]+\)/, m)
  }
  // 비서 지침에 대표가 부탁할 만한 것이 모두 실린다
  for (const w of Object.values(EXCLUDE_WHY)) if ('what' in w) assert.ok(cannotGuide(false).includes(w.what), w.what)
  assert.match(cannotGuide(false), /완전 자율 켜기/)
})

test('휴대폰에서 온 질문에는 PC 전용 칸 링크를 주지 않는다', () => {
  for (const [key, t] of Object.entries(OPEN_TARGETS)) {
    if (!('isPcOnly' in t)) continue
    assert.ok(!openTargetGuide(true).includes(`${key}(`), key)
    assert.ok(!cannotGuide(true).includes(`#view=${key})`), key)
    assert.ok(openTargetGuide(false).includes(`${key}(`), key)
  }
  for (const m of methodsOfKind('exclude')) if (isPcOnlyPlace(SECRETARY_TOOLS[m].open!)) assert.ok(!excludeMessage(m, true).includes('#view='), m)
})

test('칸 링크: 설정 칸 id가 화면에 실제로 있고 접는 줄은 펼친다, 상점 탭도 있다', () => {
  const page = src('src/renderer/features/SettingsPage.tsx') + src('src/renderer/features/connect/ConnectSection.tsx')
  const known = new Map<string, string>(Object.entries(SECTION_ID).map(([k, id]) => [id, `SECTION_ID.${k}`]))
  const elsewhere: Record<string, string> = { 'settings-providers': 'src/renderer/features/ProviderCards.tsx', 'settings-auto-approve': 'src/renderer/features/AutoApproveMark.tsx', 'settings-company': 'src/renderer/features/CompanySection.tsx' }
  const tabs = /const TABS: Tab\[\] = \[(.*)\]/.exec(src('src/renderer/features/ShopPage.tsx'))![1]
  for (const [key, t] of Object.entries(OPEN_TARGETS)) {
    const section = 'section' in t ? t.section! : ''
    if (t.view === 'shop') assert.ok(tabs.includes(`'${section}'`), key)
    if (t.view !== 'settings') continue
    const ref = known.get(section)
    if (ref) assert.ok(page.includes(`id={${ref}}`) || page.includes(`? ${ref}`), `${key}: ${section} 칸이 화면에 없다`)
    else assert.ok(elsewhere[section] && src(elsewhere[section]).includes(`'${section}'`), `${key}: ${section}`)
    if (ref && page.includes(`<FoldRow id={${ref}}`)) assert.ok(FOLD_SECTIONS.has(section), `${key}: 접는 줄인데 펼치지 않는다`)
  }
  assert.equal(openTargetOf('constructor'), null)
  assert.deepEqual(staffTargetOf('staff:a1:way'), { staffId: 'a1', section: 'way' })
  assert.equal(staffTargetOf('staff:a1:fire'), null)
})

/** 설정마다 기본값과 다른 맞는 값 */
const NEXT: Partial<Record<keyof Settings, unknown>> = {
  language: 'ja', uiMode: DEFAULT_SETTINGS.uiMode === 'dark' ? 'light' : 'dark', dayNight: 'night', staffCapture: 'auto', deskPetSize: 152, deskPetOpacity: 50, isHintsOff: !DEFAULT_SETTINGS.isHintsOff,
  reportStyle: 'expert', internalAi: DEFAULT_SETTINGS.internalAi === 'codex' ? 'claude' : 'codex', quickApproval: 'acceptEdits', demoDay: { time: '09:10' }, workHours: { start: '08:10' }, company: { name: '플리토' }, monthlyBudgetUsd: 77, tokenBudget: { day: 1234 },
}

test('바꿀 수 있는 설정 전부: 바로 또는 [실행]으로 실제 값이 바뀌고, 묶음 설정은 나머지 칸을 지킨다', async () => {
  for (const [k, spec] of Object.entries(SECRETARY_SETTINGS) as [keyof Settings, (typeof SECRETARY_SETTINGS)[keyof Settings]][]) {
    if (spec.ask === 'none') {
      errorOf(setup().propose('updateSettings', { [k]: DEFAULT_SETTINGS[k] ?? true }))
      continue
    }
    if (!spec.guide || k === 'seenHints') continue
    const s = setup()
    const before = s.now()[k]
    const next = NEXT[k] ?? !before
    const card = cardOf(s.propose('updateSettings', { [k]: next }))
    if (spec.ask === 'instant') {
      assert.equal(card.status, 'done', k)
      assert.ok(card.instant, k)
    } else {
      assert.equal(card.status, 'pending', k)
      assert.deepEqual(s.calls, [], `${k}: [실행] 전에는 바뀌지 않는다`)
      assert.equal((await s.desk.run(card.id))?.status, 'done', k)
    }
    const want = typeof next === 'object' ? { ...(before as object), ...(next as object) } : next
    assert.deepEqual(s.now()[k], want, k)
    // 카드 글에 영어 이름이 그대로 보이지 않는다
    assert.ok(!card.steps[0].detail.includes(k), `${k}: ${card.steps[0].detail}`)
    assert.match(card.steps[0].detail, / → /, k)
  }
})

test('없는 이름·틀린 값·이미 같은 값은 카드가 되지 않는다', () => {
  const s = setup()
  for (const bad of [{}, { darkMode: true }, { constructor: 1 }, { uiMode: 'black' }, { language: 'fr' }, { deskPetSize: 9999 }, { tokenBudget: { day: -1 } }, { tokenBudget: { hour: 1 } }, { workHours: { start: '25:00' } }, { demoDay: { weekday: 7 } }, { seenHints: ['a'] }, { isWorkMode: 'on' }, { layout: {} }]) errorOf(s.propose('updateSettings', bad))
  assert.match(errorOf(s.propose('updateSettings', { uiMode: s.now().uiMode })), /이미/)
  // 섞여 있으면 바뀌는 것만 남긴다
  assert.deepEqual(cardOf(s.propose('updateSettings', { uiMode: s.now().uiMode, monthlyBudgetUsd: 77 })).steps[0].args, [{ monthlyBudgetUsd: 77 }])
  assert.deepEqual(s.calls, [])
})

test('주의는 넓히는 쪽만: 켜기는 주의, 끄기는 보통', () => {
  const s = setup()
  s.patch({ sharedBrowserLogin: false })
  assert.equal(cardOf(s.propose('updateSettings', { sharedBrowserLogin: true })).risk, 'caution')
  s.patch({ sharedBrowserLogin: true })
  assert.equal(cardOf(s.propose('updateSettings', { sharedBrowserLogin: false })).risk, 'normal')
  // 화면 찍기: 알아서만 주의, 못 찍게는 보통
  s.patch({ staffCapture: 'ask' })
  assert.equal(cardOf(s.propose('updateSettings', { staffCapture: 'auto' })).risk, 'caution')
  assert.equal(cardOf(s.propose('updateSettings', { staffCapture: 'never' })).risk, 'normal')
  assert.equal(cardOf(setup().propose('updateSettings', { monthlyBudgetUsd: 9 })).risk, 'caution')
  assert.equal(cardOf(setup().propose('updateSettings', { reportStyle: 'expert' })).risk, 'normal')
  // 섞어 부탁해도 까닭이 모두 보인다
  const both = cardOf(setup().propose('updateSettings', { monthlyBudgetUsd: 9, sharedBrowserLogin: true })).warnings.join()
  assert.ok(both.includes('한도') && both.includes('로그인'), both)
})

test('되돌리기: 원래 값으로 한 번만, 그사이 다른 값이면 그대로 둔다', async () => {
  const s = setup()
  const first = s.now().uiMode
  const card = cardOf(s.propose('updateSettings', { uiMode: 'dark' }))
  assert.equal((await s.desk.run(card.id, { undo: true }))?.instant?.undo, 'done')
  assert.equal(s.now().uiMode, first)
  const count = s.calls.length
  await s.desk.run(card.id, { undo: true })
  assert.equal(s.calls.length, count, '두 번 되돌리지 않는다')

  const again = cardOf(s.propose('updateSettings', { uiMode: 'dark' }))
  s.patch({ uiMode: 'light' })
  assert.equal((await s.desk.run(again.id, { undo: true }))?.instant?.undo, 'changed')
  assert.equal(s.now().uiMode, 'light')
})

test('다른 일이나 카드가 필요한 설정이 섞이면 바로 바꾸지 않는다', () => {
  const s = setup()
  assert.equal(cardOf(s.propose('updateSettings', { uiMode: 'dark', isWorkMode: !s.now().isWorkMode })).status, 'pending')
  assert.equal(cardOf(s.desk.propose({ steps: [{ method: 'updateSettings', args: [{ uiMode: 'dark' }] }, { method: 'createTeam', args: ['가', '#4a7fe0'] }] })).status, 'pending')
  assert.deepEqual(s.calls, [])
})

test('휴대폰: 막힌 설정 11가지는 만들기·바로 바꾸기·되돌리기 모두 안 된다', async () => {
  assert.deepEqual([...REMOTE_BLOCKED_SETTINGS].sort(), ['company', 'connectGuide', 'deskPetOpacity', 'deskPetSize', 'defaultCwd', 'isDeskPetOn', 'isKeepAwakeOn', 'isTrayOn', 'launchAtLogin', 'sharedBrowserLogin', 'staffCapture'].sort())
  assert.deepEqual([...REMOTE_BLOCKED_METHODS], ['openFoundFile'])
  const phone = setup({ isRemote: true })
  for (const k of REMOTE_BLOCKED_SETTINGS) assert.match(errorOf(phone.propose('updateSettings', { [k]: NEXT[k] ?? true })), /PC/, k)
  assert.match(errorOf(phone.propose('updateSettings', { uiMode: 'dark', deskPetSize: 152 })), /PC/)
  assert.deepEqual(phone.calls, [])
  // PC에서 바로 바꾼 것을 휴대폰에서 되돌리지 못한다
  const pc = setup()
  const card = cardOf(pc.propose('updateSettings', { deskPetSize: 152 }))
  assert.equal(card.instant?.isPcOnly, true)
  await runAsRemote(() => pc.desk.run(card.id, { undo: true }))
  assert.equal(pc.now().deskPetSize, 152)
})

const snap = {
  staff: [
    { id: 's1', name: '가', kind: 'hired', status: 'working', approvals: [{ id: 'a1' }, { id: 'q1', questions: [] }], progress: { waiting: [{ id: 'w1', text: '말' }] } },
    { id: 'k1', name: '빠른', kind: 'hired', isQuick: true, status: 'idle', approvals: [] },
  ],
  teams: [{ id: 't1' }, { id: 't2' }], labs: [{ id: 'l1' }], chatGroups: [{ id: 'g1', name: '방' }], scheduleResults: [{ runId: 'r1' }],
  tasks: [{ id: 'done', status: 'review', assigneeId: 's1' }, { id: 'busy', status: 'doing', assigneeId: 's1' }],
  autoApprove: { config: { mode: 'full' } },
} as unknown as OfficeSnapshot

test('매일 쓰는 조작: 맞는 대상은 카드가 되고, 없는 대상·틀린 값은 까닭과 함께 거절한다', () => {
  const s = setup({ snap })
  const ok: [string, ...unknown[]][] = [
    ['setAutoFull', false], ['stopAllWork'], ['reworkTask', 'done', '색을 바꿔요'], ['requestRevision', 'a1', '더 짧게'], ['moveTaskRequest', 3, 'new'], ['waitingAction', 's1', 'w1', 'now'],
    ['cancelSent', 's1', { chatId: 3 }], ['closeQuickChat', 'k1'], ['startQuickChat', { provider: 'claude' }], ['createChatGroup', { name: '방', color: '#4a7fe0', teamIds: ['t1'], labIds: ['l1'] }],
    ['deleteChatGroup', 'g1'], ['ackScheduleResults', ['r1']], ['faultReleaseBrowserLock', 's1'], ['updateStaff', 's1', { effort: 'high', memory: 'long', fast: true }],
  ]
  for (const [m, ...args] of ok) assert.equal(cardOf(s.propose(m, ...args)).status, 'pending', m)
  const no: [string, ...unknown[]][] = [
    ['setAutoFull', true], ['reworkTask', 'busy', '고쳐요'], ['reworkTask', 'none', '고쳐요'], ['reworkTask', 'done', ' '], ['requestRevision', 'q1', '고쳐요'], ['requestRevision', 'zz', '고쳐요'], ['moveTaskRequest', 3, 'zz'],
    ['waitingAction', 's1', 'w9', 'now'], ['waitingAction', 's1', 'w1', 'later'], ['cancelSent', 's1', {}], ['closeQuickChat', 's1'], ['startQuickChat', { provider: 'claude', cwd: '/' }], ['startQuickChat', { provider: 'claude', approvalMode: 'acceptEdits' }],
    ['createChatGroup', { name: '방', color: '#4a7fe0', teamIds: ['t1'], labIds: [] }], ['deleteChatGroup', 'zz'], ['ackScheduleResults', ['zz']], ['faultRestart', 's1'], ['updateStaff', 's1', { effort: 'huge' }], ['updateStaff', 's1', { approvalMode: 'acceptEdits' }],
  ]
  for (const [m, ...args] of no) errorOf(s.propose(m, ...args))
  assert.match(errorOf(s.propose('setAutoFull', true)), /#view=settings:auto/)
  assert.deepEqual(s.calls, [], '[실행] 전에는 아무것도 하지 않는다')
})

test('[실행]할 때 대상이 사라졌거나 실제로 안 됐으면 완료로 보이지 않는다', async () => {
  const live = structuredClone(snap)
  const s = setup({ snap: live })
  const card = cardOf(s.propose('closeQuickChat', 'k1'))
  live.staff = live.staff.filter((x) => x.id !== 'k1')
  assert.equal((await s.desk.run(card.id))?.status, 'failed')
  assert.deepEqual(s.calls, [])
  assert.ok(failedResult('cancelSent', 'gone') && failedResult('moveTaskRequest', null) && failedResult('ackScheduleResults', 0) && failedResult('decide', false))
  assert.equal(failedResult('cancelSent', 'retracted'), null)
})

test('단체방 지우기: 위험 · 한 장에 하나 · 휴대폰에서는 만들지도 실행하지도 않는다', async () => {
  const s = setup({ snap })
  const card = cardOf(s.propose('deleteChatGroup', 'g1'))
  assert.equal(card.risk, 'danger')
  errorOf(s.desk.propose({ steps: [{ method: 'deleteChatGroup', args: ['g1'] }, { method: 'createTeam', args: ['가', '#4a7fe0'] }] }))
  assert.match(errorOf(setup({ snap, isRemote: true }).propose('deleteChatGroup', 'g1')), /PC/)
  assert.equal((await runAsRemote(() => s.desk.run(card.id)))?.status, 'failed')
  assert.deepEqual(s.calls, [])
})

test('카드 [실행]은 화면에서 온 호출만 — 비서 도구와 완전 자율 길에는 없다', () => {
  for (const m of ['secretaryRun', 'secretaryCancel'] as const) assert.equal(SECRETARY_TOOLS[m].kind, 'exclude', m)
  const main = src('src/main/secretary.ts')
  assert.equal(main.match(/desk\.run\(/g)?.length, 1, '실행은 run() 한 곳')
  assert.ok(!main.slice(main.indexOf('private tools()'), main.indexOf('private nameOf(')).includes('desk.run('), '도구에서 실행하지 않는다')
  const callers = fs.readdirSync(path.join(import.meta.dirname, '../src/main'), { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts') && /secretary(\(\)|\?)?\.run\(/.test(src(`src/main/${f}`)))
  assert.deepEqual(callers, ['officeHandlers.ts'])
})

test('비서가 보는 설정 이름표와 카드 이름은 4개 언어로 있다', () => {
  const dict = DICT as Record<string, Record<string, string>>
  for (const m of methodsOfKind('change')) for (const l of LANGS) assert.ok(dict[`secretary.tool.${m}`]?.[l], `${m} ${l}`)
  for (const [k, s] of Object.entries(SECRETARY_SETTINGS)) if (s.guide) assert.ok(settingsGuide().includes(k), k)
})
