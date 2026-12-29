# 빠진 내용 되살리기 조건 시험: round2/length/tools/run.py를 그대로 쓰고 조건만 바꾼다 (앱 코드는 안 건드림)
# 조건: prev = a3ba3108~1(직전 문장) / now = 지금 코드 / new-v1·new-v2 = 이 폴더의 새 안(하위 규칙 줄 전체, 여행 줄 포함)
# 쓰기: python3 run.py <g-prev,g-now,g-new-v1> <질문,질문> <반복> <동시>   |   python3 run.py show g-new-v1
import sys,subprocess,os,concurrent.futures as cf
O='/Users/joonyoung/ai-office/docs/plans/answer-quality'; T=O+'/round2/restore'
sys.path.insert(0,O+'/round2/length/tools'); import run as B
PREV=subprocess.run(['git','-C',B.R,'show','a3ba3108~1:app/src/main/secretary.ts'],capture_output=True,text=True,check=True).stdout.split('\n')
GP=B.general(PREV); assert len(GP)==7 and len(B.GN)==9,(len(GP),len(B.GN))
def block(v):
  b=open(f'{T}/tools/{v}.txt').read().rstrip('\n').split('\n'); assert all(l.startswith('  - ') for l in b) and len(b)==8
  return [B.GN[0]]+b
def C(name):
  ai,v=name.split('-',1); rec=B.G if ai=='g' else B.CS
  text=B.build(rec,PREV,GP) if v=='prev' else B.build(rec,B.NOW,B.GN) if v=='now' else B.build(rec,B.NOW,block(v))
  return ('codex','gpt-6.1-terra','low','low',text) if ai=='g' else ('claude','sonnet','medium',None,text)
B.C=C; B.H=T
if __name__=='__main__':
  if sys.argv[1]=='show': print(C(sys.argv[2])[4]); sys.exit()
  names=sys.argv[1].split(','); qs=sys.argv[2].split(','); reps=int(sys.argv[3]); par=int(sys.argv[4])
  with cf.ThreadPoolExecutor(par) as ex:
    fs=[ex.submit(B.run,a,n,r) for r in range(1,reps+1) for n in qs for a in names]
    for f in fs:
      try: f.result()
      except Exception as e: print('ERR',repr(e)[:300],flush=True)
