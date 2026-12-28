// 12-30 카드에 넣을 결과 화면. 직원이 만든 파일을 그대로 열어 찍는다. 사용: node shoot.mjs <서류 피하기 index.html>
import { createRequire } from 'node:module'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
const { chromium } = createRequire(join(homedir(), 'gwanak-hiking/package.json'))('playwright')
const here = import.meta.dirname
const b = await chromium.launch({ channel: 'chrome' })
const open = async (f, height) => {
  const p = await b.newPage({ viewport: { width: 390, height }, deviceScaleFactor: 3 })
  await p.goto('file://' + resolve(f))
  return p
}
const web = await open(join(here, '../1229-v2/site.html'), 760)
await web.waitForTimeout(1800)
await web.screenshot({ path: join(here, 'shots/web.png') })
const game = await open(process.argv[2], 440) // 점수 줄까지 한눈에 들어오는 높이
await game.waitForTimeout(600)
const start = game.getByRole('button').first()
if (await start.isVisible().catch(() => false)) await start.click()
for (let i = 1; i <= 6; i++) {
  await game.keyboard.down(i % 2 ? 'ArrowLeft' : 'ArrowRight')
  await game.waitForTimeout(500)
  await game.keyboard.up(i % 2 ? 'ArrowLeft' : 'ArrowRight')
  await game.waitForTimeout(700)
  await game.screenshot({ path: `/tmp/g1230-${i}.png` }) // 서류 자리는 찍을 때마다 다르다. 좋은 것을 골라 shots/game.png로
}
await b.close()
