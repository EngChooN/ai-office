import { chromium } from '/Users/joonyoung/gwanak-hiking/node_modules/playwright/index.mjs'
const b = await chromium.launch()
const ctx = await b.newContext({ viewport: { width: 1400, height: 900 } })
const p = await ctx.newPage()
const url = 'http://localhost:5397/pc/mobile-preview.html?lang=ko&tips=0&mac=1&mode=light&view=today&waiting=2'
const ready = async () => { await p.waitForSelector('html[data-preview-ready="1"]'); await p.evaluate(() => document.querySelectorAll('[data-shell]').forEach((e) => e.removeAttribute('data-shell'))); await p.waitForTimeout(1500); for (let i = 0; i < 3 && await p.locator('.mo-overlay').count(); i++) { await p.keyboard.press('Escape'); await p.waitForTimeout(500) } }
const state = async (tag) => {
  const s = await p.evaluate(() => ({ nav: !!document.querySelector('nav.sidebar'), main: Math.round(document.querySelector('main').getBoundingClientRect().x), tg: document.querySelector('.side-toggle')?.getAttribute('aria-label'), x: document.querySelector('.side-toggle')?.getBoundingClientRect().x, ls: localStorage.getItem('office.sidebarHidden') }))
  console.log(tag, JSON.stringify(s))
}
await p.goto(url); await ready()
await state('처음')
await p.click('.side-toggle', ); await p.waitForTimeout(300); await state('버튼 누름')
await p.reload(); await ready(); await state('새로 열기')
await p.keyboard.press('Control+Meta+s'); await p.waitForTimeout(300); await state('⌃⌘S')
await p.keyboard.press('Control+Meta+s'); await p.waitForTimeout(300); await state('⌃⌘S 다시')
await p.keyboard.press('Control+Meta+s'); await p.waitForTimeout(300)
await p.click('.side-toggle'); await p.waitForTimeout(300); await state('버튼 다시(강제 없이)')
await p.keyboard.press('Control+Meta+s'); await p.waitForTimeout(300); await state('펼침')
// 고른 칸 마우스 올림 색 유지
const sel = p.locator('nav.sidebar [aria-current="page"]').first()
const bg0 = await sel.evaluate((e) => getComputedStyle(e).backgroundColor); await sel.hover(); await p.waitForTimeout(200)
console.log('고른칸 바탕', bg0, '→ 올림', await sel.evaluate((e) => getComputedStyle(e).backgroundColor))
await p.setViewportSize({ width: 900, height: 700 }); await p.waitForTimeout(300)
await p.keyboard.press('Control+Meta+s'); await p.waitForTimeout(300); await state('900폭 ⌃⌘S(무시돼야)')
await b.close()
