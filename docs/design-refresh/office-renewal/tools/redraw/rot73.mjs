import { createRequire } from 'node:module'
const require = createRequire('/Users/joonyoung/gwanak-hiking/node_modules/x.js')
const { chromium } = require('playwright')
const port = process.argv[2] || '5299', tag = process.argv[3] || 'now', DG = process.argv[4] || 'desk-standing', CG = process.argv[5] || 'chair-mesh'
const b = await chromium.launch()
const p = await b.newPage({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 3 })
const errs = []; p.on('pageerror', (e) => errs.push(String(e)))
await p.goto(`http://localhost:${port}/mobile-preview.html?lang=ko&tips=0&iso=1&xp=8000`)
await p.waitForTimeout(2500)
const btn = p.getByText('사무실에서 보기')
if (await btn.count()) await btn.first().click(); else await p.getByText('사무실 보기').first().click()
await p.waitForTimeout(2500)
const g = p.getByText('들어가기', { exact: true }); if (await g.count()) await g.first().click()
await p.waitForFunction(() => window.__isoOffice?.room, null, { timeout: 15000 })
await p.waitForTimeout(3000)
// 기본 세트(책상 5,12 + 의자 5,11)를 decor.rotate로 k번 돌린 배치를 미리 계산해 넣는다 — 앱 rotateSeatSet 그대로
const out = []
for (let k = 0; k < 4; k++) {
  await p.evaluate(async ([k, dg, cg]) => {
    window.__officeStore.setState({ isDecorating: true })
    await new Promise((r) => setTimeout(r, 800))
    const s = window.__isoOffice
    s.seatMemory = new Map(); s.seatInputKey = null
    await window.office.restoreGridItems([{ uid: 'ao73-d', itemId: 'desk', floor: s.floor, gx: 9, gy: 12, rot: 0 }, { uid: 'ao73-c', itemId: 'chair', floor: s.floor, gx: 9, gy: 11, rot: 0 }])
    await new Promise((r) => setTimeout(r, 1200))
    for (let i = 0; i < k; i++) {
      const d = s.decor
      d.select(window.__officeStore.getState().shop.grid.find((it) => it.uid === 'ao73-d'))
      d.rotate(1)
      await new Promise((r) => setTimeout(r, 1200))
    }
    window.__officeStore.setState({ isDecorating: false })
    await new Promise((r) => setTimeout(r, 800))
    const st = window.__officeStore.getState(), gear = {}
    for (const id of s.seatOf.keys()) gear[id] = { desk: dg, chair: cg }
    window.__officeStore.setState({ shop: { ...st.shop, gear } })
  }, [k, DG, CG])
  await p.waitForTimeout(8000)
  const info = await p.evaluate(() => {
    const s = window.__isoOffice
    const cam = s.cameras.main, r = s.game.canvas.getBoundingClientRect()
    const pt = (gx, gy) => { const q = s.wpt(gx, gy); return { x: r.x + (q.x - cam.worldView.x) * cam.zoom * (r.width / s.scale.width), y: r.y + (q.y - cam.worldView.y) * cam.zoom * (r.height / s.scale.height) } }
    const mine = s.items.filter((it) => it.uid.startsWith('ao73')).map((it) => [it.uid, it.gx, it.gy, it.rot])
    return { at: pt(9.5, 12), mine, zoom: cam.zoom }
  })
  await p.evaluate(() => document.querySelectorAll('[role=status],[data-sonner-toaster]').forEach((e) => (e.style.display = 'none')))
  await p.screenshot({ path: `/tmp/ao73/${tag}-r${k}.png`, clip: { x: info.at.x - 110, y: info.at.y - 130, width: 220, height: 180 } })
  out.push(info)
}
console.log(JSON.stringify({ out, errs }))
await b.close()
