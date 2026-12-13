import { chromium } from '/Users/joonyoung/gwanak-hiking/node_modules/playwright/index.mjs'
const [name, q = ''] = process.argv.slice(2)
const b = await chromium.launch()
const ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 1 })
const p = await ctx.newPage(); p.on('pageerror', (e) => console.log('pageerror', e.message)); p.on('console', m => m.type()==='error' && console.log('console', m.text().slice(0,200)))
await p.goto(`http://localhost:5427/mobile-preview.html?iso&lang=ko&tips=0&mode=light${q}`); await p.waitForTimeout(3500)
await p.screenshot({ path: `/tmp/tutmock/out/${name}.png` })
await b.close()
