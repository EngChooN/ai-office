// 지금 ↔ 안 비교 그림 조립 (HTML을 그려 PNG로 저장). 사용: node compose.mjs
import {chromium} from '/Users/joonyoung/gwanak-hiking/node_modules/playwright/index.mjs';
import fs from 'fs';
const W=440, H=Math.round(440*760/400); const k=W/400; // 400x760 좌표 → 표시 크기
const LINES=[[53,'①'],[566,'②'],[679,'③']];
const OPT={
 A:{name:'A안 · 대화대와 똑같이'.replace('대화대','대화방'),desc:'선 3개를 없애고, 대화가 맨 위~맨 아래까지 이어집니다. 머리줄·버튼·입력칸·탭바는 그 위에 떠 있고, 대화 글자는 위아래 끝에서 서서히 사라집니다.'},
 B:{name:'B안 · A안 + 탭바를 더 띄움',desc:'A안에 탭바 아래 여백을 늘리고 그림자를 더해, 탭바가 한눈에 더 떠 보입니다.'},
 C:{name:'C안 · 아래를 한 덩어리로',desc:'빠른 버튼·입력칸·탭바를 둥근 유리판 하나에 담아 창 맨 아래까지 붙입니다.'}};
const mark=(l,c)=>`<div class="mk" style="top:${l[0]*k-9}px;border-color:${c}"><span style="background:${c}">${l[1]}</span></div>`;
const nowAnn=LINES.map(l=>mark(l,'#ff453a')).join('');
const newAnn=(key,scene)=>{
  let h=LINES.map(l=>`<div class="mk ok" style="top:${l[0]*k-9}px"></div>`).join('');
  if(scene==='scroll'){
    h+=`<div class="zone" style="top:0;height:${90*k}px"><span>위: 글자가 서서히 사라짐</span></div>`;
    h+=`<div class="zone" style="top:${470*k}px;height:${96*k}px"><span>아래: 판 뒤로 사라짐</span></div>`;
  }
  if(key==='C') h+=`<div class="zone c" style="top:${555*k}px;height:${205*k}px"><span>한 덩어리 판(맨 아래까지)</span></div>`;
  if(key==='B') h+=`<div class="zone c" style="top:${690*k}px;height:${70*k}px"><span>탭바 더 떠 있음</span></div>`;
  return h;};
const panel=(label,img,ann,good,cap)=>`<div class="p"><div class="lab ${good?'g':''}">${label}</div><div class="shot"><img src="${img}" width="${W}" height="${H}">${ann}</div><div class="cap">${cap||''}</div></div>`;
const page=(key,mode)=>{const o=OPT[key],pre=mode==='dark'?'어두운':'밝은';
 return `<html><body class="${mode}"><style>
 body{margin:0;padding:28px 32px;font-family:-apple-system,'Apple SD Gothic Neo',sans-serif;background:${mode==='dark'?'#0c0d10':'#e9ebf0'};color:${mode==='dark'?'#f2f3f5':'#16181d'};width:${W*4+3*28+(28*2)+40}px}
 h1{font-size:30px;margin:0 0 6px}p{font-size:19px;margin:0 0 18px;opacity:.85;max-width:1700px;line-height:1.45}
 .row{display:flex;gap:28px;align-items:flex-start}.sep{width:40px}.p{position:relative}.lab{font-size:20px;font-weight:700;margin-bottom:8px;padding:6px 12px;border-radius:10px;background:#ff453a22;color:#ff6b61;display:inline-block}.lab.g{background:#30d15822;color:#2ecc71}
 .cap{font-size:17px;margin-top:8px;line-height:1.4;min-height:48px;opacity:.9}.grp{font-size:21px;font-weight:700;margin:6px 0 8px;opacity:.9}
 .shot{position:relative;width:${W}px;height:${H}px;box-shadow:0 0 0 1px #8884}.shot img{display:block}
 .mk{position:absolute;left:3px;right:3px;height:18px;border:3px dashed;border-radius:12px;box-sizing:border-box;pointer-events:none}
 .mk span{position:absolute;left:4px;top:-22px;color:#fff;font-size:15px;font-weight:700;padding:0 7px;border-radius:50%}
 .mk.ok{border:3px dashed #30d158}.mk.ok span{background:#30d158;color:#04210d}
 .zone{position:absolute;left:0;right:0;border:3px solid #ffd60a;border-radius:14px;box-sizing:border-box;pointer-events:none;background:#ffd60a14}.zone span{position:absolute;left:8px;bottom:6px;font-size:15px;font-weight:700;background:#ffd60a;color:#222;padding:2px 8px;border-radius:8px}.zone.c{border-color:#64d2ff;background:#64d2ff14}.zone.c span{background:#64d2ff}
 .note{position:absolute;left:50%;transform:translateX(-50%);font-size:16px;font-weight:700;background:#0a84ffee;color:#fff;padding:6px 12px;border-radius:12px;white-space:nowrap}
 </style>
 <h1>${pre} 화면 · 지금 ↔ ${o.name}</h1><p>${o.desc}<br>빨간 점선 = 지금 있는 가로 선(① 머리줄 아래 ② 빠른 버튼 위 ③ 탭바 위), 초록 점선 = 바뀐 뒤 그 선이 없어진 자리, 노랑·하늘색 = 바뀐 부분.</p>
 <div class="row">
 <div><div class="grp">① 처음 연 화면</div><div class="row">${panel('지금',`shots/now-${mode}-start.png`,nowAnn,0,'세 곳의 가로 선으로 칸이 나뉘어 보입니다.')}${panel(o.name.split(' · ')[0],`shots/${key}-${mode}-start.png`,newAnn(key,'start'),1,'선 3개가 없어지고 한 화면처럼 이어집니다.')}</div></div>
 <div class="sep"></div>
 <div><div class="grp">② 대화를 스크롤하는 중 (핵심 장면)</div><div class="row">${panel('지금',`shots/now-${mode}-scroll.png`,nowAnn,0,'세 곳의 가로 선으로 칸이 나뉘어 보입니다.')}${panel(o.name.split(' · ')[0],`shots/${key}-${mode}-scroll.png`,newAnn(key,'scroll'),1,'대화가 머리줄·입력줄 뒤로 지나가며 끝에서 사라집니다.')}</div></div>
 </div></body></html>`;};
const br=await chromium.launch(); const cwd=process.cwd();
const jobs=[['A','dark'],['B','dark'],['C','dark'],['A','light']];
for(const [key,mode] of jobs){
  const f=`${cwd}/_${key}-${mode}.html`; fs.writeFileSync(f,page(key,mode));
  const pg=await br.newPage({viewport:{width:2000,height:1000},deviceScaleFactor:1});
  await pg.goto('file://'+f); await pg.waitForTimeout(400);
  await pg.screenshot({path:`compare-${key}-${mode}.png`,fullPage:true});
  await pg.screenshot({path:`/tmp/cmp-${key}-${mode}.jpg`,fullPage:true,type:'jpeg',quality:82});
  fs.unlinkSync(f);}
await br.close();
