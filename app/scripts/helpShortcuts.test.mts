// 도움말 '단축키' 목록(12-09 C7)·의견·후원을 도움말로 옮김(12-09 E3) — pnpm test
// HelpMenu.tsx는 React·별칭 import라 node에서 바로 못 읽어 소스 글로 확인한다
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const read = (rel: string) => readFileSync(new URL(`../src/${rel}`, import.meta.url), 'utf8')
const help = read('renderer/features/HelpMenu.tsx')

test('SHORTCUTS는 실제로 처리하는 두 줄만: ⌘K 찾기·비서, ⌘F 대화 찾기', () => {
  const block = help.match(/export const SHORTCUTS[^=]*=\s*\[([\s\S]*?)\n\]/)
  assert.ok(block, 'SHORTCUTS 배열이 있어야 한다')
  const rows = [...block[1].matchAll(/\{\s*keys:\s*withMod\('([A-Z])'\),\s*labelKey:\s*'([\w.]+)'\s*\}/g)].map((m) => [m[1], m[2]])
  assert.deepEqual(rows, [
    ['K', 'helpMenu.shortcut.quickSecretary'],
    ['F', 'helpMenu.shortcut.chatSearch'],
  ])
  // 키 글자는 맥 ⌘ / 윈도우 Ctrl
  assert.match(help, /import \{[^}]*\bMOD_KEY\b[^}]*\} from '@\/lib\/platform'/)
})

test('단축키 처리 코드가 실제로 있다 (App ⌘K, ChatExtras ⌘F를 대화방·비서 화면이 쓴다)', () => {
  const app = read('renderer/App.tsx')
  assert.match(app, /keyName\(e\) !== 'k' \|\| !\(e\.metaKey \|\| e\.ctrlKey\)/)
  assert.match(app, /setQuickSecretaryOpen\(!s\.isQuickSecretaryOpen\)/)
  const extras = read('renderer/features/ChatExtras.tsx')
  assert.match(extras, /export function useFindShortcut/)
  assert.match(extras, /\(e\.metaKey \|\| e\.ctrlKey\) && !e\.shiftKey && !e\.altKey && keyName\(e\) === 'f'/)
  assert.match(read('renderer/features/ChatPage.tsx'), /useFindShortcut\(/)
  assert.match(read('renderer/features/secretary/SecretaryPage.tsx'), /useFindShortcut\(/)
})

test('단축키 줄은 폰 배치에서 숨기고, 문구는 4개 언어 모두 있다', () => {
  assert.match(help, /className=\{cn\(row, 'phone:hidden'\)\}[^\n]*setIsShortcutsOpen/)
  const dict = read('shared/i18n/dict/guideHint.ts')
  for (const key of ['helpMenu.shortcuts', 'helpMenu.shortcut.quickSecretary', 'helpMenu.shortcut.chatSearch']) {
    const line = dict.split('\n').find((l) => l.includes(`'${key}':`))
    assert.ok(line, key)
    for (const lang of ['ko', 'en', 'ja', 'zh']) assert.match(line, new RegExp(`\\b${lang}: '[^']+'`), `${key} ${lang}`)
  }
})

test('의견·후원은 메뉴판 맨 아래가 아니라 도움말 안 지원 줄에만', () => {
  const sidebar = read('renderer/features/Sidebar.tsx')
  assert.doesNotMatch(sidebar, /FeedbackDonateLinks|openDonate|useFeedback/)
  assert.match(help, /t\('v3desk\.help\.support'\)/)
  assert.match(help, /onClick=\{run\(onFeedback\)\}/)
  assert.match(help, /onClick=\{run\(openDonate\)\}/)
})
