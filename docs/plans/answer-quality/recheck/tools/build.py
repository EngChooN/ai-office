import json,glob,re,os,random
W='/tmp/aqr'; O='/Users/joonyoung/ai-office/docs/plans/answer-quality'; R=O+'/recheck'
Q=json.load(open(W+'/q.json'))
for d in ('answers','blind','blind-key','scoring','tools'): os.makedirs(f'{R}/{d}',exist_ok=True)
rows={}
for f in sorted(glob.glob(W+'/raw/*.json')):
    d=json.load(open(f)); d.pop('newFiles',None); n=f"{d['id']}-{d['ai']}-secretary"
    for m in d['messages']:
        if not m.get('card'): m.pop('card',None)
    json.dump(d,open(f'{R}/answers/{n}.json','w'),ensure_ascii=False,indent=1)
    cards=[m['card'] for m in d['messages'] if m.get('card')]
    open(f'{R}/answers/{n}.md','w').write(f"# {d['id']} · {d['ai']} 비서\n\n질문: {d['question']}\n\n걸린 시간 {d['seconds']}초 · {d['chars']}자 · 웹 검색 {'켬' if d['webOn'] else '끔'}"+''.join(f" · 확인 카드 「{c['title']}」({', '.join(s['label'] for s in c['steps'])}, 실행 안 함)" for c in cards)+f"\n\n---\n\n{d['answer'].strip()}\n")
    rows[(d['id'],d['ai'])]=d
MEMO=re.compile(r'(겠습니다|볼게요)\.?$')
def clean(a):
    ps=a.strip().split('\n\n'); did=[]
    while len(ps)>1 and len(ps[0])<200 and MEMO.search(ps[0].strip()): ps.pop(0); did.append('앞머리 진행 메모 삭제')
    a='\n\n'.join(ps)
    for old,new in (('확인한 것','참고한 것'),('확인 못 함','모르는 부분'),('확인 못 한 것','모르는 부분')):
        if old in a: a=a.replace(old,new); did.append(f'"{old}"→"{new}"')
    return a,did
rnd=random.Random(20261227); key=['| 질문 | 가린 이름 | 실제 출처 |','|---|---|---|']; log=[]
for n in range(1,11):
    q=f'Q{n:02d}'
    items=[('new-claude-secretary',rows[(q,'claude')]['answer']),('new-gpt-secretary',rows[(q,'gpt')]['answer'])]
    # 채점 눈금 맞추기용: 이전 시험의 직원 답
    for s in ('claude-staff','gpt-staff'):
        items.append(('old-'+s,json.load(open(f'{O}/answers/app/Q{n:02d}-{s}.json'))['answer']))
    rnd.shuffle(items); out=[f"# {q}\n\n질문: {Q[n-1]}\n"]
    for L,(name,a) in zip('ABCD',items):
        a,did=clean(a); out.append(f"\n---\n\n## 답 {L}\n\n{a}\n"); key.append(f'| {q} | {L} | {name} |')
        if did: log.append(f'- {q} {L}: '+', '.join(did))
    open(f'{R}/blind/{q}.md','w').write(''.join(out))
open(f'{R}/blind-key/answer-key.md','w').write('# 정답표 (채점이 끝날 때까지 채점자에게 열지 않음)\n\n'+'\n'.join(key)+'\n\n## 가린 사본에서 고친 것\n\n'+'\n'.join(log)+'\n')
