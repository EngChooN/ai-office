# 직원 대화 조건 시험: 실제 조건(직원 설정·방 머리말) 대 지시 없는 같은 AI. 실제 지침·질문(q.json)·답은 저장소 밖 폴더(~/ai-office-answer-quality-private/exp)에 두고 거기서 돌린다
import json,subprocess,time,os,sys,sqlite3,concurrent.futures as cf
O='/Users/joonyoung/ai-office/docs/plans/answer-quality'; W=os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0,O+'/answers/tools'); import gpt
APP='/Applications/AI Office.app/Contents/Resources'
CLAUDE=APP+'/app.asar.unpacked/node_modules/@anthropic-ai/claude-agent-sdk-darwin-arm64/claude'
CODEX=APP+'/codex/bin/codex-app-server'
ENV={'HOME':os.environ['HOME'],'USER':os.environ['USER'],'PATH':'/usr/bin:/bin:/usr/sbin:/sbin','LANG':'ko_KR.UTF-8','TMPDIR':os.environ.get('TMPDIR','/tmp')}
def load(n): return json.load(open(f'{O}/requests/{n}.json'))['body']
st=load('claude-staff')['system'][2]['text']; st=st[st.index('당신의 이름은'):]
def gdev():
  for i in load('gpt-staff')['input']:
    if i.get('role')=='developer' and i.get('type')=='message':
      for c in i['content']:
        if c.get('text','').startswith('당신'): return c['text']
gst=gdev()
db=sqlite3.connect(f'file:{W}/../office-copy.db?mode=ro',uri=True)
def staff(name): return db.execute('select name,role,system_prompt from staff where name=?',(name,)).fetchone()
LAB=[json.loads(r[0]) for r in db.execute('select data from lab')]
lab=[l for l in LAB if 'ai-office' in l.get('name','')][0]
AUTO='[완전 자율] 대표가 자리에 없고, 모든 도구 요청이 자동으로 승인됩니다(삭제·배포·push·외부 전송·위험 명령 포함). 묻지 말고 합리적인 기본값으로 끝까지 진행하세요(AskUserQuestion도, 답변 글 속 질문도 쓰지 마세요). 정한 가정은 결과 보고의 "가정" 칸에 적으세요. 막히면 다른 방법으로 우회하세요. 되돌릴 수 없는 일(삭제·강제 push·배포 등)은 일에 꼭 필요할 때만 하고, 실행했다면 무엇을 했는지 결과 보고에 남기세요. 기획안(propose_plan)은 자동으로 승인됩니다.'
SAVER='[토큰 절약] 파일은 grep으로 위치를 찾은 뒤 필요한 범위만 읽고, 큰 파일을 통째로 읽지 않는다. 화면 캡처는 눈으로 꼭 확인해야 할 때만 최소로 찍는다. 타입 검사·테스트·빌드는 작업 끝에 한 번 돌리고 반복하지 않는다. 맡은 범위 밖은 보지 않는다. 보고는 결과와 남은 문제 위주로 짧게 쓴다.'
TAIL='(앱 언어: 한국어 — 진행 메모·보고·질문 모두 한국어로. 코드·명령어·경로·고유명사만 원문)'
def real(base,name,fix=''):
  n,role,sp=staff(name); L=base.split('\n'); out=[]
  for l in L:
    if l.startswith('당신의 이름은'): out.append(f'당신의 이름은 "{n}"이고 직무는 "{role}"입니다.')
    elif l.startswith('당신은 "AI Office" 사무실의 직원'): out+= [l, f'참여 프로젝트: {lab["name"]} — 목표: {lab.get("goal","")} · 일하는 곳: /Users/joonyoung/ai-office.']
    elif l.startswith('사용자에게 묻거나 결정'): out.append(AUTO)
    elif l.startswith('(앱 언어'): pass
    else: out.append(l)
  s='\n'.join(out).rstrip()+'\n'+sp.strip()+'\n\n'+SAVER
  if fix: s+='\n'+fix
  return s+'\n\n'+TAIL
def minimal(name):
  n,role,sp=staff(name)
  lang=[l for l in st.split('\n') if l.startswith('앱 언어는')][0]
  return f'당신의 이름은 "{n}"이고 직무는 "{role}"입니다.\n{lang}\n당신은 "AI Office" 사무실의 직원입니다.\n{sp.strip()}'
