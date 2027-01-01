// '이런 방법도 있어요' 한 장 (처음 안내 2.0 3단계): 카드 장수·[지금 해 보기]가 여는 곳·끝 창과 도움말 연결·둘러보기 순서 — npm test
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { otherPractice, PRACTICE_MINUTES, wayAction, waysCount, waysFor } from '../src/renderer/lib/waysIntro.ts'
import { closeWays, openWays, useWaysStore } from '../src/renderer/features/waysStore.ts'

const src = (path: string) => readFileSync(new URL(`../src/renderer/${path}`, import.meta.url), 'utf8')

test('카드: PC 6장, 업무 모드는 사무실을 뺀 5장, 휴대폰 3장 (12-2·13-6)', () => {
  assert.deepEqual(waysFor({ isWorkMode: false, isOffice: false }), ['chat', 'memo', 'ai', 'tools', 'secretary', 'office'])
  assert.deepEqual(waysFor({ isWorkMode: true, isOffice: false }), ['chat', 'memo', 'ai', 'tools', 'secretary'])
  assert.deepEqual(waysFor({ isWorkMode: false, isOffice: true }), ['staff', 'chat', 'memo', 'ai', 'tools', 'secretary'], '사무실 모드는 직원을 눌러 시키는 길이 맨 앞')
  assert.equal(waysCount({ isWorkMode: false, isOffice: false, isPhone: false }), 6)
  assert.equal(waysCount({ isWorkMode: true, isOffice: false, isPhone: false }), 5)
  assert.equal(waysCount({ isWorkMode: false, isOffice: false, isPhone: true }), 3)
})

test('[지금 해 보기]: 12-1 표의 화면으로 연다', () => {
  assert.deepEqual(wayAction('chat', 's1'), { kind: 'view', view: 'chat' })
  assert.deepEqual(wayAction('memo', 's1'), { kind: 'view', view: 'memo' })
  assert.deepEqual(wayAction('ai', 's1'), { kind: 'staffSettings', staffId: 's1', section: undefined })
  assert.deepEqual(wayAction('tools', 's1'), { kind: 'staffSettings', staffId: 's1', section: 'way' })
  assert.deepEqual(wayAction('secretary', 's1'), { kind: 'view', view: 'secretary' })
  assert.deepEqual(wayAction('office', 's1'), { kind: 'view', view: 'map' })
  assert.deepEqual(wayAction('results', 's1'), { kind: 'view', view: 'gallery' })
})

test('직원이 없으면 대화·AI 고르기·도구와 매뉴얼은 직원 추가 창부터, 메모·비서·사무실은 그대로', () => {
  for (const key of ['chat', 'ai', 'tools'] as const) assert.deepEqual(wayAction(key, null), { kind: 'hire' })
  assert.deepEqual(wayAction('memo', null), { kind: 'view', view: 'memo' })
  assert.deepEqual(wayAction('secretary', null), { kind: 'view', view: 'secretary' })
  assert.deepEqual(wayAction('office', null), { kind: 'view', view: 'map' })
})

test('더 해 보기 연습 줄: 안 해 본 쪽', () => {
  assert.equal(otherPractice(['task']), 'meeting')
  assert.equal(otherPractice(['meeting']), 'task')
  assert.equal(otherPractice([]), 'meeting')
  assert.equal(otherPractice(['task', 'meeting']), 'meeting')
})

test('열림 상태: 끝 창에서 연 것과 도움말에서 연 것을 나눈다', () => {
  openWays('onboarding')
  assert.deepEqual(useWaysStore.getState(), { isOpen: true, mode: 'onboarding' })
  closeWays()
  assert.equal(useWaysStore.getState().isOpen, false)
  assert.equal(useWaysStore.getState().mode, 'onboarding')
  openWays('help')
  assert.equal(useWaysStore.getState().mode, 'help')
  closeWays()
})

test('시간 표시: 업무 연습 2분·회의 연습 1분을 한 상수에서 (13-0)', () => {
  assert.deepEqual(PRACTICE_MINUTES, { task: 2, meeting: 1 })
  const help = src('features/HelpMenu.tsx')
  assert.match(help, /PRACTICE_MINUTES\[scenario\]/)
  assert.doesNotMatch(help, /const PRACTICE_MINUTES = \d/)
  assert.doesNotMatch(src('features/Onboarding.tsx'), /const PRACTICE_MINUTES = \d/)
})

test('끝 창: 주 버튼 [다음]이 한 장을 열고, 고용·더 해 보기 줄은 한 장으로 옮겼다 (기존 사용자는 처음 안내 흐름 밖이라 안 뜸)', () => {
  const onb = src('features/Onboarding.tsx')
  assert.match(onb, /openWays\('onboarding'\)/)
  assert.doesNotMatch(onb, /v3onb\.done\.hire|onboarding\.finish\.more|requestTour/)
  // 저절로 여는 곳은 처음 안내의 [다음] 하나뿐 (도움말은 사용자가 눌러야 열림)
  const callers = ['App.tsx', 'features/HelpMenu.tsx', 'features/CoachTour.tsx', 'features/FirstHint.tsx', 'features/WhatsNew.tsx'].filter((p) => /openWays\('onboarding'\)/.test(src(p)))
  assert.deepEqual(callers, [])
  const ways = src('features/WaysIntro.tsx')
  assert.match(ways, /ways\.hire/)
  assert.match(ways, /setHireOpen\(true\)/)
  assert.match(ways, /ways\.skipToast/)
})

test('도움말: \'이런 방법도 있어요\' 줄은 \'더 알아보기\' 묶음 안, 화면 둘러보기 위', () => {
  const help = src('features/HelpMenu.tsx')
  const more = help.indexOf("t('helpMenu.more')")
  const ways = help.indexOf("t('helpMenu.ways')")
  const tour = help.indexOf("t('v3desk.help.tour')")
  assert.ok(more > 0 && more < ways && ways < tour)
})

test('둘러보기: 장은 메뉴 순서, 메모 1곳, 마치면 오늘의 업무', () => {
  const tour = src('features/CoachTour.tsx')
  const chapters = [...tour.slice(tour.indexOf('const CHAPTERS'), tour.indexOf('\n]', tour.indexOf('const CHAPTERS'))).matchAll(/id: '(\w+)'/g)].map((m) => m[1])
  assert.deepEqual(chapters, ['work', 'review', 'results', 'office', 'knowledge', 'company'])
  assert.match(tour, /menuStep\('work', 'memo'/)
  assert.match(tour, /if \(isOffice\) goToOffice\(\)\n\s+else setView\('today'\)/)
})
