// 회의실 넓히기 시안 캡처: node shot.mjs <xp> <tierName>
import { createRequire } from 'node:module'
import fs from 'node:fs'
const require = createRequire('/Users/joonyoung/gwanak-hiking/node_modules/x.js')
const { chromium } = require('playwright')

const [xp = '8000', name = 'walnut'] = process.argv.slice(2)
const OUT = '/tmp/ao-meet-shots'
const VARIANTS = (process.argv[4] ?? 'now,wide-low,wide-back,wide-ghost,wide-cut').split(',').map((v) => (v === 'now' ? '' : v))
const b = await chromium.launch()
const errs = []
for (const v of VARIANTS) {
  const p = await b.newPage({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 2 })
  p.on('pageerror', (e) => errs.push(`${v}: ${e}`))
  await p.goto(`http://localhost:5410/mobile-preview.html?lang=ko&tips=0&iso=1&xp=${xp}&meet=${v}`)
  await p.waitForTimeout(2500)
  const btn = p.getByText('사무실에서 보기')
  if (await btn.count()) await btn.first().click()
  else await p.getByText('사무실 보기').first().click()
  await p.waitForTimeout(2500)
  const g = p.getByText('들어가기', { exact: true })
  if (await g.count()) await g.first().click()
  await p.waitForFunction(() => window.__isoOffice?.fixed?.some((f) => f.kind === 'meeting'), null, { timeout: 15000 })
  await p.waitForTimeout(3000)
  await p.evaluate(() => document.querySelectorAll('[role=status],[data-sonner-toaster]').forEach((e) => (e.style.display = 'none')))
  const frame = async () =>
    p.evaluate(() => {
      const s = window.__isoOffice
      const room = s.room
      const pts = [s.wpt(0, 0, 60), s.wpt(room.cols, 0, 60), s.wpt(0, room.rows), s.wpt(room.cols, room.rows)]
      const l = Math.min(...pts.map((q) => q.x)), r = Math.max(...pts.map((q) => q.x))
      const tp = Math.min(...pts.map((q) => q.y)), bt = Math.max(...pts.map((q) => q.y))
      const cam = s.cameras.main
      const z = Math.min(cam.width / (r - l), cam.height / (bt - tp)) * 0.96
      s.isUserCamera = true
      s.userZoomRel = z / s.fitZoom()
      cam.setZoom(z)
      cam.centerOn((l + r) / 2, (tp + bt) / 2)
      const cells = s.fixed.filter((f) => f.kind === 'meeting' || f.kind === 'meetingDoor')
      const x0 = Math.min(...cells.map((c) => c.gx)), x1 = Math.max(...cells.map((c) => c.gx)) + 1, d = Math.max(...cells.map((c) => c.gy)) + 1
      const mp = [s.wpt(x0, 0, 60), s.wpt(x1, 0, 60), s.wpt(x0, d), s.wpt(x1, d)].map((q) => cam.getScreenPoint ? q : q)
      const rect = s.game.canvas.getBoundingClientRect()
      const sx = (q) => (q.x - cam.worldView.x) * z * (rect.width / cam.width) + rect.x
      const sy = (q) => (q.y - cam.worldView.y) * z * (rect.height / cam.height) + rect.y
      return {
        level: s.level, cols: room.cols, rows: room.rows, w: x1 - x0, d,
        rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
        meet: { l: Math.min(...mp.map(sx)), r: Math.max(...mp.map(sx)), t: Math.min(...mp.map(sy)), b: Math.max(...mp.map(sy)) },
      }
    })
  let info = await frame()
  await p.waitForTimeout(800)
  info = await frame()
  const tag = v || 'now'
  await p.screenshot({ path: `${OUT}/${name}-${tag}-room.png`, clip: info.rect })
  // 회의실 부분만 확대
  const pad = 30
  const mclip = { x: info.meet.l - pad, y: info.meet.t - pad, width: info.meet.r - info.meet.l + pad * 2, height: info.meet.b - info.meet.t + pad * 2 }
  await p.screenshot({ path: `${OUT}/${name}-${tag}-empty.png`, clip: mclip })
  // 직원을 회의에 앉힌다
  const seated = await p.evaluate(() => {
    const s = window.__isoOffice
    const actors = [...s.actors.values()]
    const ids = actors.map((a) => a.staff.id)
    s.meetingOf = () => ({ participantIds: ids })
    let n = 0
    for (const a of actors) {
      try { s.goMeeting(a, false); n++ } catch (e) { return String(e) }
    }
    return n
  })
  await p.waitForTimeout(1500)
  await p.screenshot({ path: `${OUT}/${name}-${tag}-seated.png`, clip: mclip })
  console.log(tag, `Lv.${info.level} 바닥 ${info.cols}x${info.rows} 회의실 ${info.w}x${info.d}`, 'seated', seated)
  await p.close()
}
console.log('pageerrors', errs.length, errs.slice(0, 5))
await b.close()
