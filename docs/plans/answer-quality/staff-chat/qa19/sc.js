// node run.js scenes.json  — 장면을 차례로 보내고 새로 생긴 글을 out.jsonl에 쌓는다
const fs = require('fs'); const { connect } = require('./c.js')
const ids = JSON.parse(fs.readFileSync('/tmp/aq19/ids-after.json')); const room = 'lab:' + ids.lab.id
const sleep = ms => new Promise(r => setTimeout(r, ms))
;(async () => {
  const p = await connect()
  const state = () => p.evaluate(async ([ids, room]) => {
    const o = window.office; const s = await o.snapshot(); const chat = (await o.chatPage(room, { limit: 100 })).messages; const logs = {}
    for (const k of ['lead', 'dev', 'gpt']) logs[k] = (await o.getRecord(ids[k])).logs
    return { staff: s.staff.map(x => ({ id: x.id, name: x.name, status: x.status, ap: x.approvals.map(a => ({ id: a.id, tool: a.toolName })) })), chat, logs, tasks: s.tasks.map(t => ({ id: t.id, title: t.title, status: t.status })) }
  }, [ids, room])
  const max = a => a.reduce((m, x) => Math.max(m, x.id), 0)
  const send = (it, q, extra) => p.evaluate(([isRoom, id, q, room, rt, tg]) => { void (isRoom ? window.office.sendChat(q, [], room, 'wait', rt, tg) : window.office.instruct(id, q)) }, [!!it.room, ids[it.to], q, room, extra?.replyTo, extra?.target])
  for (const it of JSON.parse(fs.readFileSync(process.argv[2]))) {
    const b = await state(); const t = Date.now()
    let extra; if (it.reply) { extra = { replyTo: it.reply, target: { kind: 'task', taskId: it.task, inThread: true } } }
    if (it.thread) { const task = b.tasks.find(t => t.id === it.taskId) || b.tasks[0]; extra = { target: { kind: 'task', taskId: task.id, inThread: true } } }
    await send(it, it.q, extra)
    let cur, sig = '', changed = t, during = it.during; const ap = []
    while (Date.now() - t < 600000) {
      await sleep(1500); cur = await state()
      for (const s of cur.staff) for (const a of s.ap) if (!ap.includes(a.id)) { ap.push(a.id); await p.evaluate(id => window.office.decide(id, true), a.id) }
      if (during && Date.now() - t > 12000 && cur.staff.find(s => s.id === ids[it.to]).status === 'working') { await send(it, during); during = null; changed = Date.now() }
      const busy = cur.staff.some(s => s.status === 'working' || s.status === 'starting' || s.ap.length)
      const g = JSON.stringify([max(cur.chat), Object.values(cur.logs).map(max), busy]); if (g !== sig) { sig = g; changed = Date.now() }
      if (!busy && Date.now() - changed > 18000) break
    }
    const name = id => (cur.staff.find(s => s.id === id) || {}).name || id
    const rec = { id: it.id, q: it.q, during: it.during, sec: Math.round((Date.now() - t) / 1000),
      chat: cur.chat.filter(m => m.id > max(b.chat)).sort((a, b) => a.id - b.id).map(m => ({ id: m.id, from: name(m.from), text: m.text })),
      logs: Object.fromEntries(Object.entries(cur.logs).map(([k, l]) => [k, l.filter(x => x.id > max(b.logs[k])).sort((a, b) => a.id - b.id).map(x => ({ type: x.type, text: x.text }))])),
      tasks: cur.tasks }
    fs.appendFileSync('/tmp/aq19/out.jsonl', JSON.stringify(rec) + '\n')
    console.log('=====', it.id, rec.sec + 's', it.q)
    for (const m of rec.chat) console.log('  [방]', m.from, '|', m.text.slice(0, it.full || 500))
    for (const k in rec.logs) for (const l of rec.logs[k]) if (l.type !== 'instruction' && !it.room) console.log('  [창', k, l.type, ']', l.text.slice(0, 500))
  }
  process.exit(0)
})().catch(e => { console.error(e); process.exit(1) })
