import { createRequire } from 'node:module'
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'
const { chromium } = createRequire('/Users/joonyoung/gwanak-hiking/')('playwright')
const T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2'}
const srv=http.createServer((q,r)=>{fs.readFile(path.join('/tmp/wn-impl',decodeURIComponent(q.url.split('?')[0])),(e,b)=>{r.writeHead(e?404:200,{'content-type':T[path.extname(q.url.split('?')[0])]||'application/octet-stream'});r.end(b)})}).listen(5493)
const OUT='/Users/joonyoung/ai-office/docs/design-refresh/renewal/whats-new-2.0/impl/';fs.mkdirSync(OUT,{recursive:true})
const br=await chromium.launch()
const SIZES=[['pc',1280,800],['pc',1024,768],['phone',390,844],['phone',390,667]]
const bad=[];const ok=(c,m)=>{if(!c){bad.push(m);console.log('✖',m)}}
async function open(dev,w,h,lang,mode,q='news=1',o={}){const ph=dev==='phone'
 const c=await br.newContext({viewport:{width:w,height:h},deviceScaleFactor:ph?2:1,hasTouch:ph,isMobile:ph,locale:lang,colorScheme:mode,reducedMotion:o.motion??'reduce'});const p=await c.newPage();p.setDefaultTimeout(5000)
 p.on('pageerror',e=>/reading '(filter|some)'/.test(e.message)||ok(false,`오류 ${dev}${w} ${lang} ${e.message}`));p.on('console',m=>{if(m.type()==='error'||/Missing|DialogTitle/.test(m.text()))ok(/Failed to load resource|MemoPage/.test(m.text()),'콘솔 '+m.text().slice(0,150))})
 p.imgs=[];p.on('request',r=>{if(/\.webp/.test(r.url()))p.imgs.push(r.url().split('/').pop())})
 await p.goto(`http://localhost:5493/${dev}/mobile-preview.html?lang=${lang}&tips=0&calm=1&mode=${mode}&${q}`)
 await p.waitForSelector('html[data-preview-ready]',{timeout:20000}).catch(()=>{});await p.waitForTimeout(900);for(let i=0;i<4;i++){const t=await p.evaluate(()=>{const d=document.querySelector('[data-dlg-confirm][data-state=open]');if(!d)return null;const b=[...d.querySelectorAll('[data-dlg-actions] button')].at(-1);const s=d.innerText.slice(0,40);b?.click();return s});if(t===null)break;process.env.V&&console.log('안내 닫음',t);await p.waitForTimeout(500)}return p}
