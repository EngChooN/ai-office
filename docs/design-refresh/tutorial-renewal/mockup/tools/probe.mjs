import { chromium } from '/Users/joonyoung/gwanak-hiking/node_modules/playwright/index.mjs'
const [dev, q = ''] = process.argv.slice(2)
const mob = dev === 'phone', W = mob ? 390 : 1400, H = mob ? 844 : 900
const b = await chromium.launch()
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: mob, hasTouch: mob })
const p = await ctx.newPage(); p.on('pageerror', (e) => console.log('pageerror', e.message))
await p.goto(`http://localhost:5410/mobile-preview.html?iso&lang=ko&tips=0&mode=light${q}`); await p.waitForTimeout(2500)
if (!mob) await p.evaluate(() => document.querySelectorAll('[data-shell]').forEach((e) => e.removeAttribute('data-shell')))
await p.screenshot({ path: `/tmp/tutmock/out/probe-${dev}-0.png` })
await p.getByRole('button', { name: /사무실 보기/ }).first().click(); await p.waitForTimeout(1500)
await p.getByRole('button', { name: '닫기', exact: true }).first().click().catch(() => {})
await p.getByRole('button', { name: '들어가기', exact: true }).first().click().catch(()=>console.log('no enter')); await p.waitForTimeout(2000)
console.log('store', await p.evaluate(() => !!window.__officeStore))
await p.evaluate(() => window.__officeStore.getState().setView('today')); await p.waitForTimeout(800)
await p.evaluate(() => window.__officeStore.getState().setCoachTourOpen(true)); await p.waitForTimeout(1500)
await p.screenshot({ path: `/tmp/tutmock/out/probe-${dev}-1.png` })
for (let i = 2; i < 5; i++) { await p.getByRole('button', { name: '다음' }).last().click().catch(e=>console.log('no next')); await p.waitForTimeout(1200); await p.screenshot({ path: `/tmp/tutmock/out/probe-${dev}-${i}.png` }) }
await b.close()
