// 지금 열려 있는 1:1 대화만 다시 찍기
import { D, p, size, wait, record } from './act.mjs'
await size(360, 640, 3); await p.mouse.move(20, 400); await wait(700)
await record('panel', 1080, 1920, () => wait(2600))
await p.screenshot({ path: `${D}/work/panel.png`, scale: 'css' }); process.exit(0)
