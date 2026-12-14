// 지금 화면(원래 CSS)에 문제 번호 표시: 1024×768 밝음
import { chromium } from '/Users/joonyoung/gwanak-hiking/node_modules/playwright/index.mjs'
const OUT = decodeURIComponent(new URL('../shots/0-before-문제표시.png', import.meta.url).pathname)
const b = await chromium.launch()
const p = await (await b.newContext({ viewport: { width: 1024, height: 768 }, deviceScaleFactor: 2, colorScheme: 'light' })).newPage()
await p.goto('http://localhost:5388/mobile-preview.html?lang=ko&tips=0&mac=1&mode=light&view=today&waiting=2')
await p.waitForSelector('html[data-preview-ready="1"]')
await p.evaluate(() => document.querySelectorAll('[data-shell]').forEach((e) => e.removeAttribute('data-shell')))
await p.waitForTimeout(2500)
await p.keyboard.press('Escape')
await p.waitForTimeout(400)
await p.evaluate(() => {
  for (const btn of document.querySelectorAll('button')) {
    const r = btn.getBoundingClientRect()
    const label = (btn.getAttribute('aria-label') || btn.title || '').trim()
    if (r.top < 120 && r.left > 300 && /닫기|close/i.test(label)) btn.click()
  }
})
await p.waitForTimeout(800)
await p.evaluate(() => {
  const nav = document.querySelector('nav.sidebar')
  const rect = (e) => e.getBoundingClientRect()
  const rows = [...nav.querySelectorAll('[data-tour^="nav-"]')]
  const marks = [
    // [번호, 상자, 설명]
    [1, { x: 10, y: 8, w: 66, h: 26 }, '신호등이 판 바깥'],
    [2, (() => { const a = rect(rows[1]), c = rect(rows[2]); return { x: a.x, y: a.y, w: a.width, h: c.bottom - a.y } })(), '줄 48 (Finder 32)'],
    [3, (() => { const r = rect(nav.querySelector('[data-nav-badge]')); return { x: r.x - 3, y: r.y - 3, w: r.width + 6, h: r.height + 6 } })(), '파란 동그라미 숫자', 30],
    [4, (() => { const r = rect(nav.querySelector('[aria-current=page]')); return { x: r.x, y: r.y, w: r.width, h: r.height } })(), '파란 알약 선택'],
    [5, (() => { const r = rect(nav); return { x: r.right - 40, y: r.y - 2, w: 42, h: 42 } })(), '띄운 둥근 판'],
    [6, (() => { const r = rect(nav.querySelector(':scope > button')); return { x: r.x, y: r.y, w: r.width, h: r.height } })(), '글자 잘림(…)'],
  ]
  const layer = document.body.appendChild(document.createElement('div'))
  layer.style.cssText = 'position:fixed;inset:0;z-index:99999;pointer-events:none;font:700 12px -apple-system,sans-serif'
  for (const [n, r, txt, dy = 0] of marks) {
    const box = layer.appendChild(document.createElement('div'))
    box.style.cssText = `position:absolute;left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px;border:2px solid #FF2D55;border-radius:6px`
    const tag = layer.appendChild(document.createElement('div'))
    tag.textContent = `${n} ${txt}`
    tag.style.cssText = `position:absolute;left:${Math.max(4, r.x + r.w + 6)}px;top:${r.y + r.h / 2 - 10 + dy}px;background:#FF2D55;color:#fff;border-radius:10px;padding:3px 8px;white-space:nowrap`
  }
})
await p.screenshot({ path: OUT })
await b.close()
