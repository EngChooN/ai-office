# 길이 줄이기 조건 시험: 일반 질문 지시문(secretary.ts 132~138번 줄)만 바꿔 비서 답을 받는다 (앱 코드는 안 건드림)
# 쓰기: python3 run.py <조건,조건> <질문,질문> <반복> <동시>
import json,subprocess,time,os,sys,concurrent.futures as cf
O='/Users/joonyoung/ai-office/docs/plans/answer-quality'; H=O+'/round2/length'
sys.path.insert(0,O+'/answers/tools'); import gpt
APP='/Applications/AI Office.app/Contents/Resources'
CLAUDE=APP+'/app.asar.unpacked/node_modules/@anthropic-ai/claude-agent-sdk-darwin-arm64/claude'
CODEX=APP+'/codex/bin/codex-app-server'
ENV={'HOME':os.environ['HOME'],'USER':os.environ['USER'],'PATH':'/usr/bin:/bin:/usr/sbin:/sbin','LANG':'ko_KR.UTF-8','TMPDIR':os.environ.get('TMPDIR','/tmp')}
R='/Users/joonyoung/ai-office'
NOW=open(R+'/app/src/main/secretary.ts').read().split('\n')
OLD=subprocess.run(['git','-C',R,'show','a07ea80a~1:app/src/main/secretary.ts'],capture_output=True,text=True,check=True).stdout.split('\n')
def one(S,prefix):
  x=[l for l in S if l.startswith(prefix)]; assert len(x)==1,(prefix,len(x)); return x[0]
def general(S):
  # '- 일반 질문:' 첫 줄과 그 아래 들여 쓴 하위 규칙 줄까지 (지금 코드에서는 132~138번 줄)
  i=[n for n,l in enumerate(S) if l.startswith('- 일반 질문:')]; assert len(i)==1; i=i[0]; j=i+1
  while S[j].startswith('  - '): j+=1
  return S[i:j]
def load(n): return json.load(open(f'{O}/requests/{n}.json'))['body']
def gdev():
  for i in load('gpt-secretary')['input']:
    if i.get('role')=='developer' and i.get('type')=='message':
      for c in i['content']:
        if c.get('text','').startswith('당신'): return c['text']
def build(rec,S,block):
  # 12-25에 기록한 지시문에, 그 뒤 바뀐 줄을 코드 S에서 옮기고 일반 질문 묶음은 block으로 넣는다
  out=[]
  for l in rec.split('\n'):
    if l.startswith('- "~해요"체로 짧게'): out+=[l,one(S,'- "확인해 볼게요"'),one(S,'- 예외: 사무실·앱과 무관한')]
    elif l.startswith('- 웹 검색:'): out+=block+[one(S,'- 웹 검색:')]
    elif l.startswith('- 못 하는 요청'): out.append(one(S,'- 못 하는 요청'))
    elif l.startswith('- 숫자(비용'): out.append(one(S,'- 사무실 숫자('))
    else: out.append(l)
  s='\n'.join(out); assert '사무실 일만 도와드려요' not in s and s.count('- 일반 질문:')==1; return s
GN=general(NOW); GO=general(OLD); assert len(GN)==9 and len(GO)==1,(len(GN),len(GO))
def newblock(v):
  b=open(f'{H}/tools/{v}.txt').read().rstrip('\n').split('\n'); assert all(l.startswith('  - ') for l in b)
  return [GN[0]]+b+[GN[-1]]   # 첫 줄과 여행 동선 줄은 지금 그대로
G=gdev(); CS=load('claude-secretary')['system'][2]['text']
def C(name):
  ai,v=name.split('-',1); rec=G if ai=='g' else CS
  text=build(rec,OLD,GO) if v=='old' else build(rec,NOW,GN) if v=='now' else build(rec,NOW,newblock(v))
  return ('codex','gpt-6.1-terra','low','low',text) if ai=='g' else ('claude','sonnet','medium',None,text)
Q=json.load(open(H+'/tools/q.json'))
H=os.environ.get('OUT',H)   # 답을 따로 모을 폴더 (그 안에 answers/ 필요)
def run(name,qid,rep):
  eng,model,eff,verb,text=C(name); q=Q[qid]
  out=f'{H}/answers/{qid}-{name}-{rep}.json'
  if os.path.exists(out): return
  texts=[];search=[];err=[];usage=None
  if eng=='codex':
    r=gpt.ask(CODEX,ENV,'/tmp/r4/empty',q,model,eff,verb,dev=text)
    texts,search,usage,err,sec_=r['texts'],r['search'],r['usage'],r['err'],r['seconds']
  else:
    cmd=[CLAUDE,'-p','--output-format','stream-json','--verbose','--model',model,'--effort',eff,'--setting-sources','','--strict-mcp-config','--no-session-persistence','--allowedTools','WebSearch,WebFetch','--system-prompt',text,'--tools','WebSearch,WebFetch']
    t=time.time(); p=subprocess.run(cmd,input=q,capture_output=True,text=True,env=ENV,cwd='/tmp/r4/empty',timeout=600); sec_=round(time.time()-t,1)
    for l in p.stdout.splitlines():
      try:d=json.loads(l)
      except: continue
      if d.get('type')=='assistant':
        for c in d['message']['content']:
          if c['type']=='text': texts.append(c['text'])
          if c['type']=='tool_use' and c['name'].startswith('Web'): search.append(c['name']+' '+str(c['input'].get('query') or c['input'].get('url')))
      if d.get('type')=='result':
        usage={'costUsd':d.get('total_cost_usd'),**(d.get('usage') or {})}
        if d.get('is_error'): err.append(str(d.get('result'))[:300])
  memo=texts[:-1]; ans=texts[-1] if texts else ''   # 검색 전에 나오는 예고 한 줄은 따로 적고 답 길이에서 뺀다
  rec=dict(qid=qid,condition=name,rep=rep,question=q,engine=eng,model=model,effort=eff,verbosity=verb,seconds=sec_,chars=len(ans),searches=search,memo=memo,usage=usage,errors=err,answer=ans)
  if ans: json.dump(rec,open(out,'w'),ensure_ascii=False,indent=1)
  print(name,qid,rep,sec_,len(ans),len(search),err[:1],flush=True)
if __name__=='__main__':
  if sys.argv[1]=='show': print(C(sys.argv[2])[4]); sys.exit()
  names=sys.argv[1].split(','); qs=sys.argv[2].split(','); reps=int(sys.argv[3]); par=int(sys.argv[4])
  with cf.ThreadPoolExecutor(par) as ex:
    fs=[ex.submit(run,a,n,r) for r in range(1,reps+1) for n in qs for a in names]
    for f in fs:
      try: f.result()
      except Exception as e: print('ERR',repr(e)[:300],flush=True)
