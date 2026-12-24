# 항목·장면 정의 → 캡처 작업(jobs.json) 생성
import json, sys
sys.path.insert(0, '/tmp/glass1210')
from proposal import TOKENS, BLOCKS

OUT = '/Users/pc-2311001/flitto/poc/claude-office/docs/design-refresh/glass-audit-1210/mockups/shots'
# 평면 유지안도 대비 4.5를 지키도록 글자색만 보정 (지금 앱 미달 2곳)
FLATFIX = {
  'B3': ":root:not([data-skin='game']):not([data-mode='dark']) [data-page-scroll] [data-slot='button']:is([data-variant='secondary'],[data-variant='outline']):not(:disabled) { color: #0A4FA8 !important; }\n",
  'C2': ":root:not([data-skin='game'])[data-mode='dark'] nav.sidebar > button[aria-label^='찾기'] { color: #D6D9E1 !important; }\n",
}
OPT = {'F1'}  # 토스트는 추천이 '유지'라 그 항목에서만 켠다
ALL = TOKENS + ''.join(v for k, v in BLOCKS.items() if k not in OPT)
def minus(k): return TOKENS + ''.join(v for kk, v in BLOCKS.items() if kk != k and kk not in OPT)

TAB = "const T=(t)=>[...document.querySelectorAll('[role=tab]')].find(b=>b.textContent.trim().startsWith(t));"
NEWTASK = ("await S(400);const d=document.querySelector('[data-slot=dialog]');const i=d.querySelector('input');"
           "Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,'이번 주 매출 표로 정리');i.dispatchEvent(new Event('input',{bubbles:true}));"
           "const s=d.querySelector('select');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(s,s.options[1].value);s.dispatchEvent(new Event('change',{bubbles:true}));await S(300)")
SCROLLUP = "await S(600);document.querySelectorAll('.overflow-y-auto').forEach(e=>{if(e.scrollHeight>e.clientHeight+50)e.scrollTop=0});await S(900);document.querySelectorAll('button').forEach(b=>{if(/맨 아래로/.test(b.textContent+(b.getAttribute('aria-label')||'')))b.setAttribute('data-mk-float','')})"
NOTICE = ("const n=document.createElement('div');n.setAttribute('role','status');n.setAttribute('data-mk-notice','');"
          "n.className='bg-card text-foreground fixed inset-x-4 bottom-[calc(90px+env(safe-area-inset-bottom,0px)+var(--ime,0px))] z-[60] rounded-card px-4 py-3 text-base shadow-(--shadow-win)';"
          "n.textContent='PC와 다시 연결했어요';document.body.appendChild(n);await S(200)")
STAGE = "await S(6000);document.querySelectorAll('button').forEach(b=>{if(/사무실로 돌아가기|박수|MVP|한마디/.test(b.textContent))b.setAttribute('data-mk-stage','')});await S(200)"
CONFIRM_ON = "document.querySelectorAll('[data-slot=dialog]').forEach(d=>d.setAttribute('data-dlg-confirm',''))"

