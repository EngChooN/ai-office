// node extra.js  — 답장, 업무 대화방, 여러 명 부르기 장면 (run.js 로 장면을 돌린 뒤)
const fs = require('fs'); const { connect } = require('./c.js')
const ids = JSON.parse(fs.readFileSync('/tmp/aqsc/ids-after.json')); const room = 'lab:' + ids.lab.id
const sleep = ms => new Promise(r => setTimeout(r, ms))
;(async () => {
  const p = await connect()
  const snap = () => p.evaluate(async ([ids, room]) => { const o = window.office; const s = await o.snapshot(); const page = await o.chatPage(room, { limit: 100 }); const logs = {}; for (const k of ['lead', 'dev', 'gpt']) logs[k] = (await o.getRecord(ids[k])).logs; return { busy: s.staff.some(x => x.status === 'working' || x.status === 'starting'), chat: page.messages, logs, tasks: s.tasks.map(t => ({ id: t.id, title: t.title, status: t.status, assigneeId: t.assigneeId })) } }, [ids, room])
  const max = a => a.reduce((m, x) => Math.max(m, x.id), 0)
  const run = async (name, args) => {
    const b = await snap()
    await p.evaluate(a => { void window.office.sendChat(a.q, [], a.room, 'wait', a.replyTo, a.target) }, args)
    let cur, t = Date.now(), sig = '', changed = t
    while (Date.now() - t < 300000) { await sleep(1500); cur = await snap(); const g = JSON.stringify([cur.busy, Object.values(cur.logs).map(max)]); if (g !== sig) { sig = g; changed = Date.now() } if (!cur.busy && Date.now() - changed > 15000) break }
    console.log('=====', name, args.q, JSON.stringify(args.replyTo ?? args.target ?? ''))
    for (const k in cur.logs) for (const l of cur.logs[k].filter(l => l.id > max(b.logs[k]) && (l.type === 'instruction' || l.type === 'reply'))) console.log('--', k, l.type, l.type === 'instruction' ? l.text.slice(0, 700) : l.text.slice(0, 500))
  }
  let s = await snap()
  if (!process.env.SKIP_REPLY) {
  // 가장 최근 글이 아닌 옛 긴 보고에 답장
  const report = s.chat.filter(m => m.from === ids.dev && m.text.length > 600).sort((a, b) => a.id - b.id)[0]
  console.log('reply target', report.id, report.text.slice(0, 200))
  await run('답장', { q: '@이디자 그래서 요점이 뭐야?', room, replyTo: report.id })
  }
  s = await snap()
  const task = (s.tasks.find(t => /삭제|지우/.test(t.title)) ?? s.tasks[0])
  console.log('task', JSON.stringify(task), JSON.stringify(s.tasks.map(t => t.title)))
  await run('업무 대화방', { q: '그래서 요점이 뭐야?', room, target: { kind: 'task', taskId: task.id, inThread: true } })
  await run('여러 명', { q: '@이디자 @정개발 그래서 요점이 뭐야?', room })
  process.exit(0)
})().catch(e => { console.error(e); process.exit(1) })
