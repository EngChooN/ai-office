// node probe2.mjs 이름 w h 주소 [누를 글>>누를 글] — 배율 1로 찍어 자리 보기 (ko 라이트)
import { open, done } from './lib.mjs'
const [name, w, h, q, click, lang = 'ko'] = process.argv.slice(2)
const p = await open({ build: 'pc', lang, mode: 'light', q, w: +w, h: +h, dpr: 1 })
if (click) for (const k of click.split('>>')) { await p.getByText(k, { exact: false }).last().click({ force: true, timeout: 8000 }).catch(() => console.log('못 누름', k)); await p.waitForTimeout(1500) }
await p.mouse.move(2, 2); await p.waitForTimeout(500)
await p.screenshot({ path: `/tmp/site2-shots/probe/${name}.png` }); console.log(p.errors); await done()
