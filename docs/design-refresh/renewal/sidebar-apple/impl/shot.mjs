// 사이드바 전후 촬영: node shot-before.mjs [prefix=before] [port=5399] [outDir]
// 서버 구조: http://localhost:<port>/m/mobile-preview.html (모바일 셸 빌드 = 태블릿·폰)
//            http://localhost:<port>/pc/mobile-preview.html (PC_SHELL=1 빌드 = PC)
import { chromium } from '/Users/joonyoung/gwanak-hiking/node_modules/playwright/index.mjs'
const prefix = process.argv[2] ?? 'before'
const port = process.argv[3] ?? '5399'
const OUT = process.argv[4] ?? '/Users/joonyoung/ai-office/docs/design-refresh/renewal/sidebar-apple/impl'
const view = 'today'

// [이름, 빌드, 폭, 높이, 모드, 옵션]
const SHOTS = [
  ['tablet1180-light', 'm', 1180, 820, 'light'],
  ['tablet1180-dark', 'm', 1180, 820, 'dark'],
  ['tablet1180-light-more', 'm', 1180, 820, 'light', { more: true }],
  ['phone390-light', 'm', 390, 844, 'light'],
  ['phone390-dark', 'm', 390, 844, 'dark'],
  ['pc1400-light', 'pc', 1400, 900, 'light'],
  ['pc1400-dark', 'pc', 1400, 900, 'dark'],
  ['pc1024-light', 'pc', 1024, 768, 'light'],
  ['pc1024-dark', 'pc', 1024, 768, 'dark'],
  ['pc1400-light-solid', 'pc', 1400, 900, 'light', { solid: true }],
  ['pc1024-dark-solid', 'pc', 1024, 768, 'dark', { solid: true }],
  ['pc900-light', 'pc', 900, 700, 'light'],
  ...(process.env.EXTRA ? [
    ['pc1400-light-more', 'pc', 1400, 900, 'light', { more: true }],
    ['pc1400-dark-more', 'pc', 1400, 900, 'dark', { more: true }],
    ['pc1024-light-more', 'pc', 1024, 768, 'light', { more: true }],
    ['pc1024-dark-more', 'pc', 1024, 768, 'dark', { more: true }],
    ['pc1400-dark-solid-more', 'pc', 1400, 900, 'dark', { more: true, solid: true }],
    ['pc1400-light-hidden', 'pc', 1400, 900, 'light', { hidden: true }],
    ['pc1024-dark-hidden', 'pc', 1024, 768, 'dark', { hidden: true }],
  ] : []),
]
const only = process.env.ONLY ? process.env.ONLY.split(',') : null

const b = await chromium.launch()
for (const [name, build, w, h, mode, opt = {}] of SHOTS) {
  if (only && !only.includes(name)) continue
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, colorScheme: mode })
  // 투명도 줄이기: uiTheme.ts REDUCE_TRANSPARENCY_KEY = 'office.reduceTransparency', 값 '1'
  if (opt.hidden) await ctx.addInitScript(() => localStorage.setItem('office.sidebarHidden', '1'))
  if (opt.solid) await ctx.addInitScript(() => localStorage.setItem('office.reduceTransparency', '1'))
  const p = await ctx.newPage()
  await p.goto(`http://localhost:${port}/${build}/mobile-preview.html?lang=ko&tips=0&mac=1&mode=${mode}&view=${view}&waiting=2`)
  await p.waitForSelector('html[data-preview-ready="1"]', { timeout: 20000 })
  if (build === 'pc') await p.evaluate(() => document.querySelectorAll('[data-shell]').forEach((e) => e.removeAttribute('data-shell')))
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
  if (opt.more) {
    await p.locator('[data-tour="nav-more"]').filter({ visible: true }).first().click()
    await p.waitForTimeout(900)
  }
  const info = await p.evaluate(() => {
    const nav = document.querySelector('nav.sidebar')
    const r = nav?.getBoundingClientRect()
    const rows = nav ? [...nav.querySelectorAll('button')].filter((x) => x.getBoundingClientRect().height > 0).map((btn) => {
      const br = btn.getBoundingClientRect()
      const label = [...btn.querySelectorAll('span')].find((s) => !s.hasAttribute('data-nav-badge') && s.textContent.trim())
      const lr = label?.getBoundingClientRect()
      const badge = btn.querySelector('[data-nav-badge]')
      const bd = badge?.getBoundingClientRect()
      const lh = label ? parseFloat(getComputedStyle(label).lineHeight) || 20 : 0
      return [(btn.textContent || '').trim().slice(0, 8), Math.round(br.height), label && label.scrollWidth > label.clientWidth + 1 ? 'CUT' : '', lr && lr.height > lh * 1.5 ? 'WRAP' : '', bd ? Math.round((bd.top + bd.height / 2 - (br.top + br.height / 2)) * 10) / 10 : ''].join('|')
    }) : []
    const tg = document.querySelector('.side-toggle')?.getBoundingClientRect()
    return { nav: r ? `x${Math.round(r.x)} y${Math.round(r.y)} w${Math.round(r.width)} h${Math.round(r.height)}` : 'none', toggle: tg ? `x${tg.x} y${tg.y} ${tg.width}x${tg.height}` : 'none', rows: rows.join(' / '), solid: document.documentElement.hasAttribute('data-solid'), shell: document.documentElement.dataset.shell ?? '' }
  })
  await p.screenshot({ path: `${OUT}/${prefix}-${name}.png` })
  console.log(`${prefix}-${name}.png`, JSON.stringify(info))
  await ctx.close()
}
await b.close()