# 항목: id, 분류, 이름, 추천(glass|judge), 장면(pc/ph: q, js, foc, meas, jsAfter)
ITEMS = [
  dict(id='A1', cat='모달', name='확인 창 버튼(세로 알약) — 23곳', rec='judge',
       pc=dict(q='view=today&upgrade=1', foc='[data-slot=dialog]', meas='[data-dlg-actions] > button'),
       ph=dict(q='view=today&upgrade=1', foc='[data-slot=dialog]', meas='[data-dlg-actions] > button')),
  dict(id='A2', cat='모달', name='작은 확인 창 5곳 — 확인 창 모양을 못 받음(다시 요청 글쓰기·되돌리기·가르치기·저장 실패 2)', rec='glass',
       pc=dict(q='view=board', js="B('다시 요청')?.click();await S(800)", jsAfter=CONFIRM_ON, foc='[data-slot=dialog]', meas='[data-dlg-actions] > button'),
       ph=dict(q='view=board', js="B('다시 요청')?.click();await S(900)", jsAfter=CONFIRM_ON, foc='[data-slot=dialog]', meas='[data-dlg-actions] > button')),
  dict(id='A3', cat='모달', name='큰 작업 창 버튼 줄(새 업무·업무 카드·새 매뉴얼 등 11창)', rec='judge',
       pc=dict(q='view=today&newtask=1', js=NEWTASK, foc='[data-slot=dialog]', meas='[data-dlg-actions] > button'),
       ph=dict(q='view=today&newtask=1', js=NEWTASK, foc='[data-slot=dialog]', meas='[data-dlg-actions] > button')),
  dict(id='A4', cat='모달', name='폼 모달 버튼 줄(직원 추가·새 팀·단체방 만들기 등 19창)', rec='judge', blk='A3',
       pc=dict(q='view=org&hire=1', foc='[data-slot=dialog]', meas='[data-dlg-actions] > button'),
       ph=dict(q='view=org&hire=1', foc='[data-slot=dialog]', meas='[data-dlg-actions] > button')),
  dict(id='A5', cat='모달', name='모달 안 입력칸·글 상자(50곳)', rec='judge',
       pc=dict(q='view=today&newtask=1', foc='[data-slot=dialog]', meas='[data-slot=dialog] :is(input[data-slot=input],textarea)'),
       ph=dict(q='view=today&newtask=1', foc='[data-slot=dialog]', meas='[data-slot=dialog] :is(input[data-slot=input],textarea)')),
  dict(id='A7', cat='모달', name='폰 시트 판(더보기·도움말·상점 사기 등 7곳) — 거의 불투명', rec='judge',
       ph=dict(q='view=today&more=1', foc='.mo-dialog', meas='.mo-dialog button')),
  dict(id='B1', cat='버튼', name='떠 있는 줄 위 평면 버튼(폰 하단 고정 줄 19개·꾸미기 서랍 6개)', rec='glass',
       pc=dict(q='view=map&inside=1&decorate=1&decor=1', js="await S(1200);B('빈백')?.click();await S(1200)", foc='[role=toolbar].glass', meas='[role=toolbar].glass [data-slot=button]'),
       ph=dict(q='view=today', js="B('파일 수정')?.click();await S(900)", foc='.glass.glass-strong', meas='.glass.glass-strong [data-slot=button]')),
  dict(id='B2', cat='버튼', name="내용 위에 떠 있는 '맨 아래로' 버튼", rec='glass',
       pc=dict(q='view=chat&room=&wide=1', js=SCROLLUP, foc='[data-mk-float]', meas='[data-mk-float]'),
       ph=dict(q='view=chat&room=&wide=1', js=SCROLLUP, foc='[data-mk-float]', meas='[data-mk-float]')),
  dict(id='B2b', cat='버튼', name='데모데이 발표장 위 떠 있는 버튼(돌아가기·박수·MVP·한마디 6개)', rec='glass',
       pc=dict(q='stage=1', js=STAGE, foc='[data-mk-stage]', meas='[data-mk-stage]'),
       ph=dict(q='stage=1', js=STAGE, foc='[data-mk-stage]', meas='[data-mk-stage]')),
  dict(id='B3', cat='버튼', name='카드 위 보조 버튼(검토 완료·다시 요청·쓸 수 있게 하기·모두 받기 등 73개)', rec='judge',
       pc=dict(q='view=board', foc='article[data-task]', meas="[data-page-scroll] [data-slot=button]:is([data-variant=secondary],[data-variant=outline])"),
       ph=dict(q='view=board', foc='article[data-task]', meas="[data-page-scroll] [data-slot=button]:is([data-variant=secondary],[data-variant=outline])")),
  dict(id='B4', cat='버튼', name="PC 맨 위 오른쪽 '도움말'", rec='glass',
       pc=dict(q='view=today', foc=".app-top button[data-tour='help']", meas=".app-top button[data-tour='help']")),
  dict(id='C1', cat='입력', name='본문 위 검색칸(직원·조직·사무실·일정·결과물·지식)', rec='glass',
       pc=dict(q='view=map', foc="[data-slot=input][placeholder*='찾기']:not(.page-actions *)", meas="[data-slot=input][placeholder*='찾기']:not(.page-actions *)"),
       ph=dict(q='view=map', foc="[data-slot=input][placeholder*='찾기']:not(.page-actions *)", meas="[data-slot=input][placeholder*='찾기']:not(.page-actions *)")),
  dict(id='C2', cat='입력', name="왼쪽 메뉴판 '찾기·비서에게 묻기'", rec='judge',
       pc=dict(q='view=today', foc="nav.sidebar > button[aria-label^='찾기']", meas="nav.sidebar > button[aria-label^='찾기']")),
  dict(id='D1', cat='탭', name='빠른 대화 열린/닫힌 탭(Segmented가 아닌 직접 만든 탭)', rec='glass',
       pc=dict(q='view=chat&quick=1', js=TAB + "T('빠른 대화')?.click();await S(800)", foc="[role=tablist].bg-fill", meas="[role=tablist].bg-fill > button"),
       ph=dict(q='view=chat&quick=1', js=TAB + "T('빠른 대화')?.click();await S(800)", foc="[role=tablist].bg-fill", meas="[role=tablist].bg-fill > button")),
  dict(id='D2', cat='탭', name='칩(상점 거르기·매뉴얼 팀 고르기·일정 예시 등 18곳)', rec='glass',
       pc=dict(q='view=shop', js=TAB + "(T('가구')||B('가구'))?.click();await S(900)", foc='[data-slot=chip]', meas='[data-slot=chip]'),
       ph=dict(q='view=shop', js=TAB + "(T('가구')||B('가구'))?.click();await S(900);document.querySelector('[data-slot=chip]')?.scrollIntoView({block:'center'});await S(400)", foc='[data-slot=chip]', meas='[data-slot=chip]')),
  dict(id='D3', cat='탭', name="설정 맨 위 '지금 상태' 칩 줄", rec='judge',
       pc=dict(q='view=settings', foc="button[class*='rounded-full bg-(--surface)']", meas="button[class*='rounded-full bg-(--surface)']"),
       ph=dict(q='view=settings', foc="button[class*='rounded-full bg-(--surface)']", meas="button[class*='rounded-full bg-(--surface)']")),
  dict(id='F1', cat='알림', name='토스트(검은 알약)', rec='judge',
       pc=dict(q='view=today&toast=ok', js='await S(1500)', foc='[data-toast-host] .island', meas='[data-toast-host] .island'),
       ph=dict(q='view=today&toast=ok', js='await S(1500)', foc='[data-toast-host] .island', meas='[data-toast-host] .island')),
  dict(id='F2', cat='알림', name='폰 안내 한 줄(흰 판, 맨 아래 떠 있음)', rec='glass',
       ph=dict(q='view=today', js=NOTICE, foc='[data-mk-notice]', meas='[data-mk-notice]')),
]

