import { connect, ids } from './c.mjs'
const p = await connect()
console.log(JSON.stringify(await p.evaluate(async (t) => { const s = await window.office.snapshot(); return { staff: s.staff.map((x) => [x.name, x.status, x.approvals.length]), tasks: s.tasks?.map((t) => [t.title, t.status]), room: (await window.office.chatPage(t, { limit: 12 })).messages.map((m) => [m.id, m.staffId ?? '대표', m.reportKind, m.text]) } }, ids.team), null, 0))
process.exit(0)
