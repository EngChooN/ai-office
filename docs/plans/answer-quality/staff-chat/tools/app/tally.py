import json,statistics as st
S=json.load(open('/tmp/aqsc/grade/scores.json'));K=json.load(open('/tmp/aqsc/key.json'));T=json.load(open('/tmp/aqsc/times.json'))
F=['direct','full','correct','easy','useful'];room=['Q1','Q2','Q3','Q4','R1c','R1g','R2c','R2g','R3c2','R3g2'];dm=['Q5','Q6','Q7','Q8']
lead=['Q1','Q2','Q5','Q6','R1c','R2c','R3c2'];gpt=['Q3','Q4','Q7','Q8','R1g','R2g','R3g2']
def get(i,v): s=[s for s in 'AB' if K[i][s]==v][0]; return S[i][s]
res={}
for n,ids in [('전체',room+dm),('단체방',room),('직원 대화',dm),('Claude 리더',lead),('GPT 직원',gpt),('Claude 단체방',[i for i in lead if i in room]),('Claude 직원대화',['Q5','Q6']),('GPT 단체방',[i for i in gpt if i in room]),('GPT 직원대화',['Q7','Q8'])]:
  res[n]={}
  for v in ['before','after']:
    r={f:round(st.mean(get(i,v)[f] for i in ids),2) for f in F}
    r['avg']=round(st.mean(r[f] for f in F),2); r['frame']=sum(get(i,v)['report_frame'] for i in ids); r['no']=sum(get(i,v)['no_answer'] for i in ids)
    r['first']=round(st.mean(T[i][v][0] for i in ids),1); r['done']=round(st.mean(T[i][v][1] for i in ids),1); r['chars']=round(st.mean(T[i][v][2] for i in ids))
    res[n][v]=r; print(n,v,r)
print('per')
per={}
for i in room+dm:
  a,b=(round(st.mean(get(i,v)[f] for f in F),2) for v in ['before','after']); per[i]={'before':a,'after':b,'time':T[i]}
  print(i,a,b,'| B:',get(i,'before')['note'],'| A:',get(i,'after')['note'])
json.dump({'groups':res,'items':per},open('/tmp/aqsc/summary.json','w'),ensure_ascii=False,indent=1)
