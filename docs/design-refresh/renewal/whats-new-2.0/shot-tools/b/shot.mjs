// node shot.mjs <ko|en|ja|zh>
import {open,end,dismiss,boxes,L} from './lib.mjs'
import {execFileSync} from 'node:child_process'
const OUT='/tmp/wn-app/'
const S={
 ko:{mk:'마케터',fl:'항공권 3곳 비교표',v:['서울','제주','1월 10일 출발, 1월 13일 돌아옴'],nw:'새 예약',wt:'페이지 지켜보기'},
 en:{mk:'Marketer',fl:'Compare flights on 3 sites',v:['New York','Chicago','Leave Jan 10, return Jan 13'],nw:'New schedule',wt:'Watch a page'},
 ja:{mk:'マーケター',fl:'航空券を3サイトで比較',v:['東京','札幌','1月10日出発、1月13日帰り'],nw:'新しい予約',wt:'ページを見守る'},
 zh:{mk:'营销',fl:'3家机票比价表',v:['上海','北京','1月10日出发，1月13日返回'],nw:'新预约',wt:'关注页面变化'}}[L]
// 언어별 창 폭·자르는 자리 [창 폭, x, y, w, h, 여백]
const base={'5-phone':[420,0,289,420,230,'1320:720:30:15'],'6-phone':[700,0,111,700,382],'5-pc':[870,18,205.5,834,455],'6-pc':[870,37,109,796,434.2],'7-phone':[1170,556,298,590,322],'7-pc':[1330,536,257,792,432]}
const C={...base,...({ko:{},en:{'5-pc':[890,19,205.5,842,459.4],'5-phone':[508],'6-phone':[700,0,113,700,382],'7-phone':[1174,556,298,594,324]},ja:{'5-pc':[850,38,205.5,774,455,'2502:1365:90:0:color=BG'],'5-phone':[472]},zh:{'5-phone':[448]}}[L])}
const bgAt=f=>'0x'+execFileSync('ffmpeg',['-v','error','-i',f,'-vf','crop=1:1:1:700','-f','rawvideo','-pix_fmt','rgb24','-']).toString('hex')
const settle=async p=>{await p.evaluate(()=>document.activeElement?.blur());await p.mouse.move(2,2);await p.waitForTimeout(700)}
const clean=(p,bg)=>p.evaluate(bg=>{const d=document.querySelector('[role=dialog]');let n=d;while(n&&n!==document.body){for(const s of n.parentElement.children)if(s!==n&&!['STYLE','SCRIPT'].includes(s.tagName))s.style.setProperty('display','none','important');n=n.parentElement}
 const s=document.createElement('style');s.textContent=`html,body{background:${bg}!important}html::before,html::after,body::before,body::after{display:none!important}`;document.head.append(s)},bg)
const fit=async(p,n)=>{const [t,b]=await p.evaluate(()=>{const d=document.querySelector('[role=dialog]'),i=d.querySelector('input').getBoundingClientRect(),tab=d.querySelector('[role=tab]').getBoundingClientRect(),c=[...d.querySelectorAll('button')].map(e=>e.getBoundingClientRect()).filter(r=>r.height>120).map(r=>r.top).sort((a,b)=>a-b);return[tab.top-8,c[2]-3]})
 const w=C[n][0],y=Math.ceil(t),h=Math.min(Math.floor(b-y),Math.round(w*524/960)),H=Math.max(h,Math.round(w*524/960));C[n]=[w,0,y,w,h,`${w*3}:${H*3}:0:${Math.round((H-h)*1.5)}`];console.log('맞춤',C[n])}
// 미리보기 자료에 따라 양식이 위아래로 밀린 만큼 자르는 자리를 옮긴다
const shift=async(p,n)=>{const t=await p.locator('main textarea').first().evaluate(e=>e.getBoundingClientRect().top),c=[...C[n]];c[2]+=Math.round(t)-587;C[n]=c;console.log('옮김',c)}
const save=async(p,n)=>{if(C[n].length===1)await fit(p,n);const [,x,y,width,height,pad]=C[n],pc=n.endsWith('pc'),raw=`x/${n}.${L}.png`
 await p.screenshot({path:`x/${n}.${L}.full.png`});await p.screenshot({path:raw,clip:{x,y,width,height}})
 const ko=await p.evaluate(([x,y,w,h])=>{const o=[],t=document.createTreeWalker(document.body,4);const hit=b=>b.width&&b.right>x&&b.left<x+w&&b.bottom>y&&b.top<y+h
  while(t.nextNode()){const r=document.createRange();r.selectNode(t.currentNode);if(/[가-힣]/.test(t.currentNode.data)&&hit(r.getBoundingClientRect()))o.push(t.currentNode.data)}
  for(const e of document.querySelectorAll('input,textarea'))if(/[가-힣]/.test(e.value+e.placeholder)&&hit(e.getBoundingClientRect()))o.push(e.value||e.placeholder);return o},[x,y,width,height])
 execFileSync('ffmpeg',['-v','error','-y','-i',raw,'-vf',(pad?`pad=${pad.includes('BG')?pad.replace('BG',bgAt(raw)):pad+':color=white'},`:'')+`scale=${pc?'1320:720':'960:524'}:flags=lanczos`,`${OUT}${n}.${L}.png`])
 console.log('저장',n,L,L!=='ko'&&ko.length?'한글 남음 '+ko:'')}
const gal=async(n,bg)=>{const ph=n.endsWith('phone'),p=await open(ph?'after-phone':'after-pc',C[n][0],860,(ph?'&view=inbox&fresh=1':'&view=updates')+'&examples=all',3);await dismiss(p)
 if(n[0]==='5')await p.getByRole('tab',{name:S.mk,exact:true}).click();else{await p.locator('[role=dialog]').getByText(S.fl).first().click();await p.waitForTimeout(900);const i=p.locator('[role=dialog] input');for(let k=0;k<3;k++)await i.nth(k).fill(S.v[k])}
 await clean(p,ph?'#fff':'#F2F2F7');await settle(p);console.log(n,(await boxes(p,'[role=dialog],[role=dialog] label,[role=dialog] input,[role=dialog] button')).slice(0,18).join(' / '));await save(p,n)}
const sch=async n=>{const p=await open('after-pc',C[n][0],860,'&view=schedule'+(L==='ko'?'':'&demo='+L),3);await dismiss(p)
 await (L==='ko'?p.getByRole('button',{name:S.nw}):p.locator('main button')).first().click();await p.waitForTimeout(700);await p.getByRole('button',{name:S.wt}).first().click();await p.waitForTimeout(500)
 const s=p.locator('main select').first(),o=await s.locator('option').allTextContents();console.log('직원',o.join('|'));await s.selectOption({index:L==='ko'?o.indexOf('김기획'):2})
 await settle(p);console.log(n,(await boxes(p,'main textarea,main select,main input,main button')).join(' / '));await shift(p,n);await save(p,n)}
const only=process.argv[3]
for(const n of ['5-pc','5-phone','6-pc','6-phone','7-pc','7-phone'])if(!only||only===n)await(n[0]==='7'?sch(n):gal(n))
await end()
