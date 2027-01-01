// PC 찍기 3: 두 팀이 책상에서 일하는 모습 (창 전체). 글쓰기 일을 따로 맡긴다
import { D, p, wait, record, mark, ids } from './act.mjs'
import { closeAll } from './nav.mjs'
import { go, at } from './cam.mjs'
import { PW, PH, MOVE, px, pcSize, cursor, enter } from './pc.mjs'
await pcSize(MOVE); await closeAll(); await enter()
await p.evaluate(async (ids) => {
  const q = { lead: '카페 운영 안내서를 써 줘. 4줄 제한 없이 5000자 이상, 20장으로 나눠 글로만', acc: '카페 지출 장부 쓰는 법을 5000자 이상, 20장으로 나눠 글로만 써 줘', stock: '카페 재고 확인표 항목 100개를 두 문장씩 설명과 함께 글로만 써 줘', cs: '손님이 자주 묻는 질문 60개와 답을 두 문장씩 글로만 써 줘' }
  await Promise.all(Object.entries(q).map(([k, x]) => window.office.instruct(ids[k], x)))
}, ids)
const DESK = { x: -11.4, z: -8 }
// 네 명이 모두 자리에 앉아 1초 넘게 움직이지 않을 때까지 기다린다
let still = 0, last = ''
for (let i = 0; i < 200 && still < 5; i++) {
  await wait(250)
  const q = await Promise.all(['lead', 'acc', 'stock', 'cs'].map(at)), key = q.map((v) => `${v.x.toFixed(2)},${v.z.toFixed(2)}`).join()
  still = key === last && q.every((v) => Math.hypot(v.x - DESK.x, v.z - DESK.z) < 2.6) ? still + 1 : 0; last = key
}
console.log('모두 앉음', still >= 5)
await go({ ...DESK, zoom: 2.2, down: 0.8 }); await cursor(PW * 0.62, PH * 0.78); await p.mouse.move(PW * 0.5, 60); await wait(150)
await record('pc-work', ...px(MOVE), async () => { mark('start'); await go({ ...DESK, zoom: 3, down: 0.6 }, 4200) })
await p.screenshot({ path: `${D}/work/pc3.png`, scale: 'css' }); process.exit(0)
