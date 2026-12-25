# codex 앱 서버에 한 질문 (앱의 runCodexOneShot과 같은 호출)
import json,subprocess,threading,time,queue
def ask(binary,env,cwd,q,model,eff,verb,dev=None,blank=None,apps=False,timeout=600):
  args=[binary,'-c','web_search="live"','-c',f'model_verbosity="{verb}"']
  if not apps: args+=['-c','features.apps=false']
  if blank: args+=['-c','model_instructions_file='+json.dumps(blank)]
  p=subprocess.Popen(args,cwd=cwd,env=env,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True)
  Q=queue.Queue()
  threading.Thread(target=lambda:[Q.put(l) for l in p.stdout],daemon=True).start()
  n=[0]; texts=[]; search=[]; usage=None; err=[]; end=time.time()+timeout
  def send(o): p.stdin.write(json.dumps(o,ensure_ascii=False)+'\n'); p.stdin.flush()
  def next_():
    d=json.loads(Q.get(timeout=max(1,end-time.time()))); return d
  def handle(d):
    nonlocal usage
    m=d.get('method'); pr=d.get('params') or {}
    if m and 'id' in d: send({'id':d['id'],'error':{'code':-32601,'message':'no'}}); return
    if m=='item/completed':
      it=pr.get('item') or {}
      if it.get('type')=='agentMessage': texts.append(it.get('text',''))
      if it.get('type')=='webSearch': search.append(it.get('query') or json.dumps(it.get('action'),ensure_ascii=False)[:120])
    if m=='thread/tokenUsage/updated': usage=pr.get('tokenUsage',{}).get('total')
    if m=='turn/completed':
      t=pr.get('turn') or {}
      if t.get('error'): err.append(json.dumps(t['error'],ensure_ascii=False)[:300])
      return 'end'
  def call(method,params):
    n[0]+=1; i=n[0]; send({'id':i,'method':method,'params':params})
    while True:
      d=next_()
      if d.get('id')==i and 'method' not in d:
        if d.get('error'): raise RuntimeError(method+' '+json.dumps(d['error'],ensure_ascii=False))
        return d.get('result')
      handle(d)
  try:
    call('initialize',{'clientInfo':{'name':'ai-office','title':'AI Office','version':'0'},'capabilities':{'experimentalApi':True}})
    send({'method':'initialized'})
    ts={'cwd':cwd,'model':model,'approvalPolicy':'never','sandbox':'read-only','ephemeral':True}
    if dev: ts['developerInstructions']=dev
    r=call('thread/start',ts); tid=r['thread']['id']
    seen={'model':r.get('model'),'effortAtStart':r.get('reasoningEffort')}
    t0=time.time()
    call('turn/start',{'threadId':tid,'model':model,'effort':eff,'input':[{'type':'text','text':q,'text_elements':[]}]})
    while handle(next_())!='end': pass
    return dict(texts=texts,search=search,usage=usage,err=err,seconds=round(time.time()-t0,1),seen=seen)
  finally:
    p.kill()
