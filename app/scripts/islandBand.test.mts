// 화면을 아래로 밀지 않는 안내(아일랜드 한 줄)와, 대화 칸 뒤에 가려지지 않는 브라우저 칸 (12-30 대표)
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'

const read = (p: string) => fs.readFileSync(path.join(import.meta.dirname, '../src/renderer', p), 'utf8')

test('브라우저·데모데이·AI 연결 안내는 본문에 자리를 차지하지 않고 아일랜드가 그린다', () => {
  const app = read('App.tsx')
  for (const band of ['<BrowserBand', '<DemoLiveBand', '<ProviderBanner']) assert.ok(!app.includes(band), `${band}가 본문 위에 다시 들어왔다`)
  assert.match(read('features/PcIsland.tsx'), /useIslandBand\(\)/)
})

test('아일랜드 순서: 기다리는 직원 → 결재·오류 알림 → 이어지는 안내 → 평소 알약', () => {
  const view = read('features/island/IslandView.tsx')
  const at = ['band?.isUrgent) body', 'else if (line) body', 'else if (band) body', 'else if (idle) body'].map((x) => view.indexOf(x))
  assert.ok(at.every((n) => n > 0), String(at))
  assert.deepEqual(at, [...at].sort((a, b) => a - b))
})

test('브라우저를 열면 넓게 보던 기능 칸은 원래 폭으로, 넓게 보면 브라우저는 숨는다', () => {
  const open = read('features/browserPane/browserStore.ts').split('export function openBrowserPane')[1].split('\n}')[0]
  assert.match(open, /useOfficeWindow\.setState\(\{ isWide: false \}\)/)
  assert.match(read('map/office3d/Office3dWindow.tsx'), /if \(isWide\) hideBrowserPane\(\)/)
})
