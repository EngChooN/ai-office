/* ── 아이콘 추가 ── */
Object.assign(IC,{
 x:'<path d="M6 6l12 12M18 6 6 18"/>',
 clip:'<path d="m21 11-8.5 8.5a5 5 0 0 1-7-7L14 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L15 7"/>',
 down:'<path d="m6 9 6 6 6-6"/>',
 appr:'<path d="M12 3 4 6v6c0 4.5 3.2 7.5 8 9 4.8-1.5 8-4.5 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
 hourglass:'<path d="M7 3h10M7 21h10"/><path d="M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9"/>'
});

/* ── 상태 ── */
const S_EMPTY={},S_TYPED={typed:true,plate:true},S_BUSY={typed:true,busy:true,appr:1,run:true},S_HOLD={hold:true,long:true,appr:0};
const who=st=>st.long?{n:'김기획 (프로젝트 총괄 매니저 겸 시장 조사 담당)',r:'기획'}:{n:'정리드',r:'개발'};
const stat=st=>st.hold?['hold','한도로 보류']:st.busy?['busy','일하는 중']:['idle','대기 중'];
const first=st=>who(st).n[0];

/* ── 대화 ── */
function msgs(st){
 const me=(x,t)=>`<div class="mrow me"><div class="mcol"><div class="bub me">${x}</div><span class="tm">${t}</span></div></div>`;
 const bot=(x,t)=>`<div class="mrow"><div class="mcol"><div class="bub">${x}</div>${t?`<span class="tm">${t}</span>`:''}</div></div>`;
 const card=(t,d,c)=>`<div class="mrow"><div class="rc"><b>${t}</b><span>${d}</span><div class="chips">${c.map(x=>`<i class="chip">${x}</i>`).join('')}</div></div></div>`;
 let h='<div class="list"><div class="dsep"><span>어제</span></div>';
 h+=me('로그인 화면 문구를 쉬운 말로 고쳐 주세요.','오후 4:12');
 h+=bot('네, 문구 7곳을 찾았어요. 어려운 말부터 바꿔 볼게요.','오후 4:13');
 h+=card('문구 수정 결과','7곳 바꿈 · 글자 넘침 없음',['결과 보기','바뀐 파일 2개']);
 h+='<div class="dsep"><span>오늘</span></div>';
 h+=me('직원 패널 입력칸도 채팅방처럼 한 알약으로 바꿔 주세요.','오전 10:02');
 h+=bot('네, 입력칸부터 볼게요. 지금 모양을 확인하고 바꿀 곳을 정리해서 알려 드릴게요.','오전 10:03');
 h+=card('입력칸 정리 결과','바꿀 파일 3개 · 새로 만들 것 없음 · 기존 첨부·검토 판은 그대로',['결과 보기','파일 3개']);
 h+=me('좋아요. 상단도 같이 보여 주세요.','오전 10:20');
 h+=bot('알겠습니다. 탭과 결재 띠를 어디에 둘지가 핵심이라 안을 나눠서 시안을 만들어 볼게요.','오전 10:21');
 if(st.busy)h+=bot('지금 파일을 열어 보는 중이에요. 곧 알려 드릴게요.','')+`<div class="mrow"><div class="mcol"><div class="bub wr"><i></i><i></i><i></i></div></div></div>`;
 return h+'</div>';
}

/* ── 이름·머리 ── */
const namePill=(st,style='')=>{const w=who(st),[k,s]=stat(st);return sq('pill','plate',style+';display:flex;min-width:0',`<span class="tp hp"><span class="sav">${first(st)}</span><span class="tt"><b>${w.n}</b><span><span class="rl">${w.r} ·</span><i class="sd ${k}"></i><span class="stx">${s}</span></span></span></span>`,'');};
const headRow=(sz,st)=>`<div class="hrow">`+(sz==='ph'?circ('glass',46,'chev',22):'')+`<div style="flex:1;min-width:0;display:flex">${namePill(st,'flex:1')}</div>`+circ('glass',46,'plus',20)+circ('glass',46,'more',20)+(sz==='ph'?'':circ('glass',46,'x',20))+`</div>`;
function headNow(sz,st){
 const w=who(st),[k,s]=stat(st),b=n=>circ('glass',40,n,20,L0);
 return `<div class="hd-now">${sz==='ph'?circ('glass',40,'chev',22,L0):''}<span class="sav big">${first(st)}</span><div class="tt0"><b>${w.n}</b><span><span class="rl">${w.r} ·</span><i class="sd ${k}"></i><span class="stx">${s}</span></span></div><div class="acts">${b('plus')}${b('more')}${sz==='ph'?'':b('x')}</div></div>`;
}

