# R2: 1:1에서 다크 모드를 이야기한 GPT 직원에게, 방에서 개발 보고 바로 뒤 "그래서 요점이 뭐야?"
# A 지금(첫 줄 120자) / C 옛 머리말 + 보고 본문 1,500자 / B 새 머리말 + 본문 1,500자 / H 새 머리말 + 첫 줄만
import json,sys,os,lib,concurrent.futures as cf
now=open(lib.W+'/ctx-now.txt',encoding='utf-8').read(); rep=open(lib.W+'/dev-report.md',encoding='utf-8').read().strip()
old_head,*lines=now.split('\n'); owner=[l for l in lines if l.startswith('- 대표')]; first=[l for l in lines if l.startswith('- 정개발')][0]
new_head=open(lib.W+'/new-header.txt',encoding='utf-8').read().strip()
body='바로 앞 글 — 정개발 (%d자 중 앞 %d자):\n%s'%(len(rep),min(len(rep),1500),rep[:1500])
CTX={'A':now,'C':'\n'.join([old_head,*owner,body]),'B':'\n'.join([new_head,*owner,body]),'H':'\n'.join([new_head,*owner,first])}
dev=lib.dev(lib.ko('staff.answerGuide.length'))
def one(j):
  v,i=j; out=lib.W+'/out/r2-%s-%d.json'%(v,i)
  if os.path.exists(out): return
  try:
    r=lib.talk(['다크 모드를 넣는 게 좋을까?','넣는다면 글자색은 어떻게 해야 해?',lib.HEAD+'@이디자 그래서 요점이 뭐야?\n\n'+CTX[v]],dev)
    json.dump({'v':v,'run':i,'last':r[-1]['q'],'answer':'\n\n'.join(r[-1]['texts']),'sec':r[-1]['sec']},open(out,'w'),ensure_ascii=False,indent=1); print(v,i,len(r[-1]['texts'][-1]),flush=True)
  except Exception as e: print('ERR',j,repr(e)[:200],flush=True)
os.makedirs(lib.W+'/out',exist_ok=True)
with cf.ThreadPoolExecutor(4) as ex: list(ex.map(one,[(v,i) for i in (1,2,3) for v in sys.argv[1].split(',')]))
