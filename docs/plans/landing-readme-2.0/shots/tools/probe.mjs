import { createRequire } from 'node:module'
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'
const { chromium } = createRequire('/Users/joonyoung/gwanak-hiking/')('playwright')
const T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.json':'application/json'}
const srv=http.createServer((q,r)=>{const f=path.join('/tmp/site2-shots',decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,b)=>{r.writeHead(e?404:200,{'content-type':T[path.extname(f)]||'application/octet-stream'});r.end(b)})}).listen(5497)
const br=await chromium.launch()
fs.mkdirSync('/tmp/site2-shots/probe',{recursive:true})
const list=process.argv.slice(2)
for(const it of list){const [name,build,q,click]=it.split('|');const ph=build==='phone'
 const c=await br.newContext({viewport:ph?{width:390,height:844}:{width:1400,height:885},deviceScaleFactor:1,isMobile:ph,hasTouch:ph,locale:'ko-KR',reducedMotion:'reduce'});const p=await c.newPage()
 p.on('pageerror',e=>console.log('오류',name,e.message))
 await p.goto(`http://localhost:5497/${build}/mobile-preview.html?tips=0&calm=1&${q}`)
 await p.waitForSelector('html[data-preview-ready]',{timeout:20000}).catch(()=>console.log('준비 안 됨'));await p.waitForTimeout(2500)
 await p.evaluate(()=>[...document.querySelectorAll('button')].find(b=>['내 휴대폰이 맞아요',"It's my phone",'自分のスマホです','是我的手机'].includes(b.textContent.trim()))?.click());await p.waitForTimeout(800);if(click){await p.getByText(click).first().click();await p.waitForTimeout(1500)};await p.screenshot({path:`/tmp/site2-shots/probe/${name}.png`});await c.close();console.log('찍음',name)}
await br.close();srv.close()
