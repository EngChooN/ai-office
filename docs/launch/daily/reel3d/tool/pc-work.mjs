// PC 찍기 3: 두 팀이 책상에서 일하는 모습 (창 전체). 글쓰기 일을 따로 맡긴다
import { D, p, wait, record, mark, ids } from './act.mjs'
import { closeAll } from './nav.mjs'
import { go, at } from './cam.mjs'
import { PW, PH, pcSize, cursor, enter } from './pc.mjs'
await pcSize(); await closeAll(); await enter()
await p.evaluate(async (ids) => {
  const q = { lead: '카페 운영 안내서를 써 줘. 4줄 제한 없이 5000자 이상, 20장으로 나눠 글로만', acc: '카페 지출 장부 쓰는 법을 5000자 이상, 20장으로 나눠 글로만 써 줘', stock: '카페 재고 확인표 항목 100개를 두 문장씩 설명과 함께 글로만 써 줘', cs: '손님이 자주 묻는 질문 60개와 답을 두 문장씩 글로만 써 줘' }
  await Promise.all(Object.entries(q).map(([k, x]) => window.office.instruct(ids[k], x)))
}, ids)
const DESK = { x: -11.4, z: -8 }
let near = 0
for (let i = 0; i < 100 && near < 4; i++) { await wait(250); near = 0; for (const k of ['lead', 'acc', 'stock', 'cs']) { const q = await at(k); if (Math.hypot(q.x - DESK.x, q.z - DESK.z) < 2.6) near++ } }
console.log('자리에', near)
await go({ x: -10.4, z: -7.9, zoom: 2.2 }); await cursor(PW * 0.8, PH * 0.7); await p.mouse.move(PW * 0.5, 60); await wait(150)
await record('pc-work', PW * 2, PH * 2, async () => { mark('start'); await go({ x: -11, z: -7.6, zoom: 3 }, 4200) })
await p.screenshot({ path: `${D}/work/pc3.png`, scale: 'css' }); process.exit(0)
