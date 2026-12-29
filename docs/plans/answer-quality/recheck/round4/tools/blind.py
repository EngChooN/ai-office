import json,random,re
R='/Users/joonyoung/ai-office/docs/plans/answer-quality/recheck'
def body(d):
    m=[x['text'] for x in d['messages'] if x['role']=='secretary' and x['text']] if 'messages' in d else [d['answer']]
    if len(m)>1 and len(m[0])<100: m=m[1:]
    a='\n\n'.join(m).strip()
    ps=a.split('\n\n')
    while len(ps)>1 and len(ps[0])<200 and re.search(r'(겠습니다|볼게요)\.?$',ps[0].strip()): ps.pop(0)
    a='\n\n'.join(ps)
    for o,n in (('확인한 것','참고한 것'),('확인 못 한 것','모르는 부분'),('확인 못 함','모르는 부분')): a=a.replace(o,n)
    return a
J=lambda p:json.load(open(p))
new=lambda i,ai:('new',J(f'/tmp/aqr3/out/{i}-{ai}.json'))
prev=lambda i,ai:('prev',J(f'{R}/round3/answers/{i}-{ai}.json'))
old=lambda i,ai:('old',J(f'{R}/answers/{i}-{ai}-secretary.json'))
S={}
def add(q,f,i,ai):
    ver,d=f(i,ai); S.setdefault(q,[]).append((f'{ver}:{i}:{ai}',d))
for n in range(1,10):
    for f in (old,prev,new): add(f'Q{n:02d}',f,f'Q{n:02d}','gpt')
for ai in ('gpt','claude'):
    add('Q10',old,'Q10',ai)
    for f in (prev,new):
        for i in ('Q10','Q10b'): add('Q10',f,i,ai)
    for f in (prev,new):
        for i in ('N1a','N1b'): add('N1',f,i,ai)
    for f in (prev,new): add('H1',f,'H1',ai)
for f in (prev,new):
    for i in ('N2a','N2b'): add('N2',f,i,'gpt')
    add('M1',f,'M1','gpt')
rnd=random.Random(); key={}
for q,items in S.items():
    rnd.shuffle(items); question=J(f'/tmp/aqr3/out/{"Q10" if q=="Q10" else q+"a" if q in("N1","N2") else q}-gpt.json')['question']
    out=f'# {q}\n\n질문: {question}\n'
    for L,(name,d) in zip('ABCDEFGHIJ',items):
        key[f'{q}:{L}']=name; out+=f'\n---\n\n## 답 {L}\n\n{body(d)}\n'
    open(f'/tmp/aqr3/blind/{q}.md','w').write(out)
json.dump(key,open('/tmp/aqr3-key.json','w'),indent=1)
print(len(key))
