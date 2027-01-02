// 떠 있는 창의 빨강·노랑·초록 단추 (01-03 대표): 네 가지 창이 같은 단추를 쓰고, 초록은 한 번에 화면을 꽉 채운다
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (p: string) => readFileSync(new URL(`../src/renderer/${p}`, import.meta.url), 'utf8')

test('떠 있는 창은 모두 같은 창 단추를 쓴다', () => {
  for (const p of ['map/office3d/Office3dWindow.tsx', 'features/StaffPanel.tsx', 'features/browserPane/BrowserPane.tsx', 'components/ui/dialog.tsx']) assert.match(read(p), /<WindowLights winKey=/, p)
})

test('초록은 바로 전체화면, 다시 누르면 원래 크기', () => {
  const src = read('components/window-lights.tsx')
  assert.match(src, /setWindowFull\(winKey, !isFull\)\s+if \(isFull\) setWindowWide\(winKey, false\)/)
})

test('화면의 ＋는 창 단추와 칸막이로 나뉘고, 떠 있는 작은 창은 ✕가 겹치지 않는다', () => {
  assert.match(read('map/office3d/Office3dWindow.tsx'), /border-r[^>]*>\s*<PaneTools view=\{view\} \/>\s*<\/div>\s*\)\}\s*<WindowLights/)
  assert.match(read('index.css'), /\[data-dialog-window\]\[data-win-key\] :is\(\[data-dialog-close\], \[data-own-close\]\) \{ display: none !important; \}/)
})

test('모두 내리기는 내렸던 창들을 앞뒤 그대로 다시 띄운다', () => {
  const src = read('features/officeWindow.ts')
  assert.match(src, /swept = \[\.\.\.still, \.\.\.order\]/)
  assert.match(src, /setWins\(wins, still\.length > 0 \? still : low\)/)
  assert.match(read('map/office3d/Dock3d.tsx'), /onClick=\{sweepWindows\}/)
})
