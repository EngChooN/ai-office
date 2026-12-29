# GPT 직원 답 7개 × 2벌을 출처를 가려 채점용 글로 만든다 (python3 -I grade.py make) / 점수 모으기 (… tally)
import json,random,re,sys,statistics as st
W='/tmp/aqsc'; IDS=['Q3','Q4','Q7','Q8','R1g','R2g','R3g2']; ROUNDS={'s1':'out-s1','s2':'out-after'}
SKIP={('s2','R1g'),('s2','R3g2')}  # 둘째 벌 도중 GPT 사용 한도가 차서 답이 없다
def load(r,i): return json.load(open(f'{W}/{ROUNDS[r]}/{i}.json'))
def replies(d,k): return [l for l in d['logs'][k] if l['type']=='reply']
def answer(r,i):
  if i=='R1g':
    if r=='s2': d=load(r,'R1gs'); return d['q'],replies(d,'gpt'),0
    d=load(r,'R5g'); at=[l for l in d['logs']['gpt'] if l['type']=='instruction' and '단추 색' in l['text'].split('\n')[0]][0]['sec']
    return '@이디자 단추 색은 뭐가 좋을 것 같아?',[l for l in replies(d,'gpt') if l['sec']>at],at
  d=load(r,i); return d['q'],replies(d,'gpt'),0
def context(r,i):
  p={'Q4':('Q3','gpt'),'Q8':('Q7','gpt'),'R2g':('P','dev'),'R1g':('R5g','gpt'),'R3g2':('R5g','gpt')}.get(i)
  if not p: return ''
  d=load(r,p[0]); rs=replies(d,p[1])
  if p[0]=='R5g':
    at=[l['sec'] for l in d['logs']['gpt'] if l['type']=='instruction' and '단추 색' in l['text'].split('\n')[0]]
    rs=[l for l in rs if not at or l['sec']<at[0]]
  who='개발 직원' if p[1]=='dev' else '디자인 직원'
  return f"대표: {d['q']}\n{who}: "+'\n'.join(l['text'] for l in rs)[:1800]
if sys.argv[1]=='make':
  random.seed(1226); items=[(r,i) for r in ROUNDS for i in IDS if (r,i) not in SKIP]; random.shuffle(items); key={}; md=[]; meta={}
  for n,(r,i) in enumerate(items,1):
    q,rs,off=answer(r,i); txt='\n\n'.join(l['text'] for l in rs); key[f'N{n}']=[r,i]; c=context(r,i)
    meta[f'{r}:{i}']={'chars':len(txt),'last_chars':len(rs[-1]['text']),'sec':round(rs[-1]['sec']-off,1),'replies':len(rs)}
    md.append(f'## N{n}\n'+(f'앞 대화:\n{c}\n\n' if c else '')+f'대표의 질문: {q}\n\n답:\n{txt}\n')
  open(W+'/grade/answers.md','w').write('\n'.join(md)); json.dump(key,open(W+'/key.json','w')); json.dump(meta,open(W+'/meta.json','w'))
  for k,v in sorted(meta.items()): print(k,v)
else:
  key=json.load(open(W+'/key.json')); meta=json.load(open(W+'/meta.json')); G=[json.load(open(f'{W}/grade/scores-{x}.json')) for x in 'ab']
  F=['direct','full','correct','easy','useful']
  inv={tuple(v):k for k,v in key.items()}
  def mean(pairs,f,g=None): return st.mean(x[inv[p]][f] for p in pairs for x in ([g] if g else G))
  for name,ids in [('7개',IDS),('GPT 질문 4개',IDS[:4])]:
    for r in ['s1','s2',None]:
      pairs=[(a,i) for a in ROUNDS for i in ids if r in (None,a) and (a,i) not in SKIP]
      print(name,r or '합',{f:round(mean(pairs,f),2) for f in F},'chars',round(st.mean(meta[f'{a}:{i}']['chars'] for a,i in pairs)),'sec',round(st.mean(meta[f'{a}:{i}']['sec'] for a,i in pairs),1))
    for n,g in zip('ab',G):
      pairs=[(a,i) for a in ROUNDS for i in ids if (a,i) not in SKIP]; print(name,'채점자',n,{f:round(mean(pairs,f,g),2) for f in F})
  for i in IDS:
    for r in ROUNDS:
      if (r,i) in SKIP: continue
      k=inv[(r,i)]; print(r,i,'full',[g[k]['full'] for g in G],'easy',[g[k]['easy'] for g in G],meta[f'{r}:{i}']['chars'],'|',' / '.join(g[k].get('note','') for g in G))
