// 1-8 폰 편: 바탕화면 비서의 작은 창(폰과 같은 화면)을 412×720으로 찍는다. 먼저 pet-on.mjs, ph-set.mjs wr.  REEL_VIEW=panel node phone.mjs look|ask|work|answer|done [시험]
import { p, wait, size, tap, tapAt, mark, record, ids, D } from './act.mjs'
import { go, at } from './cam.mjs'
import { pointOf } from './nav.mjs'
const [what, isTry] = process.argv.slice(2), W = 824, H = 1440
await p.addStyleTag({ content: '#finger{width:40px!important;height:40px!important;margin:-20px 0 0 -20px!important}' })
// 작은 창의 창 막대(40px)는 폰에 없으니 숨기고, 그 아래에서 시작하는 판을 맨 위로 올린다
await p.evaluate(() => { const fix = () => { for (const t of document.querySelectorAll('textarea')) if (/ · ⌘\+Enter 줄바꿈/.test(t.placeholder)) t.placeholder = t.placeholder.replace(/ · ⌘\+Enter 줄바꿈/, ''); for (const e of document.querySelectorAll('body *')) { const r = e.getBoundingClientRect(); if (r.width < 380) continue; if (r.top === 0 && Math.abs(r.height - 40) < 2 && e.innerText?.startsWith('AI Office')) e.style.display = 'none'; else if (r.top === 40 && ['fixed', 'absolute'].includes(getComputedStyle(e).position) && r.height > 500) e.style.setProperty('top', '0px', 'important') } }; for (const e of [document.documentElement, document.body, ...document.querySelectorAll('[style*=pocket-bar]')]) e.style.setProperty('--pocket-bar', '0px', 'important'); document.head.insertAdjacentHTML('beforeend', '<style>*{--pocket-bar:0px!important}</style>'); window.phoneFix?.disconnect(); fix(); (window.phoneFix = new MutationObserver(fix)).observe(document.body, { childList: true, subtree: true }) })
await size(412, 720, 2); await wait(600)
const who = 'wr', film = (name, run) => isTry ? run().then(() => p.screenshot({ path: `${D}/work/${name}.png` })) : record(name, W, H, run)
const state = () => p.evaluate(async (id) => { const s = (await window.office.snapshot()).staff.find((s) => s.id === id); return { ask: s.approvals.length, status: s.status } }, ids[who])
const until = async (f, ms = 25000) => { for (const t = Date.now(); Date.now() - t < ms;) { if (f(await state())) return true; await new Promise((g) => setTimeout(g, 300)) } console.log('시간 지남', await state()) }
const back = async () => { const b = p.getByRole('button', { name: /뒤로/ }); if (await b.count()) { await b.first().click(); await wait(900) } const g = p.getByText('들어가기', { exact: true }); if (await g.count()) { await g.click(); await wait(1800) } }
const look = async (zoom = 2.2, down = 0) => { const q = await at(who); await go({ ...q, zoom, down }); await wait(500) }
const closeToast = async () => { const x = p.getByRole('button', { name: '닫기', exact: true }); while (await x.count()) { await x.first().click().catch(() => {}); await wait(600) } }
// 옆 직원이 눌리지 않는 자리를 먼저 찾는다
const spot = async (label) => { for (const [dx, dy] of [[0, 10], [8, 14], [-8, 14], [0, 24], [10, 0], [-10, 0], [12, 24], [-12, 24]]) { const [x, y] = await pointOf(who); await p.mouse.click(x + dx, y + dy); await wait(900); const ok = await p.getByPlaceholder(label).count(); await back(); if (ok) { await wait(300); return [dx, dy] } } throw new Error('누를 자리를 못 찾음') }
const press = async ([dx, dy], k) => { const [x, y] = await pointOf(who); await tapAt(x + dx, y + dy, k, async () => { const [x, y] = await pointOf(who); await p.mouse.click(x + dx, y + dy) }) }
if (what === 'look') { await back(); await closeToast(); await look(1.7, 0); await film('pr-look', async () => { await wait(4200) }) }
if (what === 'ask') {
  await back(); await closeToast(); await look(2.2, 0); const s = await spot('문글씨에게 지시하기')
  await film('pr-ask', async () => {
    await wait(500); await press(s, 'staff'); await wait(900)
    const t = p.locator('textarea').last(); await tap(t, 'focus'); await wait(150); mark('type')
    for (const ch of '토요일 12명 단체 예약, 손님께 답장 써 주세요') { await p.keyboard.insertText(ch); await wait(60) }
    mark('typed'); await wait(300); await tap(p.getByRole('button', { name: '보내기' }).last(), 'send'); await wait(1400)
  })
}
if (what === 'answer') {
  await until((s) => s.ask > 0); await back(); await look(2.2, 1); await wait(500)
  await film('pr-answer', async () => {
    await wait(1000); await press([0, 8], 'open'); await wait(1300)
    await tap(p.getByRole('button', { name: '네, 드려요' }), 'pick'); await wait(500); await tap(p.getByRole('button', { name: '답변 보내기' }), 'send'); await wait(1500)
  })
}
if (what === 'done') {
  await until((s) => s.status === 'idle'); await back(); await look(2.2, 0); const s = await spot('문글씨에게 지시하기')
  await film('pr-done', async () => { await wait(900); await press(s, 'staff'); await wait(3200) })
}
console.log(what, await state()); process.exit(0)