/* ── 띠 ── */
function bandItems(st){
 const a=[];
 if(st.appr)a.push(['ap','appr','결재 '+st.appr+'건이 기다려요','보기']);
 if(st.hold)a.push(['wait','hourglass','입력칸 구현 · 오후 3:00 시작','바로 시작']);
 if(st.run)a.push(['run','','시안 만드는 중 · 3/5단계 · 2분','멈추기']);
 return a;
}
const bIc=i=>i?ic(i,17):'<i class="pulse"></i>';
const bandsFlat=st=>bandItems(st).map(([c,i,t,b])=>`<div class="band ${c}">${bIc(i)}<span class="grow">${t}</span><span class="bt">${b}</span></div>`).join('');
const bandsPlate=st=>bandItems(st).map(([c,i,t,b])=>sq('panel','plate','display:block',`<div class="band-in ${c}">${bIc(i)}<span class="grow">${t}</span><span class="bt">${b}</span></div>`,'data-r="20"')).join('');
const bandsRows=st=>bandItems(st).map(([c,i,t,b])=>`<div class="band-in ${c} rw">${bIc(i)}<span class="grow">${t}</span><span class="bt">${b}</span></div>`).join('');

/* ── 탭 ── */
const TABS=st=>[['업무',1],['결재'+(st.appr?`<i class="cnt">${st.appr}</i>`:''),0],['정보',0]];
const tabsFlat=st=>`<div class="tabs-flat">${TABS(st).map(([t,on])=>`<span class="${on?'on':''}">${t}</span>`).join('')}</div>`;
const tabPill=st=>sq('pill','glass','display:block',`<div class="tabpill">${TABS(st).map(([t,on])=>on?sq('pill','on','flex:1;height:40px;display:flex',`<span class="ft on" style="flex:1">${t}</span>`,''):`<span class="ft">${t}</span>`).join('')}</div>`,'');
const tabSeg=st=>`<div class="tabseg">${TABS(st).map(([t,on])=>`<span class="${on?'on':''}">${t}</span>`).join('')}</div>`;

/* ── 입력 ── */
const PH='정리드에게 메시지 보내기',TYPED='이어서 해 주세요';
function plates(st,lv0){
 if(!st.plate)return '';
 return sq('panel','plate','display:block',`<div class="ap-in">${ic('clip',16)}<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">입력칸-시안-v2.png 첨부됨</span><span class="x">${ic('x',15)}</span></div>`,'data-r="20" '+(lv0?L0:''));
}
function inputNew(sz,st){
 const ph=sz==='ph',H=ph?54:50,C=ph?40:38,I=ph?20:19,pad=(H-C)/2;
 const txt=st.typed?`<span class="itxt">${TYPED}</span>`:`<span class="itxt ph">${PH}</span>`;
 const mode=st.busy?sq('pill','faint','height:30px;display:flex;align-items:center',`<span class="mode pillm">끝나면 보내기 ${ic('down',13)}</span>`,''):'';
 const send=st.typed?circ('send',C,'send',I-1):circ('faint',C,'send',I-1,'','var(--text-3)');
 return sq('pill','glass',`display:flex;align-items:center;gap:8px;min-height:${H}px;padding:0 ${pad}px`,circ('on',C,'plus',I,'','var(--primary)')+txt+mode+send,'');
}
function inputOld(sz,st){
 const S=sz==='ph'?48:44;
 const txt=st.typed?`<span class="itxt">${TYPED}</span>`:`<span class="itxt ph">${PH}</span>`;
 const mode=st.busy?`<span class="mode old">끝나면 보내기 ${ic('down',13)}</span>`:'';
 return `<div style="display:flex;align-items:flex-end;gap:8px">${circ('glass',S,'plus',20,L0,'var(--primary)')}${sq('pill','glass',`flex:1;min-height:${S}px;display:flex;align-items:center;gap:8px;padding:0 10px 0 16px`,txt+mode,L0)}${st.typed?circ('send',S,'send',20,L0):circ('glass',S,'send',20,L0,'var(--text-3)')}</div>`;
}

