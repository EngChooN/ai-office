import { createRequire } from 'node:module'
const require = createRequire('/Users/joonyoung/gwanak-hiking/node_modules/x.js')
const { chromium } = require('playwright')
const [port, tag, idList] = process.argv.slice(2)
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
const info = await p.evaluate((IDS) => {
  const s = window.__isoOffice, st = window.__officeStore.getState()
  const shop = st.shop
  const rows = s.room.rows, cols = s.room.cols, fl = s.floor
  const ids = IDS
  const add = []
  // 71절: 그림 이름은 셋째 인자(쉼표로) — 한 번에 4~5종
  // 앞줄 gy 11·뒷줄 gy 15 — gy 9에 두면 r0 책상이 기본 자리 책상 줄(gy 8)에 붙어 그 줄 책상처럼 보여, 혼자 있는 r2 책상을 r0로 착각했다 (12-09 70절).
  // desk-white·chair-mesh는 상점 장비라 실제로는 바닥에 못 놓는다 — 여기서는 1×1 장식으로 그림만 본다
  ids.forEach((id, i) => { for (const [rot, gy] of [[0, 11], [2, 15]]) add.push({ uid: `ao71-${id}-${rot}`, itemId: id, floor: fl, gx: 4 + i * 4, gy, rot }) })
  const inBox = (it) => it.floor === fl && it.gx >= 2 && it.gx <= 19 && it.gy >= 9 && it.gy <= 17
  const keep = (shop.grid ?? []).filter((it) => !inBox(it))
  const surf = { wallpaper: 'wall-wood', floor: 'floor-base-wood' }
  window.__officeStore.setState({ shop: { ...shop, grid: [...keep, ...add], surfaces: { work: surf, meeting: surf, lounge: surf } } })
  const r = s.game.canvas.getBoundingClientRect()
  return { level: s.level, rows, cols, finish: shop.finish ?? null, rect: { x: r.x, y: r.y, width: r.width, height: r.height }, hasShop: !!shop }
}, idList.split(','))
await p.waitForTimeout(2500)
await p.evaluate(() => document.querySelectorAll('[role=status],[data-sonner-toaster]').forEach((e) => (e.style.display = 'none')))
await p.screenshot({ path: `/tmp/ao71shots/${tag}-pc.png`, clip: info.rect })
// 진열 줄 확대
const z = await p.evaluate(() => {
  const s = window.__isoOffice, rows = s.room.rows
  const a = s.wpt(0, rows - 3, 80), c = s.wpt(24, rows - 1)
  const cam = s.cameras.main, r = s.game.canvas.getBoundingClientRect()
  const toS = (q) => ({ x: r.x + (q.x - cam.worldView.x) * cam.zoom * (r.width / s.scale.width), y: r.y + (q.y - cam.worldView.y) * cam.zoom * (r.height / s.scale.height) })
  return [toS(s.wpt(0, rows - 1)), toS(s.wpt(24, rows - 1)), toS(s.wpt(0, rows - 3, 80)), toS(s.wpt(24, rows - 3, 80))]
})
console.log(JSON.stringify({ info, z, errs }))
await b.close()
