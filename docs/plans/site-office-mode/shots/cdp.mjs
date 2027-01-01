import { spawn } from 'node:child_process';import fs from 'node:fs';import os from 'node:os';import path from 'node:path'
export const wait=(ms)=>new Promise(r=>setTimeout(r,ms))
export async function browser(port){const prof=fs.mkdtempSync(path.join(os.tmpdir(),'shot-'));const ch=spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless=new',`--remote-debugging-port=${port}`,`--user-data-dir=${prof}`,'--use-angle=metal','--no-first-run','--hide-scrollbars','about:blank'],{stdio:'ignore'})
 for(let i=0;i<60;i++){await wait(200);if(await fetch(`http://127.0.0.1:${port}/json`).then(()=>1).catch(()=>0))break}
 let rootWs,rid=0;const rp=new Map()
 const root=async()=>{if(!rootWs){const v=await fetch(`http://127.0.0.1:${port}/json/version`).then(r=>r.json());const w=new WebSocket(v.webSocketDebuggerUrl);await new Promise(r=>w.onopen=r);w.onmessage=e=>{const m=JSON.parse(e.data);rp.get(m.id)?.(m.result);rp.delete(m.id)};rootWs=w}return(method,params={})=>new Promise(r=>{const i=++rid;rp.set(i,r);rootWs.send(JSON.stringify({id:i,method,params}))})}
 await root()
 return {port,root,close:async()=>{ch.kill();await wait(400);fs.rmSync(prof,{recursive:true,force:true,maxRetries:5})}}}
// 사진 속 시각: 라이트는 낮 2시 30분, 다크는 저녁 8시 30분(사무실도 밤이 된다)
const AT={light:new Date(2026,11,21,14,30),dark:new Date(2026,11,21,20,30)}
export async function page(b,{lang='ko',mode='light',q='',w=1440,h=900,dpr=1,url,day,init=''}){
 // 쪽마다 저장소를 따로 — 먼저 연 쪽의 '마지막 화면' 기록이 섞이지 않게
 const root=await b.root();const ctx=(await root('Target.createBrowserContext')).browserContextId;const targetId=(await root('Target.createTarget',{url:'about:blank',browserContextId:ctx})).targetId
 const t=await fetch(`http://127.0.0.1:${b.port}/json`).then(r=>r.json()).then(l=>l.find(x=>x.id===targetId));const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r)
 let id=0;const pend=new Map(),logs=[];ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){pend.get(m.id)?.(m);pend.delete(m.id)}else if(m.method==='Runtime.exceptionThrown')logs.push((m.params.exceptionDetails.exception?.description??m.params.exceptionDetails.text).slice(0,400))}
 const cmd=(method,params={})=>new Promise(r=>{const i=++id;pend.set(i,r);ws.send(JSON.stringify({id:i,method,params}))})
 const js=async(x)=>{const r=await cmd('Runtime.evaluate',{expression:x,awaitPromise:true,returnByValue:true});if(r.result.exceptionDetails)throw new Error(r.result.exceptionDetails.exception?.description??'eval');return r.result.result.value}
 await cmd('Runtime.enable');await cmd('Page.enable');await cmd('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:dpr,mobile:false});await cmd('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:mode}]});await cmd('Emulation.setLocaleOverride',{locale:{ko:'ko-KR',en:'en-US',ja:'ja-JP',zh:'zh-CN'}[lang]})
 const F={ja:"'Hiragino Sans'",zh:"'PingFang SC'"}[lang]
 await cmd('Page.addScriptToEvaluateOnNewDocument',{source:`{const D=Date,off=${(day?new Date(`${day}T${mode==='dark'?'20':'14'}:30:00`):AT[mode])-Date.now()};window.Date=class extends D{constructor(...a){a.length?super(...a):super(D.now()+off)}static now(){return D.now()+off}};try{localStorage.setItem('ao.hint.bubblePress','1')}catch{};document.addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent=${JSON.stringify((F?`:root,body{--font-sans:-apple-system,${F}!important}`:'')+'.sidebar{align-self:stretch!important;max-height:none!important}*{caret-color:transparent!important}')};document.head.append(s)})};${init}`})
 await cmd('Page.navigate',{url:url??`http://127.0.0.1:5498/pc/mobile-preview.html?tips=0&calm=1&demo=${lang}&mode=${mode}&${q}`})
 for(let i=0;i<100&&!url;i++){if(await js(`!!document.querySelector('html[data-preview-ready]')`).catch(()=>0))break;await wait(200)}
 await wait(1500)
 const click=async(x,y)=>{for(const type of['mouseMoved','mousePressed','mouseReleased'])await cmd('Input.dispatchMouseEvent',{type,x,y,button:type==='mouseMoved'?'none':'left',clickCount:1})}
 const shot=async(f,clip)=>fs.writeFileSync(f,Buffer.from((await cmd('Page.captureScreenshot',{format:'png',...(clip?{clip:{...clip,scale:1}}:{})})).result.data,'base64'))
 return{cmd,js,click,shot,logs,close:async()=>{ws.close();await root('Target.disposeBrowserContext',{browserContextId:ctx})}}}
