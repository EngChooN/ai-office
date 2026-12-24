import { createRequire } from 'node:module'; import os from 'node:os'; import path from 'node:path';
const require = createRequire(path.join(os.homedir(),'gwanak-hiking','node_modules','x.js'));
const { chromium } = require('playwright');
const OUT = process.argv[2] || '/tmp/ov1206';
const b = await chromium.connectOverCDP('http://localhost:9334');
const p = b.contexts().flatMap(c => c.pages()).find(x => x.url() === 'http://localhost:5175/');
const cdp = await p.context().newCDPSession(p);
const go = async () => p.evaluate(async () => {
  const u = performance.getEntriesByType('resource').map(e => e.name).find(n => n.includes('/src/renderer/store.ts?t=')) || '/src/renderer/store.ts';
  const { useOffice } = await import(u); window.__uo = useOffice;
  useOffice.getState().setView('map');
  const s = useOffice.getState(); return { staff: (s.staff||[]).length, keys: Object.keys(s).filter(k=>/staff|emp|member/i.test(k)) };
});
for (const [w,h] of [[1920,1080],[1400,900],[1024,768]]) {
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  await p.waitForTimeout(500);
  console.log(w, JSON.stringify(await go()));
  await p.getByText('나중에 하기',{exact:true}).click({timeout:1500}).catch(()=>{}); await p.waitForTimeout(2500);
  await p.screenshot({ path: `${OUT}/now-${w}.png` });
}
await cdp.send('Emulation.clearDeviceMetricsOverride');
await b.close().catch(()=>{});
