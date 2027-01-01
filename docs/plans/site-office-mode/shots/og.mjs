// node og.mjs → site/assets/og.png (1200×630, 링크 미리보기). 바꾸면 index.html·build-langs.mjs 의 ?v= 도 올린다
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { browser, page, wait } from './cdp.mjs'
const A = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../site/assets')
const b = await browser(9391)
const p = await page(b, { url: 'file://' + A + '/icon.png', w: 1200, h: 630 })
await p.js(`document.documentElement.innerHTML=${JSON.stringify(`<body style="margin:0;width:1200px;height:630px;overflow:hidden;position:relative;background:#f3f6fb;font-family:Pretendard,-apple-system,sans-serif">
<img src="screens/en/o-main.webp" style="position:absolute;width:1330px;left:130px;top:-95px">
<div style="position:absolute;inset:0;background:linear-gradient(90deg,#f5f8fc 0 30%,rgba(245,248,252,.88) 38%,rgba(245,248,252,0) 58%)"></div>
<div style="position:absolute;left:64px;top:196px"><img src="icon.png" width="88" height="88"><div style="font-size:60px;font-weight:700;letter-spacing:-1.5px;color:#17191f;margin-top:18px">AI Office</div><div style="font-size:21px;color:#4a505c;margin-top:12px">macOS · Windows · Android</div></div></body>`)}`)
await wait(1200)
await p.shot(A + '/og.png')
await p.close(); await b.close()
