// 오늘의 신문이 나왔는지 보고, 화보면 사진이 붙을 때까지 기다린 뒤 읽은 것으로 둔다
import { p, wait } from './act.mjs'
import { enter } from './pc.mjs'
await enter(); let q
for (let i = 0; i < 20; i++) { q = (await p.evaluate(() => window.office.office3dPapers()))[0]; if (q && (q.kind !== 'office' || q.image)) break; await wait(700) }
console.log(JSON.stringify({ ...q, image: q.image?.length }).slice(0, 420))
await p.evaluate((id) => window.office.editOffice3dNews({ read: id }), q.id); await wait(500); process.exit(0)
