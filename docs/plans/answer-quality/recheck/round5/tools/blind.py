import os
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
S={}
def add(q,ver,i,ai,p): S.setdefault(q,[]).append((f'{ver}:{i}:{ai}',J(p)))
for n in range(1,11): add(f'Q{n:02d}','old',f'Q{n:02d}','gpt',f'{R}/answers/Q{n:02d}-gpt-secretary.json')
for n in range(1,10): add(f'Q{n:02d}','new',f'Q{n:02d}','gpt',f'/tmp/aqr5/out/Q{n:02d}-gpt.json')
for q,ids in (('Q10',('Q10','Q10b')),('N1',('N1a','N1b')),('N2',('N2a','N2b')),('M1',('M1',)),('H1',('H1',))):
    for i in ids:
        for ver,d,ai in (('new','out','gpt'),('new','out','claude'),('same','old','gpt')):
            p=f'/tmp/aqr5/{d}/{i}-{ai}.json'
            if os.path.exists(p): add(q,ver,i,ai,p)
rnd=random.Random(); key={}
for q,items in S.items():
    rnd.shuffle(items); question=items[0][1].get('question') or J(f'/tmp/aqr5/out/{q}-gpt.json')['question']
    qid={'N1':'N1a','N2':'N2a'}.get(q,q); question=J(f'/tmp/aqr5/out/{qid}-gpt.json')['question']
    out=f'# {q}\n\n질문: {question}\n'
    for L,(name,d) in zip('ABCDEFGHIJ',items):
        key[f'{q}:{L}']=name; out+=f'\n---\n\n## 답 {L}\n\n{body(d)}\n'
    open(f'/tmp/aqr5/blind/{q}.md','w').write(out)
json.dump(key,open('/tmp/aqr5/key.json','w'),indent=1)
print(len(key))
