# -*- coding: utf-8 -*-
# GPT 직원 한 대화(여러 턴)를 codex 앱 서버로 돌린다. 가짜 직원(12절 앱 시험의 이디자)·빈 폴더·읽기 전용. 대표 데이터는 읽지 않는다
import json,subprocess,threading,time,queue,os,re
ROOT='/Users/joonyoung/ai-office'; O=ROOT+'/docs/plans/answer-quality'; W=os.path.dirname(os.path.abspath(__file__))
CODEX=ROOT+'/app/vendor/codex/darwin-arm64/bin/codex-app-server'
ENV={'HOME':os.environ['HOME'],'USER':os.environ['USER'],'PATH':'/usr/bin:/bin:/usr/sbin:/sbin','LANG':'ko_KR.UTF-8','TMPDIR':os.environ.get('TMPDIR','/tmp')}
D=open(ROOT+'/app/src/shared/i18n/dict/staff.ts',encoding='utf-8').read()
def ko(k):
  a=D.index("'%s': {"%k); return re.search(r"ko: '((?:\\'|[^'])*)'",D[a:]).group(1)
def base():
  for i in json.load(open(O+'/requests/gpt-staff.json'))['body']['input']:
    if i.get('role')=='developer' and i.get('type')=='message':
      for c in i['content']:
        if c.get('text','').startswith('당신'): return c['text']
TAIL='(앱 언어: 한국어 — 진행 메모·보고·질문 모두 한국어로. 코드·명령어·경로·고유명사만 원문)'
SP='너는 메모앱의 디자인 담당이다. 화면 구성과 글자·색을 보고 사용자가 쓰기 쉬운지 판단해 제안한다.'
def dev(length):
  out=[]
  for l in base().split('\n'):
    if l.startswith('당신의 이름은'): out.append('당신의 이름은 "이디자"이고 직무는 "디자인"입니다.')
    elif l.startswith('당신은 "AI Office" 사무실의 직원'): out+=[l,'참여 프로젝트: 메모앱 랩 — 목표: 누구나 쉽게 쓰는 메모 앱을 만든다 · 일하는 곳: /tmp/memo.']
    elif l.startswith('(앱 언어'): pass
    else: out.append(l)
  return '\n'.join(out).rstrip()+'\n'+SP+'\n'+ko('staff.answerGuide')+' '+length+'\n\n'+TAIL
HEAD='[메모앱 랩 프로젝트] '
def talk(turns,devtext,model='gpt-6.3-astra',eff='low',verb='low',timeout=600,steer=None):
  """turns: 차례로 보낼 글. steer=(초, 글): 마지막 턴이 시작되고 그 초 뒤 turn/steer로 끼워 넣는다. 돌려주는 값: 턴마다 {texts, sec, events}"""
  cwd=W+'/empty'; os.makedirs(cwd,exist_ok=True)
  p=subprocess.Popen([CODEX,'-c','web_search="live"','-c',f'model_verbosity="{verb}"','-c','features.apps=false'],cwd=cwd,env=ENV,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True)
  Q=queue.Queue(); threading.Thread(target=lambda:[Q.put(l) for l in p.stdout],daemon=True).start()
  n=[0]; end=time.time()+timeout; cur={'texts':[],'events':[]}; t0=[0]; turn_id=[None]; lock=threading.Lock()
  def send(o):
    with lock: p.stdin.write(json.dumps(o,ensure_ascii=False)+'\n'); p.stdin.flush()
  def handle(d):
    m=d.get('method'); pr=d.get('params') or {}
    if m and 'id' in d: send({'id':d['id'],'result':{'decision':'accept'}}); return
    if m=='turn/started': turn_id[0]=(pr.get('turn') or {}).get('id')
    if m=='item/completed':
      it=pr.get('item') or {}; ty=it.get('type'); sec=round(time.time()-t0[0],1)
      if ty=='agentMessage': cur['texts'].append(it.get('text','')); cur['events'].append([sec,'말',it.get('text','')[:80]])
      elif ty in('commandExecution','userMessage'): cur['events'].append([sec,ty,json.dumps(it.get('command') or it.get('content'),ensure_ascii=False)[:80]])
    if m=='turn/completed': return 'end'
  def call(method,params,wait=True):
    n[0]+=1; i=n[0]; send({'id':i,'method':method,'params':params})
    while wait:
      d=json.loads(Q.get(timeout=max(1,end-time.time())))
      if d.get('id')==i and 'method' not in d:
        if d.get('error'): raise RuntimeError(method+' '+json.dumps(d['error'],ensure_ascii=False))
        return d.get('result')
      handle(d)
  res=[]
  try:
    call('initialize',{'clientInfo':{'name':'ai-office','title':'AI Office','version':'0'},'capabilities':{'experimentalApi':True}}); send({'method':'initialized'})
    tid=call('thread/start',{'cwd':cwd,'model':model,'approvalPolicy':'never','sandbox':'read-only','ephemeral':True,'developerInstructions':devtext})['thread']['id']
    for k,q in enumerate(turns):
      cur={'texts':[],'events':[]}; t0[0]=time.time(); turn_id[0]=None
      call('turn/start',{'threadId':tid,'model':model,'effort':eff,'input':[{'type':'text','text':q,'text_elements':[]}]})
      st=steer if k==len(turns)-1 else None; done=False
      while True:
        try: d=json.loads(Q.get(timeout=0.5))
        except queue.Empty:
          d=None
        if d is not None:
          if 'id' in d and 'method' not in d:
            cur['events'].append([round(time.time()-t0[0],1),'응답',json.dumps(d,ensure_ascii=False)[:200]]); continue
          if handle(d)=='end': break
        if st and not done and turn_id[0] and time.time()-t0[0]>st[0]:
          done=True; cur['events'].append([round(time.time()-t0[0],1),'끼워 넣음',st[1][:60]])
          call('turn/steer',{'threadId':tid,'expectedTurnId':turn_id[0],'input':[{'type':'text','text':st[1],'text_elements':[]}]},wait=False)
        if time.time()>end: raise TimeoutError()
      res.append({'q':q,'texts':cur['texts'],'sec':round(time.time()-t0[0],1),'events':cur['events']})
    return res
  finally: p.kill()
