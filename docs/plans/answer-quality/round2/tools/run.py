# round2 조건 시험: 지시문만 / 설정만 바꿔 GPT·클로드 비서 답을 받는다 (앱 코드는 안 건드림)
import json,subprocess,time,os,sys,concurrent.futures as cf
O='/Users/joonyoung/ai-office/docs/plans/answer-quality'
sys.path.insert(0,O+'/answers/tools'); import gpt
APP='/Applications/AI Office.app/Contents/Resources'
CLAUDE=APP+'/app.asar.unpacked/node_modules/@anthropic-ai/claude-agent-sdk-darwin-arm64/claude'
CODEX=APP+'/codex/bin/codex-app-server'
ENV={'HOME':os.environ['HOME'],'USER':os.environ['USER'],'PATH':'/usr/bin:/bin:/usr/sbin:/sbin','LANG':'ko_KR.UTF-8','TMPDIR':os.environ.get('TMPDIR','/tmp')}
SRC=open('/Users/joonyoung/ai-office/app/src/main/secretary.ts').read().split('\n')
def src(prefix):
  x=[l for l in SRC if l.startswith(prefix)]; assert len(x)==1,(prefix,len(x)); return x[0]
def load(n): return json.load(open(f'{O}/requests/{n}.json'))['body']
def gdev():
  for i in load('gpt-secretary')['input']:
    if i.get('role')=='developer' and i.get('type')=='message':
      for c in i['content']:
        if c.get('text','').startswith('당신'): return c['text']
def current(old):
  # 기록해 둔 옛 지시문(12-25)에 e0eba0a0·0d33b9f7의 바뀐 줄을 지금 코드에서 그대로 옮긴다
  out=[]
  for l in old.split('\n'):
    if l.startswith('- "~해요"체로 짧게'): out+=[l,src('- "확인해 볼게요"'),src('- 예외: 사무실·앱과 무관한')]
    elif l.startswith('- 웹 검색:'): out+=[src('- 일반 질문:'),src('- 웹 검색:')]
    elif l.startswith('- 못 하는 요청'): out.append(src('- 못 하는 요청'))
    elif l.startswith('- 숫자(비용'): out.append(src('- 사무실 숫자('))
    else: out.append(l)
  s='\n'.join(out); assert '사무실 일만 도와드려요' not in s and '일반 질문:' in s; return s
NEW=json.load(open('/tmp/r2/new.json')); NEW2=json.load(open('/tmp/r2/new2.json')); NEW3=json.load(open('/tmp/r2/new3.json'))
def proposed(cur,N=None):
  s=cur
  for a,b in (N or NEW)['replace']:
    assert a in s,a[:30]; s=s.replace(a,b)
  return s
GC=current(gdev()); CC=current(load('claude-secretary')['system'][2]['text'])
C={ # 이름: (엔진, 모델, 생각 깊이, 답 길이, 지시문)
 'g0-now':('codex','gpt-6.1-terra','low','low',GC),
 'g1-newprompt':('codex','gpt-6.1-terra','low','low',proposed(GC)),
 'g2-verbmed':('codex','gpt-6.1-terra','low','medium',GC),
 'g3-effmed':('codex','gpt-6.1-terra','medium','low',GC),
 'g4-newprompt-verbmed':('codex','gpt-6.1-terra','low','medium',proposed(GC)),
 'g1b-newprompt2':('codex','gpt-6.1-terra','low','low',proposed(GC,NEW2)),
 'g4b-newprompt2-verbmed':('codex','gpt-6.1-terra','low','medium',proposed(GC,NEW2)),
 'c1b-newprompt2':('claude','sonnet','medium',None,proposed(CC,NEW2)),
 'g1c-newprompt3':('codex','gpt-6.1-terra','low','low',proposed(GC,NEW3)),
 'c1c-newprompt3':('claude','sonnet','medium',None,proposed(CC,NEW3)),
 'c0-now':('claude','sonnet','medium',None,CC),
 'c1-newprompt':('claude','sonnet','medium',None,proposed(CC)),
}
Q=json.load(open('/tmp/r2/q.json'))
def run(name,qid,rep):
  eng,model,eff,verb,text=C[name]; q=Q[qid]
  out=f'/tmp/r2/out/{qid}-{name}-{rep}.json'
  if os.path.exists(out): return
  texts=[];search=[];err=[];usage=None
  if eng=='codex':
    r=gpt.ask(CODEX,ENV,'/tmp/r2/empty',q,model,eff,verb,dev=text)
    texts,search,usage,err,sec_=r['texts'],r['search'],r['usage'],r['err'],r['seconds']
  else:
    cmd=[CLAUDE,'-p','--output-format','stream-json','--verbose','--model',model,'--effort',eff,'--setting-sources','','--strict-mcp-config','--no-session-persistence','--allowedTools','WebSearch,WebFetch','--system-prompt',text,'--tools','WebSearch,WebFetch']
    t=time.time(); p=subprocess.run(cmd,input=q,capture_output=True,text=True,env=ENV,cwd='/tmp/r2/empty',timeout=600); sec_=round(time.time()-t,1)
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
  ans='\n\n'.join(texts)
  rec=dict(qid=qid,condition=name,rep=rep,question=q,engine=eng,model=model,effort=eff,verbosity=verb,seconds=sec_,chars=len(ans),searches=search,usage=usage,errors=err,answer=ans)
  if ans: json.dump(rec,open(out,'w'),ensure_ascii=False,indent=1)
  print(name,qid,rep,sec_,len(ans),len(search),err[:1],flush=True)
if __name__=='__main__':
  names=sys.argv[1].split(','); qs=sys.argv[2].split(','); reps=int(sys.argv[3]); par=int(sys.argv[4])
  with cf.ThreadPoolExecutor(par) as ex:
    fs=[ex.submit(run,a,n,r) for r in range(1,reps+1) for n in qs for a in names]
    for f in fs:
      try: f.result()
      except Exception as e: print('ERR',repr(e)[:300],flush=True)
