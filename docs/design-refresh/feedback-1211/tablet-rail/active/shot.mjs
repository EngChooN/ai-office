import { chromium } from '/Users/joonyoung/gwanak-hiking/node_modules/playwright/index.mjs'
const S = 'nav.sidebar [aria-current="page"][data-tour^="nav-"]'
const V = {
  now: '',
  A: `${S}::before{background:var(--primary)!important;opacity:1!important} ${S} svg{color:#fff!important} ${S}{box-shadow:0 4px 14px color-mix(in srgb,var(--primary) 45%,transparent)!important}`,
  B: `${S}::before{background:color-mix(in srgb,var(--primary) 22%,var(--lg-on))!important} ${S}{outline:2px solid var(--primary);outline-offset:-2px} ${S} svg{color:var(--primary)!important}`,
  C: `nav.sidebar{overflow:visible!important} ${S}::after{content:'';position:absolute;left:-12px;top:10px;width:5px;height:28px;border-radius:4px;background:var(--primary)}`,
  D: `nav.sidebar{overflow:visible!important} ${S}{height:64px!important;flex-direction:column;gap:2px;border-radius:24px!important} ${S}::before{background:color-mix(in srgb,var(--primary) 16%,var(--lg-on))!important;border-radius:24px!important} ${S} > span:not([data-nav-badge]){position:static!important;width:auto!important;height:auto!important;clip:auto!important;clip-path:none!important;padding:0!important;margin:0!important;overflow:visible!important;white-space:nowrap;font-size:11px;font-weight:700;color:var(--primary)}`,
  E: `nav.sidebar{overflow:visible!important} ${S}{transform:scale(1.12)} ${S}::before{background:var(--lg-on)!important} ${S}::after{content:'';position:absolute;right:-10px;top:50%;margin-top:-4px;width:8px;height:8px;border-radius:50%;background:var(--primary)} ${S} svg{color:var(--primary)!important;stroke-width:2.4}`,
}
const b = await chromium.launch()
for (const mode of ['light','dark']) for (const [k, css] of Object.entries(V)) {
  const p = await b.newPage({ viewport: { width: 1194, height: 834 }, deviceScaleFactor: 2, colorScheme: mode })
  await p.goto('http://localhost:5299/mobile-preview.html?lang=ko&tips=0')
  await p.waitForTimeout(1800)
  if (css) await p.addStyleTag({ content: css })
  await p.waitForTimeout(300)
  await p.screenshot({ path: `/tmp/tr2/${mode}-${k}.png` })
  await p.close()
}
await b.close()
