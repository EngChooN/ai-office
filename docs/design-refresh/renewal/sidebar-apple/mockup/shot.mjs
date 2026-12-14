// 사이드바 시안 촬영: node shot.mjs <이름> [view]
// 1400×900·1024×768 × 라이트·다크, 미리보기 localhost:5388 (lang=ko·tips=0·mac=1)
import { chromium } from '/Users/joonyoung/gwanak-hiking/node_modules/playwright/index.mjs'
const name = process.argv[2] ?? 'before'
const view = process.argv[3] ?? 'today'
const OUT = decodeURIComponent(new URL('../shots', import.meta.url).pathname)
const SIZES = [[1400, 900], [1024, 768]]
const b = await chromium.launch()
for (const [w, h] of SIZES) {
  for (const mode of ['light', 'dark']) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, colorScheme: mode })
    const p = await ctx.newPage()
    await p.goto(`http://localhost:5388/mobile-preview.html?lang=ko&tips=0&mac=1&mode=${mode}&view=${view}&waiting=2`)
    await p.waitForSelector('html[data-preview-ready="1"]', { timeout: 15000 })
    await p.evaluate(() => document.querySelectorAll('[data-shell]').forEach((e) => e.removeAttribute('data-shell')))
    await p.waitForTimeout(2500)
    // 사이드바와 상관없는 안내 창·띠·알림 알약은 닫는다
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
    // 3안: 보조 메뉴 묶음 제목이 보이게 '더보기'를 눌러 펼친다
    if (process.argv[4] === 'expand') {
      await p.click('nav.sidebar [data-tour="nav-more"]')
      await p.waitForTimeout(900)
    }
    // 점검: 메뉴 글자 잘림·꺾임, 배지 세로 가운데 맞춤, 신호등과 겹침
    const check = await p.evaluate(() => {
      const nav = document.querySelector('nav.sidebar')
      if (!nav) return { err: 'no nav' }
      const nr = nav.getBoundingClientRect()
      const rows = [...nav.querySelectorAll('button')].filter((x) => x.getBoundingClientRect().height > 0).map((btn) => {
        const r = btn.getBoundingClientRect()
        const label = [...btn.querySelectorAll('span')].find((s) => !s.hasAttribute('data-nav-badge') && s.textContent.trim())
        const lr = label?.getBoundingClientRect()
        const badge = btn.querySelector('[data-nav-badge]')
        const br = badge?.getBoundingClientRect()
        const lh = label ? parseFloat(getComputedStyle(label).lineHeight) || 20 : 0
        return {
          text: (btn.textContent || '').trim().slice(0, 14),
          h: Math.round(r.height),
          cut: label ? label.scrollWidth > label.clientWidth + 1 : false,
          wrap: lr ? lr.height > lh * 1.5 : false,
          badgeOff: br ? Math.round((br.top + br.height / 2 - (r.top + r.height / 2)) * 10) / 10 : null,
        }
      })
      return { navX: Math.round(nr.x), navY: Math.round(nr.y), navW: Math.round(nr.width), lightsBottom: 27, lightsRight: 16 + 12 * 3 + 16, rows }
    })
    const bad = (check.rows || []).filter((r) => r.cut || r.wrap || (r.badgeOff !== null && Math.abs(r.badgeOff) > 1))
    console.log(`${name} ${w} ${mode} nav x${check.navX} y${check.navY} w${check.navW} rows ${(check.rows || []).map((r) => `${r.text}:${r.h}`).join(' ')} | 문제 ${bad.length ? JSON.stringify(bad) : '없음'}`)
    await p.screenshot({ path: `${OUT}/${name}-${w}-${mode}.png` })
    // 사이드바 확대(디테일 검수용): 창 왼쪽 위 260×560
    await p.screenshot({ path: `${OUT}/zoom/${name}-${w}-${mode}.png`, clip: { x: 0, y: 0, width: 260, height: 640 } })
    await ctx.close()
  }
}
await b.close()
