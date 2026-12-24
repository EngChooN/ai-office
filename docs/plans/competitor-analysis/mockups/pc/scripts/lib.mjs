import { chromium } from '/Users/joonyoung/gwanak-hiking/node_modules/playwright/index.mjs';
export async function connect() {
  const b = await chromium.connectOverCDP('http://127.0.0.1:9334');
  const pages = b.contexts().flatMap(c => c.pages());
  const p = pages.find(x => x.url() === 'http://localhost:5175/' || x.url().startsWith('http://localhost:5175/#'));
  const cdp = await p.context().newCDPSession(p);
  return { b, p, cdp };
}
export async function size(cdp, p, w, h) {
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: false });
  await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true }).catch(()=>{});
  await p.waitForTimeout(600);
}
export async function store(p, fn) {
  return p.evaluate(async (src) => {
    const u = performance.getEntriesByType('resource').map(e => e.name).find(n => n.includes('/src/renderer/store.ts'));
    const m = await import(u || '/src/renderer/store.ts');
    window.__S = m.useOffice;
    return (0, eval)(src)(m.useOffice);
  }, fn.toString());
}
