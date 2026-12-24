// 사무실 전체 캡처: node office.mjs <xp> <name> <grow,grow..> <meet>
import { createRequire } from 'node:module'
const require = createRequire('/Users/joonyoung/gwanak-hiking/node_modules/x.js')
const { chromium } = require('playwright')
const [xp, name, grows = '0,2,4', meet = 'wide-cut'] = process.argv.slice(2)
const b = await chromium.launch()
const errs = []
for (const g of grows.split(',')) {
  const p = await b.newPage({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 2 })
  p.on('pageerror', (e) => errs.push(`${g}: ${e}`))
  const m = g === '0' && meet === 'auto' ? '' : meet === 'auto' ? 'wide-cut' : meet
  await p.goto(`http://localhost:5410/mobile-preview.html?lang=ko&tips=0&iso=1&xp=${xp}&grow=${g}&meet=${m}`)
  await p.waitForTimeout(2500)
  const btn = p.getByText('사무실에서 보기')
  if (await btn.count()) await btn.first().click()
  else await p.getByText('사무실 보기').first().click()
  await p.waitForTimeout(2500)
  const gi = p.getByText('들어가기', { exact: true })
  if (await gi.count()) await gi.first().click()
  await p.waitForFunction(() => window.__isoOffice?.room, null, { timeout: 15000 })
  await p.waitForTimeout(3500)
  await p.evaluate(() => document.querySelectorAll('[role=status],[data-sonner-toaster]').forEach((e) => (e.style.display = 'none')))
  const info = await p.evaluate(() => {
    const s = window.__isoOffice
    s.isUserCamera = false
    const rect = s.game.canvas.getBoundingClientRect()
    return { level: s.level, cols: s.room.cols, rows: s.room.rows, staff: s.actors.size, rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height } }
  })
  await p.waitForTimeout(600)
  const f = `/tmp/ao-meet-shots/office-${name}-g${g}.png`
  await p.screenshot({ path: f, clip: info.rect })
  console.log(f, `Lv.${info.level} 바닥 ${info.cols}x${info.rows} 직원 ${info.staff}`)
  await p.close()
}
console.log('pageerrors', errs.length, errs.slice(0, 5))
await b.close()
