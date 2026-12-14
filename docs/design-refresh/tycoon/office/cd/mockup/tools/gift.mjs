import { chromium } from '/Users/joonyoung/gwanak-hiking/node_modules/playwright/index.mjs'
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 2 })
await p.goto('http://localhost:5398/mobile-preview.html?iso&lang=ko&tips=0&mode=light'); await p.waitForTimeout(2500)
await p.evaluate(() => document.querySelectorAll('[data-shell]').forEach((e) => e.removeAttribute('data-shell')))
await p.getByRole('button', { name: /사무실 보기/ }).first().click(); await p.waitForTimeout(1500)
await p.getByRole('button', { name: '닫기', exact: true }).first().click().catch(() => {})
await p.getByRole('button', { name: '들어가기', exact: true }).first().click(); await p.waitForTimeout(2500)
const items = [['fern',3,4],['flower-pot',3,4],['rug-round',3,4],['arc-lamp',3,4],['book-stack',3,4],['snack-basket',3,4],['floor-lamp',3,4]]
for (const [id, gx, gy] of items) {
  await p.evaluate(({ id, gx, gy }) => { const U = window.__officeStore; U.setState((s) => ({ shop: { ...s.shop, grid: [{ uid: 'gift', itemId: id, floor: 1, gx, gy, rot: 0 }] } })) }, { id, gx, gy })
  await p.waitForTimeout(1800)
  await p.evaluate(() => { const s = window.__isoOffice; s.isUserCamera = true; const c = s.cameras.main; c.setZoom(5); c.centerOn(600, 300) })
  await p.waitForTimeout(600)
  await p.locator('canvas').first().screenshot({ path: `/tmp/cdm/gift-${id}.png` })
}
await b.close()