let cur='';process.on('unhandledRejection',e=>{console.log('멈춤',String(e.message).slice(0,400));process.exit(1)})
const D='[role=dialog][data-state=open]'
const box=p=>p.evaluate(s=>{const b=document.querySelector(s).getBoundingClientRect();return[b.x,b.y,b.width,b.height].map(Math.round).join()},D)
const body=`${D} [class*="overflow-y-auto"]`
const over=p=>p.evaluate(s=>[...document.querySelectorAll(s+' *')].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline'&&!e.closest('svg')&&!e.classList.contains('sr-only')&&!e.matches('[data-dialog-close]')).map(e=>e.tagName+'.'+String(e.className).slice(0,40)),D)
const focus=p=>p.evaluate(()=>{const e=document.activeElement;return e?.dataset?.row??e?.tagName})
const mode=process.argv[2]||'all'
if(mode!=='act')for(const [dev,w,h] of SIZES)for(const lang of ['ko','en','ja','zh'])for(const m of ['light','dark']){
 const n=`${dev}-${w}x${h}-${lang}-${m}`,p=await open(dev,w,h,lang,m),b0=await box(p);const shot=s=>p.screenshot({path:`${OUT}${n}-${s}.jpg`,type:'jpeg',quality:80})
 ok(!(await over(p)).length,n+' 목록 넘침 '+await over(p));await shot('1list')
 for(let i=0;i<7;i++){if(i)await p.locator(`${D} button:has-text("${{ko:'다음',en:'Next',ja:'次へ',zh:'下一项'}[lang]}"), ${D} button[aria-label="${{ko:'다음',en:'Next',ja:'次へ',zh:'下一项'}[lang]}"]`).locator('visible=true').click();else await p.locator(`${D} [data-row="0"]`).click()
  await p.waitForTimeout(120);ok(await box(p)===b0,n+` ${i+1} 창 크기 바뀜`);const o=await over(p);ok(!o.length,n+` ${i+1} 넘침 `+o)
  await p.waitForFunction(s=>[...document.querySelectorAll(s+' img')].filter(x=>x.offsetWidth).every(x=>x.complete&&x.naturalWidth),D,{timeout:4000}).catch(()=>ok(false,n+` ${i+1} 사진 안 뜸`))
  if(i===1){await shot('2rooms');await p.locator(body).evaluate(e=>e.scrollTop=e.scrollHeight);await p.waitForTimeout(80);await shot('3rooms-end');ok(await p.evaluate(s=>{const e=document.querySelector(s),l=e.firstElementChild.lastElementChild.getBoundingClientRect();return l.bottom<=e.getBoundingClientRect().bottom+1||console.error('끝',l.bottom,e.getBoundingClientRect().bottom,e.scrollTop,e.scrollHeight,e.clientHeight)},body),n+' 끝 문장이 가려짐')}
  else if(m==='light'&&(w===1280||h===844))await shot(`d${i+1}`)}
 await p.context().close()}
if(mode!=='shot'){
 for(const [dev,w,h] of [SIZES[0],SIZES[3]]){const n=dev+' ';let p=await open(dev,w,h,'ko','light')
  ok(p.imgs.every(x=>/thumb/.test(x)),n+'목록에서 큰 사진을 읽음 '+p.imgs);const c0=p.imgs.length
  await p.locator(`${D} [data-row="1"]`).click();await p.waitForTimeout(400);const big=p.imgs.filter(x=>!/thumb/.test(x));ok(big.length===1&&big[0].includes('2-'+dev),n+'자세히 사진 '+big);console.log(n,'목록 사진',c0,'자세히 사진',big.join())
  ok(await focus(p)==='H2',n+'제목 초점 '+await focus(p));console.log(n,'낭독 제목',await p.locator(D).evaluate(e=>document.getElementById(e.getAttribute('aria-labelledby'))?.textContent),'| 설명 id',await p.locator(D).getAttribute('aria-describedby'))
  for(let i=0;i<5;i++)await p.locator(`${D} button:has-text("다음"), ${D} button[aria-label="다음"]`).locator('visible=true').click()
  ok(await p.locator(`${D} button:has-text("다음"), ${D} button[aria-label="다음"]`).locator('visible=true').isDisabled(),n+'마지막 다음이 켜져 있음')
  await p.keyboard.press('Escape');await p.waitForTimeout(300);ok(await focus(p)==='6',n+'Esc 뒤 초점 '+await focus(p))
  ok(await p.evaluate(s=>{const B=document.querySelector(s).getBoundingClientRect(),r=document.querySelector('[data-row="6"]').getBoundingClientRect();return r.top>=B.top&&r.bottom<=B.bottom},body),n+'마지막 줄이 안 보임');await p.screenshot({path:`/tmp/wn-app/back-${dev}.png`})
  ok(await p.evaluate(()=>localStorage.getItem('office:lastSeenVersion'))==='1.10.1',n+'닫기 전에 본 것으로 적음')
  await p.keyboard.press('Escape');await p.waitForTimeout(400);ok(!await p.locator(D).count(),n+'목록 Esc로 안 닫힘');ok(await p.evaluate(()=>localStorage.getItem('office:lastSeenVersion'))==='2.0.0',n+'본 버전 안 적힘')
  await p.context().close()
  // 바로 가기 7곳
  for(let i=0;i<7;i++)for(const work of i?[0]:[0,1]){p=await open(dev,w,h,'ko','light','news=1&work='+work);await p.locator(`${D} [data-row="${i}"]`).click();await p.waitForTimeout(150);const g=p.locator(`${D} [data-dlg-actions] button`).last();const t=await g.innerText();await g.click();await p.waitForTimeout(900);console.log(n,i+1,work?'업무 모드':'',t,'→',await p.locator(D).count()?'창: '+(await p.locator(D+' h2').first().innerText()):'화면: '+(await p.locator('main h1, h1').first().innerText().catch(()=>'?')));ok(await p.evaluate(()=>localStorage.getItem('office:lastSeenVersion'))==='2.0.0',n+'바로 가기 뒤 본 버전');await p.context().close()}
  // 다시 보기
  p=await open(dev,w,h,'ko','light','view=updates');const a=p.getByRole('button',{name:'새로워진 점 다시 보기'});ok(await a.count()===1,n+'다시 보기 버튼 수 '+await a.count());await a.scrollIntoViewIfNeeded();await p.screenshot({path:`${OUT}${dev}-replay-button.jpg`,type:'jpeg',quality:80});await a.click();await p.waitForTimeout(400)
  ok((await p.locator(`${D} [data-dlg-actions] button`).allInnerTexts()).join()==='닫기',n+'다시 보기 버튼 줄');await p.screenshot({path:`${OUT}${dev}-replay-open.jpg`,type:'jpeg',quality:80});await p.locator(`${D} [data-row="6"]`).click();await p.locator(`${D} [data-dialog-close]`).click();await p.waitForTimeout(400);ok(!await p.locator(D).count(),n+'✕로 안 닫힘')
  ok(await p.evaluate(()=>localStorage.getItem('office:lastSeenVersion'))==='2.0.0',n+'다시 보기가 본 버전을 바꿈');await a.click();await p.waitForTimeout(400);ok(await p.locator(`${D} [data-row]`).count()===7&&!await p.locator(`${D} [aria-current]`).count(),n+'다시 열면 처음부터가 아님');await p.context().close()
  if(dev==='phone'){ // 끌어 닫기 (머리 잡고 아래로) + 안드로이드 뒤로
   for(const det of [0,1]){p=await open(dev,w,h,'ko','light');if(det)await p.locator(`${D} [data-row="0"]`).click();await p.waitForTimeout(200);const b=await p.locator(D).boundingBox();await p.mouse.move(150,b.y+(det?14:40));await p.mouse.down();for(let y=0;y<=260;y+=20)await p.mouse.move(150,b.y+40+y);await p.mouse.up();await p.waitForTimeout(600);ok(!await p.locator(D).count(),n+'끌어 닫기 안 됨 '+det);await p.context().close()}
   p=await open(dev,w,h,'ko','light');await p.locator(`${D} [data-row="3"]`).click();const back=()=>p.evaluate(()=>{const d=[...document.querySelectorAll('[role="dialog"][data-state="open"]')].at(-1);d.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape',bubbles:true,cancelable:true}))});await back();await p.waitForTimeout(300);ok(await focus(p)==='3',n+'뒤로 → 목록');await back();await p.waitForTimeout(400);ok(!await p.locator(D).count(),n+'뒤로 → 닫기');await p.context().close()}
  // 움직임 켜고 끄기
  for(const mo of ['reduce','no-preference']){p=await open(dev,w,h,'ko','light','news=1',{motion:mo});await p.locator(`${D} [data-row="0"]`).click();const an=await p.locator(body).evaluate(e=>getComputedStyle(e).animationName);ok(mo==='reduce'?an==='none':an==='mo-turn-next',n+mo+' '+an);await p.context().close()}
 }}
console.log(bad.length?`문제 ${bad.length}`:'모두 통과');await br.close();srv.close()
