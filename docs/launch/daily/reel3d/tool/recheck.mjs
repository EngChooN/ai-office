// 만든 게임을 한 번 더 확인받아, 확인 담당이 걸어오는 모습(st-check)과 통과하는 모습(st-cheer)을 카메라를 미리 맞춰 놓고 찍는다 (실제 확인)
// 통과 뒤 바로 일이 끝나면 게임 보상(+3,000,000)이 겹쳐 뜨므로, 결과를 자세히 적어 달라고 해 일이 조금 더 이어지게 한다
import { p, wait, record, mark, ids, later } from './act.mjs'
import { join } from './join.mjs'
import { closeAll } from './nav.mjs'
import { go, at } from './cam.mjs'
import { MOVE, px, pcSize, cursor, enter, openTeam, chat } from './pc.mjs'
const T = Date.now(), log = (...a) => console.log(((Date.now() - T) / 1000).toFixed(1), ...a)
const now = () => p.evaluate(async (id) => { const s = await window.office.snapshot(), d = s.staff.find((x) => x.id === id); return { st: d.status, check: (d.checks ?? []).at(-1), ap: s.staff.flatMap((x) => x.approvals.filter((a) => !a.questions).map((a) => a.id)) } }, ids.dev)
const until = async (f, sec) => { for (const t = Date.now(); Date.now() - t < sec * 1000; ) { const s = await now(); if (f(s)) return s; for (const a of s.ap) await p.evaluate((id) => window.office.decide(id, true), a).catch(() => {}); await wait(100) } throw new Error(`기다리다 지남 ${f}`) }
await pcSize(MOVE); await p.reload(); await wait(5000); await closeAll(); await enter(); await openTeam('게임 만들기 팀')
await chat.locator('textarea').first().click(); await p.keyboard.insertText(process.argv[2] ?? '@최코드 찾은 겹침 두 가지를 고친 다음, 도우미에게 한 번 더 확인받아 주세요. 통과하면 도구를 더 쓰지 말고 무엇을 확인했는지 스무 줄로 자세히 적어 주세요.'); await wait(500)
await p.keyboard.press('Escape'); await chat.getByRole('button', { name: /보내기|전송/ }).last().click(); await wait(800); console.log((await chat.innerText()).slice(-300)); await closeAll()
await cursor(0, 0); await p.evaluate(() => { document.getElementById('pc-cursor').style.opacity = 0 }); await p.mouse.move(550, 30)
await until((s) => s.st === 'working', 60); log('일 시작')
const ok = setInterval(() => p.evaluate(async () => { for (const x of (await window.office.snapshot()).staff) for (const a of x.approvals) if (!a.questions) await window.office.decide(a.id, true) }).catch(() => {}), 300) // 찍는 동안에도 바로 허용해야 대표실로 가지 않고 자리에 있는다
const seat = () => p.evaluate((id) => { const a = window.office3d.people.actors.get(id); return a.spot.kind === 'desk' ? { x: a.spot.x, z: a.spot.z } : null }, ids.dev)
let hasCheck = false
for (;;) { // 통과할 때까지 (문제가 나오면 직원이 고치고 다시 부른다)
  let q; while (!(q = await seat())) await wait(200)
  await go({ ...q, zoom: 3, down: 0.5 }); await until((s) => s.check?.startedAt > T && !s.check.endedAt, 400); log('확인 시작')
  if (!hasCheck) { await record('st-check', ...px(MOVE), async () => { mark('start'); await go({ ...q, zoom: 3.15, down: 0.5 }, 9000) }, true); hasCheck = true }
  const s = await until((s) => s.check?.endedAt > T, 400); log('결과', JSON.stringify(s.check)); if (s.check.issues === 0) break
}
await record('st-cheer', ...px(MOVE), async () => { mark('start'); await wait(5000) }, true); clearInterval(ok); log('찍기 끝'); for (const j of later) await join(...j); process.exit(0)
