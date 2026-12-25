import json,random,statistics as st
W='/tmp/aqsc'
T={'Q1':'lead','Q2':'lead','Q3':'gpt','Q4':'gpt','Q5':'lead','Q6':'lead','Q7':'gpt','Q8':'gpt','R1c':'lead','R1g':'gpt','R2c':'lead','R2g':'gpt','R3c2':'lead','R3g2':'gpt'}
prev={'Q2':['Q1'],'Q4':['Q3'],'Q6':['Q5'],'Q8':['Q7'],'R2c':['P'],'R2g':['P'],'R1c':['R5c'],'R1g':['R5g'],'R3c2':['R5c','R5g'],'R3g2':['R5g']}
def load(v,i): return json.load(open(f'{W}/out-{v}/{i}.json'))
def answer(v,i):
  if i in('R1c','R1g'):
    d=load(v,'R5c' if i=='R1c' else 'R5g'); k='lead' if i=='R1c' else 'gpt'
    logs=d['logs'][k]; at=[l for l in logs if l['type']=='instruction' and '[분류 대기]' in l['text']][0]['sec']
    rs=[l for l in logs if l['type']=='reply' and l['sec']>at]
    rs=[rs[0]] if k=='lead' else rs[-2:]
    return d['during']['q'] if d.get('during') else ('지금 메모는 어디에 저장돼?' if k=='lead' else '@이디자 단추 색은 뭐가 좋을 것 같아?'), rs, d['duringSec']
  d=load(v,i); rs=[l for l in d['logs'][T[i]] if l['type']=='reply']
  return d['q'],rs,0
def context(v,i):
  out=[]
  for p in prev.get(i,[]):
    d=load(v,p); k={'Q1':'lead','Q3':'gpt','Q5':'lead','Q7':'gpt','P':'dev','R5c':'lead','R5g':'gpt'}[p]
    rs=[l for l in d['logs'][k] if l['type']=='reply']
    if p=='R5c' or p=='R5g':
      rs=rs[-1:] if (p=='R5c' or i!='R1g') else rs[:1]
      if i in('R1c','R1g'): rs=[l for l in d['logs'][k] if l['type']=='reply'][:1]
      if p=='R5g' and i.startswith('R3'): rs=[l for l in d['logs'][k] if l['type']=='reply' and 'README' in l['text']][1:2]
    who={'lead':'리더','gpt':'디자인 직원','dev':'개발 직원'}[k]
    out.append(f"대표: {d['q']}\n{who}: "+'\n'.join(l['text'] for l in rs)[:1800])
  return '\n\n'.join(out)
random.seed(1226); key={}; md=[]; times={}
for i in T:
  order=['before','after']; random.shuffle(order); key[i]=dict(zip('AB',order)); md.append(f'# 문항 {i}')
  for s,v in zip('AB',order):
    q,rs,off=answer(v,i)
    txt='\n\n'.join(l['text'] for l in rs); first=rs[0]['sec']-off; last=rs[-1]['sec']-off
    times.setdefault(i,{})[v]=[round(first,1),round(last,1),len(txt)]
    md.append(f'## {i}-{s}\n'+(f'앞 대화:\n{context(v,i)}\n\n' if context(v,i) else '')+f'대표의 질문: {q}\n\n답:\n{txt}\n')
open(W+'/grade/answers.md','w').write('\n'.join(md)); json.dump(key,open(W+'/key.json','w')); json.dump(times,open(W+'/times.json','w'))
for i,t in times.items(): print(i,t['before'],t['after'])
