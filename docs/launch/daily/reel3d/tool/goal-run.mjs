// 목표의 할 일을 차례로 실제로 시킨다. 질문은 첫 선택지(추천)로, 결재는 허용으로 답한다
import { connect } from './c.mjs'
const p = await connect(), T = Date.now(); let was = ''
while (Date.now() - T < +process.argv[2] * 1000) {
  const r = await p.evaluate(async () => {
    const o = window.office, s = await o.snapshot(), out = []
    for (const x of s.staff) for (const a of x.approvals) { if (a.questions) { const ans = Object.fromEntries(a.questions.map((q) => [q.question, q.options[0].label])); out.push('물음 ' + JSON.stringify(ans)); await o.answerQuestion(a.id, ans) } else { out.push('허용 ' + a.toolName); await o.decide(a.id, true) } }
    const st = Object.values(s.office3d.starts ?? {}).at(-1), ts = st.steps.map((id) => s.tasks.find((t) => t.id === id))
    for (const t of ts) if (t.status === 'review') await o.updateTask(t.id, { status: 'done' })
    const next = ts.find((t) => t.status !== 'done')
    if (next?.status === 'todo' && s.staff.every((x) => x.id !== next.assigneeId || x.status === 'idle')) { out.push('시작 ' + next.title); await o.assignTask(next.id, next.assigneeId) }
    return { t: ts.map((t) => t.status).join(), out, isEnd: !next }
  })
  const k = JSON.stringify(r); if (k !== was) console.log(Math.round((Date.now() - T) / 1000), k); was = k
  if (r.isEnd) break; await p.waitForTimeout(1500)
}
process.exit(0)
