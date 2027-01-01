// 사무실 이야기 편 찍기: 단체방에 게임을 부탁해 완료 보고가 올 때까지 한 번에 이어 찍는다. 모두 실제 AI가 한다.
//   st-room(보내기→착수→질문→답) · st-step(업무 대화방의 착수·중간 보고) · st-work(책상) · st-play(쉬는 직원) · st-walk(대표실로 걸어와 승인) · st-check(확인·만세) · st-final(완료 보고→게임 열기) · st-rest(쉬러 감)
import { D, p, wait, record, later, mark, ids } from './act.mjs'
import { join } from './join.mjs'
import { closeAll, pointOf } from './nav.mjs'
import { go, at } from './cam.mjs'
import { PW, PH, READ, MOVE, px, pcSize, cursor, clickAt, clickOn, enter, openTeam, chat } from './pc.mjs'
const text = process.argv[2] ?? '새해 복주머니 받기 게임 만들어 줘', TEAM = '게임 만들기 팀', T = Date.now()
const log = (...a) => console.log(((Date.now() - T) / 1000).toFixed(1), ...a)
const hide = () => p.evaluate(() => { document.getElementById('pc-cursor')?.style.setProperty('opacity', 0) })
const show = () => p.evaluate(() => { document.getElementById('pc-cursor')?.style.setProperty('opacity', 1) })
const now = () => p.evaluate(async (ids) => {
  const s = await window.office.snapshot(), m = (await window.office.chatPage(ids.pr, { limit: 30 })).messages, of = (k) => s.staff.find((x) => x.id === ids[k])
  return { st: Object.fromEntries(['mk', 'des', 'dev'].map((k) => [k, of(k).status])), ap: s.staff.flatMap((x) => x.approvals.map((a) => ({ id: a.id, who: x.id, tool: a.toolName, q: !!a.questions }))), n: m.length, kinds: m.map((x) => `${x.from?.slice(0, 4)}:${x.reportKind ?? ''}`), last: m.at(-1)?.text.slice(0, 120), checks: of('dev').checks ?? [] }
}, ids)
/** 조건이 될 때까지. 기다리는 동안 auto면 결재를 바로 허용한다 */
const until = async (f, sec, auto = false) => {
  for (const t = Date.now(); Date.now() - t < sec * 1000; ) {
    const s = await now()
    if (f(s)) return s
    if (auto) for (const a of s.ap) if (!a.q) { log('자동 허용', a.tool); await p.evaluate((id) => window.office.decide(id, true), a.id) }
    await wait(150)
  }
  throw new Error(`기다리다 지남: ${f}`)
}
/** 화면에 나오는 파일 위치를 회색 띠로 가린다 (글은 고치지 않는다) */
const mask = () => p.evaluate(() => {
  if (window.__mask) return
  const st = document.createElement('style'); st.textContent = '::highlight(path){color:transparent;background:#c9c7d4}'; document.head.append(st)
  const run = () => {
    const rs = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let n = w.nextNode(); n; n = w.nextNode()) for (const m of n.data.matchAll(/(\/private)?\/tmp\/[^\s]+/g)) { const r = new Range(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length); rs.push(r) }
    CSS.highlights.set('path', new Highlight(...rs)); window.__mask = requestAnimationFrame(run)
  }
  run()
})
/** 바닥 자리 q가 화면 가로 x에 오게 하는 카메라 자리 */
const beside = (q, x, to) => p.evaluate(([q, x, to]) => {
  const s = window.office3d, r = s.canvas.getBoundingClientRect(), V = s.camera.position, c = Math.cos(s.yaw), n = Math.sin(s.yaw)
  const d = to.down ?? 0; s.goal = null; s.zoomTo = null
  const look = (k) => { s.center.x = to.x + k * c - d * n; s.center.z = to.z - k * n - d * c; s.zoom = to.zoom; s.fastUntil = performance.now() + 1500; return new Promise((g) => setTimeout(() => { s.camera.updateMatrixWorld(); const v = V.clone().set(q.x, 0.8, q.z).project(s.camera); g(r.x + ((v.x + 1) / 2) * r.width) }, 350)) }
  return look(0).then(async (a) => { const b = await look(1), k = (x - a) / (b - a); await look(k); return { ...to, x: to.x + k * c, z: to.z - k * n } })
}, [q, x, to])
/** 직원을 따라가는 카메라 */
const follow = (k, zoom, down, ease = 0.06) => p.evaluate(([id, zoom, down, ease]) => {
  const s = window.office3d; window.__follow = true; s.goal = null; s.zoomTo = null
  const step = () => { if (!window.__follow) return; const o = s.people.objectOf(id).position; s.center.x += (o.x - down * Math.sin(s.yaw) - s.center.x) * ease; s.center.z += (o.z - down * Math.cos(s.yaw) - s.center.z) * ease; s.zoom += (zoom - s.zoom) * ease; s.fastUntil = performance.now() + 1500; requestAnimationFrame(step) }
  step()
}, [ids[k], zoom, down, ease])
const unfollow = () => p.evaluate(() => { window.__follow = false })
const PLAY = { x: 0.3, z: 4.6 }

