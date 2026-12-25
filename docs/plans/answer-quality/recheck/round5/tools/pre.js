const { chromium } = require('/Users/joonyoung/.npm/_npx/381cec31605a419a/node_modules/playwright-core')
const fs=require('fs'),[port,out]=process.argv.slice(2),sleep=m=>new Promise(r=>setTimeout(r,m))
const qs=['오늘 서울 날씨 어때?','요즘 원달러 환율 얼마야?','내일 부산에 비 와?','올해 최저임금 얼마야?','이번 주말 서울 미세먼지 어때?','설 연휴 KTX 예매는 언제부터야?']
;(async()=>{const b=await chromium.connectOverCDP('http://127.0.0.1:'+port);const p=b.contexts()[0].pages().find(p=>!p.url().includes('view=pet'));const res=[]
for(const q of qs){await p.evaluate(async()=>{await window.office.updateSettings({internalAi:'codex',isSecretaryWebOn:true});await window.office.secretaryClear()});await sleep(1500);await p.evaluate(q=>{void window.office.secretaryAsk(q)},q)
 const t=Date.now();let s,sig='',at=Date.now()
 while(Date.now()-t<200000){await sleep(500);s=await p.evaluate(async()=>(await window.office.snapshot()).secretary);const i=s.messages.map(m=>m.role).lastIndexOf('me');const a=s.messages.slice(i+1);const g=JSON.stringify(a.map(m=>m.text.length))+s.isBusy;if(g!==sig){sig=g;at=Date.now()};if(i>=0&&!s.isBusy&&a.length&&Date.now()-at>5000)break}
 const i=s.messages.map(m=>m.role).lastIndexOf('me');const a=s.messages.slice(i+1).map(m=>m.text);res.push({q,messages:a});console.log(port,q,a.length,JSON.stringify(a.join(' || ').slice(0,90)));await sleep(9000)}
fs.writeFileSync(out,JSON.stringify(res,null,1));process.exit(0)})()
