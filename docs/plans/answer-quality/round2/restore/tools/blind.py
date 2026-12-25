# 답을 질문별로 섞어 조건을 가린 채점지를 만든다. 정답 표는 채점이 끝날 때까지 저장소 밖에 둔다
# 쓰기: blind.py <채점지 폴더> <정답 표 경로> <넣을 조건 끝말,…>  예) blind.py blind /tmp/restore-key.json prev,now,new-v1
import json,random,glob,collections,sys,os
H='/Users/joonyoung/ai-office/docs/plans/answer-quality/round2/restore'
OUT,KEY,KEEP=sys.argv[1],sys.argv[2],sys.argv[3].split(','); os.makedirs(f'{H}/{OUT}',exist_ok=True)
sets=collections.defaultdict(list)
for f in sorted(glob.glob(H+'/answers/*.json')):
    d=json.load(open(f)); ai=d['condition'][0]
    if d['condition'][2:] not in KEEP: continue
    sets[('' if ai=='g' else 'C-')+d['qid']].append(d)
rnd=random.Random(); key={}
for s,items in sorted(sets.items()):
    rnd.shuffle(items); out=f'# {s}\n\n질문: {items[0]["question"]}\n'
    for L,d in zip('ABCDEFGHIJ',items):
        key[f'{s}:{L}']=f'{d["condition"]}:{d["rep"]}:{d["chars"]}'; out+=f'\n---\n\n## 답 {L}\n\n{d["answer"].strip()}\n'
    open(f'{H}/{OUT}/{s}.md','w').write(out)
json.dump(key,open(KEY,'w'),indent=1); print(len(key),{s:len(v) for s,v in sets.items()})
