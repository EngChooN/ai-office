import csv,json,statistics as S
key=json.load(open('/tmp/aqr3-key.json')); R={}
for w in (1,2):
    for r in csv.DictReader(open(f'/tmp/aqr3/score/grader{w}.csv')): R.setdefault((r['q'],r['label']),{})[w]=r
assert len(R)==len(key) and all(len(v)==2 for v in R.values())
rows=[]
for (q,l),v in R.items():
    ver,i,ai=key[f'{q}:{l}'].split(':')
    a=lambda c:S.mean(float(v[w][c]) for w in v)
    rows.append(dict(q=q,l=l,ver=ver,i=i,ai=ai,acc=a('acc'),full=a('full'),use=a('use'),read=a('read'),ck=[v[w]['check'].strip() for w in (1,2)],fatal=[v[w]['fatal'].strip() for w in (1,2)],note=[v[w].get('note','') for w in (1,2)],g={w:v[w] for w in v}))
def show(name,f):
    x=[r for r in rows if f(r)]
    if x: print(name,len(x),{c:round(S.mean(r[c] for r in x),2) for c in ('acc','full','use','read')})
ten=lambda r:r['q'].startswith('Q') and r['i']!='Q10b'
for ai in ('gpt','claude'):
  for ver in ('old','prev','new'):
    g=lambda r,ai=ai,ver=ver:r['ai']==ai and r['ver']==ver
    show(f'{ai} {ver} 10q',lambda r:g(r) and ten(r))
    show(f'{ai} {ver} 9q',lambda r:g(r) and ten(r) and r['q']!='Q10')
    show(f'{ai} {ver} Q1258',lambda r:g(r) and r['q'] in('Q01','Q02','Q05','Q08'))
    show(f'{ai} {ver} travel',lambda r:g(r) and r['q'] in('Q10','N1','N2','H1','M1'))
    show(f'{ai} {ver} all',g)
for w in (1,2):
    for ver in ('old','prev','new'):
        x=[r for r in rows if r['ai']=='gpt' and r['ver']==ver and ten(r)]
        print('grader',w,ver,{c:round(S.mean(float(r['g'][w][c]) for r in x),2) for c in ('full','read')})
print('fatal',[(r['q'],r['l'],r['ver']) for r in rows if 'Y' in r['fatal']])
for r in sorted(rows,key=lambda r:(r['q'],r['ver'],r['ai'],r['i'])):
    if r['ai']=='claude' or r['ver']=='new' or r['q'][0]!='Q': print(r['q'],r['ver'],r['i'],r['ai'],r['full'],r['read'],r['ck'],r['note'] if r['ver']=='new' else '')
    else: print(r['q'],r['ver'],r['i'],r['ai'],r['full'],r['read'],r['ck'])
