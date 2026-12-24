import { createRequire } from 'node:module'
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'
const { chromium } = createRequire('/Users/joonyoung/gwanak-hiking/')('playwright')
const T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2'}
export const L=process.argv[2]||'ko'
const LOC={ko:'ko-KR',en:'en-US',ja:'ja-JP',zh:'zh-CN'}[L]
export const srv=http.createServer((q,r)=>{const f=path.join('/tmp/memo-align',decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,b)=>{r.writeHead(e?404:200,{'content-type':T[path.extname(f)]||'application/octet-stream'});r.end(b)})}).listen(5492)
export const br=await chromium.launch({args:['--lang='+LOC],env:{...process.env,LANGUAGE:LOC.replace('-','_')}})
export async function open(build,w,h,q,dpr=2){const phone=build!=='after-pc'
 const c=await br.newContext({viewport:{width:w,height:h},deviceScaleFactor:dpr,hasTouch:phone,isMobile:phone,locale:LOC});const p=await c.newPage()
 p.on('pageerror',e=>console.log('오류',build,e.message))
 await p.goto('http://localhost:5492/'+build+'/mobile-preview.html?lang='+L+'&tips=0&calm=1'+q)
 await p.waitForSelector('html[data-preview-ready]',{timeout:20000}).catch(()=>console.log('준비 안 됨',build));await p.waitForTimeout(2000)
 return p}
export const end=async()=>{await br.close();srv.close()}
export const dismiss=async p=>{await p.evaluate(t=>[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===t)?.click(),{ko:'내 휴대폰이 맞아요',en:"It's my phone",ja:'自分のスマホです',zh:'是我的手机'}[L]);await p.waitForTimeout(700)}
export const boxes=(p,sel)=>p.evaluate(sel=>[...document.querySelectorAll(sel)].filter(e=>e.offsetWidth).map(e=>{const b=e.getBoundingClientRect();return [(e.getAttribute('aria-label')||e.innerText||e.value||'').replace(/\n/g,' ').slice(0,30),Math.round(b.left),Math.round(b.top),Math.round(b.width),Math.round(b.height)].join(',')}),sel)
