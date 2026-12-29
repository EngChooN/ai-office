const fs=require('fs'); const {connect}=require('./c.js'); const ids=require('./ids.json'); const mode=process.argv[2]
;(async()=>{const p=await connect()
 const s=await p.context().newCDPSession(p)
 if(mode==='phone') await s.send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:false})
 else await s.send('Emulation.clearDeviceMetricsOverride')
 await p.waitForTimeout(2000)
 await p.evaluate(()=>{window.__copied=[];navigator.clipboard.writeText=async t=>{window.__copied.push(t)}})
 const out={}
 for(const [k,name] of [['lead','한리더'],['dev','정개발'],['gpt','이디자']]){
  const x=p.locator('button[aria-label="닫기"]:visible').first(); if(await x.count()){await x.click();await p.waitForTimeout(700)}
  await p.getByText(name,{exact:true}).filter({visible:true}).last().click({timeout:8000}); await p.waitForTimeout(2500)
  const logs=(await p.evaluate(async id=>(await window.office.getRecord(id)).logs,ids[k])).filter(x=>x.type==='instruction').sort((a,b)=>a.id-b.id)
  const bubbles=await p.evaluate(()=>[...document.querySelectorAll('[data-log-id].ml-auto')].map(e=>e.dataset.logId))
  const rows=[]
  for(const id of bubbles){const el=p.locator(`[data-log-id="${id}"].ml-auto`); await el.scrollIntoViewIfNeeded(); await p.waitForTimeout(300)
   const r={id:+id,text:await el.evaluate(e=>e.innerText)}
   const more=el.locator('button[aria-controls][aria-expanded="false"]'); if(await more.count()){await more.first().click();await p.waitForTimeout(200);r.open=await el.evaluate(e=>e.innerText)}
   const cp=el.locator('button').filter({hasText:/^\s*복사/}); const menu=el.locator('button[aria-label="메시지 메뉴"]')
   if(await cp.count()) await cp.first().evaluate(b=>b.click())
   else if(await menu.count()){await menu.first().evaluate(b=>b.click());await p.waitForTimeout(400);const it=p.getByRole('menuitem',{name:/복사/});if(await it.count())await it.first().click();else await p.keyboard.press('Escape')}
   await p.waitForTimeout(200); r.copied=await p.evaluate(()=>window.__copied.splice(0).join('|')); rows.push(r)}
  const btns=p.locator('button[title^="앱이 보낸 안내"]:visible'); const n=await btns.count(); const notes=[]
  for(let i=0;i<n;i++){const b=btns.nth(i); await b.scrollIntoViewIfNeeded(); await p.waitForTimeout(300)
   const title=await b.innerText(); const mine=await b.evaluate(e=>!!e.closest('.ml-auto'))
   await b.click(); await p.waitForTimeout(400)
   const o=await b.evaluate(e=>{const d=document.getElementById(e.getAttribute('aria-controls'));return {text:d.innerText,over:d.scrollWidth>d.clientWidth+1,right:d.getBoundingClientRect().right,w:innerWidth}})
   const same=logs.find(l=>o.text.replace(/\s/g,'').startsWith(l.text.replace(/[\s*#`]/g,'').slice(0,20))||o.text.replace(/\s/g,'').startsWith(l.text.replace(/\s/g,'').slice(0,30)))
   await b.click(); await p.waitForTimeout(200)
   notes.push({title,mine,lines:o.text.split('\n').length,log:same&&same.id,overflow:o.over||o.right>o.w+1,closed:(await b.getAttribute('aria-expanded'))==='false'})}
  out[k]={logs:logs.map(l=>({id:l.id,text:l.text})),rows,notes}
  console.log(k,'지시 기록',logs.length,'말풍선',rows.length,'안내줄',notes.length)
  for(const r of rows){const raw=logs.find(l=>l.id===r.id).text; console.log('  말풍선',r.id,'기록과같음='+(raw===r.copied),'복사='+JSON.stringify(r.copied.slice(0,70)),'화면='+JSON.stringify(r.text.slice(0,110)),r.open?'더보기='+JSON.stringify(r.open.slice(0,200)):'')}
  for(const t of notes) console.log('  안내줄',JSON.stringify(t))
  if(k==='lead'){const b=p.locator('button[title^="앱이 보낸 안내"]:visible').filter({hasText:'단계 결과'}).first()
    await b.evaluate(e=>e.scrollIntoView({block:'center'})); await p.waitForTimeout(900); await p.screenshot({path:`/tmp/qa15b/shots/${mode}-lead.png`,scale:'css'})
    await b.click(); await p.waitForTimeout(500); await b.evaluate(e=>e.scrollIntoView({block:'start'})); await p.waitForTimeout(900); await p.screenshot({path:`/tmp/qa15b/shots/${mode}-lead-open.png`,scale:'css'}); await b.click()}
 }
 fs.writeFileSync(`/tmp/qa15b/bubbles-${mode}.json`,JSON.stringify(out,null,1)); process.exit(0)})().catch(e=>{console.error(e.message);process.exit(1)})
