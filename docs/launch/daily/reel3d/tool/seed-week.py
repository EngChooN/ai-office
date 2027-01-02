# 예시 카페 회사의 지난 3주 업무 기록을 넣는다 (앱을 끄고 부른다). 신문·이달의 직원이 이 기록으로 만들어진다
import json,sqlite3,uuid,datetime as D
R='/tmp/reel-3d';c=sqlite3.connect(R+'/data/office.db');I=json.load(open(R+'/ids.json'))
ms=lambda s:int(D.datetime.strptime('2026-'+s if s[:2]=='12' else '2027-'+s,'%Y-%m-%d %H:%M').timestamp()*1000)
W=[('12-08 13:20','des','겨울 간판 그림'),('12-10 10:30','acc','11월 지출 정리'),('12-11 15:40','cs','단골손님 안내문'),
('12-15 11:20','stock','원두 재고 세어 보기'),('12-16 15:10','cs','손님 후기 모아 정리'),('12-17 11:10','mk','전단 문구 초안'),('12-17 16:30','wr','케이크 소개 글'),('12-18 10:40','acc','12월 둘째 주 지출 정리'),
('12-21 10:15','bar','겨울 음료 이름 후보'),('12-22 16:05','stock','크리스마스 컵 재고 확인'),('12-23 11:00','cake','케이크 예약 명단 정리'),('12-24 10:20','mk','연말 안내문 초안'),
('12-28 10:10','acc','12월 지출 정리'),('12-28 14:20','stock','우유 주문량 다시 계산'),('12-28 16:40','cs','영업시간 문의 답장'),
('12-29 10:30','bar','딸기 라떼 소개 글'),('12-29 11:15','cake','새해 디저트 이름 정하기'),('12-29 15:50','des','새해 메뉴판 초안'),
('12-30 10:05','cs','새해 영업 안내문'),('12-30 10:45','del','연휴 배달 순서표'),('12-30 15:20','cs','단체 예약 답장'),
('12-31 10:30','ev','새해 첫날 쿠폰 문구'),('12-31 11:40','cs','연말 후기 답글'),
('01-01 11:10','cs','새해 첫 손님 문의 답장'),('01-02 10:20','stock','주말 재고 확인'),('01-02 11:30','cs','주말 예약 확인'),('01-02 15:00','cake','딸기 케이크 재료 목록'),('01-03 11:00','cs','월요일 예약 안내')]
c.execute("delete from task");c.execute("delete from chat");c.execute("delete from run");c.execute("delete from log");c.execute("delete from approval_record")
team={r[0]:r[1] for r in c.execute("select id,team_id from staff")}
for i,(at,who,title) in enumerate(W):
    t=ms(at);s=t-(22+i*7%40)*60000;k=I[who]
    c.execute("insert into task(id,title,detail,status,assignee_id,team_id,result,created_at,updated_at,history,work_status,requests) values(?,?,?,?,?,?,?,?,?,?,?,?)",(str(uuid.uuid5(uuid.NAMESPACE_URL,at+title)),title,title,'done',k,team[k],title+' 끝냈어요.',s,t,json.dumps([{'state':'working','at':s},{'state':'done','at':t}]),json.dumps({'state':'done','waitingSince':None,'reviewCommit':None}),None))
# 회사는 11-02에 열고 직원은 그 뒤로 들어온 것으로
hired=ms('12-01 09:00')
for i,k in enumerate(I):
    if k not in('team','pr'): c.execute("update staff set hired_at=?,session_id=null where id=?",(hired+i*3600000,I[k]))
d=json.loads(c.execute("select value from setting where key='office3d'").fetchone()[0])
d['founded']='2026-12-01'; d['news'].update(week='2026-12-07',hasStand=None,unread=[],extras=['season:2026-winter'],kinds=['extra']); d['news'].pop('hasStand',None)
c.execute("update setting set value=? where key='office3d'",(json.dumps(d,ensure_ascii=False),))
P=json.loads(c.execute("select value from setting where key='office3dPapers'").fetchone()[0])
c.execute("update setting set value=? where key='office3dPapers'",(json.dumps([p for p in P if 0],ensure_ascii=False),))
for k,v in(('unreadReports','{}'),('pendingApprovals','[]')): c.execute("update setting set value=? where key=?",(v,k))
for k,at in(('del','12-15 09:00'),('ev','12-17 09:00')): c.execute("update staff set hired_at=? where id=?",(ms(at),I[k]))
c.execute("delete from ledger where kind='purchase' or label like '업무 완료%'")
for at,n in(('12-21 12:10','댄스 게임기'),('12-22 12:30','에어하키'),('12-23 12:20','드럼 세트')): c.execute("insert into ledger(ts,amount,kind,label,key) values(?,?,?,?,?)",(ms(at),-1000000,'purchase','구매: '+n,None))
mon=D.datetime(2027,1,1).timestamp()*1000
for at,who,title in W:
    if ms(at)>=mon: c.execute("insert into log(staff_id,ts,type,text) values(?,?,'result',?)",(I[who],ms(at),title+' 끝냈어요.'))
c.commit();print(len(W))
