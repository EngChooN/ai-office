// 고치기 전(1229-v2/site.html)과 고친 뒤(site.html)를 고치지 않고 나란히 열어 녹화한다.
//   사용: node 0103-v2/record-compare.mjs <녹화 폴더>  → <녹화 폴더>/p-side.mp4, p-side.json
// 두 화면은 같은 배율(SCALE)이고 좌우 여백만 똑같이 잘랐다. 얹은 것은 '고치기 전·고친 뒤' 표시와 가운데 보라 선뿐이다.
import { homedir } from 'node:os'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
const { chromium } = await import(`${homedir()}/gwanak-hiking/node_modules/@playwright/test/index.mjs`)

const HERE = dirname(fileURLToPath(import.meta.url))
const OUT = join(resolve(process.argv[2]), 'p-side')
const W = 360, H = 260, SCALE = 0.72, SECONDS = 5
const url = (f) => pathToFileURL(resolve(HERE, f)).href
rmSync(OUT, { recursive: true, force: true })
mkdirSync(OUT, { recursive: true })
writeFileSync(`${OUT}.html`, `<!doctype html><meta charset="utf-8"><style>
*{margin:0;box-sizing:border-box}body{display:flex;gap:4px;background:#6041DB;overflow:hidden}
div{position:relative;width:178px;height:${H}px;overflow:hidden}
iframe{position:absolute;left:50%;top:0;width:360px;height:${Math.ceil(H / SCALE)}px;margin-left:-180px;border:0;transform:scale(${SCALE});transform-origin:50% 0}
i{position:absolute;left:9px;top:9px;padding:6px 9px;border-radius:99px;font:800 13px/1 'Apple SD Gothic Neo';color:#fff}
</style><div><iframe src="${url('../1229-v2/site.html')}"></iframe><i style="background:#55516E">고치기 전</i></div><div><iframe src="${url('site.html')}"></iframe><i style="background:#6041DB">고친 뒤</i></div>`)

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--force-device-scale-factor=3', '--hide-scrollbars', '--allow-file-access-from-files'] })
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 3 })
await page.goto(pathToFileURL(`${OUT}.html`).href)
await page.waitForTimeout(1500)
// 빵과 가게 이름이 양쪽 칸 안에 다 들어오는지 잰다
for (const f of page.frames().slice(1)) {
  const box = await f.evaluate(() => ['.bread', 'h1'].map((s) => {
    const r = document.createRange()
    r.selectNodeContents(document.querySelector(s))
    const q = r.getBoundingClientRect()
    return { s, left: q.left, right: q.right, top: q.top, bottom: q.bottom }
  }))
  const side = 178 / SCALE / 2
  console.log(JSON.stringify(box.map((q) => ({ s: q.s, 왼쪽여유: Math.round(q.left - 180 + side), 오른쪽여유: Math.round(180 + side - q.right), 아래: Math.round(q.bottom * SCALE) }))))
}
const cdp = await page.context().newCDPSession(page)
const frames = []
cdp.on('Page.screencastFrame', (f) => {
  const file = `${OUT}/${String(frames.length).padStart(5, '0')}.jpg`
  writeFileSync(file, Buffer.from(f.data, 'base64'))
  frames.push([file, f.metadata.timestamp])
  cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {})
})
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: W * 3, maxHeight: H * 3 })
await page.waitForTimeout(SECONDS * 1000)
await cdp.send('Page.stopScreencast')
await browser.close()
writeFileSync(`${OUT}.txt`, frames.map(([f, t], i) => `file '${f}'\nduration ${Math.max(0.001, (frames[i + 1]?.[1] ?? t + 0.05) - t).toFixed(4)}`).join('\n') + `\nfile '${frames.at(-1)[0]}'`)
const r = spawnSync('/opt/homebrew/bin/ffmpeg', ['-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', `${OUT}.txt`, '-vf', `fps=30,scale=${W * 3}:${H * 3},format=yuv420p`, '-c:v', 'libx264', '-crf', '12', '-preset', 'veryfast', `${OUT}.mp4`], { stdio: 'inherit' })
if (r.status) throw new Error('ffmpeg 실패')
writeFileSync(`${OUT}.json`, JSON.stringify({ events: { start: 0.5 } }))
console.log('녹화', frames.length, '장')
