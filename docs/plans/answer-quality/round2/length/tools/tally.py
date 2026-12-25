# 채점표와 정답 표로 조건별 평균을 낸다. 쓰기: tally.py <1|2> [all]  (1: 1차 old·now·v1·v2, 2: 2차 old·now·v3)
import csv,json,glob,collections,statistics as S,sys
H='/Users/joonyoung/ai-office/docs/plans/answer-quality/round2/length'
P={'1':'','2':'b-'}[sys.argv[1]]
key=json.load(open(H+f'/scoring/{P}answer-key.json'))
G=sorted(glob.glob(H+f'/scoring/{P}grader[0-9].csv')); R=collections.defaultdict(dict)
for g in G:
    for r in csv.DictReader(open(g)): R[(r['q'],r['label'])][g[-5]]=r
bad=[k for k,v in R.items() if len(v)<len(G)]; assert not bad and len(R)==len(key),(len(R),len(key),bad)
rows=[]
for (q,l),v in R.items():
    cond,rep,chars=key[f'{q}:{l}'].split(':')
    r=dict(q=q,l=l,cond=cond,chars=int(chars),check=[v[w]['check'].strip() for w in sorted(v)],fatal=[v[w]['fatal'].strip() for w in sorted(v)],note=' / '.join(v[w]['note'] for w in sorted(v)))
    for c in ('acc','full','use','read'): r[c]=S.mean(float(v[w][c]) for w in v)
    for w in v: r['full'+w]=float(v[w]['full']); r['read'+w]=float(v[w]['read'])
    rows.append(r)
def show(name,f):
    print('\n##',name)
    for cond in sorted({r['cond'] for r in rows if f(r)}):
        x=[r for r in rows if f(r) and r['cond']==cond]
        m=lambda c:round(S.mean(r[c] for r in x),2)
        ok=sum(all(c=='pass' for c in r['check']) for r in x if r['check'][0]!='-'); n=sum(r['check'][0]!='-' for r in x)
        print(f"{cond:10s} n={len(x):2d} 글자 {round(S.mean(r['chars'] for r in x)):5d} 정확 {m('acc')} 충실 {m('full')} 쓸모 {m('use')} 읽기 {m('read')} | 채점자별 충실 {[m('full'+g[-5]) for g in G]} 읽기 {[m('read'+g[-5]) for g in G]} | 확인 {ok}/{n} 치명 {sum('Y' in r['fatal'] for r in x)}")
gq=lambda r:r['cond'][0]=='g'
show('GPT 10문항',lambda r:gq(r) and r['q'].startswith('Q'))
show('GPT 일정 빼고 9문항',lambda r:gq(r) and r['q'].startswith('Q') and r['q']!='Q10')
show('GPT Q1·2·5·8',lambda r:gq(r) and r['q'] in('Q01','Q02','Q05','Q08'))
show('GPT 처음 보는 질문 N3~N6',lambda r:gq(r) and r['q'][0]=='N')
show('GPT 여행 Q10·H1',lambda r:gq(r) and r['q'] in('Q10','H1'))
show('클로드 Q2·Q8',lambda r:r['q'] in('C-Q02','C-Q08'))
show('클로드 여행 Q10·H1',lambda r:r['q'] in('C-Q10','C-H1'))
if len(sys.argv)>2:
    for r in sorted(rows,key=lambda r:(r['q'],r['cond'])): print(r['q'],r['l'],r['cond'],r['chars'],r['full'],r['read'],r['check'],r['fatal'],r['note'][:150])
