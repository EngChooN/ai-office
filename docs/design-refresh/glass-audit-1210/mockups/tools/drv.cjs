// 시안 캡처 도구: 미리보기(localhost:5320)를 헤드리스 크롬으로 열고 CSS만 덮어써서 찍는다
// usage: node drv.cjs jobs.json   (jobs: [{out, q, w, h, css?, js?, wait?, clip?}])
const WS = require('/Users/pc-2311001/flitto/poc/claude-office/app/node_modules/ws')
const http = require('http')
const fs = require('fs')
const { spawn } = require('child_process')
const PORT = 9555
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const getJson = (path) => new Promise((res, rej) => http.get(`http://localhost:${PORT}${path}`, (r) => { let d = ''; r.on('data', (c) => (d += c)); r.on('end', () => res(JSON.parse(d))) }).on('error', rej))

async function main() {
  const jobs = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))
  const only = process.argv[3]
  const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, '--user-data-dir=/tmp/glass1210/chrome', '--hide-scrollbars', '--force-color-profile=srgb', '--font-render-hinting=none', 'about:blank'], { stdio: 'ignore' })
  let pages
  for (let i = 0; i < 50; i++) { try { pages = await getJson('/json'); break } catch { await sleep(200) } }
  const p = pages.find((x) => x.type === 'page')
  const ws = new WS(p.webSocketDebuggerUrl, { perMessageDeflate: false, maxPayload: 512 * 1024 * 1024 })
  let id = 0
  const pend = {}
  ws.on('message', (m) => { const j = JSON.parse(m); if (j.id && pend[j.id]) { pend[j.id](j); delete pend[j.id] } })
  const send = (method, params = {}) => new Promise((res) => { const i = ++id; pend[i] = res; ws.send(JSON.stringify({ id: i, method, params })) })
  await new Promise((r) => ws.on('open', r))
  await send('Page.enable')
  await send('Runtime.enable')
  const ev = async (expr) => (await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result
  for (const j of jobs) {
    if (only && !j.out.includes(only)) continue
    const phone = j.w < 600
    await send('Emulation.setDeviceMetricsOverride', { width: j.w, height: j.h, deviceScaleFactor: j.dpr ?? (phone ? 2 : 1), mobile: phone })
    await send('Emulation.setTouchEmulationEnabled', { enabled: phone })
    await send('Page.navigate', { url: `http://localhost:5320/mobile-preview.html?lang=ko&tips=0&${j.q}` })
    for (let i = 0; i < 60; i++) { await sleep(150); const r = await ev(`document.documentElement.dataset.previewReady`); if (r.result?.value === '1') break }
    await sleep(j.pre ?? 400)
    if (j.js) { const r = await ev(`(async()=>{const S=(ms)=>new Promise(r=>setTimeout(r,ms));const B=(t,root=document)=>[...root.querySelectorAll('button,[role=tab],[role=menuitem],a')].find(b=>b.textContent.replace(/\\s+/g,' ').trim().includes(t));${j.js}})()`); if (r.exceptionDetails) console.log('JS ERR', j.out, r.exceptionDetails.exception?.description) }
    if (j.css) await ev(`(()=>{const s=document.createElement('style');s.id='mock-css';s.textContent=${JSON.stringify(j.css)};document.head.appendChild(s)})()`)
    // 초점 테두리·깜빡이는 커서는 빼고 찍는다(80절과 같게)
    await ev(`(()=>{document.activeElement&&document.activeElement.blur&&document.activeElement.blur();const s=document.createElement('style');s.textContent='*{caret-color:transparent!important;transition:none!important;animation-play-state:paused!important}';document.head.appendChild(s)})()`)
    await sleep(j.wait ?? 600)
    const shot = await send('Page.captureScreenshot', { format: 'png', ...(j.clip ? { clip: { ...j.clip, scale: 1 } } : {}) })
    fs.mkdirSync(require('path').dirname(j.out), { recursive: true })
    fs.writeFileSync(j.out, Buffer.from(shot.result.data, 'base64'))
    if (j.probe) { const r = await ev(j.probe); fs.writeFileSync(j.out.replace(/\.png$/, '.json'), JSON.stringify(r.result?.value ?? r, null, 1)) }
    console.log('ok', j.out)
  }
  ws.close()
  chrome.kill()
  process.exit(0)
}
main()
