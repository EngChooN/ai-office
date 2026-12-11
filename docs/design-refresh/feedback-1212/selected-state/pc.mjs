import { chromium } from '/Users/joonyoung/gwanak-hiking/node_modules/playwright/index.mjs';
import fs from 'fs';
const b = await chromium.connectOverCDP('http://localhost:9333');
const p = b.contexts().flatMap(c=>c.pages()).find(x=>x.url()==='http://localhost:5173/');
const cdp = await p.context().newCDPSession(p);
const orig = await p.evaluate(()=>document.documentElement.getAttribute('data-mode'));
try {
  await cdp.send('Emulation.setDeviceMetricsOverride',{width:1400,height:900,deviceScaleFactor:2,mobile:false});
  await p.waitForTimeout(1200);
  for (const mode of ['light','dark']) {
    await p.evaluate(m=>{document.documentElement.setAttribute('data-mode',m);document.documentElement.style.colorScheme=m},mode);
    for (const v of ['now','A','B','C','D']) {
      await p.evaluate(css=>{let s=document.getElementById('sel-mock');if(!s){s=document.createElement('style');s.id='sel-mock';document.head.appendChild(s)}s.textContent=css}, v==='now'?'':fs.readFileSync(`${v}.css`,'utf8'));
      await p.waitForTimeout(500);
      const box = await p.locator('nav.sidebar').first().boundingBox();
      await p.screenshot({path:`${v}-pc-${mode}-full.png`, clip:{x:0,y:0,width:box.x+box.width+16,height:Math.min(900,box.y+box.height+16)}});
    }
  }
} finally {
  await p.evaluate(o=>{document.getElementById('sel-mock')?.remove(); if(o) {document.documentElement.setAttribute('data-mode',o);document.documentElement.style.colorScheme=o}},orig);
  await cdp.send('Emulation.clearDeviceMetricsOverride');
  console.log('restored', orig);
}
process.exit(0);
