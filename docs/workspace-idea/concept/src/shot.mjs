import { chromium } from '/Users/joonyoung/gwanak-hiking/node_modules/playwright/index.mjs'
const D = new URL('.', import.meta.url).pathname.replace(/\/$/, '')
const figs = [['fig1a-owner', 1400, 900], ['fig1b-member', 1400, 900], ['fig2-create', 1400, 900], ['fig3-together', 1360, 860], ['fig4-board', 1400, 900]]
const b = await chromium.launch({ args: ['--force-color-profile=srgb'] })
for (const [n, w, h] of figs) {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 })
  await p.goto(`file://${D}/${n}.html`)
  await p.waitForLoadState('load')
  await p.evaluate(() => document.fonts.ready)
  await p.screenshot({ path: `${D}/out/${n}-layer.png`, omitBackground: true })
  await p.close()
}
await b.close()
console.log('shot ok')
