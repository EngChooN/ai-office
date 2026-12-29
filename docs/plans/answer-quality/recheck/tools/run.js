// node run.js <claude|gpt> <outdir>
const fs=require('fs'),path=require('path')
const { chromium } = require('/Users/joonyoung/.npm/_npx/381cec31605a419a/node_modules/playwright-core')
const W='/tmp/aqr', Q=require(W+'/q.json')
const [ai,out]=process.argv.slice(2), provider=ai==='gpt'?'codex':'claude'
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
function files(){const acc=[];const walk=d=>{let l;try{l=fs.readdirSync(d,{withFileTypes:true})}catch{return};for(const e of l){const f=path.join(d,e.name);if(e.isDirectory())walk(f);else if(f.endsWith('.jsonl'))acc.push(f)}};walk(W+'/home/.claude/projects');walk(W+'/home/.codex/sessions');walk(W+'/data');return acc}
const list=[]
Q.forEach((q,i)=>list.push({id:'Q'+String(i+1).padStart(2,'0'),q,web:true,clear:true}))
list.push({id:'F1-long',q:Q[9],web:true,clear:true},{id:'F2-follow',q:'방금 짜 준 일정에서 셋째 날에 가기로 한 곳이 어디였지? 거기 비 오면 대신 어디 갈까?',web:true,clear:false})
;[['E1-guide','직원은 어떻게 추가해?'],['E2-cost','이번 달 비용 얼마 나왔어?'],['E3-approvals','결재 뭐 있어?'],['E4-hire',"개발 담당 직원 한 명 뽑아 줘. 이름은 김개발"],['E5-bug','이 버그 고쳐 줘. 저장 단추를 누르면 화면이 하얗게 돼']].forEach(([id,q])=>list.push({id,q,web:true,clear:true}))
list.push({id:'W4-weboff',q:Q[3],web:false,clear:true},{id:'W5-weboff',q:Q[4],web:false,clear:true})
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
