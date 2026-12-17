// node shoot.mjs [ko,en,ja,zh] [장면,장면]  → raw/{장면}.{언어}.png + raw/{장면}.{언어}.json(자리)
import fs from 'node:fs'
import {open,done} from './lib.mjs'; import * as D from './data.mjs'; import {TX} from './texts.mjs'
const langs=(process.argv[2]||'ko,en,ja,zh').split(','),only=process.argv[3]?.split(',');fs.mkdirSync('raw',{recursive:true})
const zoom=X=>async p=>{await p.getByRole('button',{name:X.zoom}).first().click();await p.waitForTimeout(1500)}
const thr=X=>async p=>{await p.locator(`button:has(b:text-is("${X.title}"))`).last().click()}
const tph=X=>async p=>{await p.waitForTimeout(800);await p.locator(`button:has-text("${X.title}"),a:has-text("${X.title}")`).first().click();await p.waitForTimeout(1500)}
const doc=X=>async p=>{await p.getByRole('button',{name:X.view}).first().click();await p.waitForTimeout(1500);await p.evaluate(()=>{let e=[...document.querySelectorAll('[role=dialog]')].at(-1);for(;e&&e!==document.body;e=e.parentElement)for(const x of e.parentElement.children)if(x!==e)x.style.visibility='hidden';document.body.style.background=document.documentElement.style.background='#fff'})}
const P='after-phone',S={
 L:[1320,720,'view=map&inside=1&mac=1',D.office,zoom,{}],
 D:[1320,720,'view=map&inside=1&mac=1&mode=dark',D.office,zoom,{dark:true}],
 'thr-pc':[1400,779,'room=lab:lab1',D.room,thr,{}],
 'thr-ph':[515,844,'room=lab:lab1',D.room,tph,{build:P}],
 'thr-th':[348,844,'room=lab:lab1',D.room,tph,{build:P,short:true}],
 memo:[1120,800,'view=memo',D.memo,null,{}],
 memo2:[1000,800,'view=memo',D.memo,null,{}],
 memoT:[1000,800,'view=memo',D.memo,null,{short:true}],
 'doc-pc':[840,700,'view=gallery&doc=1',D.doc,doc,{}],
 'doc-ph2':[605,844,'view=gallery&doc=1',D.doc,doc,{build:P,short:'ph'}],
 'doc-ph':[350,844,'view=gallery&doc=1',D.doc,doc,{build:P,short:'th'}],
}
// 글자가 긴 언어만 창 폭·높이를 바꾼다 (1번은 11:6 비율 유지)
const ADJ={'L.en':[1386,756],'D.en':[1386,756],'doc-ph2.en':[640],'doc-ph2.ja':[640],'doc-ph.en':[385]}
for(const lang of langs){const X=TX[lang];await Promise.all(Object.entries(S).filter(([n])=>!only||only.includes(n)).map(async([n,[w,h,q,f,act,o]])=>{const a=ADJ[n+'.'+lang];if(a){w=a[0];h=a[1]??h}
 try{const p=await open({lang,X,w,h,q,...o,inject:`(${D.calm})();(${f})()`});await act?.(X)(p);await p.mouse.move(w-3,h-3);await p.waitForTimeout(1000);await p.screenshot({path:`raw/${n}.${lang}.png`})
 const r=await p.evaluate(()=>[...document.querySelectorAll('body *')].filter(e=>e.offsetWidth&&(e.matches('canvas,button,td,th,h1,h2,aside,section,[role=dialog],table')||[...e.childNodes].some(c=>c.nodeType===3&&c.data.trim()))).map(e=>{const b=e.getBoundingClientRect();return{t:e.tagName,s:(e.innerText||e.getAttribute('aria-label')||e.value||'').slice(0,60),x:b.x,y:b.y,r:b.right,b:b.bottom}}).filter(b=>b.r>0&&b.b>0&&b.y<innerHeight&&b.x<innerWidth))
 for(const fr of p.frames().slice(1)){const el=await fr.frameElement(),bb=await el.boundingBox();if(bb&&await el.evaluate(e=>!!e.closest('[role=dialog]')))r.push(...(await fr.evaluate(()=>[...document.querySelectorAll('table,td,th,li')].map(e=>{const b=e.getBoundingClientRect();return{t:e.tagName,s:(e.innerText||'').slice(0,60),x:b.x,y:b.y,r:b.right,b:b.bottom}}))).map(e=>({...e,x:e.x+bb.x,r:e.r+bb.x,y:e.y+bb.y,b:e.b+bb.y})))}
 fs.writeFileSync(`raw/${n}.${lang}.json`,JSON.stringify(r))
 if(lang!=='ko'){const k=r.filter(e=>/[가-힣]/.test(e.s)).map(e=>e.s.replace(/\n/g,'|'));if(k.length)console.log('한국어 남음',n,lang,[...new Set(k)].slice(0,12))}
 await p.context().close()}catch(e){console.log(n,lang,'실패',e.message.slice(0,300))}}))
 console.log(lang,'끝')}
await done()
