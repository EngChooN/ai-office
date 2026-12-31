// PC 찍기 1: 사무실 전경 → 휴게실로 다가가 직원을 누르면 오른쪽에 대화가 열린다 (한 번에 이어서)
import { D, p, wait, record, mark } from './act.mjs'
import { closeAll, pointOf } from './nav.mjs'
import { go, at, whole } from './cam.mjs'
import { PW, PH, pcSize, cursor, clickAt, enter } from './pc.mjs'
const who = process.argv[2] ?? 'acc'
await pcSize(); await closeAll(); await enter()
const w = await whole(), a = await at(who)
await go({ ...w, zoom: w.zoom * 1.25 }); await cursor(PW * 0.62, PH * 0.75); await p.mouse.move(PW * 0.62, PH * 0.75); await wait(900)
await record('pc-office', PW * 2, PH * 2, async () => {
  mark('start'); await go({ ...w, zoom: w.zoom * 1.5 }, 2800)
  mark('push'); await go({ ...a, zoom: 2.7 }, 1700); mark('near')
  const [x, y] = await pointOf(who)
  await clickAt(x, y + 18, 'staff'); await wait(500); await cursor(PW * 0.5, PH * 0.62, 500); await wait(3200)
})
await p.screenshot({ path: `${D}/work/pc1.png`, scale: 'css' }); process.exit(0)
