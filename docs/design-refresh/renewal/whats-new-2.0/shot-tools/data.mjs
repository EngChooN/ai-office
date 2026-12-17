export const calm=()=>{const base=s=>({...s,meetings:[],settings:{...s.settings,isFullAccessNoticeSeen:true,isHintsOff:true}});const X=window.__X;const nm=s=>({...s,schedules:[],staff:X.names?s.staff.map((x,i)=>({...x,name:X.names[i],role:X.roles[i],activity:'',cwd:'/Users/me/work',ownCwd:'/Users/me/work'})):s.staff,teams:X.teams?s.teams.map((t,i)=>({...t,name:X.teams[i]})):s.teams,labs:X.names?s.labs.map(l=>({...l,name:X.room,goal:X.title})):s.labs});window.__base=s=>base(nm(s));window.__fix.snapshot=s=>window.__base(s)};
export const office=()=>{window.__fix.snapshot=s=>{s=window.__base(s);const act={working:window.__X.act??'문서 정리'};const X=window.__X,tl=[...X.lines,X.sub1,X.sub2];return{...s,tasks:X.names?s.tasks.map((t,i)=>({...t,title:tl[i%6],result:'',plan:t.plan&&{...t.plan,spec:'',subtasks:[]}})):s.tasks,staff:s.staff.map(x=>({...x,meetingId:null,activity:act[x.status]??''}))}}}
// 2. 단체방
export const room=()=>{const X=window.__X,N=i=>X.names?.[i]??['정리드','','','','김기획','이디자'][i];
 const now=Date.now(),M=60e3,H=3600e3,R='lab:lab1'
 const d=(h,m)=>{const x=new Date();x.setHours(h,m,0,0);return +x}
 const T=(id,title,status,who,at,up,x={})=>({id,title,detail:'',status,assigneeId:who,teamId:'t1',labId:'lab1',result:status==='done'?X.done:'',createdAt:at,updatedAt:up,...x})
 const a=X.ask
 const tasks=[T('w1',X.title,'doing','s1',d(10,2),d(11,20),{detail:a,room:R,fromChat:{room:R,chatId:201},plan:{spec:X.spec,subtasks:[],status:'approved',feedback:'',isAggregating:false,proposedAt:d(10,5),childIds:['w1a','w1b'],overview:{summary:X.sum,why:X.why}},requests:[{id:'w1:initial',kind:'initial',text:a,at:d(10,2),chatId:201,room:R,toStaffId:'s1',state:'doing'}],history:[{state:'working',at:d(10,12)}]}),
  T('w1a',X.sub1,'done','s5',d(10,12),d(11,20),{parentId:'w1'}),T('w1b',X.sub2,'doing','s6',d(11,20),d(11,21),{parentId:'w1'}),
  T('w2',X.old,'review','s1',d(9,10)-864e5,d(9,50)-864e5,{room:R,result:X.oldR})]
 const c=(id,ts,from,text,x={})=>({id,ts,from,text,room:R,...x})
 const start=c(203,d(10,12),'s1',(window.__short?X.startShort:X.start),{isReport:true,reportKind:'start',taskId:'w1',threadOnly:true})
 const step=c(204,d(11,20),'s1',X.step,{isReport:true,reportKind:'step',taskId:'w1a',threadOnly:true,reportStep:{index:1,total:2}})
 const chat=[c(201,d(10,2),'me',a,{linkedTask:{taskId:'w1',requestId:'w1:initial',kind:'initial'}}),start,step]
 const roomChat=[c(101,d(9,10)-864e5,'me','고객 문의를 모아 정리해 주세요.'),c(102,d(9,50)-864e5,'s1',X.oldR,{isReport:true,reportKind:'final',taskId:'w2'}),c(103,d(9,55)-864e5,'me','고마워요, 살펴볼게요.'),c(104,d(9,58)-864e5,'s1','네!'),chat[0],{...start,taskId:undefined,threadOnly:undefined}]
 window.__fix.snapshot=s=>{s=window.__base(s);return{...s,tasks,labs:s.labs.map(l=>({...l,name:X.room,goal:X.title,memberIds:['s1','s5','s6']})),staff:s.staff.map(x=>x.id==='s1'?{...x,status:'idle',activity:''}:x.id==='s6'?{...x,status:'working',activity:X.sub2}:x)}}
 const list=location.search.includes('plain')?roomChat:chat
 window.__fix.chatHistory$=()=>list;window.__fix.chatPage$=()=>({messages:list,hasMore:false,total:list.length})
 window.__fix.taskThread$=()=>({messages:chat,hasMore:false,task:{id:'w1',title:tasks[0].title,status:'doing',room:R,assigneeId:'s1',isReadOnly:false,reopensOnSend:false}})
 window.__fix.taskThreadUnread$=()=>({})
 window.__fix.previewChatTarget$=()=>({show:true,recipientId:'s1',recipientName:N(0),target:{kind:'task',taskId:'w1'},title:tasks[0].title,source:'recent',candidates:[{taskId:'w1',title:tasks[0].title,group:'active',status:'doing',isPicked:true}]})
}
// 3. 메모
export const memo=()=>{const X=window.__X,N=i=>X.names?.[i]??['정리드','','','','김기획'][i];
 const now=Date.now(),H=3600e3
 const L=(id,text,checked=false)=>({id,kind:'todo',indent:0,text,checked})
 const lines=X.lines.map((x,i)=>L('abcd'[i],x)).slice(0,window.__short?2:4)
 const note={id:'m1',title:X.memo,lines,version:1,createdAt:now-26*H,updatedAt:now-H,deletedAt:null}
 const link=(id,line,state,who,name)=>({link:{id,noteId:'m1',taskId:'t'+id,lineIds:[line.id],bundle:false,sentText:line.text,baseLines:[{id:line.id,text:line.text}],sentAt:now-2*H,end:'none',quitAt:null,editSentAt:null},status:{state,released:null,taskGone:false},taskTitle:line.text,staffId:who,staffName:name,presentLineIds:[line.id],isTextGone:false,isEdited:false,canSendEdit:state!=='done'})
 const sum=(id,title,preview,h,open)=>({id,title,displayTitle:title,preview,version:1,createdAt:now-50*H,updatedAt:now-h*H,deletedAt:null,lineCount:4,counts:{open:open?1:0,byState:open?{working:1,done:1}:{}}})
 window.__fix.memoList$=()=>[sum('m1',X.memo,lines[0].text,1,true),sum('m2',...X.m2,20),sum('m3',...X.m3,44)]
 const links=[link('1',lines[0],'working','s5',N(4)),link('2',lines[1],'done','s1',N(0))]
 window.__fix.memoGet$=id=>({note:{...note,id,...(id==='m1'?{}:{lines:[lines[0]]})},links:id==='m1'?links:[],claim:null})
 window.__fix.memoClaim$=i=>({ok:true,claim:{noteId:i.noteId,deviceId:i.deviceId,deviceKind:i.deviceKind,seenAt:now,expiresAt:now+9e6},note})
 window.__fix.memoSave$=i=>({ok:true,note:{...note,title:i.title,lines:i.lines}})
}
// 4. 문서
export const doc=()=>{const X=window.__X;
 const title=X.doc,txt=X.docT,file=X.file
 const fx=x=>x.id==='k5'?{...x,title,result:txt,resultFiles:[{...x.resultFiles[0],name:file,path:'/Users/me/out/'+file,size:18*1024}]}:x
 window.__fix.snapshot=s=>{s=window.__base(s);return{...s,tasks:s.tasks.map(fx)}}
 window.__fix.galleryList=l=>l.map(e=>({...e,title,summary:txt,body:txt,staffId:'s5',staffName:X.names?.[4]??'김기획',docs:[{...e.docs[0],name:file,path:'/Users/me/out/'+file,size:18*1024}]}))
 window.__fix.artifactList$=()=>[]
 const m=window.__short,rows=m==='th'?X.rows.slice(0,3).map(r=>r.slice(0,3)):m==='ph'?X.rows.slice(0,4):X.rows
 window.__fix.docPreview$=()=>({ok:true,kind:'xlsx',truncated:false,html:`<div class="doc-preview doc-xlsx"><ul class="sheets"><li class="active">${X.sheet}</li></ul><table><tbody>${rows.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`})
}
