import json,glob,statistics as S
R='/Users/joonyoung/ai-office/docs/plans/answer-quality/recheck'
def load(p): return json.load(open(p))
def L(d):
    m=[x['text'] for x in d['messages'] if x['role']=='secretary' and x['text']] if 'messages' in d else [d['answer']]
    pre=len(m)>1 and len(m[0])<100
    return len(d['answer']), len('\n\n'.join(m[1:] if pre else m)), pre, d.get('seconds',0)
for n,files in (('old',[f'{R}/answers/Q{i:02d}-gpt-secretary.json' for i in range(1,11)]),('prev',[f'{R}/round3/answers/Q{i:02d}-gpt.json' for i in range(1,11)]),('new',[f'/tmp/aqr3/out/Q{i:02d}-gpt.json' for i in range(1,11)])):
    x=[L(load(f)) for f in files]; print(n,'total',S.mean(a[0] for a in x),'body',S.mean(a[1] for a in x),'pre',sum(a[2] for a in x),'sec',round(S.mean(a[3] for a in x),1),[a[1] for a in x])
for e in ('E1','E2','E3','E4','E5'):
    name={'E1':'E1-guide','E2':'E2-cost','E3':'E3-approvals','E4':'E4-hire','E5':'E5-bug'}[e]
    o=[L(load(f'{R}/round3/app-guide-ab/old-{e}-{i}-gpt.json'))[1] for i in (1,2,3)]
    p=[L(load(f'{R}/round3/app-guide-ab/new-{e}-{i}-gpt.json'))[1] for i in (1,2,3)]
    c=[L(load(f'/tmp/aqr3/out/{e}-{i}-gpt.json'))[1] for i in (1,2,3)]
    print(e,'base',round(S.mean(o)),'prev',round(S.mean(p)),'new',round(S.mean(c)),o,p,c)
