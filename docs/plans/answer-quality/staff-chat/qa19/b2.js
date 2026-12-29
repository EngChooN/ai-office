const {connect}=require('./c.js');const ids=require('./ids-after.json');const mode=process.argv[2]
;(async()=>{const p=await connect();const s=await p.context().newCDPSession(p)
const big={width:1400,height:900,deviceScaleFactor:1,mobile:false},small={width:390,height:844,deviceScaleFactor:2,mobile:false};await s.send('Emulation.setDeviceMetricsOverride',big);await p.waitForTimeout(1500)
for(const [k,name] of [['dev','정개발'],['gpt','이디자']]){
 await s.send('Emulation.setDeviceMetricsOverride',big);await p.waitForTimeout(1200)
 const x=p.locator('button[aria-label="닫기"]:visible').first(); if(await x.count()){await x.click();await p.waitForTimeout(700)}
 await p.getByText(name,{exact:true}).filter({visible:true}).last().click({timeout:8000}); await p.waitForTimeout(2500); if(mode==='phone'){await s.send('Emulation.setDeviceMetricsOverride',small);await p.waitForTimeout(2000)}
 const logs=(await p.evaluate(async id=>(await window.office.getRecord(id)).logs,ids[k])).filter(l=>l.type==='instruction').sort((a,b)=>a.id-b.id)
 console.log('==',mode,name,await p.locator('[data-log-id]').count())
 for(const l of logs){const el=p.locator(`[data-log-id="${l.id}"]`); if(!await el.count()){console.log(' ',l.id,'화면에 없음',JSON.stringify(l.text.slice(0,30)));continue}
  await el.scrollIntoViewIfNeeded();await p.waitForTimeout(250)
  const r=await el.evaluate(e=>({mine:e.classList.contains('ml-auto'),note:!!e.querySelector('button[title^="앱이 보낸 안내"]'),text:e.innerText.replace(/\n+/g,' ⏎ ').slice(0,110)}))
  console.log(' ',l.id,r.note?'안내줄':r.mine?'나(오른쪽)':'왼쪽','|',JSON.stringify(l.text.slice(0,22)),'→',JSON.stringify(r.text))}
 const notes=p.locator('button[title^="앱이 보낸 안내"]:visible');const n=await notes.count()
 for(let i=0;i<n;i++){const t=notes.nth(i);console.log('  안내줄',await t.evaluate(e=>(e.closest('.ml-auto')?'[나]':'[줄]')+' '+e.innerText.replace(/\n+/g,' ').slice(0,80)))}
 const raw=await p.evaluate(()=>[...document.querySelectorAll('.ml-auto')].filter(e=>/\[(팀원 보고|업무 보드|한리더의 지시|정개발의 도움 요청)/.test(e.innerText)).length)
 console.log('  나 말풍선에 머리말 글자',raw)
 const od=logs.find(l=>/^\[(한리더의 지시|정개발의 도움 요청)/.test(l.text))
 if(od){await p.locator(`[data-log-id="${od.id}"]`).evaluate(e=>e.scrollIntoView({block:'center'}));await p.waitForTimeout(1200);await p.screenshot({path:`shots/${mode}-${k}-order.png`,scale:'css'})}
}
process.exit(0)})().catch(e=>{console.error(e.message);process.exit(1)})
