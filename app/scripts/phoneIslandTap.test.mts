// 폰 알림 띠가 맨 위 줄('뒤로'·도움말)을 덮지 않는다 (12-09 오큐에이: 결재 카드·직원 대화창 '뒤로'가 안 눌림)
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'

const css = fs.readFileSync(new URL('../src/renderer/index.css', import.meta.url), 'utf8')
const toast = fs.readFileSync(new URL('../src/renderer/lib/toast.tsx', import.meta.url), 'utf8')

test('폰 한 줄 알림은 머리 줄(8+48px) 아래에 뜬다 — 평소 알약·펼친 카드는 그대로', () => {
  assert.match(css, /\.isl-line\.isl-ph \{ margin-top: 56px; \}/)
  assert.doesNotMatch(css, /\.isl-pill\.isl-ph[^}]*margin-top/)
})

test('폰 알림 틀은 손가락을 통과시키고 띠·알약·카드·뒤 어둠만 눌린다', () => {
  const host = toast.match(/export function ToastHost[\s\S]*?\n}\n/)![0]
  assert.ok(host.includes('[&_.island]:pointer-events-auto') && host.includes('[&_.isl-scrim]:pointer-events-auto'))
  assert.ok(!host.includes('*:pointer-events-auto'), '감싼 틀 전체가 눌리면 맨 위 줄 버튼이 막힌다')
})
