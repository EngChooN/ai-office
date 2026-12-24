// 결재함 상세의 결정 칸은 버튼이 없어도 그린다 — 기획 확인·실행 확인 카드에서 '다시 요청'을 누르면 버튼이 사라지고 의견 칸만 남는다 (12-09 오큐에이: 9bec79ac부터 의견 칸이 안 뜸)
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'

const parts = fs.readFileSync(new URL('../src/renderer/features/today/parts.tsx', import.meta.url), 'utf8')
const detail = fs.readFileSync(new URL('../src/renderer/features/today/PendingDetail.tsx', import.meta.url), 'utf8')

test('DetailFrame: decide는 actions 없이도 그리고, actions 줄만 actions가 있을 때', () => {
  assert.doesNotMatch(parts, /\{actions && decide && \(/, '버튼이 없으면 의견 칸까지 사라지던 조건')
  assert.match(parts, /\{decide && \(\s*<div[^>]*>\s*\{decide\}\s*\{actions && <div/)
})

test('의견 칸을 열면 버튼을 비우는 카드(기획 확인·실행 확인)는 decide에 의견 칸을 둔다 — 위 조건이 둘 다 살린다', () => {
  const emptied = detail.match(/const actions = isFeedback \? undefined :/g) ?? []
  assert.equal(emptied.length, 2)
  assert.equal((detail.match(/decide=\{\s*isFeedback \? \(/g) ?? []).length, 2)
})
