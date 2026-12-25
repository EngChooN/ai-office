// node run.js <route> <outdir> <qids...>   route = claude|gpt - secretary|staff
const fs=require('fs'),path=require('path')
const { chromium } = require('/Users/joonyoung/.npm/_npx/381cec31605a419a/node_modules/playwright-core')
const W='/tmp/aqqa', Q=require(W+'/q.json')
const [route,out,...ids]=process.argv.slice(2); const [ai,kind]=route.split('-'); const provider=ai==='gpt'?'codex':'claude'
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
function files(){const acc=[];const walk=d=>{let l;try{l=fs.readdirSync(d,{withFileTypes:true})}catch{return};for(const e of l){const f=path.join(d,e.name);if(e.isDirectory())walk(f);else if(f.endsWith('.jsonl'))acc.push(f)}};walk(W+'/home/.claude/projects');walk(W+'/home/.codex/sessions');return acc}
;(async()=>{const b=await chromium.connectOverCDP('http://127.0.0.1:9334');const p=b.contexts()[0].pages().find(p=>!p.url().includes('view=pet'))
const ev=(f,a)=>p.evaluate(f,a); fs.mkdirSync(out,{recursive:true})
for(const id of ids){const n=+id; const q=Q[n-1]; const before=new Set(files()); const rec={qid:'Q'+n,route,question:q,startedAt:new Date().toISOString(),approvals:[],followups:[]}
 const t0=Date.now()
 if(kind==='secretary'){
  await ev(async ai=>{await window.office.updateSettings({internalAi:ai});await window.office.secretaryClear()},provider)
  await sleep(800); const t=Date.now(); await ev(q=>{void window.office.secretaryAsk(q)},q)
  let sec,doneAt=0,sig=''
  while(Date.now()-t<600000){await sleep(500);sec=(await ev(async()=>(await window.office.snapshot()).secretary))
    const i=sec.messages.map(m=>m.role).lastIndexOf('me'); const ans=sec.messages.slice(i+1)
    const s=JSON.stringify(ans.map(m=>m.text.length))+sec.isBusy
    if(s!==sig){sig=s;doneAt=Date.now()}
    if(i>=0&&!sec.isBusy&&!sec.queued.length&&ans.length&&Date.now()-doneAt>5000)break}
  const i=sec.messages.map(m=>m.role).lastIndexOf('me'); const ans=sec.messages.slice(i+1)
  rec.seconds=+((doneAt-t)/1000).toFixed(1); rec.messages=ans.map(m=>({role:m.role,text:m.text,isError:!!m.isError,tokens:m.tokens,card:m.card}))
  rec.answer=ans.filter(m=>m.role==='secretary').map(m=>m.text).join('\n\n')
 } else {
  const sid=await ev(async([pr,nm])=>(await window.office.hire({name:nm,role:'팀장',avatar:0,provider:pr,model:'default',cwd:'',systemPrompt:'',approvalMode:'ask',teamId:null})).id,[provider,'직원'+ai+n])
  await sleep(1500); const t=Date.now(); await ev(([s,q])=>window.office.instruct(s,q),[sid,q])
  let idleSince=0,st,started=false,lastLog=Date.now()
  while(Date.now()-t<900000){await sleep(500);st=await ev(async s=>(await window.office.snapshot()).staff.find(x=>x.id===s),sid)
    for(const a of st.approvals){ const web=/^Web(Search|Fetch)$|web/i.test(a.toolName)
      rec.approvals.push({tool:a.toolName,summary:a.summary,atSec:+((Date.now()-t)/1000).toFixed(1),decision:a.questions?'answered':web?'allow':'deny',questions:a.questions})
      if(a.questions) await ev(([i,qs])=>window.office.answerQuestion(i,Object.fromEntries(qs.map(x=>[x.question,'그냥 일반적으로 알려 줘']))),[a.id,a.questions]).catch(e=>rec.approvals.push({err:String(e)}))
      else await ev(([i,ok])=>window.office.decide(i,ok),[a.id,web]).catch(e=>rec.approvals.push({err:String(e)}))
    }
    if(st.status==='idle'&&!st.approvals.length){if(!idleSince)idleSince=Date.now(); if(Date.now()-idleSince>6000)break} else idleSince=0}
  const r=await ev(s=>window.office.getRecord(s),sid)
  rec.seconds=+(((idleSince||Date.now())-t)/1000).toFixed(1); rec.finalStatus=st.status; rec.logs=r.logs.filter(l=>l.type!=='status').map(l=>({type:l.type,text:l.text,sec:+((l.ts-t)/1000).toFixed(1)}))
  rec.answer=r.logs.filter(l=>l.type==='reply').map(l=>l.text).join('\n\n'); rec.errors=r.logs.filter(l=>l.type==='error').map(l=>l.text)
  rec.sessionId=st.sessionId
  await ev(s=>window.office.fire(s),sid)
 }
 await sleep(1500); rec.transcripts=files().filter(f=>!before.has(f)).map(f=>f.replace(W+'/home/',''))
 rec.chars=rec.answer.length
 fs.writeFileSync(`${out}/Q${String(n).padStart(2,'0')}-${route}.json`,JSON.stringify(rec,null,1))
 console.log(route,'Q'+n,rec.seconds+'s',rec.chars+'자',rec.approvals.map(a=>a.tool+':'+a.decision).join(','),JSON.stringify(rec.answer.slice(0,70)))
}
process.exit(0)})()
