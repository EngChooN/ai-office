# 길이(L2는 L1에서 충실함이 내려가 조심할 점·먼저 할 일을 남기게 고친 문장): 12절의 GPT 질문 4개(Q3→Q4 방, Q7→Q8 직원 대화)를 지금 길이 문장(L0)과 새 문장(L1)으로
import json,sys,os,lib,concurrent.futures as cf
L={'L0':lib.ko('staff.answerGuide.length'),'L1':open(lib.W+'/new-length.txt',encoding='utf-8').read().strip(),'L2':open(lib.W+'/new-length2.txt',encoding='utf-8').read().strip()}
T={'room':[('Q3',lib.HEAD+'@이디자 메모 목록 화면은 어떻게 구성해야 쓰기 편할까?'),('Q4',lib.HEAD+'@이디자 그거 폰에서는 어떻게 달라져?')],'dm':[('Q7','다크 모드를 넣는 게 좋을까?'),('Q8','넣는다면 글자색은 어떻게 해야 해?')]}
def one(j):
  c,t,i=j
  if all(os.path.exists(lib.W+'/out/len-%s-%s-%d.json'%(c,q,i)) for q,_ in T[t]): return
  try:
    r=lib.talk([q for _,q in T[t]],lib.dev(L[c]))
    for (qid,q),x in zip(T[t],r):
      a='\n\n'.join(x['texts']); json.dump({'c':c,'qid':qid,'run':i,'q':q,'answer':a,'chars':len(a),'sec':x['sec']},open(lib.W+'/out/len-%s-%s-%d.json'%(c,qid,i),'w'),ensure_ascii=False,indent=1); print(c,qid,i,len(a),x['sec'],flush=True)
  except Exception as e: print('ERR',j,repr(e)[:200],flush=True)
os.makedirs(lib.W+'/out',exist_ok=True)
with cf.ThreadPoolExecutor(4) as ex: list(ex.map(one,[(c,t,i) for i in (1,2) for c in L for t in T]))
