// 1-4 회사 신문 편: REEL_PH=1100 node news.mjs open|star|shelf|work  (신문은 앱이 월요일에 스스로 낸 것)
import { p, wait, record, mark, ids } from './act.mjs'
import { go, at } from './cam.mjs'
import { px, pcSize, enter, clickOn, cursor } from './pc.mjs'
const S = 2.6, [what] = process.argv.slice(2)
await pcSize(S); await p.keyboard.press('Escape'); await wait(900); await enter()
const island = p.getByRole('button', { name: '닫기' }); if (what !== 'open' && await island.count()) await island.first().click().catch(() => {})
const tag = (k) => p.locator(`[data-tag="${k}:"]`)
const biz = async () => { if (!(await p.getByText('경영 현황', { exact: true }).count())) { await p.locator('[data-tour="office-biz"]').click(); await wait(700) } await p.getByText('회사', { exact: true }).last().click(); await wait(600) }
const show = (sel, n = 0, ms = 900) => p.evaluate(([sel, n, ms]) => { const e = [...document.querySelectorAll(sel)].at(n); let b = e.parentElement; while (b.scrollHeight <= b.clientHeight + 2) b = b.parentElement; const r = e.getBoundingClientRect(), q = b.getBoundingClientRect(), a = b.scrollTop, to = Math.max(0, Math.min(b.scrollHeight - b.clientHeight, a + r.top - q.top - 30)), t0 = performance.now(); const f = () => { const k = Math.min(1, (performance.now() - t0) / ms), s = k * k * (3 - 2 * k); b.scrollTop = a + (to - a) * s; if (k < 1) requestAnimationFrame(f) }; f() }, [sel, n, ms])
if (what === 'open') {
  await go({ x: 1.2, z: 3.6, zoom: 1.75, down: 1 }); await cursor(900, 1100)
  await wait(2500)
  await record('nw-open', ...px(S), async () => {
    mark('start'); await wait(1300); await go({ x: -1.2, z: 2.4, zoom: 2.9, down: 0.5 }, 2400); await wait(300)
    await clickOn(tag('paper'), 'paper', 700); await cursor(1000, 1200, 500); await wait(7000) })
}
if (what === 'star') {
  await go({ x: 3.2, z: 2.6, zoom: 2.6, down: 0.6 }); await cursor(800, 900); await wait(1500)
  await record('nw-star', ...px(S), async () => {
    mark('start'); await wait(900); await clickOn(tag('best'), 'best', 700); await cursor(900, 1000, 400); await wait(2600)
    const b = p.getByRole('button', { name: /박수/ }); await clickOn(b, 'clap', 600); await wait(500); await clickOn(b, 'clap2', 60); await wait(500); await clickOn(b, 'clap3', 60); await wait(1500) })
}
if (what === 'shelf') {
  await go({ x: -0.5, z: 3, zoom: 2.2, down: 0.5 }); await biz(); await cursor(640, 700); await wait(600)
  await record('nw-shelf', ...px(S), async () => {
    mark('start'); await wait(500); await show('.np-mini', 0); await wait(1500); mark('shelf')
    await clickOn(p.locator('.np-mini').nth(1), 'photo', 600); await cursor(900, 1060, 400); await wait(2300)
    const prev = p.getByRole('button', { name: '앞 호' }); await clickOn(prev, 'prev', 600); await wait(1500); await clickOn(prev, 'prev2', 60); await wait(1500)
    await p.keyboard.press('Escape'); await wait(500); mark('album0'); await show('section img', -1, 900); await wait(2200); mark('album') })
}
if (what === 'work') {
  const ask = { acc: '카페 지출을 줄이는 방법', stock: '카페 재고를 세는 요령', cs: '단골손님에게 보낼 새해 인사말', bar: '겨울 음료 이름과 소개 글', cake: '딸기 디저트 이름과 소개 글' }
  await go({ x: -0.6, z: -6, zoom: 2.5, down: 0.6 }); await cursor(1090, 1090)
  await p.evaluate(async ([ids, ask]) => { for (const [k, v] of Object.entries(ask)) void window.office.instruct(ids[k], `${v} 80가지를 하나마다 세 문장씩 길게 적어 주세요. 도구와 파일은 쓰지 말고 글로만요.`) }, [ids, ask])
  for (let i = 0; i < 60; i++) { const q = await p.evaluate(async () => { const on = new Set((await window.office.snapshot()).staff.filter((s) => s.status === 'working').map((s) => s.id)); return [on.size, window.office3d.stats().people.filter((q) => on.has(q.id) && q.isWalking).length] }); console.log(q.join()); if (q[0] >= 4 && q[1] === 0 && i > 3) break; await wait(900) }
  const q = await Promise.all(Object.keys(ask).map(at)), m = { x: q.reduce((n, a) => n + a.x, 0) / q.length, z: q.reduce((n, a) => n + a.z, 0) / q.length }; console.log(JSON.stringify(q.map((a) => [a.x.toFixed(1), a.z.toFixed(1)])))
  await go({ ...m, zoom: 2.3, down: 0.8 }); await record('nw-work', ...px(S), async () => { mark('start'); await go({ ...m, zoom: 2.9, down: 0.8 }, 4600) })
}
process.exit(0)
