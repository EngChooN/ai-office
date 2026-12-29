const { connect } = require('./c.js'); const fs = require('fs')
const v = process.argv[2]; const ids = JSON.parse(fs.readFileSync(`/tmp/aqsc/ids-${v}.json`)); const room = 'lab:' + ids.lab.id
const sleep = ms => new Promise(r => setTimeout(r, ms))
;(async () => {
  const p = await connect()
  await p.evaluate(() => window.office.setAutoFull(false))
  const c0 = await p.evaluate(async r => Math.max(0, ...(await window.office.chatPage(r, { limit: 100 })).messages.map(m => m.id)), room)
  await p.evaluate(r => { void window.office.sendChat('메모 내용을 고치는 기능 만들어 줘.', [], r, 'wait') }, room)
  const t = Date.now(); const seen = []; let changed = Date.now(), sig = ''
  while (Date.now() - t < 420000) {
    await sleep(3000)
    const s = await p.evaluate(async () => { const s = await window.office.snapshot(); return { staff: s.staff.map(x => ({ name: x.name, status: x.status, ap: x.approvals.map(a => ({ id: a.id, tool: a.toolName, summary: a.summary })) })), tasks: s.tasks.map(t => ({ id: t.id, title: t.title, status: t.status, plan: t.plan?.status })) } })
    for (const x of s.staff) for (const a of x.ap) {
      if (seen.some(y => y.id === a.id)) continue
      seen.push({ ...a, who: x.name, sec: Math.round((Date.now() - t) / 1000) })
      await sleep(5000)
      const isPlan = /propose_plan/.test(a.tool)
      await p.evaluate(([id]) => window.office.decide(id, true), [a.id])
      changed = Date.now()
    }
    // 계획 결재 (결재함의 기획안)
    const chat = await p.evaluate(async r => (await window.office.chatPage(r, { limit: 100 })).messages, room)
    for (const m of chat.filter(m => m.id > c0 && m.plan)) if (!seen.some(y => y.id === 'plan' + m.plan.taskId)) {
      const waited = s.staff.every(x => x.name !== '정개발' || x.status !== 'working')
      await sleep(8000)
      const ok = await p.evaluate(([id]) => window.office.reviewPlan(id, true, ''), [m.plan.taskId])
      seen.push({ id: 'plan' + m.plan.taskId, tool: 'plan', devWaited: waited, ok }); changed = Date.now()
    }
    const g = JSON.stringify([chat.length, s.staff.map(x => x.status)]); if (g !== sig) { sig = g; changed = Date.now() }
    if (!s.staff.some(x => x.status === 'working' || x.ap.length) && Date.now() - changed > 30000) break
  }
  const chat = await p.evaluate(async r => (await window.office.chatPage(r, { limit: 100 })).messages, room)
  const out = { v, sec: Math.round((Date.now() - t) / 1000), seen, chat: chat.filter(m => m.id > c0).sort((a, b) => a.id - b.id).map(m => ({ from: m.from, plan: !!m.plan, text: m.text })) }
  fs.writeFileSync(`/tmp/aqsc/flow-${v}.json`, JSON.stringify(out, null, 1))
  console.log(v, out.sec, JSON.stringify(seen.map(a => [a.tool, a.who, a.sec, a.devWaited, a.ok, (a.summary || '').slice(0, 60)])))
  for (const m of out.chat) console.log(' ', m.from.slice(0, 6), m.plan ? 'PLAN' : '', m.text.slice(0, 130).replace(/\n/g, ' '), m.text.includes('확인한 것') ? '[확인한 것]' : '')
  process.exit(0)
})().catch(e => { console.error(e); process.exit(1) })
