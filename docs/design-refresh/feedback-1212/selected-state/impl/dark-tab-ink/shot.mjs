// node shot.mjs <before|after>
import { chromium } from '/Users/joonyoung/gwanak-hiking/node_modules/playwright/index.mjs';
const tag = process.argv[2];
const b = await chromium.launch();
for (const [mode, solid] of [['dark',''],['light',''],['dark','solid']]) {
  const p = await b.newPage({ viewport:{width:390,height:844}, deviceScaleFactor:2 });
  await p.goto(`http://localhost:5299/mobile-preview.html?lang=ko&tips=0&mode=${mode}`);
  await p.waitForSelector('html[data-preview-ready="1"]',{timeout:20000});
  if (solid) await p.evaluate(()=>document.documentElement.setAttribute('data-solid',''));
  await p.waitForTimeout(1500);
  const info = await p.evaluate(()=>{
    const el = document.querySelector(".phone-tabbar [aria-current='page']");
    if (!el) return null;
    const cs = getComputedStyle(el);
    return { text: el.textContent.trim(), color: cs.color, weight: cs.fontWeight, bg: cs.backgroundColor, box: el.getBoundingClientRect().toJSON() };
  });
  console.log(tag, mode, solid, JSON.stringify(info));
  await p.screenshot({ path:`${tag}-390-${mode}${solid?'-solid':''}.png` });
  await p.close();
}
await b.close();
