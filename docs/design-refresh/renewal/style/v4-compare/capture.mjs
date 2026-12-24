import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
const require = createRequire('/Users/joonyoung/gwanak-hiking/node_modules/x.js');
const { chromium } = require('playwright');
const sources = ['../glass-reference/ios26/phone.jpg','../v4-shots/v4-phone-board.png','../v4-shots/v4-phone-office.png','../v4-shots/v4-glass-pc.png'];
const hash = p => createHash('sha256').update(fs.readFileSync(new URL(p, import.meta.url))).digest('hex');
const before = Object.fromEntries(sources.map(p => [p, hash(p)]));
const browser = await chromium.launch();
try {
  const page = await browser.newPage({viewport:{width:1600,height:1200},deviceScaleFactor:1});
  const errors=[]; page.on('pageerror', e=>errors.push(e.message));
  await page.goto(new URL('./compare.html', import.meta.url).href);
  await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()));});
  const images=await page.locator('img').evaluateAll(imgs=>imgs.map(i=>({source:i.getAttribute('src'),width:i.naturalWidth,height:i.naturalHeight,displayWidth:i.getBoundingClientRect().width,displayHeight:i.getBoundingClientRect().height})));
  for(const id of ['phone','pc']) await page.locator('#'+id).screenshot({path:fileURLToPath(new URL('./compare-'+id+'.png',import.meta.url))});
  const preserved=sources.every(p=>before[p]===hash(p));
  const report={date:'2026-12-04',node:process.version,deviceScaleFactor:1,errors,images,originalsUnchanged:preserved,sha256:before};
  fs.writeFileSync(new URL('./capture-check.json',import.meta.url),JSON.stringify(report,null,2));
  console.log(JSON.stringify(report,null,2));
  if(!preserved||errors.length)process.exitCode=1;
} finally {await browser.close();}
