# -*- coding: utf-8 -*-
# 고친 문구(앱 사전)로 다시 시험: rF2(리더)·gF3(GPT) + 처음 보는 질문 V1~V6. run.py와 같은 폴더(저장소 밖)에서 실행
import re,json,sys,concurrent.futures as cf
import run
D=open('/Users/joonyoung/ai-office/app/src/shared/i18n/dict/staff.ts',encoding='utf-8').read()
def ko(k):
    a=D.index("'%s': {"%k); m=re.search(r"ko: '((?:\\'|[^'])*)'",D[a:]); return m.group(1)
guide=ko('staff.answerGuide'); ln=ko('staff.answerGuide.length')
plan='\n\n'+ko('staff.msg.chatPlanFirst').replace('{chatId}','23200')
room2=lambda q: run.HEAD+q+plan+'\n\n'+run.TAIL
run.C['rF2']=('claude','sonnet','high',None,'append',run.real(run.st,'ai-office',guide),room2)
run.C['gF3']=('codex','gpt-6.3-astra','low','low','dev',run.real(run.gst,'이디자',guide+' '+ln),lambda q: run.HEAD+'@이디자 '+q)
V=json.load(open(run.O+'/staff-chat/tools/verify-q.json',encoding='utf-8'))
run.Q.update(V)
jobs=[(a,q) for q in ['S%d'%i for i in range(1,9)] for a in ('rF2','gF3')]+[(a,q) for q in V for a in ('pS','rL','rF2','gR','gF3')]
def one(j):
    try: run.run(*j)
    except Exception as e: print('ERR',j,repr(e)[:300],flush=True)
with cf.ThreadPoolExecutor(6) as ex: list(ex.map(one,jobs))
print('DONE',flush=True)
