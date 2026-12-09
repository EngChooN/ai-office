import { chromium } from '/Users/joonyoung/gwanak-hiking/node_modules/playwright/index.mjs'
const [out = '/tmp/stool1209/x', port = '5173'] = process.argv.slice(2)
const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 2 })
await page.addInitScript(() => { localStorage.setItem('office:lastSeenLevel', '99'); localStorage.setItem('office:levelRevamp20Seen', '1') })
await page.goto(`http://localhost:${port}/mobile-preview.html?iso&inside=1&lang=ko&tips=0&xp=135000&view=map`)
await page.waitForFunction(() => !!window.__isoOffice, null, { timeout: 30000 }); await page.waitForTimeout(2500)
{ const x = page.getByText('내 휴대폰이 맞아요'); if (await x.count()) { await x.first().click(); await page.waitForTimeout(800) } }
for (const [name, floor, box] of [['cafeteria', 1, [0, 17, 9, 22]], ['cafe', 4, [6, 17, 13, 22]]]) {
  const layout = floor === 1
    ? [['lv-long-table', 1, 19, 0], ...[1, 2, 3, 4].map((x) => ['lv-bar-stool', x, 18, 0]), ...[19, 20].map((y) => ['lv-bar-stool', 0, y, 3]), ['lv-salad-bar', 6, 19, 0]]
    : [['lv-bar-stool', 7, 18, 0], ['lv-bar-stool', 8, 18, 0], ['lv-bar-stool', 9, 18, 0], ['lv-espresso-bar', 7, 19, 0], ['zone-bistro', 12, 19, 0], ['zone-bistro', 12, 21, 0]]
  await page.evaluate(([f, lay]) => { const st = window.__officeStore; st.setState((s) => ({ viewFloor: f, shop: { ...s.shop, grid: [...(s.shop?.grid ?? []).filter((g) => !(g.floor === f && g.gx >= 0 && g.gx <= 13 && g.gy >= 17 && g.gy <= 22)), ...lay.map(([itemId, gx, gy, rot], i) => ({ uid: `tz-${f}-${i}`, itemId, floor: f, gx, gy, rot }))] } })) }, [floor, layout])
  if (floor !== 1) await page.evaluate(async (f) => {
    const u = performance.getEntriesByType('resource').map((e) => e.name).find((n) => n.includes('/iso/floorVisits.ts')) ?? '/src/renderer/map/iso/floorVisits.ts'
    const m = await import(u); const st = window.__officeStore.getState()
    const ids = (st.staff ?? []).map((s) => s.id); console.log(ids.length)
    ids.forEach((id) => m.startVisit(id, f, Date.now() + 1e9))
    window.__officeStore.setState({ viewFloor: f })
  }, floor)
  await page.waitForTimeout(2500)
  const r = await page.evaluate(([gx0, gy0, gx1, gy1]) => {
    const sc = window.__isoOffice
    const spots = sc.spots.filter((s) => sc.items.some((t) => t.uid === s.uid && t.itemId === 'lv-bar-stool'))
    const actors = [...sc.actors.values()]
    spots.forEach((s, i) => { const a = actors[i]; if (!a || i % 2) return; a.x = s.gx + 0.5; a.y = s.gy + 0.5; a.path = []; a.goal = null; a.mode = 'away'; a.isSitting = true; a.sitZ = s.sitZ; a.facing = s.face; a.staff = { ...a.staff, status: 'idle' }; a.nextPlanAt = Date.now() + 1e9 })
    actors.slice(spots.length).forEach((a) => { a.x = 1.5; a.y = 2.5; a.path = []; a.goal = null; a.nextPlanAt = Date.now() + 1e9 })
    const pts = [sc.wpt(gx0, gy0), sc.wpt(gx1, gy0), sc.wpt(gx0, gy1), sc.wpt(gx1, gy1)]
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y)
    const bx = { x0: Math.min(...xs) - 20, x1: Math.max(...xs) + 20, y0: Math.min(...ys) - 90, y1: Math.max(...ys) + 10 }
    const cam = sc.cameras.main; const z = Math.min(cam.width / (bx.x1 - bx.x0), cam.height / (bx.y1 - bx.y0)) * 0.95
    cam.setZoom(z); cam.centerOn((bx.x0 + bx.x1) / 2, (bx.y0 + bx.y1) / 2); sc.isUserCamera = true; sc.userZoomRel = z / sc.fitZoom()
    return { floor: sc.floor, spots: spots.map((s) => [s.gx, s.gy, s.sitZ, s.face]), actors: actors.length }
  }, box)
  console.log(name, JSON.stringify(r))
  await page.waitForTimeout(1500)
  await page.locator('canvas').first().screenshot({ path: `${out}-${name}.png` })
}
await b.close()
