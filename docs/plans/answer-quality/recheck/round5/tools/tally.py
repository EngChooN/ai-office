import csv,json,statistics as S
key=json.load(open('/tmp/aqr5/key.json')); R={}
for w in (1,2):
    for r in csv.DictReader(open(f'/tmp/aqr5/score/grader{w}.csv')): R.setdefault((r['q'],r['label']),{})[w]=r
assert len(R)==len(key) and all(len(v)==2 for v in R.values()), (len(R),len(key))
rows=[]
for (q,l),v in R.items():
    ver,i,ai=key[f'{q}:{l}'].split(':')
    a=lambda c:S.mean(float(v[w][c]) for w in v)
    rows.append(dict(q=q,l=l,ver=ver,i=i,ai=ai,acc=a('acc'),full=a('full'),use=a('use'),read=a('read'),g=v,ck=[v[w]['check'].strip() for w in (1,2)],fatal=[v[w]['fatal'].strip() for w in (1,2)],note=[v[w].get('note') or '' for w in (1,2)]))
def show(n,f):
    x=[r for r in rows if f(r)]
    if x: print(n,len(x),{c:round(S.mean(r[c] for r in x),2) for c in ('acc','full','use','read')},'full/read by grader',[(round(S.mean(float(r['g'][w]['full']) for r in x),2),round(S.mean(float(r['g'][w]['read']) for r in x),2)) for w in (1,2)])
ten=lambda r:r['q'][0]=='Q' and r['i']!='Q10b'
T=('Q10','N1','N2','H1','M1')
for ver in ('old','new'): show('gpt 10q '+ver,lambda r:r['ai']=='gpt' and r['ver']==ver and ten(r))
show('gpt Q1258 new',lambda r:r['ver']=='new' and r['q'] in('Q01','Q02','Q05','Q08'))
for ver in ('new','same'): show('gpt travel '+ver,lambda r:r['ai']=='gpt' and r['ver']==ver and r['q'] in T)
show('claude travel new',lambda r:r['ai']=='claude')
print('fatal',[(r['q'],r['l'],r['ver']) for r in rows if 'Y' in r['fatal']])
for r in sorted(rows,key=lambda r:(r['q'],r['ver'],r['ai'],r['i'])):
    print(r['q'],r['ver'],r['i'],r['ai'],r['full'],r['read'],r['ck'],r['note'] if r['ver']!='old' else '')
