// node follow.js <claude|gpt> <outdir> [ids] — 이어 묻기 재시험 (바로 묻기 A · 다른 질문 끼우고 묻기 B · 계산)
const fs=require('fs'),path=require('path')
const { chromium } = require('/Users/joonyoung/.npm/_npx/381cec31605a419a/node_modules/playwright-core')
const W='/tmp/aqr', PREV='/Users/joonyoung/ai-office/docs/plans/answer-quality/recheck/answers'
const [ai,out]=process.argv.slice(2), provider=ai==='gpt'?'codex':'claude'
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
function files(){const acc=[];const walk=d=>{let l;try{l=fs.readdirSync(d,{withFileTypes:true})}catch{return};for(const e of l){const f=path.join(d,e.name);if(e.isDirectory())walk(f);else if(f.endsWith('.jsonl'))acc.push(f)}};walk(W+'/home/.claude/projects');walk(W+'/home/.codex/sessions');walk(W+'/data');return acc}
const ask=n=>require(PREV+'/'+n+'-claude-secretary.json').question
const F1=ask('F1-long'),F2=ask('F2-follow')
const list=[
 {id:'A1-plan',q:F1,web:true,clear:true},{id:'A2-follow',q:F2,web:true,clear:false},
 {id:'B1-plan',q:F1,web:true,clear:true},{id:'B2-other',q:ask('Q07'),web:true,clear:false},{id:'B3-follow',q:F2,web:true,clear:false},
 {id:'C-calc',q:ask('Q09'),web:true,clear:true}]
;(async()=>{const b=await chromium.connectOverCDP('http://127.0.0.1:9334');const p=b.contexts()[0].pages().find(p=>!p.url().includes('view=pet'))
const ev=(f,a)=>p.evaluate(f,a); fs.mkdirSync(out,{recursive:true}); let last=0
const only=process.argv[4]?process.argv[4].split(','):null
for(const it of list){ if(only&&!only.includes(it.id))continue
 await sleep(Math.max(0,last+11000-Date.now()))
 await ev(async([ai,web,clear])=>{await window.office.updateSettings({internalAi:ai,isSecretaryWebOn:web,isDeskPetOn:false});if(clear)await window.office.secretaryClear()},[provider,it.web,it.clear])
 await sleep(1000); const before=new Set(files()); const t=Date.now(); last=t; await ev(q=>{void window.office.secretaryAsk(q)},it.q)
 let sec,doneAt=0,sig=''
 while(Date.now()-t<400000){await sleep(500);sec=(await ev(async()=>(await window.office.snapshot()).secretary))
   const i=sec.messages.map(m=>m.role).lastIndexOf('me'); const ans=sec.messages.slice(i+1)
   const s=JSON.stringify(ans.map(m=>m.text.length))+sec.isBusy
   if(s!==sig){sig=s;doneAt=Date.now()}
   if(i>=0&&sec.messages[i].text===it.q&&!sec.isBusy&&!sec.queued.length&&ans.length&&Date.now()-doneAt>5000)break}
 const i=sec.messages.map(m=>m.role).lastIndexOf('me'); const ans=sec.messages.slice(i+1)
 const rec={id:it.id,ai,question:it.q,webOn:it.web,startedAt:new Date(t).toISOString(),seconds:+((doneAt-t)/1000).toFixed(1),messages:ans.map(m=>({role:m.role,text:m.text,isError:!!m.isError,tokens:m.tokens,card:m.card})),answer:ans.filter(m=>m.role==='secretary').map(m=>m.text).join('\n\n')}
 rec.chars=rec.answer.length; rec.newFiles=files().filter(f=>!before.has(f)).map(f=>f.replace(W+'/',''))
 fs.writeFileSync(`${out}/${it.id}-${ai}.json`,JSON.stringify(rec,null,1))
 console.log(ai,it.id,rec.seconds+'s',rec.chars+'자',rec.messages.filter(m=>m.card).length+'카드',rec.messages.some(m=>m.isError)?'ERR':'',JSON.stringify(rec.answer.slice(0,60)))
}
process.exit(0)})()
