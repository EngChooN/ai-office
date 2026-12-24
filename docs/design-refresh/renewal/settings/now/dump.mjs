import { createRequire } from 'node:module'; import os from 'node:os'; import path from 'node:path'; import fs from 'node:fs';
const require = createRequire(path.join(os.homedir(),'gwanak-hiking','node_modules','x.js'));
const { chromium } = require('playwright');
const b = await chromium.connectOverCDP('http://localhost:9333');
const p = b.contexts().flatMap(c => c.pages()).find(x => x.url().startsWith('http://localhost:5173/'));
await p.evaluate(async () => {
  const u = performance.getEntriesByType('resource').map(e => e.name).find(n => n.includes('/src/renderer/store.ts')) || '/src/renderer/store.ts';
  const { useOffice } = await import(u); useOffice.getState().setView('settings');
});
await p.waitForTimeout(800);
let out='';
for (const name of ['일반','AI·업무','사무실','연결','고급 설정']) {
  await p.locator('main').getByText(name,{exact:true}).first().click();
  await p.waitForTimeout(700);
  await p.evaluate(()=>{ document.querySelectorAll('main details:not([open])').forEach(d=>d.open=true); document.querySelectorAll('main [aria-expanded="false"]').forEach(x=>x.click()); });
  await p.waitForTimeout(700);
  out += `\n\n######## ${name}\n` + await p.evaluate(()=>{ const m=document.querySelector('main'); return m.innerText; });
}
fs.writeFileSync('settings-text.txt', out);
await b.close().catch(()=>{});
