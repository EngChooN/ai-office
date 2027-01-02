// 1-7 꾸미기 편: REEL_PH=1100 node deco.mjs room|build|garden [시험]  ('시험'이면 찍지 않고 사진만 남긴 뒤 되돌린다)
import fs from 'node:fs'
import { p, wait, record, mark } from './act.mjs'
import { go } from './cam.mjs'
import { px, pcSize, enter, clickAt, clickOn, cursor } from './pc.mjs'
const S = 2.6, [what, mode] = process.argv.slice(2), isTry = mode === '시험'
const sec = p.locator('section[aria-label="사무실 꾸미기"]'), SAVE = '/tmp/reel-3d/work/office3d.json'
const doc = () => p.evaluate(async () => (await window.office.snapshot()).office3d)
const put = (d) => p.evaluate((d) => window.office.saveOffice3d(d), d)
/** 바닥 자리 (x, z)의 화면 점 */
const pt = (x, z) => p.evaluate(([x, z]) => { const s = window.office3d, q = s.project(x, 0, z), b = s.canvas.getBoundingClientRect(); return [(q.x ?? q[0]) + b.left, (q.y ?? q[1]) + b.top] }, [x, z])
const tab = (n, k, ms = 380) => clickOn(sec.getByText(n, { exact: true }).first(), k, ms)
const card = async (n, k, ms = 380) => { const c = sec.locator("button").filter({ hasText: n }).last(); await c.evaluate((e) => e.scrollIntoView({ inline: 'center', block: 'nearest' })); await wait(120); await clickOn(c, k, ms) }
const floor = async (x, z, k, ms = 420) => { await clickAt(...await pt(x, z), k, ms); const no = p.getByRole('button', { name: '닫기' }); if (await no.count()) await no.first().click().catch(() => {}) } // 놓은 물건의 선택을 풀어야 '겹쳐요' 안내가 남지 않는다
await pcSize(S); await p.keyboard.press('Escape'); await wait(300); await enter()
if (!(await sec.count())) { await p.locator('[data-tour="office-decor"]').click(); await wait(1200) }
const away = p.getByText('자리를 비운 동안'); if (await away.count()) { await p.getByRole('button', { name: '닫기' }).first().click().catch(() => {}); await wait(500) }
const was = await doc(); fs.writeFileSync(SAVE, JSON.stringify(was))
const ITEMS = [['휴식', '인디언 텐트', 0.5, -6.5, 'tent'], ['놀이', '오락기', -3.2, -10.8, 'game'], ['장식', '사무실 고양이', -0.6, -10.8, 'cat'], ['장식', '사무실 강아지', -2.5, -5, 'dog'], ['휴식', '빈백 (블루)', 1, -10.3, 'bean']]
const ACT = {
  room: { cam: { x: -1, z: -8.6, zoom: 2.15, down: -1.2 }, run: async () => {
    mark('start'); await wait(900)
    await tab('벽·바닥', 'tab1'); await tab('벽지', 'tab1b', 200); await card('노을 그라데이션', 'wall'); await floor(-0.2, -6.2, 'wallOn'); await wait(700)
    await tab('바닥', 'tab2'); await card(process.env.FLOOR ?? '헤링본 원목', 'floor'); await floor(-0.2, -6.2, 'floorOn'); await wait(700)
    await tab('가구', 'tab3')
    for (const [cat, n, x, z, k] of ITEMS) { await tab(cat, k + 'Tab', 260); await card(n, k); await floor(x, z, k + 'On'); await wait(450) }
    mark('full'); await wait(1500)
  } },
  live: { cam: { x: -1, z: -8.6, zoom: 2.15, down: -1.2 }, run: async () => { mark('start'); await wait(400); await clickOn(sec.getByText('꾸미기 끝내기').last(), 'done', 600); await wait(400); await cursor(1090, 1090, 500); await go({ x: -1, z: -8, zoom: 2.5, down: 0 }, 3000); await wait(3500) } },
  open: { cam: { x: -7.6, z: 3.2, zoom: 2.5, down: 0 }, isLook: true, noTour: true, run: async () => { mark('start'); await go({ x: -7.6, z: 3.2, zoom: 2.9, down: 0 }, 4500) } }, // 공사 3분이 지난 뒤
  party: { cam: { x: -1.2, z: -8, zoom: 2.5, down: 0 }, isLook: true, run: async () => { mark('start'); await go({ x: -1.2, z: -7.8, zoom: 2.9, down: 0 }, 5000) } },
  cafe: { cam: { x: -7.5, z: 3, zoom: 2, down: 0 }, run: async () => { // 공사하는 모습
    mark('start'); await wait(500); await wait(1200); await clickOn(sec.getByText('꾸미기 끝내기').last(), 'done', 600); await wait(300); await cursor(1090, 1090, 500); await go({ x: -7.8, z: 3, zoom: 2.5, down: 0 }, 2500); await wait(4500) } },
  build: { cam: { x: -6.5, z: 2.5, zoom: 1.75, down: 0 }, run: async () => {
    mark('start'); await wait(600); await tab('방 짓기', 'tab1'); await card('카페', 'cafe')
    const a = await pt(-10.9, 0.1), b = await pt(-5.1, 5.9); await cursor(...a, 500); await wait(560); await p.mouse.move(...a); await p.mouse.down(); mark('drag'); await cursor(...a, 60, true)
    for (let i = 1; i <= 24; i++) { const k = i / 24, q = await pt(-10.9 + 5.8 * k, 0.1 + 5.8 * k); await cursor(...q, 30, true); await p.mouse.move(...q); await wait(34) }
    await p.mouse.up(); await cursor(...b, 80); mark('drop'); await wait(3000)
  } },
}
const a = ACT[what]; if (a.isLook) { await sec.getByText('꾸미기 끝내기').last().click(); await wait(900) }
await go(a.cam); await cursor(900, 700); await wait(1000)
if (isTry) { await p.screenshot({ path: '/tmp/reel-3d/work/e0.png', scale: 'css' }); const t = Date.now(); await a.run().catch((e) => console.log('멈춤', e.message.slice(0, 300))); await p.screenshot({ path: '/tmp/reel-3d/work/e1.png', scale: 'css' }); const d = await doc(); console.log(JSON.stringify({ i: d.items.slice(3), r: d.rooms, s: d.surfaces, w: d.works })); await put(was) }
else { if (a.isLook && !a.noTour) for (let i = 0; i < 60; i++) { const n = await p.locator('[data-tag="event:tour"]').evaluateAll((q) => q.map((e) => { const b = e.getBoundingClientRect(); return b.x > 300 && b.x < 700 && b.y > 350 && b.y < 750 }).filter(Boolean).length); if (n) break; await wait(1000) }
await record('de-' + what, ...px(S), a.run) }
process.exit(0)
