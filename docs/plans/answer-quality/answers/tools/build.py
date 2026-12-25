import json,glob,re,os,random,shutil,sys
sys.path.insert(0,'/tmp/aqqa'); from meta import meta
W='/tmp/aqqa'; O='/Users/joonyoung/ai-office/docs/plans/answer-quality/answers'
Q=json.load(open(W+'/q.json'))
REF='사무실 일만'
def ref(a): return REF in a or '그건 제가 알 수 없어요' in a
def dump(p,s): os.makedirs(os.path.dirname(p),exist_ok=True); open(p,'w').write(s)
def md(d,head): return f"# {d['qid']} · {head}\n\n질문: {d['question']}\n\n{d['_info']}\n\n---\n\n{d['answer']}\n"
rows={}
for src,sub in (('raw','app'),('raw-with-staff','reference-secretary-with-staff'),('cond',None)):
  for f in sorted(glob.glob(f'{W}/{src}/*.json')):
    d=json.load(open(f)); n=int(d['qid'][1:])
    kind=sub or ('pure' if d['condition'].startswith('pure') else 'conditions')
    name=d.get('route') or d['condition']
    if src=='raw' and name.endswith('staff'):
      fs=[os.path.relpath(x,W+'/home') for x in glob.glob(f"{W}/home/.claude/projects/*/{d['sessionId']}.jsonl")+glob.glob(f"{W}/home/.codex/sessions/*/*/*/*{d['sessionId']}.jsonl")]
      m=meta({'transcripts':fs}); web=0
      for x in fs:
        if x.startswith('.codex'): web+=sum(1 for l in open(W+'/home/'+x) if '"custom_tool_call"' in l and 'web__run' in l)
        else: web+=m['searches']
      d['meta']={'model':m.get('model'),'effort':m.get('effort'),'webCalls':web}
    d.pop('transcripts',None); d.pop('sessionId',None)
    for x in d.get('messages',[]): x.pop('card',None) if not x.get('card') else None
    d['chars']=len(d['answer'])
    if src!='cond':
      appr=d.get('approvals',[])
      d['_info']=f"걸린 시간 {d['seconds']}초 · {d['chars']}자"+(f" · 모델 {d['meta']['model']} / 깊이 {d['meta']['effort']} / 웹 호출 {d['meta']['webCalls']} · 결재 카드 {len(appr)}장" if 'meta' in d else '')
    else: d['_info']=f"걸린 시간 {d['seconds']}초 · {d['chars']}자 · 모델 {d['modelsSeen']} / 깊이 {d['effort']}"+(f" / 답 길이 {d['verbosity']}" if d['verbosity'] else '')+f" · 검색 {len(d['searches'])}"
    base=f'{O}/{kind}/Q{n:02d}-{name}'
    dump(base+'.md',md(d,name)); d2={k:v for k,v in d.items() if k!='_info'}
    dump(base+'.json',json.dumps(d2,ensure_ascii=False,indent=1))
    rows[(kind,name,n)]=d
# 가린 채점 묶음
MEMO=re.compile(r'(겠습니다|볼게요)\.?$')
rnd=random.Random(20261226); key=['| 질문 | 가린 이름 | 실제 출처 |','|---|---|---|']; log=[]
SRC=[('app','claude-secretary'),('app','gpt-secretary'),('app','claude-staff'),('app','gpt-staff'),('pure','pure-claude'),('pure','pure-gpt')]
for n in range(1,11):
  items=SRC[:]; rnd.shuffle(items); out=[f"# Q{n:02d}\n\n질문: {Q[n-1]}\n"]
  for L,(k,name) in zip('ABCDEF',items):
    a=rows[(k,name,n)]['answer']; did=[]
    ps=a.split('\n\n')
    while len(ps)>1 and len(ps[0])<200 and MEMO.search(ps[0].strip()): ps.pop(0); did.append('앞머리 진행 메모 삭제')
    a='\n\n'.join(ps)
    for old,new in (('확인한 것','참고한 것'),('확인 못 함','모르는 부분')):
      if old in a: a=a.replace(old,new); did.append(f'"{old}"→"{new}"')
    out.append(f"\n---\n\n## 답 {L}\n\n{a.strip()}\n")
    key.append(f'| Q{n:02d} | {L} | {name} |')
    if did: log.append(f'- Q{n:02d} {L}: '+', '.join(did))
  dump(f'{O}/blind/Q{n:02d}.md',''.join(out))
dump(f'{O}/blind-key/answer-key.md','# 정답표 (채점이 끝날 때까지 채점자에게 열지 않음)\n\n'+'\n'.join(key)+'\n\n## 가린 사본에서 고친 것 (원문은 그대로)\n\n'+'\n'.join(log)+'\n')
json.dump({f'{k}|{a}|{n}':{'chars':d['chars'],'sec':d['seconds'],'refuse':ref(d['answer']),'web':d.get('meta',{}).get('webCalls',len(d.get('searches',[]))),'appr':len(d.get('approvals',[]))} for (k,a,n),d in rows.items()},open(W+'/rows.json','w'))
from collections import defaultdict
g=defaultdict(list)
for (k,a,n),d in rows.items(): g[(k,a)].append(d)
for (k,a),l in sorted(g.items()):
  print(k,a,len(l),'평균',round(sum(x['chars'] for x in l)/len(l)),'자',round(sum(x['seconds'] for x in l)/len(l),1),'초 거절',sum(ref(x['answer']) for x in l),'웹',sum(x.get('meta',{}).get('webCalls',len(x.get('searches',[]))) for x in l),'결재',sum(len(x.get('approvals',[])) for x in l))
