import { createRequire } from 'node:module'; import os from 'node:os'; import path from 'node:path';
const require = createRequire(path.join(os.homedir(),'gwanak-hiking','node_modules','x.js'));
const { chromium } = require('playwright');
const OUT = process.argv[2] || '.';
const b = await chromium.connectOverCDP('http://localhost:9333');
const p = b.contexts().flatMap(c => c.pages()).find(x => x.url().startsWith('http://localhost:5173/'));
const cdp = await p.context().newCDPSession(p);
await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1400, height: 900, deviceScaleFactor: 1, mobile: false });
await p.evaluate(async () => {
  const u = performance.getEntriesByType('resource').map(e => e.name).find(n => n.includes('/src/renderer/store.ts')) || '/src/renderer/store.ts';
  const { useOffice } = await import(u); useOffice.getState().setView('settings');
});
await p.waitForTimeout(1200);

const cats=['일반','AI·업무','사무실','연결','고급 설정'];
for (const [i,name] of cats.entries()) {
  await p.locator('main').getByText(name,{exact:true}).first().click().catch(e=>console.log('miss',name));
  await p.waitForTimeout(800);
  await p.screenshot({ path: `${OUT}/now-1400-${i+1}.png` });
  const h = await p.evaluate(() => Math.max(...[...document.querySelectorAll('*')].filter(e=>e.scrollHeight>e.clientHeight+20 && getComputedStyle(e).overflowY!='visible').map(e=>e.scrollHeight)));
  console.log(i+1,name,'scrollH',h);
}
await cdp.send('Emulation.clearDeviceMetricsOverride');
await b.close().catch(()=>{});
