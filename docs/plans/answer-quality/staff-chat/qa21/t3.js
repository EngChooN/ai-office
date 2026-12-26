const fs=require('fs');const {connect}=require('./c.js');const ids=require('./ids-after.json');const room='lab:'+ids.lab.id
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
;(async()=>{const p=await connect()
const st=()=>p.evaluate(async([ids,room])=>{const o=window.office;const s=await o.snapshot();const chat=(await o.chatPage(room,{limit:100})).messages;const logs={};for(const k of ['lead','dev','gpt'])logs[k]=(await o.getRecord(ids[k])).logs
return{busy:s.staff.some(x=>x.status==='working'||x.status==='starting'||x.approvals.length),staff:s.staff.map(x=>({id:x.id,status:x.status})),chat,logs,tasks:s.tasks}},[ids,room])
const max=a=>a.reduce((m,x)=>Math.max(m,x.id),0)
for(const it of JSON.parse(fs.readFileSync(process.argv[2]))){
 const b=await st();let task
 if(it.thread){task=b.tasks.find(t=>new RegExp(it.thread).test(t.title));if(!task){console.log('NO TASK',it.thread);continue}}
 const send=(q,tk)=>p.evaluate(([q,room,tg])=>{void window.office.sendChat(q,[],room,'wait',undefined,tg)},[q,room,tk?{kind:'task',taskId:tk,inThread:true}:undefined])
 const t=Date.now();await send(it.q,task?.id);let during=it.during,cur,sig='',ch=t;const mid=[]
 while(Date.now()-t<500000){await sleep(1500);cur=await st()
  for(const x of cur.tasks){const k=x.id+':'+x.status;if(!b.tasks.some(y=>y.id===x.id&&y.status===x.status)&&!mid.some(m=>m.k===k))mid.push({k,title:x.title,status:x.status,sec:Math.round((Date.now()-t)/1000)})}
  if(during&&Date.now()-t>12000&&cur.staff.find(s=>s.id===ids[during.to]).status==='working'){const nt=cur.tasks.find(x=>!b.tasks.some(y=>y.id===x.id));await send(during.q,task?.id??nt?.id);during=null;ch=Date.now()}
  const g=JSON.stringify([max(cur.chat),Object.values(cur.logs).map(max),cur.busy]);if(g!==sig){sig=g;ch=Date.now()}
  if(!cur.busy&&Date.now()-ch>18000)break}
 const rec={id:it.id,q:it.q,old:task,duringMissed:!!during,mid,chat:cur.chat.filter(m=>m.id>max(b.chat)).sort((a,b)=>a.id-b.id),logs:Object.fromEntries(Object.entries(cur.logs).map(([k,l])=>[k,l.filter(x=>x.id>max(b.logs[k]))])),
  before:b.tasks,tasks:cur.tasks}
 fs.writeFileSync(`t3-${it.id}.json`,JSON.stringify(rec,null,1))
 console.log('=====',it.id,it.q,task?'[업무방: '+task.title+']':'',rec.duringMissed&&it.during?'DURING-MISSED':'')
 for(const x of cur.tasks){const o=b.tasks.find(y=>y.id===x.id);if(!o||o.status!==x.status||o.result!==x.result||o.title!==x.title)console.log('  카드',o?'변경':'새',x.title.slice(0,30),o?o.status+'→':'',x.status,'담당',Object.keys(ids).find(k=>ids[k]===x.assigneeId)||x.assigneeId,o&&o.result!==x.result?'[결과 바뀜]':'',x.plan?'plan '+x.plan.status:'')}
 console.log('  중간',mid.map(m=>m.sec+'s '+m.title.slice(0,12)+' '+m.status).join(' | '))
 for(const m of rec.chat)console.log('  [방]',Object.keys(ids).find(k=>ids[k]===m.from)||m.from,m.taskId?'task='+(cur.tasks.find(t=>t.id===m.taskId)?.title||'').slice(0,12):'',m.threadOnly?'(업무방만)':'',m.plan?'PLAN':'',m.text.replace(/\n/g,' ').slice(0,160))
 for(const k in rec.logs)for(const l of rec.logs[k])if(l.type==='tool'&&!/ToolSearch/.test(l.text))console.log('   도구',k,l.text.slice(0,90).replace(/\n/g,' '))
}
process.exit(0)})().catch(e=>{console.error(e);process.exit(1)})
