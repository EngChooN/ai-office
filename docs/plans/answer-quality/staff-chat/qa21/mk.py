import json,random
L=lambda i:json.load(open(f'out-after/{i}.json'))
R=lambda d,k:[l for l in d['logs'][k] if l['type']=='reply']
def at(d,k,s): return [l for l in d['logs'][k] if l['type']=='instruction' and s in l['text'].split('\n')[0]][0]['sec']
items={}
for i in ['Q1','Q2','Q5','Q6','R2c','R3c2']: items[i]=(L(i)['q'],R(L(i),'lead'),'lead')
for i in ['Q3','Q4','Q7','Q8','R2g','R3g2']: items[i]=(L(i)['q'],R(L(i),'gpt'),'gpt')
c=L('R5c'); g=L('R5g')
a=at(c,'lead','지금 메모는 어디에'); items['R1c']=('지금 메모는 어디에 저장돼?',[[l for l in R(c,'lead') if l['sec']>a][0]],'lead')
a=at(g,'gpt','단추 색'); items['R1g']=('@이디자 단추 색은 뭐가 좋을 것 같아?',[l for l in R(g,'gpt') if l['sec']>a],'gpt')
def ctx(q,rs,who): return f"대표: {q}\n{who}: "+'\n'.join(l['text'] for l in rs)[:1800]
P=L('P')
context={'Q2':ctx(L('Q1')['q'],R(L('Q1'),'lead'),'리더'),'Q6':ctx(L('Q5')['q'],R(L('Q5'),'lead')[:1],'리더'),
 'Q4':ctx(L('Q3')['q'],R(L('Q3'),'gpt'),'디자인 직원'),'Q8':ctx(L('Q7')['q'],R(L('Q7'),'gpt'),'디자인 직원'),
 'R2c':ctx(P['q'],R(P,'dev')[-1:],'개발 직원'),'R2g':ctx(P['q'],R(P,'dev')[-1:],'개발 직원'),
 'R1c':ctx(c['q'],R(c,'lead')[:2],'리더'),'R3c2':ctx(c['q'],R(c,'lead')[-1:],'리더'),
 'R1g':ctx(g['q'],R(g,'gpt')[:1],'디자인 직원'),'R3g2':ctx(g['q'],[l for l in R(g,'gpt') if l['sec']<at(g,'gpt','단추 색')],'디자인 직원')}
ids=list(items); random.seed(2026); random.shuffle(ids); key={}; md=[]; meta={}
for n,i in enumerate(ids,1):
    q,rs,w=items[i]; txt='\n\n'.join(l['text'] for l in rs); key[f'N{n}']=i; meta[i]={'who':w,'chars':len(txt),'replies':len(rs)}
    md.append(f'## N{n}\n'+(f'앞 대화:\n{context[i]}\n\n' if i in context else '')+f'대표의 질문: {q}\n\n답:\n{txt}\n')
open('grade/answers.md','w').write('\n'.join(md)); json.dump(key,open('key.json','w')); json.dump(meta,open('meta.json','w'))
for k,v in meta.items(): print(k,v)
