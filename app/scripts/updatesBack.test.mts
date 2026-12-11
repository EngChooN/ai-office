// 업데이트 소식 돌아가기(E5): 탭 줄 대신 머리 '← 설정' 버튼 — pnpm test
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { OWN_TAB_VIEWS } from '../src/renderer/features/navGroups.ts'

test('설정·업데이트 소식은 위쪽 탭 줄을 그리지 않는다 (OWN_TAB_VIEWS)', () => {
  assert.ok(OWN_TAB_VIEWS.has('settings'))
  assert.ok(OWN_TAB_VIEWS.has('updates'))
})

test("업데이트 소식 화면 머리에 '← 설정' 버튼이 있다 (setView('settings'))", () => {
  const src = readFileSync(new URL('../src/renderer/features/UpdatesPage.tsx', import.meta.url), 'utf8')
  assert.match(src, /setView\('settings'\)/)
})

test('하루 기록도 위쪽 탭 줄 없이 목록 판 탭으로만 오간다 — 결과물과 같은 틀 (113절)', () => {
  assert.ok(OWN_TAB_VIEWS.has('report'))
  assert.ok(OWN_TAB_VIEWS.has('gallery'))
})
