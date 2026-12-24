// 69절 전후 캡처: node shot69.mjs <port> <tag> <xp,xp..>  — 사무실 전체(1400)·회의실 확대(직원 앉힘)·폰(390)
import { createRequire } from 'node:module'
import fs from 'node:fs'
const require = createRequire('/Users/joonyoung/gwanak-hiking/node_modules/x.js')
const { chromium } = require('playwright')

const [port, tag, xps = '1500,8000'] = process.argv.slice(2)
const OUT = '/tmp/ao-69-shots'
fs.mkdirSync(OUT, { recursive: true })
const b = await chromium.launch()
const errs = []

async function open(xp, viewport) {
  const p = await b.newPage({ viewport, deviceScaleFactor: 2 })
  p.on('pageerror', (e) => errs.push(`${tag} ${xp}: ${e}`))
  await p.goto(`http://localhost:${port}/mobile-preview.html?lang=ko&tips=0&iso=1&xp=${xp}`)
  await p.waitForTimeout(2500)
  const btn = p.getByText('사무실에서 보기')
  if (await btn.count()) await btn.first().click()
  else await p.getByText('사무실 보기').first().click()
  await p.waitForTimeout(2500)
  const g = p.getByText('들어가기', { exact: true })
  if (await g.count()) await g.first().click()
  await p.waitForFunction(() => window.__isoOffice?.room, null, { timeout: 15000 })
  await p.waitForTimeout(3500)
  await p.evaluate(() => document.querySelectorAll('[role=status],[data-sonner-toaster]').forEach((e) => (e.style.display = 'none')))
  return p
}

// 회의실에 모두 앉힌다
const seatAll = (p) =>
  p.evaluate(() => {
    const s = window.__isoOffice
    const actors = [...s.actors.values()]
    const ids = actors.map((a) => a.staff.id)
    s.meetingOf = () => ({ participantIds: ids })
    for (const a of actors) s.goMeeting(a, false)
    return actors.length
  })

for (const xp of xps.split(',')) {
  // 1) PC 사무실 전체 + 회의실 확대
  const p = await open(xp, { width: 1400, height: 900 })
  const n = await seatAll(p)
  await p.waitForTimeout(1500)
  const info = await p.evaluate(() => {
    const s = window.__isoOffice
    const r = s.game.canvas.getBoundingClientRect()
    return { level: s.level, cols: s.room.cols, rows: s.room.rows, rect: { x: r.x, y: r.y, width: r.width, height: r.height } }
  })
  await p.screenshot({ path: `${OUT}/${tag}-lv${info.level}-pc.png`, clip: info.rect })
  const meet = await p.evaluate(() => {
    const s = window.__isoOffice
    const cells = s.fixed.filter((f) => f.kind === 'meeting' || f.kind === 'meetingDoor')
    if (!cells.length) return null
    const x0 = Math.min(...cells.map((c) => c.gx)), x1 = Math.max(...cells.map((c) => c.gx)) + 1
    const y0 = Math.min(...cells.map((c) => c.gy)), y1 = Math.max(...cells.map((c) => c.gy)) + 1
    const cam = s.cameras.main
    const pts = [s.wpt(x0, y0, 70), s.wpt(x1, y0, 70), s.wpt(x0, y1), s.wpt(x1, y1)]
    const l = Math.min(...pts.map((q) => q.x)), r = Math.max(...pts.map((q) => q.x))
    const t = Math.min(...pts.map((q) => q.y)), bt = Math.max(...pts.map((q) => q.y))
    const z = Math.min(cam.width / (r - l), cam.height / (bt - t)) * 0.9
    s.isUserCamera = true
    s.userZoomRel = z / s.fitZoom()
    cam.setZoom(z)
    cam.centerOn((l + r) / 2, (t + bt) / 2)
    return true
  })
  if (meet) {
    await p.waitForTimeout(1200)
    await p.screenshot({ path: `${OUT}/${tag}-lv${info.level}-meet.png`, clip: info.rect })
  }
  console.log(tag, `Lv.${info.level} 바닥 ${info.cols}x${info.rows} 직원 ${n}`)
  await p.close()
  // 2) 폰 390
  const m = await open(xp, { width: 390, height: 844 })
  await m.screenshot({ path: `${OUT}/${tag}-lv${info.level}-phone.png` })
  await m.close()
}
console.log('pageerrors', errs.length, errs.slice(0, 5))
await b.close()
