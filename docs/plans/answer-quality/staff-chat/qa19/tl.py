import json,statistics as st
K=json.load(open('key.json'));G=[json.load(open(f'grade/scores-{x}.json')) for x in 'ab'];F=['direct','full','correct','easy','useful']
for f in F+['report_frame','no_answer']:
    if f in F: print(f, round(st.mean(g[n][f] for g in G for n in K),2), [round(st.mean(g[n][f] for n in K),2) for g in G])
    else: print(f,[sum(g[n][f] for n in K) for g in G])
print('avg',round(st.mean(g[n][f] for g in G for n in K for f in F),2))
per={}
for n,i in sorted(K.items(),key=lambda x:x[1]):
    print(i,n,{f:[g[n][f] for g in G] for f in F},round(st.mean(g[n][f] for g in G for f in F),2),[g[n]['report_frame'] for g in G],'|',' / '.join(g[n]['note'] for g in G))
    per[i]={f:[g[n][f] for g in G] for f in F}|{'report_frame':[g[n]['report_frame'] for g in G],'note':[g[n]['note'] for g in G]}
json.dump(per,open('scores-summary-19.json','w'),ensure_ascii=False,indent=1)
