// 사무실 밖 화면 — 지도 위 버튼 정리 (시안 office-outside-390·1400) — npm test
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'

const read = (p: string) => fs.readFileSync(path.join(import.meta.dirname, '../src', p), 'utf8')

test('지도 위 데모데이 지금 열기 버튼은 없다', () => {
  const map = read('renderer/map/OfficeMap.tsx')
  assert.ok(!map.includes('DemoDayNowButton'))
  assert.ok(!read('renderer/features/DemoStage.tsx').includes('DemoDayNowButton'))
})

test('폰은 사무실 머리 버튼 줄(직원 목록)을 숨기고, PC는 그대로 둔다 — 새 직원은 직원·조직 머리 한 곳(12-09 B4)', () => {
  const map = read('renderer/map/OfficeMap.tsx')
  assert.match(map, /<Page title=\{t\('v3office\.title'\)\}[^>]*actions=\{actions\}[^>]*isPhoneHeadHidden/)
  assert.ok(map.includes("t('v3office.toStaffList')") && !map.includes("t('v3office.newStaff')"))
})

test('폰에도 직원 목록·새 직원으로 가는 길이 남아 있다', () => {
  assert.match(read('renderer/features/navGroups.ts'), /id: 'staff'.*tab\('dashboard'/)
  assert.match(read('renderer/layout/PhoneShell.tsx'), /isStaffList \? \(\s*<Button[^\n]*setHireOpen\(true\)/)
})

test('결과물 화면의 데모데이 지금 열기(PC 머리·폰 ⋯ 메뉴)와 비서 도구는 남아 있다', () => {
  const results = read('renderer/features/results/ResultsPage.tsx')
  assert.ok(results.includes("import { openDemoDay } from '@/features/DemoStageHost'"))
  assert.equal(results.match(/t\('v2results\.demoOpen'\)/g)?.length, 2)
  assert.ok(read('shared/secretaryTools.ts').includes('runDemoDayNow'))
})
