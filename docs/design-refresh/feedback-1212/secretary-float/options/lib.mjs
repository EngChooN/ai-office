import { chromium } from '/Users/joonyoung/gwanak-hiking/node_modules/playwright/index.mjs';
import fs from 'fs';
export const data = JSON.parse(fs.readFileSync('out/snap.json','utf8'));
export async function open(br, mode, css='') {
  const ctx = await br.newContext({viewport:{width:400,height:760},deviceScaleFactor:2,colorScheme:mode,locale:'ko-KR'});
  const pg = await ctx.newPage();
  pg.on('pageerror',e=>console.log('PAGEERR',e.message.slice(0,150)));
  await pg.addInitScript((snap)=>{ window.__D=snap.__D; const SNAP=snap.s;
    const mk=(base)=>new Proxy(base,{get:(t,k)=>k in t?t[k]:(typeof k==='string'&&k.startsWith('on')?()=>()=>{}:async()=>null)});
    const D=window.__D;window.office=mk({snapshot:async()=>SNAP,onSnapshot:()=>()=>{},onChat:()=>()=>{},chatHistory:async()=>D.chat,autoApproveLog:async()=>D.auto,getRecord:async()=>({logs:[]})});
    window.officePet=mk({view:'panel',hasGlass:true,onPanelShown:()=>()=>{},onPanelVisible:()=>()=>{},setPanelHeight:()=>{},closePanel:()=>{}});
    localStorage.setItem('office.lang','ko');
  }, data);
  await pg.goto('http://localhost:5173/?view=panel'); await pg.waitForTimeout(2500);
  await pg.evaluate((m)=>{document.documentElement.dataset.mode=m;document.documentElement.style.colorScheme=m;
    document.documentElement.style.background = m==='dark' ? 'linear-gradient(135deg,#3a4a6b,#1b2236 60%,#2d2a44)' : 'linear-gradient(135deg,#bcd0f0,#e9eef8 55%,#f3dfe8)';},mode);
  if (css) await pg.addStyleTag({content:css});
  await pg.waitForTimeout(500);
  return {ctx,pg};
}
