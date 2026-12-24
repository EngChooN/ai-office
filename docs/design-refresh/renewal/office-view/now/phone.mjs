import { chromium } from '/Users/joonyoung/gwanak-hiking/node_modules/playwright/index.mjs'
const b = await chromium.launch()
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR' })
const pg = await ctx.newPage()
await pg.goto('http://localhost:5299/mobile-preview.html?lang=ko&tips=0'); await pg.waitForTimeout(2500)
console.log((await pg.getByRole('button').allInnerTexts()).map(s=>s.replace(/\s+/g,' ')).slice(0,40).join(' | '))
await pg.getByText('사무실 보기 ›').first().click();
await pg.waitForTimeout(2500)
await pg.screenshot({ path: '/tmp/ov1206/now-390.png' })
await pg.screenshot({ path: '/tmp/ov1206/now-390-full.png', fullPage: true })
await b.close()