/* ── 화면 4종 ── */
const FADEB='<div class="fade-b"></div>';
const bodyNow=(sz,st)=>`<div class="col">${headNow(sz,st)}${bandsFlat(st)}${tabsFlat(st)}<div class="scr bd">${msgs(st)}</div></div>${FADEB}<div class="foot">${plates(st,1)}${inputOld(sz,st)}</div>`;
const body1=(sz,st)=>`<div class="col"><div class="hd1">${headRow(sz,st)}</div>${bandsFlat(st)}${tabsFlat(st)}<div class="scr bd">${msgs(st)}</div></div>${FADEB}<div class="foot">${plates(st)}${inputNew(sz,st)}</div>`;
const body2=(sz,st)=>`<div class="scr over">${msgs(st)}</div><div class="fade-t"></div>${FADEB}<div class="fl-top">${headRow(sz,st)}${tabPill(st)}${bandsPlate(st)}</div><div class="foot">${plates(st)}${inputNew(sz,st)}</div>`;
function body3(sz,st){
 const w=who(st),[k,s]=stat(st),mc=n=>`<span class="mc">${ic(n,19)}</span>`;
 const plate=sq('panel','plate','display:block',`<div class="p3"><div class="p3-top">${sz==='ph'?`<span class="mc bk">${ic('chev',22)}</span>`:''}<span class="sav">${first(st)}</span><div class="tt0"><b>${w.n}</b><span><span class="rl">${w.r} ·</span><i class="sd ${k}"></i><span class="stx">${s}</span></span></div><div class="acts">${mc('plus')}${mc('more')}${sz==='ph'?'':mc('x')}</div></div>${tabSeg(st)}${bandsRows(st)}</div>`,'data-r="30"');
 return `<div class="scr over">${msgs(st)}</div><div class="fade-t"></div>${FADEB}<div class="fl-top">${plate}</div><div class="foot">${plates(st)}${inputNew(sz,st)}</div>`;
}
const BODY={now:bodyNow,1:body1,2:body2,3:body3};
const SB=`<span>09:24</span><span class="sbi"><i style="width:17px;height:11px;border-radius:2px;clip-path:polygon(0 100%,100% 0,100% 100%)"></i><i style="width:15px;height:11px;border-radius:50% 50% 2px 2px"></i><i style="width:25px;height:12px;border-radius:4px"></i></span>`;
function scene(sz,theme,top,st,key){
 const inner=BODY[top](sz,st);
 const at=`data-scene data-top="${top}" data-sz="${sz}" data-key="${key}"`;
 return sz==='ph'?`<div class="phone t-${theme} sz-ph" ${at}><div class="sb">${SB}</div>${inner}<div class="hi"></div></div>`:`<div class="sp t-${theme} sz-pc" ${at}>${inner}</div>`;
}
const STATES=[['empty','빈 칸',S_EMPTY,'입력칸 비어 있음 · 대기 중'],['typed','글 쓰는 중',S_TYPED,'첨부 판 + 보내기 켜짐'],['busy','일하는 중 + 결재 띠',S_BUSY,'결재·진행 띠 · 끝나면 보내기']];
const row3=(sz,theme,top)=>`<div class="row3">${STATES.map(([k,t,st,d])=>`<div class="scene"><div class="lab">${t}<small>${d}</small></div>${scene(sz,theme,top,st,k)}</div>`).join('')}</div>`;
const rowHold=(theme,top)=>`<div class="row3">${['ph','pc'].map(sz=>`<div class="scene"><div class="lab">보류 띠 + 긴 이름<small>${sz==='ph'?'폰':'PC'} · 이름 말줄임 확인</small></div>${scene(sz,theme,top,S_HOLD,'hold')}</div>`).join('')}</div>`;
const SEC=[
 ['now','0','지금 모양 (기준)','머리 띠 위에 버튼만 유리. 결재·진행 띠, 탭이 머리 밑에 쌓이고, 입력줄은 ＋ · 입력칸 · 보내기가 세 덩어리입니다.'],
 ['1','1','1안 · 머리만 떠 있고 탭·띠는 고정','머리 줄만 막대 없이 뜨는 알약·동그라미로 바꿉니다. 결재·보류·진행 띠와 탭은 지금처럼 그 밑에 고정(대화는 탭 밑에서 시작). 바뀌는 것이 가장 적습니다.'],
 ['2','2','2안 · 이름·탭·띠가 모두 떠 있고 대화가 밑으로 지나감','머리 알약 밑에 탭 알약도 떠 있고, 결재·진행·보류 띠는 떠 있는 판입니다. 대화가 맨 위까지 올라와 모두 밑으로 흐려지며 지나갑니다(채팅방 상단 A안과 같은 느낌).'],
 ['3','3','3안 · 이름 판 하나에 탭·띠를 담기 (제안)','‹ · 이름 · ＋ ⋯ ✕를 큰 판 하나에 담고, 그 안에 탭(작은 선택 알약)과 결재·진행·보류 줄을 같이 둡니다. 띠가 없으면 판이 줄어 한 덩어리로 가장 단출합니다.']
];
let html='';
for(const [top,no,t,lead] of SEC){
 html+=`<section class="sec" id="s${top}"><h2><span class="no">${no}</span>${t}</h2><p class="lead">${lead}</p>`;
 for(const th of ['light','dark']){
  html+=`<div class="theme-block t-${th}"><div class="cap">${t.split(' · ')[0]} · ${th==='light'?'밝음':'어둠'}</div><div class="sub">폰 390 전체 화면</div>${row3('ph',th,top)}<div class="sub">PC 옆 칸 420폭</div>${row3('pc',th,top)}`;
  if(th==='light')html+=`<div class="sub">추가 확인 — 보류 띠 · 긴 직원 이름(말줄임)</div>${rowHold(th,top)}`;
  html+='</div>';
 }
 html+='</section>';
}
document.getElementById('secs').innerHTML=html;

