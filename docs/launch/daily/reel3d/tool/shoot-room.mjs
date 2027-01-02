// 찍기 2: 단체방에 한 줄 보내고 보고가 올 때까지 이어서 찍기(room). 실제 AI가 답한다. 최대 45초
import { D, p, size, wait, clean, record, mark, tap, ids } from './act.mjs'
import { openRoom } from './nav.mjs'
const text = process.argv[2] ?? '지난달 지출 정리해 줘'
const now = () => p.evaluate(async (ids) => {
  const s = await window.office.snapshot(), x = s.staff.find((x) => x.id === ids.lead)
  return { status: x.status, ask: x.approvals.length, last: (await window.office.chatPage(ids.team, { limit: 3 })).messages.at(-1) }
}, ids)
await clean(false); await size(360, 640, 3); await openRoom('카페 운영팀')
let s
await record('room', 1080, 1920, async () => {
  const w = p.locator('[data-office-window="chat"]')
  await wait(500); await tap(w.locator('textarea').first(), 'focus'); await wait(250); mark('type')
  for (const ch of text) { await p.keyboard.insertText(ch); await wait(75) }
  mark('typed'); await wait(450)
  await tap(w.getByRole('button', { name: /보내기|전송/ }).last(), 'send'); await p.mouse.move(20, 400)
  for (let i = 0; i < 180; i++) { s = await now(); if (s.ask || (s.last.reportKind === 'final' && s.status === 'idle')) break; await wait(200) }
  mark('came'); await wait(4500)
})
console.log(JSON.stringify(s)); await p.screenshot({ path: `${D}/work/report.png`, scale: 'css' }); process.exit(0)
