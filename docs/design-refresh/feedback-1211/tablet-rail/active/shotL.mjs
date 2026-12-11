import { chromium } from '/Users/joonyoung/gwanak-hiking/node_modules/playwright/index.mjs'
const S = 'nav.sidebar [aria-current="page"][data-tour^="nav-"]'
const N = 'nav.sidebar .glass-btn:not([aria-current="page"]):not([aria-expanded="true"])'
const V = {
  now: '',
  L1: `${S}::before{background:rgba(120,120,128,.22)!important}`,
  L2: `${S}::before{background:color-mix(in srgb,var(--primary) 16%,rgba(255,255,255,.6))!important}`,
  L3: `${S}::before{background:#fff!important} ${S}{box-shadow:0 2px 10px rgba(0,0,0,.14)!important} ${N}::before{background:rgba(255,255,255,.25)!important}`,
}
const b = await chromium.launch()
for (const [k, css] of Object.entries(V)) {
  const p = await b.newPage({ viewport: { width: 1194, height: 834 }, deviceScaleFactor: 2, colorScheme: 'light' })
  await p.goto('http://localhost:5299/mobile-preview.html?lang=ko&tips=0')
  await p.waitForTimeout(1800)
  if (css) await p.addStyleTag({ content: css })
  await p.waitForTimeout(300)
  await p.screenshot({ path: `/tmp/tr2/L-${k}.png` })
  await p.close()
}
const p = await b.newPage({ viewport: { width: 1194, height: 834 }, deviceScaleFactor: 2, colorScheme: 'dark' })
await p.goto('http://localhost:5299/mobile-preview.html?lang=ko&tips=0'); await p.waitForTimeout(1800)
await p.screenshot({ path: '/tmp/tr2/L-dark.png' })
await b.close()
