// 예시 회사의 결재를 바로 허용하며 지켜본다. node auto.mjs 초
import { connect, ids } from './c.mjs'
const p = await connect(), T = Date.now(); let seen = ''
while (Date.now() - T < +process.argv[2] * 1000) {
  const r = await p.evaluate(async (ids) => { const s = await window.office.snapshot(); let n = []; for (const x of s.staff) for (const a of x.approvals) if (!a.questions) { n.push(a.toolName + ' ' + (a.summary ?? '').slice(0, 60)); await window.office.decide(a.id, true) }
    const m = (await window.office.chatPage(ids.pr, { limit: 1 })).messages.at(-1); return [n.join('|'), s.staff.filter((x) => x.status !== 'idle').map((x) => x.name + x.status).join(), m.id + ' ' + m.reportKind + ' ' + m.text.slice(0, 260), JSON.stringify(s.checks ?? s.tasks.map((t) => [t.status, t.check]))].join('\n  ') }, ids)
  if (r !== seen) { seen = r; console.log(Math.round((Date.now() - T) / 1000), r) } await p.waitForTimeout(700)
}
process.exit(0)
