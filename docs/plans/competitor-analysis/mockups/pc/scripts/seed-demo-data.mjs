const now = Date.now();
const mail = { to: ['hana@example.com','bom@example.com','san@example.com'], subject: '금요일 하루 쉬어 갑니다', body: '안녕하세요. 다온상점입니다.\n이번 금요일은 하루 쉬어 갑니다. 방문과 전화 상담이 어려우니 이용에 참고해 주세요.\n남겨 주신 문의는 월요일 오전 9시부터 차례로 답해 드리겠습니다. 감사합니다.', attachments: ['금요일 휴무 안내.pdf'] };
const summary = JSON.stringify(mail).slice(0, 80);
const W='d24e0c66-2934-451d-90ec-639baf33fd4f', K='aed7c2d1-405d-418b-a11b-03af46f2bf71';
const pa = [
 { id: W+':demo-mail-1', staffId: W, toolName: 'mcp__gmail__send_email', summary, createdAt: now-12*60000, taskId: 'demo-task-mail' },
 { id: K+':demo-q-1', staffId: K, toolName: 'AskUserQuestion', summary: '다시 여는 날이 언제인가요?', createdAt: now-5*60000, taskId: 'demo-task-q',
   questions: [{ question: '다시 여는 날이 언제인가요?', header: '휴무 안내문', options: [{label:'월요일 오전 9시', description:''},{label:'월요일 오후 1시', description:''}], multiSelect: false }] },
];
const t = (h,m,d='2026-12-21') => new Date(`${d}T${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:00+09:00`).getTime();
const run = (id,date,h,res,extra={}) => ({ id, scheduleId:'sch-demo', staffId:W, date, trigger:'auto', startedAt:t(h,0,date), endedAt:t(h,res==='done'?6:1,date), result:res, ...extra });
const runs = [ run('r1','2026-12-20',7,'done'), run('r2','2026-12-19',7,'failed',{reason:'error',detail:'메일을 읽지 못했어요'}), run('r3','2026-12-18',7,'missed',{reason:'missed'}), run('r4','2026-12-17',7,'done') ];
const q = s => "'" + String(s).replace(/'/g,"''") + "'";
let sql = `insert into setting(key,value) values('pendingApprovals',${q(JSON.stringify(pa))}) on conflict(key) do update set value=excluded.value;\n`;
sql += `insert or replace into task(id,title,detail,status,assignee_id,result,created_at,updated_at) values('demo-task-mail','금요일 휴무 안내문 메일 보내기','고객 3명에게 금요일 휴무 안내 메일','todo',${q(W)},'',${now-3600e3},${now-600e3});\n`;
sql += `insert or replace into task(id,title,detail,status,assignee_id,result,created_at,updated_at) values('demo-task-q','금요일 휴무 안내문 초안','휴무 안내문 세 줄 초안','todo',${q(K)},'',${now-3600e3},${now-300e3});\n`;
sql += `insert or replace into schedule values('sch-demo',${q(W)},'휴무 안내 메일 정리','07:00','[0,1,2,3,4,5,6]','밤사이 온 휴무 문의 메일을 정리해 초안만 만들어 주세요. 보내지는 마세요.',1,'2026-12-20');\n`;
for (const r of runs) sql += `insert or replace into schedule_run values(${q(r.id)},'sch-demo',${q(W)},${q(r.date)},${r.startedAt},${q(r.result)},${q(JSON.stringify(r))});\n`;
sql += `insert into setting values('scheduleAliveAt',${now}) on conflict(key) do update set value=excluded.value;\n`;
process.stdout.write(sql);
console.error('SUMMARY:', summary, summary.length);