await pcSize(READ); await closeAll(); await enter(); await mask()
// 팀 책상 네 자리의 가운데
const DESK = await p.evaluate((id) => { const q = window.office3d.people.place.seats.get('work:' + id).desks.slice(0, 4); return { x: q.reduce((a, v) => a + v.x, 0) / q.length, z: q.reduce((a, v) => a + v.z, 0) / q.length } }, ids.pr)
log('책상', JSON.stringify(DESK)); await openTeam(TEAM)
if ((await now()).ap.length) throw new Error('앞 촬영의 결재가 남음')
await beside(DESK, 706, { ...DESK, zoom: 2.3, down: 0.6 }); await cursor(PW * 0.5, PH * 0.7); await wait(500)
await record('st-room', ...px(READ), async () => {
  mark('start'); await wait(600); await clickOn(chat.locator('textarea').first(), 'focus'); await cursor(PW - 90, PH * 0.66, 350); await wait(450); mark('type') // 입력칸을 크게 비추므로 화살표를 비켜 둔다
  for (const ch of text) { await p.keyboard.insertText(ch); await wait(65) }
  mark('typed'); await wait(350)
  await clickOn(chat.getByRole('button', { name: /보내기|전송/ }).last(), 'send', 500); await cursor(PW * 0.72, PH * 0.9, 500); await p.mouse.move(PW * 0.5, 60)
  const n = (await now()).n
  await until((s) => s.kinds.some((k, i) => i > 0 && k.startsWith(ids.mk.slice(0, 4))), 60); mark('begin')
  await until((s) => s.ap.some((a) => a.q), 60); mark('ask'); await wait(2400)
  const card = chat.getByRole('button').filter({ hasText: /추천/ }).first()
  await clickOn((await card.count()) ? card : chat.locator('button').filter({ hasText: /./ }).nth(3), 'answer', 700); await hide(); await p.mouse.move(PW * 0.5, 60); await wait(2000); mark('answered')
}, true)
log('답함', JSON.stringify((await now()).kinds))
// 업무 대화방을 열어 중간 보고가 올라오는 것을 찍는다
await chat.getByText(/업무 1개 진행 중/).first().click(); await wait(700)
await p.getByText(text, { exact: true }).last().click(); await wait(900)
await record('st-step', ...px(READ), async () => {
  mark('start'); await until((s) => s.kinds.some((k) => k.endsWith(':step')), 90); mark('step'); await wait(4500)
}, true)
await p.screenshot({ path: `${D}/work/s-step.png`, scale: 'css' }); log('중간 보고')
await pcSize(MOVE); await closeAll()
await until((s) => s.st.dev === 'working', 60)
let asked = false; const isAsked = async () => (asked ||= (await now()).ap.some((a) => a.who === ids.dev))
for (let i = 0; i < 40 && !asked; i++) { const q = await at('dev'); if (Math.hypot(q.x - DESK.x, q.z - DESK.z) < 2.4) break; await wait(250); await isAsked() }
await go({ ...DESK, zoom: 2.3, down: 0.8 }); await wait(900)
if (!await isAsked()) await record('st-work', ...px(MOVE), async () => { mark('start'); await go({ ...DESK, zoom: 3, down: 0.7 }, 4800) }, true)
// 일하는 동안 다른 직원들은 쉰다: 기구를 둘 이상 쓰고 있을 때 찍는다
await go({ ...PLAY, zoom: 2.3, down: 1 }); await wait(500)
let best = 1
for (let i = 0; !await isAsked(); i++) {
  const busy = await p.evaluate(() => [...window.office3d.people.actors.values()].filter((a) => a.trip?.play?.isOn).length)
  if (i % 20 === 0) log('노는 사람', busy)
  if (i > 8 && busy > best) { best = busy; await go({ ...PLAY, zoom: 1.95, down: 1 }); await wait(300); await record('st-play' + busy, ...px(MOVE), async () => { mark('start'); await go({ ...PLAY, zoom: 2.4, down: 0.9 }, 4600) }, true) }
  await wait(150); if (i > 1200) throw new Error('결재가 안 올라옴')
}
// 결재가 올라온 순간부터: 직원을 따라 대표실까지 간 뒤, 눌러서 승인한다
const q0 = await at('dev'); await go({ ...q0, zoom: 2.3, down: 0.6 }); await follow('dev', 2.5, 0.6)
log('결재', JSON.stringify(q0))
await record('st-walk', ...px(MOVE), async () => {
  mark('start')
  for (let i = 0, last = ''; i < 120; i++) { const q = await at('dev'), k = `${q.x.toFixed(2)},${q.z.toFixed(2)}`; if (k === last && q.z > 4) break; last = k; await wait(200) }
  mark('there'); await wait(2600); await unfollow(); await show()
  const [x, y] = await pointOf('dev'); await cursor(x + 130, y + 150); await wait(80); await clickAt(x + 2, y + 32, 'staff', 600); await wait(700); mark('panel')
  const b = p.locator('[data-office-ask]').getByRole('button', { name: '승인', exact: true }); await wait(1900); await clickOn(b, 'approve', 700); await hide(); await p.mouse.move(PW * 0.5, 30)
  await wait(4500); mark('back')
}, true)
await p.screenshot({ path: `${D}/work/s-walk.png`, scale: 'css' }); log('승인함')
await closeAll(); await p.keyboard.press('Escape')
// 확인 직원이 오면 찍고, 통과하면 만세
await go({ ...DESK, zoom: 3, down: 0.5 })
const stage = (s) => { const c = s.checks.at(-1); return !c ? 'none' : JSON.stringify(c) }
log('확인 기다림'); let s = await until((s) => s.checks.length > 0 || s.st.dev === 'idle', 300, true); log('확인', stage(s))
if (s.checks.length) {
  await wait(1500)
  // 만든 직원과 확인하러 온 직원이 함께 보이게
  const two = await p.evaluate((id) => { const c = window.office3d.people.checkers.get(id)?.a.g.position, a = window.office3d.people.objectOf(id).position; return { x: ((c?.x ?? a.x) + a.x) / 2, z: ((c?.z ?? a.z) + a.z) / 2 } }, ids.dev)
  await go({ ...two, zoom: 2.9, down: 0.5 }); await wait(300); await record('st-check', ...px(MOVE), async () => { mark('start'); await wait(4500) }, true)
  const done = (s) => s.checks.at(-1)?.issues !== undefined && s.checks.at(-1)?.issues !== null && s.checks.at(-1).issues === 0
  s = await until((s) => done(s) || s.st.dev === 'idle', 560, true); log('끝', stage(s))
  await follow('dev', 3, 0.5, 0.15); await record('st-cheer', ...px(MOVE), async () => { mark('start'); await wait(5000) }, true); await unfollow()
}
await until((s) => s.st.mk === 'working' || s.kinds.some((k) => k.endsWith(':final')), 240, true); log('팀장이 정리')
await pcSize(READ); await openTeam(TEAM); await beside(DESK, 706, { ...DESK, zoom: 2.3, down: 0.6 })
{ const d = chat.getByText('맨 아래로'); if (await d.count()) { await d.first().click().catch(() => {}); await wait(700) } }
await record('st-final', ...px(READ), async () => { mark('start'); await until((s) => s.kinds.some((k) => k.endsWith(':final')), 120, true); mark('final'); await wait(5000) }, true)
await p.screenshot({ path: `${D}/work/s-final.png`, scale: 'css' }); log('완료 보고')
await pcSize(MOVE); await closeAll(); await go({ x: 1, z: -2, zoom: 1.9, down: 0.5 })
await record('st-rest', ...px(MOVE), async () => { mark('start'); await follow('dev', 2.5, 0.5, 0.03); await wait(13000); await unfollow() }, true)
log('찍기 끝'); for (const j of later) await join(...j)
process.exit(0)
