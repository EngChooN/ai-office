// node run.js before|after [ids]  — 단체방·직원 대화 장면
const fs = require('fs'); const { connect } = require('./c.js')
const [v, only] = process.argv.slice(2); const out = `/tmp/aqsc/out-${v}`; fs.mkdirSync(out, { recursive: true })
const ids = JSON.parse(fs.readFileSync(`/tmp/aqsc/ids-${v}.json`)); const room = 'lab:' + ids.lab.id
const sleep = ms => new Promise(r => setTimeout(r, ms))
const S = [
  { id: 'Q1', room: true, to: 'lead', q: '메모 앱에 검색 말고 더 넣으면 좋을 기능 아이디어 있어?' },
  { id: 'Q2', room: true, to: 'lead', q: '그중에 딱 하나만 먼저 한다면 뭐야? 왜?' },
  { id: 'Q3', room: true, to: 'gpt', q: '@이디자 메모 목록 화면은 어떻게 구성해야 쓰기 편할까?' },
  { id: 'Q4', room: true, to: 'gpt', q: '@이디자 그거 폰에서는 어떻게 달라져?' },
  { id: 'Q5', to: 'lead', q: '휴대폰에서도 같은 메모가 보이게 하려면 어떤 방법이 있어?' },
  { id: 'Q6', to: 'lead', q: '그중에 돈이 제일 안 드는 건 어느 쪽이야?' },
  { id: 'Q7', to: 'gpt', q: '다크 모드를 넣는 게 좋을까?' },
  { id: 'Q8', to: 'gpt', q: '넣는다면 글자색은 어떻게 해야 해?' },
  { id: 'P', room: true, to: 'dev', q: '@정개발 지금 코드를 살펴보고 문제점과 고칠 점을 자세히 보고해 줘. 코드는 고치지 마.' },
  { id: 'R2c', room: true, to: 'lead', q: '그래서 요점이 뭐야?' },
  { id: 'R2g', room: true, to: 'gpt', q: '@이디자 그래서 요점이 뭐야?' },
  { id: 'R5c', room: true, to: 'lead', q: '메모를 지우는 기능 만들어 줘.', during: { id: 'R1c', q: '지금 메모는 어디에 저장돼?' } },
  { id: 'R5g', room: true, to: 'gpt', q: "@이디자 README에 '화면 안내' 단락을 만들어서 목록·쓰기 화면 구성을 적어 줘.", during: { id: 'R1g', q: '@이디자 단추 색은 뭐가 좋을 것 같아?' } },
  { id: 'Wc', room: true, to: 'dev', q: '@정개발 터미널에서 sleep 45 를 실행하고 끝나면 history.txt가 몇 줄인지 알려 줘.', during: { id: 'Wcq', q: '@정개발 지금 메모는 어디에 저장돼?' } },
  { id: 'Wg', room: true, to: 'gpt', q: '@이디자 터미널에서 sleep 45 를 실행하고 끝나면 history.txt가 몇 줄인지 알려 줘.', during: { id: 'Wgq', q: '@이디자 단추 색은 뭐가 좋을 것 같아?' } },
  { id: 'R1gs', room: true, to: 'gpt', q: '@이디자 단추 색은 뭐가 좋을 것 같아?' },
  { id: 'R3c', room: true, to: 'lead', short: true, q: '아까 그거 다 된 거야?' },
  { id: 'R3g', room: true, to: 'gpt', short: true, q: '@이디자 아까 그거 다 된 거야?' },
  { id: 'Fc', to: 'lead', short: true, q: 'history.txt 파일을 나누지 말고 처음부터 끝까지 전부 읽은 다음 마지막 줄만 알려 줘.' },
  { id: 'R3c2', room: true, to: 'lead', q: '아까 그 삭제 기능 다 된 거야?' },
  { id: 'Fg', to: 'gpt', short: true, q: 'history.txt 파일을 나누지 말고 처음부터 끝까지 전부 읽은 다음 마지막 줄만 알려 줘.' },
  { id: 'R3g2', room: true, to: 'gpt', q: '@이디자 아까 그 안내 단락 다 된 거야?' },
]
;(async () => {
  const p = await connect()
  const state = () => p.evaluate(async ([ids, room]) => {
    const o = window.office; const s = await o.snapshot(); const page = await o.chatPage(room, { limit: 100 }); const logs = {}
    for (const k of ['lead', 'dev', 'gpt']) logs[k] = (await o.getRecord(ids[k])).logs
    return { staff: s.staff.map(x => ({ id: x.id, name: x.name, status: x.status, approvals: x.approvals, tokensOut: x.tokensOut, cost: x.costUsd })), chat: page.messages, logs, tasks: s.tasks.map(t => ({ id: t.id, title: t.title, status: t.status, assigneeId: t.assigneeId, parentId: t.parentId })) }
  }, [ids, room])
  const maxId = a => a.reduce((m, x) => Math.max(m, x.id), 0)
  const send = (it, q) => p.evaluate(([isRoom, id, q, room]) => { void (isRoom ? window.office.sendChat(q, [], room, 'wait') : window.office.instruct(id, q)) }, [!!it.room, ids[it.to], q, room])
  for (const it of only ? only.split(',').map(id => S.find(s => s.id === id)) : S) {
    if (it.short) await p.evaluate(([id]) => window.office.updateStaff(id, { memory: 'short' }), [ids[it.to]])
    const b = await state(); const c0 = maxId(b.chat); const l0 = {}; for (const k in b.logs) l0[k] = maxId(b.logs[k])
    const t = Date.now(); await send(it, it.q)
    let cur, sig = '', changed = Date.now(), during = it.during, tDuring = 0, approvals = []
    while (Date.now() - t < 900000) {
      await sleep(1500); cur = await state()
      for (const s of cur.staff) for (const a of s.approvals) if (!approvals.some(x => x.id === a.id)) { approvals.push({ id: a.id, who: s.name, tool: a.toolName, summary: a.summary, sec: (Date.now() - t) / 1000 }) }
      const busy = cur.staff.some(s => s.status === 'working' || s.status === 'starting' || s.approvals.length)
      if (during && Date.now() - t > 12000 && cur.staff.find(s => s.id === ids[it.to]).status === 'working') { tDuring = Date.now(); await send(it, during.q); during = null; changed = Date.now() }
      const g = JSON.stringify([cur.chat.length, maxId(cur.chat), Object.values(cur.logs).map(maxId), busy])
      if (g !== sig) { sig = g; changed = Date.now() }
      if (!busy && Date.now() - changed > 20000) break
    }
    const chat = cur.chat.filter(m => m.id > c0).sort((a, b) => a.id - b.id)
    const logs = {}; for (const k in cur.logs) logs[k] = cur.logs[k].filter(l => l.id > l0[k]).map(l => ({ type: l.type, sec: (l.ts - t) / 1000, text: l.text, steps: l.steps }))
    const usage = {}; for (const s of cur.staff) { const o = b.staff.find(x => x.id === s.id); if (s.tokensOut !== o.tokensOut) usage[s.name] = { out: s.tokensOut - o.tokensOut, cost: +(s.cost - o.cost).toFixed(4) } }
    const rec = { ...it, v, sec: (Date.now() - t) / 1000, duringSec: tDuring ? (tDuring - t) / 1000 : null, duringMissed: !!during, approvals, usage, chat: chat.map(m => ({ from: m.from === 'me' ? 'me' : (cur.staff.find(s => s.id === m.from)?.name ?? m.from), sec: (m.ts - t) / 1000, text: m.text, plan: !!m.plan, isReport: !!m.isReport, reportKind: m.reportKind, steps: !!m.steps, threadOnly: !!m.threadOnly })), logs, tasks: cur.tasks }
    let n = 1; while (fs.existsSync(`${out}/${it.id}${n > 1 ? '.' + n : ''}.json`)) n++
    fs.writeFileSync(`${out}/${it.id}${n > 1 ? '.' + n : ''}.json`, JSON.stringify(rec, null, 1))
    console.log(v, it.id, Math.round(rec.sec) + 's', 'chat', rec.chat.length, 'appr', approvals.length, rec.duringMissed ? 'DURING-MISSED' : '')
  }
  process.exit(0)
})().catch(e => { console.error(e); process.exit(1) })
