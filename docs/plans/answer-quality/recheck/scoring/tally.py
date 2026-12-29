# recheck 폴더에서: python3 scoring/tally.py
import csv,re,collections
key={}
for l in open('blind-key/answer-key.md',encoding='utf-8'):
    m=re.match(r'\| (Q\d+) \| (\w) \| ([\w-]+) \|',l)
    if m: key[(m[1],m[2])]=m[3]
items=['acc','full','use','read','fresh']; avg=lambda x:sum(x)/len(x)
def load(f): return {(r['q'],key[(r['q'],r['label'])]):r for r in csv.DictReader(open(f,encoding='utf-8'))}
G=[load('scoring/grader1.csv'),load('scoring/grader2.csv')]
S={}
for k in G[1]:
    it={i:avg(v) for i in items if (v:=[float(g[k][i]) for g in G if k in g and g[k][i] not in ('','-')])}
    S[k]=(avg(list(it.values())),it)
qs=[f'Q{n:02d}' for n in range(1,11)]
names=['new-claude-secretary','new-gpt-secretary','old-claude-staff','old-gpt-staff']
for q in qs: print(q,' '.join('%.2f'%S[(q,s)][0] for s in names))
print('avg',' '.join('%.2f'%avg([S[(q,s)][0] for q in qs]) for s in names))
for s in names: print(s,' '.join('%s=%.2f'%(i,avg([S[(q,s)][1][i] for q in qs if i in S[(q,s)][1]])) for i in items),'n_graders',1 if s.startswith('old') else 2)
print('helper only',' '.join('%.2f'%avg([avg([float(G[1][(q,s)][i]) for i in items if G[1][(q,s)][i] not in ('','-')]) for q in qs]) for s in names))
for k in G[0]:
    for i in items:
        v=[g[k][i] for g in G]
        if v[0] not in ('','-') and v[1] not in ('','-') and abs(float(v[0])-float(v[1]))>=2: print('벌어짐',k,i,v,G[1][k]['note'])
for g in G: print('치명',[k for k,r in g.items() if r['fatal']=='Y'])
