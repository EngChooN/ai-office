// 지금 상태: 직원 상태·자리, 기다리는 결재
import { connect, ids } from './c.mjs'
const p = await connect()
console.log(await p.evaluate(async (ids) => { const s = await window.office.snapshot(), pos = Object.fromEntries(window.office3d.stats().people.map((q) => [q.id, q.act + ':' + q.spot.slice(0, 7) + (q.isWalking ? '>' : '')])); return s.staff.map((x) => `${x.name}/${x.status}/${pos[x.id]}/${x.approvals.map((a) => a.toolName + ' ' + (a.summary ?? '').slice(0, 80))}`).join('\n') + '\n' + (await window.office.chatPage(ids.pr, { limit: 4 })).messages.map((m) => m.id + ' ' + m.reportKind + ' ' + m.text.slice(0, 200)).join('\n') }, ids)); process.exit(0)
