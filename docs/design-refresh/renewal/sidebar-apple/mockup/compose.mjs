// 확대 사진 여러 장을 이름표와 함께 한 줄로: node compose.mjs <출력.png> <제목> <이름표=파일> ...
import { chromium } from '/Users/joonyoung/gwanak-hiking/node_modules/playwright/index.mjs'
import { readFileSync } from 'fs'
const [out, title, ...pairs] = process.argv.slice(2)
const cells = pairs.map((x) => {
  const i = x.indexOf('=')
  const src = 'data:image/png;base64,' + readFileSync(x.slice(i + 1)).toString('base64')
  return `<figure><figcaption>${x.slice(0, i)}</figcaption><img src="${src}"></figure>`
}).join('')
const b = await chromium.launch()
const p = await b.newPage({ deviceScaleFactor: 1, viewport: { width: 2000, height: 800 } })
await p.setContent(`<html><body style="margin:0;padding:24px;background:#fff;font:600 22px -apple-system,'Apple SD Gothic Neo',sans-serif;color:#1c1c1e;display:inline-block">
<div style="margin-bottom:16px">${title}</div><div style="display:flex;gap:20px">${cells}</div>
<style>figure{margin:0}figcaption{margin-bottom:8px;font-size:18px}img{width:260px;border:1px solid #ccc;border-radius:8px;display:block}</style></body></html>`)
await p.waitForTimeout(300)
const box = await p.locator('body').boundingBox()
await p.screenshot({ path: out, clip: { x: 0, y: 0, width: Math.ceil(box.width), height: Math.ceil(box.height) } })
await b.close()
