# R1: 일하는 중인 GPT 턴에 turn/steer로 질문을 끼워 넣으면 답이 완료 보고보다 먼저 오는가
import json,sys,lib
task=lib.HEAD+"@이디자 셸에서 `sleep 8`을 세 번 따로 실행한 다음(화면 3개를 차례로 살펴보는 일을 대신하는 것입니다), 메모 목록·쓰기 화면 구성을 다섯 줄로 정리해 보고해 줘."
note=lib.ko('staff.msg.requestWaitingSelf') if False else ''
q=lib.HEAD+"@이디자 단추 색은 뭐가 좋을 것 같아?\n\n[분류 대기] 일하는 중에 온 말입니다. 묻는 말이면 하던 일보다 먼저 답하세요."
r=lib.talk([task],lib.dev(lib.ko('staff.answerGuide.length')),steer=(6,q))
json.dump(r,open(lib.W+'/out-steer-%s.json'%sys.argv[1],'w'),ensure_ascii=False,indent=1)
for e in r[0]['events']: print(e)
