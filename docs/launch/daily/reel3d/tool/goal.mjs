// 1-5 목표 편: REEL_PH=1100 node goal.mjs pick|run|grow
import { p, wait, record, mark, ids } from './act.mjs'
import { go } from './cam.mjs'
import { px, pcSize, enter, clickOn, cursor } from './pc.mjs'
const S = 2.6, [what] = process.argv.slice(2)
await pcSize(S); await p.keyboard.press('Escape'); await wait(900)
const type = async (t) => { for (const c of t) { await p.keyboard.insertText(c); await wait(75) } }
const B = (name) => p.getByRole('button', { name })
const shut = async () => { const x = p.getByRole('button', { name: '닫기' }); while (await x.count()) { await x.first().click({ force: true }); await wait(400) } }
if (what === 'grow') { // 이미 끝낸 할 일로 자라는 장면을 다시 보여 준다 (보여 준 단계만 되돌린다). node goal.mjs grow 1 5
  const [, from, to] = process.argv.slice(2).map(Number)
  await shut(); const out = p.getByRole('button', { name: '밖으로' }); if (await out.count()) { await out.first().click(); await wait(2500) }
  const see = (n) => p.evaluate(async (n) => { const d = (await window.office.snapshot()).office3d, id = Object.keys(d.starts).at(-1); await window.office.saveOffice3d({ ...d, sites: { ...d.sites, seen: { ...d.sites.seen, [id]: n } } }); return id }, n)
  const put = (i, status) => p.evaluate(async ([i, status]) => { const s = await window.office.snapshot(), st = Object.values(s.office3d.starts).at(-1); await window.office.updateTask(st.steps[i], { status }) }, [i, status])
  // 끝낸 일을 '확인 대기'로 되돌려 두고 하나씩 다시 확인한다. 자라는 장면은 그때 앱이 스스로 보여 준다
  for (let n = from; n <= 5; n++) await put(n - 1, 'review')
  await see(from - 1); await cursor(1090, 1090); await wait(5000); const c = await p.evaluate(() => { const s = window.office3d; return [s.center.x, s.center.z, s.zoom] }); console.log(c)
  await record('gl-grow' + from, ...px(S), async () => { mark('start'); await wait(600); for (let n = from; n <= to; n++) { await put(n - 1, 'done'); mark('g' + n); await wait(4300) } })
}
if (what === 'last') { // 프로젝트를 끝내면 나오는 마지막 장면
  await shut(); await cursor(1090, 1090); await wait(1500)
  await record('gl-last', ...px(S), async () => { mark('start'); await wait(500); await p.evaluate(async () => window.office.archiveLab(Object.keys((await window.office.snapshot()).office3d.starts).at(-1))); mark('end6'); await wait(6500) })
}
if (what === 'look') {
  await shut(); await p.locator('[data-tour="office-dock"]').getByText('보고·결과물', { exact: true }).click(); await wait(1800); await p.getByRole('button', { name: /크게 보기: 딸기 카페 홈페이지 첫 화면/ }).first().click(); await wait(2500)
  await p.screenshot({ path: '/tmp/reel-3d/work/h0.png', scale: 'css' }); console.log(p.frames().map((f) => f.url().slice(0, 80)))
  const f = p.frameLocator('iframe').last(), B2 = (n) => f.getByRole('button', { name: n }).filter({ visible: true })
  await cursor(900, 1000)
  const run = async () => {
    mark('start'); await wait(1500); await clickOn(B2(/고르기/).first(), 'pick', 600); await wait(1100)
    await clickOn(B2(/담기/).last(), 'add', 500); await wait(900); await clickOn(B2(/주문 쪽지/).first(), 'note', 500); await wait(1600)
  }
  if (process.argv[3]) { await run(); await p.screenshot({ path: '/tmp/reel-3d/work/h2.png', scale: 'css' }); console.log((await f.locator('body').innerText()).slice(-400)) } else await record('gl-look', ...px(S), run)
}
if (what === 'pick') {
  await enter(); const x = B('닫기'); if (await x.count()) await x.first().click().catch(() => {})
  await go({ x: -0.5, z: 3, zoom: 2.2, down: 0.5 }); await p.locator('[data-tour="office-biz"]').click(); await wait(700); await p.getByText('우리 거리', { exact: true }).first().click(); await wait(900); await cursor(820, 980)
  await p.screenshot({ path: '/tmp/reel-3d/work/g0.png', scale: 'css' })
  await record('gl-pick', ...px(S), async () => {
    mark('start'); await wait(700); await clickOn(B('새 목표 시작').first(), 'new', 600); await wait(1500)
    await clickOn(p.locator('[data-start="app"]'), 'app', 700); await wait(900); mark('type'); await type('딸기 카페 홈페이지'); await wait(300)
    const who = p.getByPlaceholder('예: 단골손님'); await clickOn(who, 'who', 400); await type('동네 손님'); await wait(900); mark('steps')
    await clickOn(B('준비하기'), 'make', 600); await wait(2600); mark('ready')
    await clickOn(B(/한 장으로 정리.*시작/).first(), 'go', 700); await wait(1800) })
  await p.screenshot({ path: '/tmp/reel-3d/work/g1.png', scale: 'css' })
}
if (what === 'desk') {
  await shut()
  await enter(); await cursor(1090, 1090); await go({ x: -0.5, z: -4.5, zoom: 2.4, down: 0.8 }); await wait(1200)
  const q = await p.evaluate((id) => { const o = window.office3d.people.objectOf(id).position; return { x: o.x, z: o.z } }, ids.dev); console.log(q)
  await go({ ...q, zoom: 2.7, down: 0.9 }); await record('gl-desk', ...px(S), async () => { mark('start'); await go({ ...q, zoom: 3.5, down: 0.8 }, 4500) })
}
process.exit(0)
