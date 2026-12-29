import json,subprocess,time,os,sys,concurrent.futures as cf
W='/tmp/aqqa'; R='/Users/joonyoung/ai-office/docs/plans/answer-quality/requests/'
Q=json.load(open(W+'/q.json'))
APP=W+'/AQ.app/Contents/Resources'
CLAUDE=APP+'/app.asar.unpacked/node_modules/@anthropic-ai/claude-agent-sdk-darwin-arm64/claude'
CODEX=APP+'/codex/bin/codex-app-server'
import gpt
ENV={'HOME':W+'/home','USER':os.environ['USER'],'PATH':'/usr/bin:/bin:/usr/sbin:/sbin','LANG':'ko_KR.UTF-8','TMPDIR':os.environ.get('TMPDIR','/tmp')}
def load(n): return json.load(open(R+n+'.json'))['body']
def dev(n): 
  for i in load(n)['input']:
    if i.get('role')=='developer' and i.get('type')=='message':
      for c in i['content']:
        if c.get('text','').startswith('당신'): return c['text']
  raise KeyError(n)
sec=load('claude-secretary')['system'][2]['text']; st=load('claude-staff')['system'][2]['text']; st=st[st.index('당신의 이름은'):]
gsec=dev('gpt-secretary'); gst=dev('gpt-staff')
REFUSE=' 그 밖에 이 사무실·업무와 무관한 질문에는 "그건 제가 알 수 없어요. 저는 이 사무실 일만 도와드려요."'
def norefuse(s): assert REFUSE in s; return s.replace(REFUSE,'')
def nolen(s):
  for a,b in [('"~해요"체로 짧게 답합니다.','"~해요"체로 답합니다.'),(' 목록은 3~5개까지.',''),(' 본문 10줄 안팎, 긴 로그는 요약. 존댓말, 짧은 문장.',' 존댓말.')]:
    s=s.replace(a,b)
  assert '10줄' not in s and '3~5개까지' not in s, 'len rule left'
  return s
# 이름: (엔진, 모델, 생각 깊이, 답 길이, 지시문 모드, 지시문)
C={
 'cs0-as-is':('claude','sonnet','medium',None,'replace',sec),
 'cs1-norefuse':('claude','sonnet','medium',None,'replace',norefuse(sec)),
 'cs2-norefuse-nolen':('claude','sonnet','medium',None,'replace',nolen(norefuse(sec))),
 'cs3-norefuse-opus':('claude','opus','medium',None,'replace',norefuse(sec)),
 'cs4-norefuse-high':('claude','sonnet','high',None,'replace',norefuse(sec)),
 'ct0-as-is':('claude','opus','medium',None,'append',st),
 'ct1-nolen':('claude','opus','medium',None,'append',nolen(st)),
 'ct2-noapp':('claude','opus','medium',None,'none',None),
 'gs0-as-is':('codex','gpt-6.1-terra','low','low','dev',gsec),
 'gs1-norefuse':('codex','gpt-6.1-terra','low','low','dev',norefuse(gsec)),
 'gs2-norefuse-nolen':('codex','gpt-6.1-terra','low','low','dev',nolen(norefuse(gsec))),
 'gs3-norefuse-verbmed':('codex','gpt-6.1-terra','low','medium','dev',norefuse(gsec)),
 'gs4-norefuse-effmed':('codex','gpt-6.1-terra','medium','low','dev',norefuse(gsec)),
 'gs5-norefuse-astra':('codex','gpt-6.3-astra','low','low','dev',norefuse(gsec)),
 'gt0-as-is':('codex','gpt-6.3-astra','low','low','dev',gst),
 'gt1-effmed':('codex','gpt-6.3-astra','medium','low','dev',gst),
 'gt2-verbmed':('codex','gpt-6.3-astra','low','medium','dev',gst),
 'gt3-nolen':('codex','gpt-6.3-astra','low','low','dev',nolen(gst)),
 'pure-claude':('claude','opus','medium',None,'empty',None),
 'pure-gpt':('codex','gpt-6.3-astra','medium','medium','empty',None),
}
def run(name,n):
  eng,model,eff,verb,mode,text=C[name]; q=Q[n-1]
  out=f'{W}/cond/Q{n:02d}-{name}.json'
  if os.path.exists(out): return
  if eng=='claude':
    cmd=[CLAUDE,'-p','--output-format','stream-json','--verbose','--model',model,'--effort',eff,'--setting-sources','','--strict-mcp-config','--no-session-persistence','--allowedTools','WebSearch,WebFetch']
    if mode=='replace': cmd+=['--system-prompt',text,'--tools','WebSearch,WebFetch']
    elif mode=='empty': cmd+=['--system-prompt','','--tools','WebSearch,WebFetch','--disable-slash-commands']
    elif mode=='append': cmd+=['--append-system-prompt',text]
    stdin=q
  texts=[];search=[];models=set();usage=None;err=[]
  if eng=='codex':
    r=gpt.ask(CODEX,ENV,W+'/empty',q,model,eff,verb,dev=text if mode=='dev' else None,blank=W+'/blank.md' if mode=='empty' else None)
    texts,search,usage,err,sec_=r['texts'],r['search'],r['usage'],r['err'],r['seconds']; models={r['seen']['model']}
  else:
    t=time.time()
    p=subprocess.run(cmd,input=stdin,capture_output=True,text=True,env=ENV,cwd=W+'/empty',timeout=600)
    sec_=round(time.time()-t,1)
    for l in p.stdout.splitlines():
      try:d=json.loads(l)
      except: continue
      if d.get('type')=='assistant':
        models.add(d['message'].get('model'))
        for c in d['message']['content']:
          if c['type']=='text': texts.append(c['text'])
          if c['type']=='tool_use' and c['name'].startswith('Web'): search.append(c['name']+' '+str(c['input'].get('query') or c['input'].get('url')))
      if d.get('type')=='result':
        usage=d.get('usage')
        if d.get('is_error'): err.append(str(d.get('result'))[:300])
  ans='\n\n'.join(texts)
  if not ans: err.append('빈 답')
  rec=dict(qid=f'Q{n}',condition=name,question=q,engine=eng,model=model,effort=eff,verbosity=verb,promptMode=mode,modelsSeen=sorted(filter(None,models)),seconds=sec_,chars=len(ans),searches=search,usage=usage,errors=err,answer=ans)
  if eng=='codex' and not ans: rec['errors']=err
  if ans: json.dump(rec,open(out,'w'),ensure_ascii=False,indent=1)
  print(name,n,sec_,len(ans),len(search),err[:1],flush=True)
if __name__=='__main__':
  names=sys.argv[1].split(','); qs=[int(x) for x in sys.argv[2].split(',')]
  with cf.ThreadPoolExecutor(int(sys.argv[3])) as ex:
    fs=[ex.submit(run,a,n) for n in qs for a in names]
    for f in fs: f.result()
