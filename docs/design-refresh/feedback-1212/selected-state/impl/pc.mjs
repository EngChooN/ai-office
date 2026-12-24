// 실제 앱 창(9333, 개발 서버 5173)을 잠시 1400·1024 폭으로 바꿔 메뉴판을 찍고 원래대로 돌린다. node pc.mjs <before|after>
// before는 바꾸기 전 값(흰 유리 판 + 검정 글자, 태블릿 연회색)을 덧입혀 찍는다
import { chromium } from '/Users/joonyoung/gwanak-hiking/node_modules/playwright/index.mjs';
const [,, tag='after'] = process.argv;
const OLD = `:root:not([data-skin='game']) .sidebar .lg-on[aria-current='page']{background:var(--lg-on)!important;box-shadow:var(--lg-on-edge)!important;color:var(--foreground)!important}
:root:not([data-mode='dark']):not([data-skin='game']) .sidebar .glass.glass-btn[aria-current='page']::before{background:rgba(120,120,128,.22)!important}
[data-mode='dark'] .sidebar .glass.glass-btn[aria-current='page']::before{background:var(--lg-on)!important}`;
const b = await chromium.connectOverCDP('http://localhost:9333');
const p = b.contexts().flatMap(c=>c.pages()).find(x=>x.url().startsWith('http://localhost:5173/'));
const cdp = await p.context().newCDPSession(p);
const orig = await p.evaluate(()=>document.documentElement.getAttribute('data-mode'));
try {
  for (const w of [1400,1024]) {
    await cdp.send('Emulation.setDeviceMetricsOverride',{width:w,height:860,deviceScaleFactor:2,mobile:false});
    await p.waitForTimeout(1200);
    for (const mode of ['light','dark']) {
      await p.evaluate(m=>{document.documentElement.setAttribute('data-mode',m);document.documentElement.style.colorScheme=m},mode);
      await p.evaluate(css=>{let s=document.getElementById('sel-old');if(!s){s=document.createElement('style');s.id='sel-old';document.head.appendChild(s)}s.textContent=css}, tag==='before'?OLD:'');
      await p.waitForTimeout(600);
      const box = await p.locator('nav.sidebar').first().boundingBox();
      await p.screenshot({path:`${tag}-pc${w}-${mode}.png`, clip:{x:0,y:0,width:Math.min(w,box.x+box.width+260),height:860}});
      if (tag==='after' && w===1400) console.log(mode, JSON.stringify(await p.evaluate(()=>{const e=document.querySelector(".sidebar [aria-current='page']");const c=getComputedStyle(e);return {cls:e.className.includes('lg-on'),bg:c.backgroundColor,color:c.color,fw:c.fontWeight,sh:c.boxShadow}})));
    }
  }
} finally {
  await p.evaluate(o=>{document.getElementById('sel-old')?.remove(); if(o) {document.documentElement.setAttribute('data-mode',o);document.documentElement.style.colorScheme=o}},orig);
  await cdp.send('Emulation.clearDeviceMetricsOverride');
  console.log('restored', orig);
}
process.exit(0);
