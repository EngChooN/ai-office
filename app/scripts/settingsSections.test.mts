// 설정 바로가기 표 (E안 '간단히 | 모두 보기', 12-06): 바로가기 id가 화면에 실제로 그려지고, '간단히'·접는 줄 표가 화면과 맞는다 — pnpm test
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { FOLD_SECTIONS, SECTION_ID, SIMPLE_SECTIONS } from '../src/renderer/features/settingsSections.ts'

const src = (p: string) => fs.readFileSync(path.join(import.meta.dirname, '..', p), 'utf8')
const page = src('src/renderer/features/SettingsPage.tsx')
const connect = src('src/renderer/features/connect/ConnectSection.tsx')
const both = page + connect
/** SettingsPage의 함수 하나 본문 (다음 'function ' 앞까지) */
const fnBody = (name: string) => {
  const start = page.indexOf(`function ${name}(`)
  assert.ok(start >= 0, name)
  const next = page.indexOf('\nfunction ', start + 1)
  return page.slice(start, next < 0 ? undefined : next)
}

test('SECTION_ID 칸은 모두 설정 화면 어딘가에 id로 그려진다', () => {
  for (const [key, id] of Object.entries(SECTION_ID)) assert.ok(both.includes(`SECTION_ID.${key}`), `${key}(${id})`)
  assert.ok(page.includes('id={PROVIDER_SECTION_ID}'))
  assert.ok(page.includes('id={AUTO_APPROVE_SECTION_ID}'))
})

test("'간단히' 칸은 SimpleList에, 접는 줄 칸은 FoldRow id로 있다", () => {
  const simple = fnBody('SimpleList')
  // 간단히 목록에 직접 나오는 줄 부품
  for (const part of ['screenRows', '<ProvidersFold />', '<AutoApproveFold />', '<TrayRow />', '<ConnectCards part="simple" />', 'versionRow']) assert.ok(simple.includes(part), part)
  assert.ok(SIMPLE_SECTIONS.has(SECTION_ID.phone) && !SIMPLE_SECTIONS.has(SECTION_ID.remote), "휴대폰 스위치는 간단히, '연결' 묶음은 모두 보기")
  for (const id of [SECTION_ID.workHours, SECTION_ID.deskPet, SECTION_ID.hooks, SECTION_ID.remote, SECTION_ID.pcs]) assert.ok(!SIMPLE_SECTIONS.has(id), id)
  // 접는 줄 표의 칸은 FoldRow로 그린다
  for (const [key, id] of Object.entries(SECTION_ID)) if (FOLD_SECTIONS.has(id)) assert.match(both, new RegExp(`<FoldRow id=\\{SECTION_ID\\.${key}\\}`), key)
  assert.ok(FOLD_SECTIONS.has('settings-providers') && FOLD_SECTIONS.has('settings-auto-approve'))
})

test("바로가기: 간단히에 없으면 모두 보기로, 접는 줄이면 펼치고, 칸이 늦게 그려져도 찾을 때까지 기다린다", () => {
  assert.match(page, /if \(!SIMPLE_SECTIONS\.has\(id\)\) setView\('all'\)/)
  assert.match(page, /if \(FOLD_SECTIONS\.has\(id\)\) setFold\(id, true\)/)
  assert.match(page, /else if \(\+\+tries < 30\) timer = window\.setTimeout\(find, 100\)/)
})

test('예전 분류·고급 접기는 남지 않는다 (모든 항목은 모두 보기에 한 번만)', () => {
  for (const old of ['SECTION_CATEGORY', 'ADV_SECTIONS', 'AdvBox', 'CategoryBody', "part=\"advanced\""]) assert.ok(!both.includes(old), old)
  // 업무 모드에서는 사무실 묶음을 숨긴다
  assert.match(fnBody('AllList'), /\{!isWorkMode && \(\s*<SetGroup title=\{t\('v3set\.e\.group\.office'\)\}/)
})
