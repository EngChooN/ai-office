// 탭바 뒤를 흰색으로 덮어 '밝은 그림 위' 최악 조건에서 고른 탭 글자·판 색을 잼
import { chromium } from '/Users/joonyoung/gwanak-hiking/node_modules/playwright/index.mjs';
const b = await chromium.launch();
for (const solid of ['','solid']) {
const p = await b.newPage({ viewport:{width:390,height:844}, deviceScaleFactor:2 });
await p.goto(`http://localhost:5299/mobile-preview.html?lang=ko&tips=0&mode=dark`);
await p.waitForSelector('html[data-preview-ready="1"]',{timeout:20000});
if (solid) await p.evaluate(()=>document.documentElement.setAttribute('data-solid',''));
const w = await p.evaluate(()=>{
  const el = document.querySelector(".phone-tabbar [aria-current='page']");
  const d = document.createElement('div');
  d.style.cssText='position:fixed;left:0;right:0;bottom:0;height:140px;background:#fff;z-index:0;pointer-events:none';
  document.body.appendChild(d);
  const tb=document.querySelector('.phone-tabbar'); const z=getComputedStyle(tb).zIndex;
  return { z, weights:[...el.querySelectorAll('*')].map(n=>n.textContent.trim()&&n.children.length===0?n.textContent.trim()+':'+getComputedStyle(n).fontWeight:null).filter(Boolean) };
});
console.log(solid||'glass', JSON.stringify(w));
await p.waitForTimeout(1500);
await p.screenshot({ path:`after-390-dark-white-under${solid?'-solid':''}.png`, clip:{x:0,y:740,width:390,height:104} });
await p.close();
}
await b.close();
