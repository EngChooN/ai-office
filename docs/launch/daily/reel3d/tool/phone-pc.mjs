// 1-8 폰 편 마지막: 폰에서 한 대화가 PC 창에도 있는 장면. REEL_PH=1100 node phone-pc.mjs [시험]
import { p, wait, record, D } from './act.mjs'
import { go, at } from './cam.mjs'
import { PW, PH, pcSize, px, enter, clickAt, MOVE } from './pc.mjs'
import { pointOf } from './nav.mjs'
await pcSize(MOVE); await wait(700); await enter()
const x = p.getByRole('button', { name: '닫기', exact: true }); while (await x.count()) { await x.first().click().catch(() => {}); await wait(600) }
await go({ ...await at('wr'), zoom: 2, down: 0 }); await wait(600)
const run = async () => { await wait(900); const [x, y] = await pointOf('wr'); await clickAt(x, y + 12, 'staff', 600); await wait(3000) }
if (process.argv[2]) { await run() } else await record('pr-pc', ...px(MOVE), run)
await p.screenshot({ path: `${D}/work/pc.png`, scale: 'css' }); process.exit(0)
