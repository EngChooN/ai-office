// 카메라 자리 보기: REEL_PH=1100 node look.mjs 이름 x z zoom [down] …(되풀이)
import { p, wait, D } from './act.mjs'
import { go } from './cam.mjs'
import { MOVE, pcSize, enter } from './pc.mjs'
await pcSize(1); await wait(900); await enter()
const x = await p.getByRole('button', { name: '닫기' }); if (await x.count()) await x.first().click().catch(() => {})
const a = process.argv.slice(2)
for (let i = 0; i < a.length; i += 5) { await go({ x: +a[i + 1], z: +a[i + 2], zoom: +a[i + 3], down: +a[i + 4] }); await wait(700); await p.screenshot({ path: `${D}/work/${a[i]}.png`, scale: 'css' }) }
process.exit(0)