PROBE = r"""(()=>{const sel=%s, foc=%s;const R=e=>{const r=e.getBoundingClientRect();return [r.left,r.top,r.width,r.height]};
const vis=e=>{const r=e.getBoundingClientRect();return r.width>2&&r.height>2&&r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth};
const meas=[...document.querySelectorAll(sel)].filter(vis).slice(0,8).map(e=>{const w=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);let n,tr=null;while(n=w.nextNode()){if(!n.textContent.trim())continue;const rg=document.createRange();rg.selectNodeContents(n);const b=rg.getBoundingClientRect();if(!b.width)continue;tr=tr?[Math.min(tr[0],b.left),Math.min(tr[1],b.top),Math.max(tr[2],b.right),Math.max(tr[3],b.bottom)]:[b.left,b.top,b.right,b.bottom]}
let col=getComputedStyle(e).color;if(e.tagName==='INPUT'||e.tagName==='TEXTAREA'){if(!e.value){col=getComputedStyle(e,'::placeholder').color}}
const lab=(e.value||e.textContent||e.placeholder||e.getAttribute('aria-label')||'').replace(/\s+/g,' ').trim().slice(0,24);return {dis:!!e.disabled,lab,col,rect:R(e),tr,ph:(e.tagName==='INPUT'||e.tagName==='TEXTAREA')&&!e.value?(e.placeholder||'').slice(0,24):null}});
const fe=[...document.querySelectorAll(foc)].filter(vis);let fr=null;fe.slice(0,6).forEach(e=>{const r=e.getBoundingClientRect();fr=fr?[Math.min(fr[0],r.left),Math.min(fr[1],r.top),Math.max(fr[2],r.right),Math.max(fr[3],r.bottom)]:[r.left,r.top,r.right,r.bottom]});
return {meas,foc:fr,vw:innerWidth,vh:innerHeight}})()"""

jobs, meta = [], []
for it in ITEMS:
    for plat in ('pc', 'ph'):
        sc = it.get(plat)
        if not sc: continue
        variants = ['before', 'after'] + (['flat'] if it['rec'] == 'judge' else [])
        for mode in ('light', 'dark'):
            for v in variants:
                css = '' if v == 'before' else ((ALL + (BLOCKS[it['id']] if it['id'] in OPT else '')) if v == 'after' else minus(it.get('blk', it['id'])) + FLATFIX.get(it['id'], ''))
                js = sc.get('js', '') + (';' + sc['jsAfter'] if v == 'after' and sc.get('jsAfter') else '')
                out = f"{OUT}/{it['id']}-{plat}-{mode}-{v}.png"
                jobs.append(dict(out=out, q=f"mode={mode}&{sc['q']}", w=1400 if plat == 'pc' else 390, h=900 if plat == 'pc' else 844,
                                 css=css, js=js, probe=PROBE % (json.dumps(sc['meas']), json.dumps(sc['foc']))))
json.dump(jobs, open('/tmp/glass1210/jobs.json', 'w'), ensure_ascii=False)
json.dump(ITEMS, open('/tmp/glass1210/items.json', 'w'), ensure_ascii=False)
print(len(jobs), 'jobs')
