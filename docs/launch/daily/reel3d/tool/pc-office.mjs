// PC 찍기 1: 사무실 전경 → 휴게실로 다가가 직원을 누르면 오른쪽에 대화가 열린다 (한 번에 이어서)
import { D, p, wait, record, mark } from './act.mjs'
import { closeAll, pointOf } from './nav.mjs'
import { go, at, whole } from './cam.mjs'
import { PW, PH, MOVE, px, pcSize, cursor, clickAt, enter, beside } from './pc.mjs'
const who = process.argv[2] ?? 'acc'
await pcSize(MOVE); await closeAll(); await enter()
const w = await whole(), a = await at(who), near = { ...a, zoom: 2.7, down: 0.8 }
// 대화가 열리면 사무실 칸은 왼쪽 760이 된다. 그 칸에서 누른 직원이 대화 바로 옆(x 700)에 오는 자리: 가운데가 (760 - 1100) / 2만큼 옮겨진다
const side = await beside(who, 700 + 170, near)
await go({ ...w, zoom: w.zoom * 1.25 }); await cursor(PW * 0.6, PH * 0.75); await p.evaluate(() => { document.getElementById('pc-cursor').style.opacity = 1 }); await p.mouse.move(PW * 0.6, PH * 0.75); await wait(900)
await record('pc-office', ...px(MOVE), async () => {
  mark('start'); await go({ ...w, zoom: w.zoom * 1.5 }, 2800)
  // 빠른 움직임은 절반 속도로 찍고 편집에서 2배로 돌린다 (그대로 찍으면 덜컥거린다)
  mark('push'); await go(near, 3800); mark('near')
  const [x, y] = await pointOf(who)
  await clickAt(x + 4, y + 34, 'staff')
  // 대화가 열리면 사무실이 왼쪽으로 밀려 화살표만 빈 바닥에 남는다. 바로 치운다
  await p.evaluate(() => { document.getElementById('pc-cursor').style.opacity = 0 }); await wait(450)
  mark('side'); await go(side, 800); await wait(3600)
})
await p.screenshot({ path: `${D}/work/pc1.png`, scale: 'css' }); process.exit(0)
