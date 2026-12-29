import csv,json,collections,statistics as S,glob
key=json.load(open('/tmp/aqr-key.json'))
R={}
for who in ('me','helper'):
    for r in csv.DictReader(open(who+'.csv')): R.setdefault((r['q'],r['label']),{})[who]=r
assert len(R)==44 and all(len(v)==2 for v in R.values()), (len(R),[k for k,v in R.items() if len(v)<2])
rows=[]
for (q,l),v in R.items():
    ver,i,ai=key[f'{q}:{l}'].split(':')
    avg=lambda c:S.mean(float(v[w][c]) for w in v)
    rows.append(dict(q=q,l=l,ver=ver,i=i,ai=ai,acc=avg('acc'),full=avg('full'),use=avg('use'),read=avg('read'),
      chk=(v['me']['check'].strip(),v['helper']['check'].strip()),fatal=[v[w]['fatal'] for w in v],hn=v['helper']['note']))
def m(f,c): x=[r[c] for r in rows if f(r)]; return (round(S.mean(x),2),len(x)) if x else None
for ai in ('gpt','claude'):
  for ver in ('old','new'):
    for name,f in (('10문항',lambda r:r['i'].startswith('Q') and r['i']!='Q10b'),('Q1258',lambda r:r['i'] in('Q01','Q02','Q05','Q08')),('Q1258+10',lambda r:r['i'] in('Q01','Q02','Q05','Q08','Q10','Q10b')),('N/H/M',lambda r:r['q'][0] in 'NHM'),('전체',lambda r:True)):
        g=lambda r:r['ai']==ai and r['ver']==ver and f(r)
        if m(g,'full'): print(ai,ver,name,{c:m(g,c)[0] for c in ('acc','full','use','read')},m(g,'full')[1])
for w in ('me','helper'):
    for name,f in (('10문항',lambda i:i.startswith('Q') and i!='Q10b'),('Q1258',lambda i:i in('Q01','Q02','Q05','Q08'))):
        x=[float(R[k][w]['full']) for k in R if (lambda p:p[0]=='new' and p[2]=='gpt' and f(p[1]))(key[f'{k[0]}:{k[1]}'].split(':'))]
        print(w,name,'gpt new full',round(S.mean(x),2),len(x))
print('fatal',[r for r in rows if 'Y' in r['fatal']])
for r in sorted(rows,key=lambda r:(r['q'],r['ver'],r['ai'])):
    if r['chk'][0]!='-' or r['chk'][1]!='-': print(r['i'],r['ver'],r['ai'],r['q'],r['l'],r['chk'],r['full'],r['read'])
    else: print(r['i'],r['ver'],r['ai'],r['q'],r['l'],r['full'],r['read'])
