// 기본 책상 세트를 놓고 r0→r1→r2→r3 돌리며 직원이 앉은 모습을 찍는다. argv: 포트, 의자 장비(없으면 기본)
import { createRequire } from 'node:module'
const require = createRequire('/Users/joonyoung/gwanak-hiking/node_modules/x.js')
const { chromium } = require('playwright')
const [port, chairGear = '', deskGear = ''] = process.argv.slice(2)
const tag = chairGear || 'default'
const b = await chromium.launch()
const p = await b.newPage({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 2 })
const errs = []; p.on('pageerror', (e) => errs.push(String(e)))
await p.goto(`http://localhost:${port}/mobile-preview.html?lang=ko&tips=0&iso=1&xp=8000`)
await p.waitForTimeout(2500)
const btn = p.getByText('사무실에서 보기')
if (await btn.count()) await btn.first().click(); else await p.getByText('사무실 보기').first().click()
await p.waitForTimeout(2500)
const g = p.getByText('들어가기', { exact: true }); if (await g.count()) await g.first().click()
await p.waitForFunction(() => window.__isoOffice?.room, null, { timeout: 15000 })
await p.waitForTimeout(3000)
await p.evaluate(async () => {
  window.__officeStore.setState({ isDecorating: true })
  await new Promise((r) => setTimeout(r, 1000))
  const s = window.__isoOffice
  s.seatMemory = new Map(); s.seatInputKey = null
  await window.office.restoreGridItems([{ uid: 'ao72-desk', itemId: 'desk', floor: s.floor, gx: 11, gy: 12, rot: 0 }, { uid: 'ao72-chair', itemId: 'chair', floor: s.floor, gx: 11, gy: 11, rot: 0 }])
  await new Promise((r) => setTimeout(r, 1500))
})
const out = []
for (let k = 0; k < 4; k++) {
  if (k > 0) {
    await p.evaluate(async () => {
      window.__officeStore.setState({ isDecorating: true })
      await new Promise((r) => setTimeout(r, 1000))
      const d = window.__isoOffice.decor
      d.select(window.__officeStore.getState().shop.grid.find((it) => it.uid === 'ao72-desk'))
      d.rotate(1)
      await new Promise((r) => setTimeout(r, 1500))
    })
  }
  await p.evaluate(async ([cg, dg]) => {
    window.__officeStore.setState({ isDecorating: false })
    await new Promise((r) => setTimeout(r, 800))
    const s = window.__isoOffice, st = window.__officeStore.getState()
    if (cg || dg) {
      const gear = {}
      for (const id of s.seatOf.keys()) gear[id] = { ...(dg ? { desk: dg } : {}), ...(cg ? { chair: cg } : {}) }
      window.__officeStore.setState({ shop: { ...st.shop, gear } })
    }
  }, [chairGear, deskGear])
  await p.waitForTimeout(9000)
  const info = await p.evaluate(() => {
    const s = window.__isoOffice
    const mine = s.items.filter((it) => it.uid.startsWith('ao72'))
    const parts = mine.map((it) => [it.uid, it.itemId, it.gx, it.gy, it.rot, s.skinOf.get(it.uid) ?? null, (s.parts.get(it.uid) ?? []).map((pt) => pt.img.texture.key + (pt.img.visible ? '' : '(hidden)'))])
    const sit = [...s.seatOf.entries()].filter(([, v]) => v.uid?.startsWith?.('ao72')).map(([id, v]) => [id.slice(0, 6), v.uid, v.face, v.hasDesk])
    const desk = mine.find((it) => it.uid === 'ao72-desk')
    const cam = s.cameras.main, r = s.game.canvas.getBoundingClientRect()
    const q = s.wpt(desk.gx, desk.gy)
    const at = { x: r.x + (q.x - cam.worldView.x) * cam.zoom * (r.width / s.scale.width), y: r.y + (q.y - cam.worldView.y) * cam.zoom * (r.height / s.scale.height) }
    return { parts, sit, at }
  })
  await p.evaluate(() => document.querySelectorAll('[role=status],[data-sonner-toaster]').forEach((e) => (e.style.display = 'none')))
  await p.screenshot({ path: `/tmp/ao72/${tag}-r${k}.png`, clip: { x: info.at.x - 140, y: info.at.y - 170, width: 280, height: 230 } })
  out.push({ k, ...info })
}
console.log(JSON.stringify({ out, errs }, null, 1))
await b.close()
