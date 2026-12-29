import json,random,re,glob
O='/tmp/aqr/wt/docs/plans/answer-quality/recheck/answers'
MEMO=re.compile(r'(겠습니다|볼게요)\.?$')
def clean(a):
    ps=a.strip().split('\n\n')
    while len(ps)>1 and len(ps[0])<200 and MEMO.search(ps[0].strip()): ps.pop(0)
    a='\n\n'.join(ps)
    for o,n in (('확인한 것','참고한 것'),('확인 못 한 것','모르는 부분'),('확인 못 함','모르는 부분')): a=a.replace(o,n)
    return a
new=lambda i,ai:json.load(open(f'raw/{i}-{ai}.json'))
old=lambda i,ai:json.load(open(f'{O}/{i}-{ai}-secretary.json'))
sets={}
for n in range(1,10):
    q=f'Q{n:02d}'; sets[q]=[(f'new:{q}:gpt',new(q,'gpt')),(f'old:{q}:gpt',old(q,'gpt'))]
sets['Q10']=[(f'new:{i}:{a}',new(i,a)) for i in ('Q10','Q10b') for a in ('gpt','claude')]+[(f'old:Q10:{a}',old('Q10',a)) for a in ('gpt','claude')]
for k in ('N1','N2'): sets[k]=[(f'new:{k}{t}:{a}',new(k+t,a)) for t in 'ab' for a in ('gpt','claude')]
for k in ('N3','N4','N5','N6','H1','M1'): sets[k]=[(f'new:{k}:{a}',new(k,a)) for a in ('gpt','claude')]
rnd=random.Random(); key={}
for q,items in sets.items():
    rnd.shuffle(items); out=f'# {q}\n\n질문: {items[0][1]["question"]}\n'
    for L,(name,d) in zip('ABCDEF',items):
        key[f'{q}:{L}']=name; out+=f'\n---\n\n## 답 {L}\n\n{clean(d["answer"])}\n'
    open(f'blind/{q}.md','w').write(out)
json.dump(key,open('/tmp/aqr-key.json','w'),indent=1)
print(sum(len(v) for v in sets.values()))
