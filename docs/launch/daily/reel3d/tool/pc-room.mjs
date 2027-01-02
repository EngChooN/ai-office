// PC 찍기 2: 왼쪽에 팀 책상, 오른쪽에 단체방을 연 채 한 줄 보내고 → 일하고 → 보고가 올 때까지 이어서. 실제 AI가 답한다
// 앞 촬영의 질문 알림이 남아 있으면 멈춘다 (한 번 더 pc-reset.sh)
// 옆 홍보팀에는 글쓰기 일을 먼저 맡겨 책상에 앉아 있게 한다 (카페 운영팀 방에는 섞이지 않는다. 글에 밝힌다)
import { D, p, wait, record, mark, ids } from './act.mjs'
import { closeAll } from './nav.mjs'
import { go, at } from './cam.mjs'
import { PW, PH, READ, px, pcSize, cursor, clickOn, beside, enter, openTeam, chat } from './pc.mjs'
const text = process.argv[2] ?? '지난달 지출 정리해 줘'
const now = () => p.evaluate(async (ids) => {
  const s = await window.office.snapshot(), x = s.staff.find((x) => x.id === ids.lead)
  return { status: x.status, ask: x.approvals.length, all: ['lead', 'acc', 'stock', 'cs'].map((k) => s.staff.find((x) => x.id === ids[k]).status).join(), last: (await window.office.chatPage(ids.team, { limit: 3 })).messages.at(-1) }
}, ids)
await pcSize(READ); await closeAll(); await enter(); await openTeam('카페 운영팀')
// 팀장은 명령을 돌리지 않으므로 자료 이름을 지침에 적어 둔다 (안 적으면 이름을 짐작하다 되묻는다)
await p.evaluate(async (ids) => {
  const s = (await window.office.snapshot()).staff.find((x) => x.id === ids.lead), rule = ' 카페 지출 자료는 작업 폴더에 달마다 "지출-12월.csv" 같은 이름으로 있다.'
  if (!s.systemPrompt.includes(rule)) await window.office.updateStaff(ids.lead, { systemPrompt: s.systemPrompt + rule })
}, ids)
await p.evaluate(async (ids) => {
  const q = { mk: '카페 홍보 달력을 하루 두 문장씩 60일치 글로만 써 줘', des: '카페 메뉴판 꾸미는 법 60가지를 두 문장씩 글로만 써 줘', dev: '카페 웹사이트에 넣을 안내 글 60개를 두 문장씩 글로만 써 줘', wr: '카페 소식 글 60개를 두 문장씩 글로만 써 줘' }
  for (const t of ['', ' 이번에는 겨울 편으로.']) await Promise.all(Object.entries(q).map(([k, x]) => window.office.instruct(ids[k], x + t)))
}, ids)
const DESK = { x: -3.4, z: -8 }, crew = ['mk', 'des', 'dev', 'wr']
for (let i = 0; i < 120; i++) { await wait(250); if ((await Promise.all(crew.map(at))).every((q) => Math.hypot(q.x - DESK.x, q.z - DESK.z) < 2.6)) break }
await wait(1200); console.log('홍보팀 자리', JSON.stringify(await Promise.all(crew.map(at))), (await now()).all)
await go(await beside('wr', 712, { ...DESK, zoom: 2.3, down: 0.6 })); await cursor(PW * 0.5, PH * 0.7); await wait(500)
if (await p.getByText('물어봐요').count() || (await now()).status !== 'idle') throw new Error('앞 촬영의 질문이 남아 있음')
let s
await record('pc-room', ...px(READ), async () => {
  mark('start'); await wait(700); await clickOn(chat.locator('textarea').first(), 'focus'); await cursor(PW - 130, PH - 105, 350); await wait(400); mark('type')
  for (const ch of text) { await p.keyboard.insertText(ch); await wait(75) }
  mark('typed'); await wait(350)
  await clickOn(chat.getByRole('button', { name: /보내기|전송/ }).last(), 'send', 550); await wait(500); await cursor(PW * 0.5, PH * 0.6, 500); await p.mouse.move(PW * 0.5, 60)
  for (let i = 0; i < 180; i++) {
    s = await now()
    if (s.ask || (s.last.reportKind === 'final' && s.status === 'idle')) break; await wait(200)
  }
  mark('came'); await wait(4500)
})
console.log(JSON.stringify(s)); await p.screenshot({ path: `${D}/work/pc2.png`, scale: 'css' }); process.exit(0)