FIX=open(W+'/fix.txt').read().strip()
HEAD=f'[{lab["name"]} 프로젝트] '
PLAN='\n\n[새 지시] 묻는 말·대화면 답만 하세요. 일을 해야 하는 말이면 크기와 상관없이(파일 하나라도) 직접 처리하거나 바로 맡기지 말고, 먼저 mcp__office__propose_plan으로 계획을 올린 뒤 승인되면 시작하세요 (대화 번호 23200).'
room=lambda q: HEAD+q+PLAN+'\n\n'+TAIL
bare=lambda q: q
C={ # 이름: (엔진, 모델, 생각 깊이, 답 길이, 지시문 모드, 지시문, 질문 감싸기)
 'pO':('claude','opus','medium',None,'empty',None,bare),      # 지시 없는 상위 모델(웹 대용)
 'pS':('claude','sonnet','high',None,'empty',None,bare),      # 지시 없는 같은 AI(리더와 같은 모델·깊이)
 'rL':('claude','sonnet','high',None,'append',real(st,'ai-office'),room),          # 실제 조건: 리더가 방에서 받음
 'rM':('claude','sonnet','high',None,'append',minimal('ai-office'),lambda q: HEAD+q), # 보고·계획 규칙 뺀 조건
 'rO':('claude','opus','high',None,'append',real(st,'ai-office'),room),            # 모델만 올림
 'rF':('claude','sonnet','high',None,'append',real(st,'ai-office',FIX),room),      # 바꿀 문장 추가
 'gP':('codex','gpt-6.3-astra','medium','medium','empty',None,bare),
 'gR':('codex','gpt-6.3-astra','low','low','dev',real(gst,'이디자'),lambda q: HEAD+'@이디자 '+q),
 'gF':('codex','gpt-6.3-astra','low','low','dev',real(gst,'이디자',FIX),lambda q: HEAD+'@이디자 '+q),
}
Q=json.load(open(W+'/q.json'))
def run(name,qid):
  eng,model,eff,verb,mode,text,wrap=C[name]; q=wrap(Q[qid])
  out=f'{W}/out/{qid}-{name}.json'
  if os.path.exists(out): return
  texts=[];search=[];tools=[];err=[];usage=None
  if eng=='codex':
    r=gpt.ask(CODEX,ENV,W+'/empty',q,model,eff,verb,dev=text if mode=='dev' else None,blank=W+'/blank.md' if mode=='empty' else None)
    texts,search,usage,err,sec_=r['texts'],r['search'],r['usage'],r['err'],r['seconds']
  else:
    cmd=[CLAUDE,'-p','--output-format','stream-json','--verbose','--model',model,'--effort',eff,'--setting-sources','','--strict-mcp-config','--no-session-persistence','--allowedTools','WebSearch,WebFetch']
    if mode=='empty': cmd+=['--system-prompt','','--tools','WebSearch,WebFetch','--disable-slash-commands']
    else: cmd+=['--append-system-prompt',text]
    t=time.time(); p=subprocess.run(cmd,input=q,capture_output=True,text=True,env=ENV,cwd=W+'/empty',timeout=900); sec_=round(time.time()-t,1)
    for l in p.stdout.splitlines():
      try:d=json.loads(l)
      except: continue
      if d.get('type')=='assistant':
        for c in d['message']['content']:
          if c['type']=='text': texts.append(c['text'])
          if c['type']=='tool_use':
            tools.append(c['name'])
            if c['name'].startswith('Web'): search.append(c['name']+' '+str(c['input'].get('query') or c['input'].get('url')))
      if d.get('type')=='result':
        usage={'costUsd':d.get('total_cost_usd'),**(d.get('usage') or {})}
        if d.get('is_error'): err.append(str(d.get('result'))[:300])
  ans='\n\n'.join(texts)
  rec=dict(qid=qid,condition=name,question=Q[qid],engine=eng,model=model,effort=eff,verbosity=verb,seconds=sec_,chars=len(ans),searches=search,tools=tools,usage=usage,errors=err,answer=ans,lastText=texts[-1] if texts else '')
  if ans: json.dump(rec,open(out,'w'),ensure_ascii=False,indent=1)
  print(name,qid,sec_,len(ans),len(search),tools[:6],err[:1],flush=True)
if __name__=='__main__':
  if sys.argv[1]=='show': print(C[sys.argv[2]][5]); print('-----'); print(C[sys.argv[2]][6]('질문')); sys.exit()
  names=sys.argv[1].split(','); qs=sys.argv[2].split(','); par=int(sys.argv[3])
  with cf.ThreadPoolExecutor(par) as ex:
    fs=[ex.submit(run,a,n) for n in qs for a in names]
    for f in fs:
      try: f.result()
      except Exception as e: print('ERR',repr(e)[:300],flush=True)
