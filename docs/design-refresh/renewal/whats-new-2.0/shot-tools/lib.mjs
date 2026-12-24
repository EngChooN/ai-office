import { createRequire } from 'node:module'
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'
const { chromium } = createRequire('/Users/joonyoung/gwanak-hiking/')('playwright')
const T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.json':'application/json'}
const OUT_='/Users/joonyoung/ai-office/docs/design-refresh/renewal/whats-new-2.0/detail-mockup/shots/'
export const srv=http.createServer((q,r)=>{const f=path.join('/tmp/memo-align',decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,b)=>{r.writeHead(e?404:200,{'content-type':T[path.extname(f)]||'application/octet-stream'});r.end(b)})}).listen(5491)
export const br=await chromium.launch()
export async function open({lang='ko',X,short,w,h,q,inject,tz='Asia/Seoul',dark,build='after-pc',dpr=3}){
 const c=await br.newContext({viewport:{width:w,height:h},deviceScaleFactor:dpr,hasTouch:build!=='after-pc',isMobile:build!=='after-pc',timezoneId:tz,locale:X.locale,colorScheme:dark?'dark':'light',reducedMotion:'reduce'});const p=await c.newPage()
 p.on('pageerror',e=>console.log('오류',e.message))
 // 다리(OfficeBridge) 답을 화면에 닿기 전에 바꾼다: window.__fix[method](result)
 await p.addInitScript(()=>{window.__fix={};let b;Object.defineProperty(window,'OfficeBridge',{configurable:true,get:()=>b,set:o=>{
   const names=new Map();let h=null;const send=o.postMessage.bind(o)
   const fix=s=>{const m=JSON.parse(s);const f=window.__fix
     if(m.type==='result'&&names.has(m.id)){const n=names.get(m.id);names.delete(m.id);if(f[n]){m.ok=true;delete m.error;m.result=f[n](m.result,m.__args)}}
     if(m.type==='event'&&m.name==='snapshot'&&f.snapshot)m.data=f.snapshot(m.data)
     return JSON.stringify(m)}
   Object.defineProperty(o,'onmessage',{configurable:true,get:()=>h&&(e=>h({data:fix(e.data)})),set:x=>{h=x}})
   b={...o,postMessage:t=>{const m=JSON.parse(t);if(m.type==='call'){names.set(m.id,m.method);(window.__names??=new Set()).add(m.method);if(window.__fix[m.method+'$']){const r=window.__fix[m.method+'$'](...(m.args??[]));names.delete(m.id);return void setTimeout(()=>h?.({data:JSON.stringify({type:'result',id:m.id,ok:true,result:r})}),30)}}send(t)}}
   Object.defineProperty(b,'onmessage',{get:()=>o.onmessage,set:x=>{o.onmessage=x}})
 }})})
 await p.addInitScript(()=>{document.addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent=(window.__X.font?`:root,body{--font-sans:-apple-system,${window.__X.font}!important}`:'')+'input:placeholder-shown{text-overflow:ellipsis}.sidebar{align-self:stretch!important;max-height:none!important}*{caret-color:transparent!important}';document.head.append(s)});try{localStorage.setItem('aiOffice.chatSeen',JSON.stringify({baseline:99999,rooms:{}}));localStorage.setItem('aiOffice.threadSeen',JSON.stringify({baseline:99999,tasks:{}}))}catch{}})
 await p.addInitScript(({X,short,off})=>{window.__X=X;window.__short=short;const D=Date;window.Date=class extends D{constructor(...a){a.length?super(...a):super(D.now()+off)}static now(){return D.now()+off}}},{X:JSON.parse(JSON.stringify(X)),short,off:new Date(2026,11,18,14,30)-Date.now()})
 if(inject)await p.addInitScript(inject)
 await p.goto('http://localhost:5491/'+build+'/mobile-preview.html?lang='+lang+'&tips=0&calm=1&'+q)
 await p.waitForSelector('html[data-preview-ready]',{timeout:20000}).catch(()=>console.log('준비 안 됨'));await p.waitForTimeout(1800)
 await p.getByRole('button',{name:X.mine}).click({timeout:800}).catch(()=>{});await p.waitForTimeout(600)
 await p.mouse.move(w-3,h-3);await p.waitForTimeout(300)
 return p}
export const done=async()=>{await br.close();srv.close()}
