// 찍기 1: 사무실 전경 → 휴게실로 다가가 직원 누르기(office) · 열린 1:1 대화(panel)
import { D, p, size, wait, clean, record, mark, tapAt, ids } from './act.mjs'
import { closeAll, pointOf } from './nav.mjs'
import { go, at, whole } from './cam.mjs'
const who = process.argv[2] ?? 'acc'
await size(540, 960); await closeAll(); await clean(true)
const w = await whole(), a = await at(who)
await go({ ...w, zoom: w.zoom * 1.5, down: 3 }); await wait(700)
await record('office', 1080, 1920, async () => {
  mark('start'); await go({ ...w, zoom: w.zoom * 1.72, down: 2.6 }, 2600)
  mark('push'); await go({ ...a, zoom: 2.4, down: 0.6 }, 1900); mark('near')
  const [x, y] = await pointOf(who)
  await tapAt(x, y + 22, 'staff'); await wait(1500)
})
console.log(await p.evaluate(() => document.querySelector('aside[data-staff-panel]')?.innerText.slice(0, 60)))
await clean(false); await size(360, 640, 3); await p.mouse.move(20, 400); await wait(900)
await record('panel', 1080, 1920, () => wait(2600))
await p.screenshot({ path: `${D}/work/panel.png`, scale: 'css' })
process.exit(0)
