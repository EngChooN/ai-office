// 찍기 3: 두 팀 직원들에게 조금 긴 글을 맡기고 책상에서 일하는 모습(work)
import { p, size, wait, clean, record, mark, ids, D } from './act.mjs'
import { closeAll } from './nav.mjs'
import { go, at } from './cam.mjs'
await size(540, 960); await closeAll(); await clean(true)
await p.evaluate(async (ids) => {
  const q = { lead: '카페 운영 안내서를 써 줘. 4줄 제한 없이 5000자 이상, 20장으로 나눠 끝까지', acc: '카페 지출 장부 쓰는 법을 5000자 이상, 20장으로 나눠 써 줘', stock: '카페 재고 확인표 항목 100개를 두 문장씩 설명과 함께 써 줘', cs: '손님이 자주 묻는 질문 60개와 답을 두 문장씩 써 줘' }
  // 일이 금방 끝나므로 이어서 할 일까지 맡겨 자리에 앉아 있게 한다
  for (const t of ['', ' 이번에는 겨울 편으로.', ' 이번에는 봄 편으로.', ' 이번에는 여름 편으로.']) await Promise.all(Object.entries(q).map(([k, x]) => window.office.instruct(ids[k], x + t)))
}, ids)
const st = () => p.evaluate(async (ids) => { const s = await window.office.snapshot(); return ['lead', 'acc', 'stock', 'cs'].map((k) => s.staff.find((x) => x.id === ids[k]).status).join() }, ids)
// 네 명이 자기 팀 책상(DESK)에 앉아 일하기 시작하면 바로 찍는다
const DESK = { x: -11.4, z: -8 }, m = { x: -11.2, z: -7.8 }, KEYS = ['lead', 'acc', 'stock', 'cs']
let near = 0
for (let i = 0; i < 100 && near < 4; i++) {
  await wait(250); near = 0
  for (const k of KEYS) { const q = await at(k); if (Math.hypot(q.x - DESK.x, q.z - DESK.z) < 2.6) near++ }
}
console.log('자리에', near, await st())
await go({ ...m, zoom: 2.1, down: 0.6 }); await wait(150)
await record('work', 1080, 1920, async () => { mark('start'); await go({ ...m, zoom: 3, down: 0.4 }, 4200) })
console.log(await st()); await clean(false); process.exit(0)
