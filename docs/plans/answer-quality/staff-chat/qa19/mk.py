import json,random
L=lambda i:json.load(open(f'out-after/{i}.json'))
R=lambda d:[l for l in d['logs']['lead'] if l['type']=='reply']
items={}
for i in ['Q1','Q2','Q5','Q6','R2c','R3c2']: items[i]=(L(i)['q'],R(L(i)))
d=L('R5c'); logs=d['logs']['lead']
at=[l for l in logs if l['type']=='instruction' and '지금 메모는 어디에 저장돼' in l['text'].split('\n')[0]][0]['sec']
items['R1c']=('지금 메모는 어디에 저장돼?',[[l for l in R(d) if l['sec']>at][0]])
def ctx(q,rs,who='리더'): return f"대표: {q}\n{who}: "+'\n'.join(l['text'] for l in rs)[:1800]
P=L('P'); r5=R(d)
context={'Q2':ctx(L('Q1')['q'],R(L('Q1'))),'Q6':ctx(L('Q5')['q'],R(L('Q5'))),'R2c':ctx(P['q'],[l for l in P['logs']['dev'] if l['type']=='reply'],'개발 직원'),'R1c':ctx(d['q'],r5[:1]),'R3c2':ctx(d['q'],r5[-1:])}
ids=list(items); random.seed(1226); random.shuffle(ids); key={}; md=[]; meta={}
for n,i in enumerate(ids,1):
    q,rs=items[i]; txt='\n\n'.join(l['text'] for l in rs); key[f'N{n}']=i; meta[i]={'chars':len(txt),'replies':len(rs)}
    md.append(f'## N{n}\n'+(f'앞 대화:\n{context[i]}\n\n' if i in context else '')+f'대표의 질문: {q}\n\n답:\n{txt}\n')
open('grade/answers.md','w').write('\n'.join(md)); json.dump(key,open('key.json','w')); json.dump(meta,open('meta.json','w')); print(key,meta)
for i in ids: print('=====',i,items[i][0],'\n','\n\n'.join(l['text'] for l in items[i][1]))
