# 채점표와 정답 표로 조건별 평균을 낸다. 쓰기: tally.py [채점표 폴더] [all]
import csv,json,glob,collections,statistics as S,sys
H='/Users/joonyoung/ai-office/docs/plans/answer-quality/round2/restore'
D=sys.argv[1] if len(sys.argv)>1 and sys.argv[1]!='all' else H+'/scoring'
key=json.load(open(D+'/answer-key.json'))
G=sorted(glob.glob(D+'/grader[0-9].csv')); R=collections.defaultdict(dict)
for g in G:
    for r in csv.DictReader(open(g)): R[(r['q'],r['label'])][g[-5]]=r
bad=[k for k,v in R.items() if len(v)<len(G)]; assert not bad and len(R)==len(key),(len(R),len(key),bad)
rows=[]
for (q,l),v in R.items():
    cond,rep,chars=key[f'{q}:{l}'].split(':'); W=sorted(v)
    r=dict(q=q,l=l,cond=cond,chars=int(chars),note=' / '.join(v[w]['note'] for w in W))
    for c in ('check','risk','detail','fatal'): r[c]=[v[w][c].strip() for w in W]
    for c in ('acc','full','use','read'):
        r[c]=S.mean(float(v[w][c]) for w in v)
        for w in v: r[c+w]=float(v[w][c])
    rows.append(r)
def frac(x,c):  # 채점자 과반이 pass면 통과
    y=[r for r in x if r[c][0]!='-']; return f"{sum(sum(p=='pass' for p in r[c])*2>len(r[c]) for r in y)}/{len(y)}"
def show(name,f):
    print('\n##',name)
    for cond in sorted({r['cond'] for r in rows if f(r)}):
        x=[r for r in rows if f(r) and r['cond']==cond]
        m=lambda c:f"{S.mean(r[c] for r in x):.2f}"
        print(f"{cond:9s} n={len(x):2d} 글자 {round(S.mean(r['chars'] for r in x)):5d} 정확 {m('acc')} 충실 {m('full')} 쓸모 {m('use')} 읽기 {m('read')} | 채점자별 충실 {[m('full'+g[-5]) for g in G]} 읽기 {[m('read'+g[-5]) for g in G]} | 확인 {frac(x,'check')} 주의 {frac(x,'risk')} 세부 {frac(x,'detail')} 치명 {sum('Y' in r['fatal'] for r in x)}")
TR=('Q10','N1','N2','H1','M1'); gq=lambda r:r['cond'][0]=='g'
show('GPT 10문항',lambda r:gq(r) and r['q'].startswith('Q'))
show('GPT 일정 빼고 9문항',lambda r:gq(r) and r['q'].startswith('Q') and r['q']!='Q10')
show('GPT Q1·2·5·8',lambda r:gq(r) and r['q'] in('Q01','Q02','Q05','Q08'))
show('GPT 여행 5문항',lambda r:gq(r) and r['q'] in TR)
show('클로드 여행 Q10·H1·N1',lambda r:not gq(r))
if sys.argv[-1]=='all':
    for r in sorted(rows,key=lambda r:(r['q'],r['cond'])): print(r['q'],r['l'],r['cond'],r['chars'],r['full'],r['read'],r['check'],r['risk'],r['detail'],r['note'][:160])
