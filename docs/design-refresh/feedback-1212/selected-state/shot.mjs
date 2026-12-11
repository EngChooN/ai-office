import { chromium } from '/Users/joonyoung/gwanak-hiking/node_modules/playwright/index.mjs';
const [,, variant='now', outDir='/tmp/sel1212'] = process.argv;
const fs = await import('fs');
const css = variant==='now' ? '' : fs.readFileSync(`/tmp/sel1212/${variant}.css`,'utf8');
const surfaces = [
  { id:'pc', w:1400, h:900, view:'board', pc:true },
  { id:'tab', w:1180, h:820, view:'board' },
  { id:'phone', w:390, h:844, view:'board' },
];
const b = await chromium.launch();
for (const s of surfaces) for (const mode of ['light','dark']) {
  const p = await b.newPage({ viewport:{width:s.w,height:s.h}, deviceScaleFactor:2 });
  await p.goto(`http://localhost:5299/mobile-preview.html?lang=ko&tips=0&mode=${mode}&view=${s.view}`);
  await p.waitForSelector('html[data-preview-ready="1"]',{timeout:20000});
  await p.waitForTimeout(1200);
  if (s.pc) { await p.evaluate(()=>document.querySelectorAll('[data-shell]').forEach(e=>e.removeAttribute('data-shell'))); await p.waitForTimeout(600); }
  if (css) await p.addStyleTag({content:css});
  await p.waitForTimeout(700);
  await p.screenshot({ path:`${outDir}/${variant}-${s.id}-${mode}-full.png` });
  await p.close();
}
await b.close();
