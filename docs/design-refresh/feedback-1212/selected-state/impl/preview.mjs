// 미리보기(5299)에서 태블릿·폰·1024 화면을 밝은·어두운으로 찍는다. node preview.mjs <before|after> [solid]
import { chromium } from '/Users/joonyoung/gwanak-hiking/node_modules/playwright/index.mjs';
const [,, tag='after', solid=''] = process.argv;
const surfaces = [
  { id:'1024', w:1024, h:768 },
  { id:'tab', w:1180, h:820 },
  { id:'phone', w:390, h:844 },
];
const b = await chromium.launch();
for (const s of surfaces) for (const mode of ['light','dark']) {
  const p = await b.newPage({ viewport:{width:s.w,height:s.h}, deviceScaleFactor:2 });
  await p.goto(`http://localhost:5299/mobile-preview.html?lang=ko&tips=0&mode=${mode}&view=board`);
  await p.waitForSelector('html[data-preview-ready="1"]',{timeout:20000});
  if (solid) await p.evaluate(()=>document.documentElement.setAttribute('data-solid',''));
  await p.waitForTimeout(1500);
  await p.screenshot({ path:`${tag}-${s.id}-${mode}${solid?'-solid':''}.png` });
  await p.close();
}
await b.close();
