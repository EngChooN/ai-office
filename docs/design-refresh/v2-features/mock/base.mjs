// 사용: node base.mjs "<query>" <pc|ph> <light|dark> <out.png> [inject.js]
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require=createRequire('/Users/joonyoung/gwanak-hiking/node_modules/x.js');
const {chromium}=require('playwright');
const [q,size,mode,out,inj]=process.argv.slice(2);
const browser=await chromium.launch();
const page=await browser.newPage({viewport:{width:size==='pc'?1400:390,height:size==='pc'?900:844},deviceScaleFactor:2,colorScheme:mode});
await page.goto('http://localhost:5299/mobile-preview.html?lang=ko&tips=0&mac=1&'+q);
await page.waitForFunction(()=>document.documentElement.dataset.previewReady==='1',null,{timeout:15000}).catch(()=>{});
await page.waitForTimeout(1500);
if(mode==='dark') await page.evaluate(()=>{document.documentElement.setAttribute('data-mode','dark');document.body.setAttribute('data-mode','dark')});
if(size==='pc') await page.evaluate(()=>document.querySelectorAll('[data-shell]').forEach(e=>e.removeAttribute('data-shell')));
await page.waitForTimeout(600);
if(inj){ await page.evaluate(fs.readFileSync(inj,'utf8')); await page.waitForTimeout(700); }
await page.evaluate(()=>document.activeElement&&document.activeElement.blur());
await page.screenshot({path:out});
await browser.close();
