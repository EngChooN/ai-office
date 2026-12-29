import csv,re,sys,collections
key={}
for l in open('answers/blind-key/answer-key.md',encoding='utf-8'):
    m=re.match(r'\| (Q\d+) \| (\w) \| ([\w-]+) \|',l)
    if m: key[(m[1],m[2])]=m[3]
files=sys.argv[1:]
rows=collections.defaultdict(list)  # (q,label)->list of dict
for f in files:
    for r in csv.DictReader(open(f,encoding='utf-8')):
        rows[(r['q'],r['label'])].append(r)
items=['acc','full','use','read','fresh']
def avg(x): return sum(x)/len(x) if x else None
# per answer: item score = mean over graders ; q score = mean of items
ans={}
for k,rs in rows.items():
    it={}
    for i in items:
        v=[float(r[i]) for r in rs if r[i] not in('','-')]
        if v: it[i]=avg(v)
    ans[k]={'src':key[k],'items':it,'score':avg(list(it.values()))}
srcs=['claude-secretary','claude-staff','pure-claude','gpt-secretary','gpt-staff','pure-gpt']
qs=sorted({k[0] for k in ans})
print('graders:',len(files))
print('q | '+' | '.join(srcs))
tab={}
for q in qs:
    line=[]
    for s in srcs:
        k=[k for k in ans if k[0]==q and ans[k]['src']==s][0]
        tab[(q,s)]=ans[k]; line.append('%.2f'%ans[k]['score'])
    print(q,'|',' | '.join(line))
print('avg |',' | '.join('%.2f'%avg([tab[(q,s)]['score'] for q in qs]) for s in srcs))
print('\nitem avgs')
for s in srcs:
    print(s,' '.join('%s=%.2f'%(i,avg([tab[(q,s)]['items'][i] for q in qs if i in tab[(q,s)]['items']])) for i in items))
print('\ncompare app vs pure (참고)')
for app,pure in [('claude-secretary','pure-claude'),('claude-staff','pure-claude'),('gpt-secretary','pure-gpt'),('gpt-staff','pure-gpt')]:
    d=[(q,tab[(q,app)]['score']-tab[(q,pure)]['score']) for q in qs]
    lose=[q for q,x in d if x<=-0.5+1e-9]; win=[q for q,x in d if x>=0.5-1e-9]
    print(app,'vs',pure,'lose',len(lose),lose,'win',len(win),win,'avgdiff %.2f'%avg([x for q,x in d]))
    for i in items:
        qq=[q for q in qs if i in tab[(q,app)]['items']]
        print('   ',i,'%.2f'%avg([tab[(q,app)]['items'][i]-tab[(q,pure)]['items'][i] for q in qq]))
# disagreements >=2
if len(files)>1:
    print('\ndisagree>=2')
    for k,rs in sorted(rows.items()):
        for i in items:
            v=[float(r[i]) for r in rs if r[i] not in('','-')]
            if len(v)>1 and max(v)-min(v)>=2: print(k,key[k],i,v)