/* ── 떠 있는 위쪽 높이 맞추기 + 대화 아래로 ── */
document.querySelectorAll('[data-scene]').forEach(el=>{
 const f=el.querySelector('.fl-top');
 if(f){const set=()=>el.style.setProperty('--th',(f.offsetTop+f.offsetHeight+14)+'px');set();new ResizeObserver(set).observe(f)}
});
const toEnd=()=>document.querySelectorAll('.scr').forEach(s=>{s.scrollTop=s.scrollHeight});
toEnd();

/* ── 모양 그리기 ── */
const ro=new ResizeObserver(es=>es.forEach(e=>render(e.target)));
document.querySelectorAll('.sq').forEach(el=>{render(el);ro.observe(el)});
document.fonts&&document.fonts.ready.then(toEnd);

/* ── 대화가 보이는 높이 (폰 밝음) ── */
function vis(top,key){
 const el=document.querySelector(`.phone.t-light[data-top="${top}"][data-key="${key}"]`);if(!el)return '-';
 const r=el.getBoundingClientRect(),foot=el.querySelector('.foot').offsetHeight;
 const over=el.querySelector('.scr.over');
 const topH=over?parseFloat(getComputedStyle(el).getPropertyValue('--th')):(el.querySelector('.scr').getBoundingClientRect().top-r.top);
 return Math.round(r.height-topH-foot-16)+'px';
}
document.querySelectorAll('[data-vis]').forEach(td=>{const [t,k]=td.dataset.vis.split(':');td.textContent=vis(t,k)});
