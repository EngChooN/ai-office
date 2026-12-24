// 사이드바 숨기기·보이기 움직임 — 판을 빼지 않고 data-hidden으로 밀어 내는지, 기존 움직임 값만 쓰는지 (pnpm test)
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const read = (rel: string) => readFileSync(new URL(`../src/${rel}`, import.meta.url), 'utf8')
const sidebar = read('renderer/features/Sidebar.tsx')
const css = read('renderer/index.css')

test('접어도 메뉴판을 빼지 않고 data-hidden·inert만 단다 (처음 켤 때 저장 상태로 바로 그려져 움직이지 않는다)', () => {
  assert.doesNotMatch(sidebar, /if \(isHidden\) return null/)
  assert.match(sidebar, /data-hidden=\{isHidden \|\| undefined\}/)
  assert.match(sidebar, /inert=\{isHidden\}/)
})

test('판 폭(188·220)만큼 왼쪽으로 밀고, 시간·곡선은 기존 변수(--dur-sheet-in·--ease-out)', () => {
  const rule = css.match(/\.app-body > nav\.sidebar\.side-pane \{[^}]*\}/)?.[0] ?? ''
  assert.match(rule, /margin-left var\(--dur-sheet-in\) var\(--ease-out\)/)
  assert.match(css, /nav\.sidebar\.side-pane\[data-hidden\] \{[^}]*margin-left: -188px;[^}]*visibility: hidden;/)
  assert.match(css, /@media \(min-width: 1400px\) \{\s*\.app-body > nav\.sidebar\.side-pane\[data-hidden\] \{ margin-left: -220px; \}/)
  assert.match(css, /\.side-toggle \{[^}]*transition: left var\(--dur-sheet-in\) var\(--ease-out\)/)
})

test('동작 줄이기면 전역 규칙이 모든 전환을 끈다', () => {
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{\s*\* \{ transition: none !important; \}/)
})
