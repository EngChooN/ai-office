// 완료 보고가 온 단체방에서 [열기]를 눌러 만든 게임을 앱 안에서 실제로 해 본다. 마우스만 움직인다(게임 안 값은 읽기만)
import { D, p, wait, record, mark, events, filming } from './act.mjs'
import { closeAll } from './nav.mjs'
import { READ, MOVE, px, pcSize, cursor, clickOn, clickAt, enter, chat, openTeam, PW, PH } from './pc.mjs'
await pcSize(MOVE); await closeAll(); await enter(); await openTeam('게임 만들기 팀')
const b = chat.getByText('열기', { exact: true }).last(); await b.evaluate((e) => e.scrollIntoView({ block: 'center' })); await wait(700)
await cursor(PW * 0.72, PH * 0.85); await p.evaluate(() => { document.getElementById('pc-cursor').style.opacity = 1 })
const r = await b.boundingBox(); let f, q
const TO = 13000 // 이만큼만 찍고, 나머지는 찍지 않은 채 끝까지 해 본다
let X, Y, x = 300, v = 0, n = 0; const log = []
const peek = () => f.evaluate(() => ({ mode: state, score, left, it: items.map((o) => [o.x, o.y, o.v, !o.bag]) })) // 게임마다 값 이름이 다르면 여기만 맞춘다 (읽기만)
const CATCH = 520, SPEED = 20 // 받는 높이, 한 장에 움직이는 가장 먼 거리(게임 안 칸)
const play = async (until) => {
  for (let i = 0; i < until; i++) {
    const s = await peek(); if (s.score !== n) { n = s.score; if (filming()) mark('s' + n); else events.last = n }
    if (s.mode === 'end') { log.push(s); return }
    const eta = s.it.map(([a, y, v, bad]) => ({ a, bad, t: (CATCH - y) / v })).filter((o) => o.t > -0.1).sort((a, b) => a.t - b.t)
    let to = eta.find((o) => !o.bad)?.a ?? x; const near = eta.find((o) => o.bad && o.t < 0.5)
    if (near && Math.abs(to - near.a) < 120) to = near.a + (near.a < 300 ? 150 : -150)
    v += (Math.max(-SPEED, Math.min(SPEED, (to - x) * 0.16)) - v) * 0.35; x += v // 손처럼 부드럽게 출발하고 멈춘다
    await p.mouse.move(X(x), Y(700))
    await p.evaluate(([x, y]) => { document.getElementById('pc-cursor').style.transform = `translate(${x}px,${y}px)` }, [X(x), Y(700)]); await wait(16)
  }
}
await record('st-game', ...px(MOVE), async () => {
  mark('start'); await wait(900); await clickOn(b, 'open', 650); await wait(1300)
  f = p.frames().find((x) => x.url().startsWith('office-artifact')); q = await p.locator('iframe').boundingBox(); mark('shown')
  const z = await f.evaluate(() => ({ ox, oy, scale: S })); X = (x) => q.x + z.ox + x * z.scale; Y = (y) => q.y + z.oy + y * z.scale
  const go = await f.evaluate(() => { const b = document.querySelector('button').getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2] }); await wait(900); await clickAt(q.x + go[0], q.y + go[1], 'go', 600)
  await cursor(X(300), Y(700), 350); await wait(380); await p.evaluate(() => { document.getElementById('pc-cursor').style.transition = 'none' })
  await play(Math.round(TO * 0.06))
})
await play(99999); await wait(1500); console.log('끝까지 해 봄', JSON.stringify(log)); await p.screenshot({ path: `${D}/work/s-game.png`, scale: 'css' }); process.exit(0)
