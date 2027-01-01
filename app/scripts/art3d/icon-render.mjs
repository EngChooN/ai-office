// 앱 아이콘 원본 층 7장과 확인 사진(check.png)을 out/에 만든다. 사용(app 폴더에서): node scripts/art3d/icon-render.mjs [BODY_DP] [SHIFT_X] [SHIFT_Y]
// 장면 = 옆의 icon-scene.js · 모형 = src/renderer/map/office3d. small-* 은 64px 이하 전용 그림(얼굴 + 체크)
// 아이콘 파일은 이어서 python3 scripts/art3d/icons.py · node scripts/icon-android.mjs
import { spawn, execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const HERE = import.meta.dirname, OUT = path.join(HERE, 'out'), PORT = 9571
const APP = path.resolve(HERE, '../..')
const [BODY_DP, SX, SY] = [68, 5, -10].map((d, i) => Number(process.argv[2 + i] ?? d))
const NAMES = ['room', 'art', 'all', 'mono', 'small-room', 'small-art', 'small-all']
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'icon-layers-'))), wait = (ms) => new Promise((r) => setTimeout(r, ms))
const uri = (f) => 'data:image/png;base64,' + fs.readFileSync(f, 'base64')

const { rolldown } = await import(pathToFileURL(path.join(APP, 'node_modules/rolldown/dist/index.mjs')).href)
const bundle = await rolldown({ input: path.join(HERE, 'icon-scene.js'), resolve: { modules: [path.join(APP, 'node_modules')], alias: { office3d: path.join(APP, 'src/renderer/map/office3d') } } })
const { output } = await bundle.generate({ format: 'iife', codeSplitting: false })
await bundle.close()

const child = spawn(process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${tmp}/chrome`, '--use-angle=metal', '--no-first-run', 'about:blank'], { stdio: 'ignore' })
try {
  let page
  for (let i = 0; i < 60 && !page; i++) { await wait(200); page = await fetch(`http://127.0.0.1:${PORT}/json`).then((r) => r.json()).then((l) => l.find((x) => x.type === 'page')).catch(() => undefined) }
  if (!page) throw new Error('크롬을 열지 못했습니다')
  const ws = new WebSocket(page.webSocketDebuggerUrl), waiting = new Map()
  await new Promise((r) => (ws.onopen = r))
  ws.onmessage = (e) => { const m = JSON.parse(e.data); waiting.get(m.id)?.(m) }
  let id = 0
  const js = async (expression) => {
    const m = await new Promise((r) => { waiting.set(++id, r); ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } })) })
    if (m.result.exceptionDetails) throw new Error(m.result.exceptionDetails.exception?.description)
    return m.result.result.value
  }
  const save = (f, s) => fs.writeFileSync(f, Buffer.from(s.split(',')[1], 'base64'))
  await js(output[0].code + ';0')
  for (const n of NAMES) save(path.join(OUT, `${n}.png`), await js(`LAYERS['${n}']().toDataURL('image/png')`))

  // ── 확인: 저장소의 icon-android.mjs를 임시 폴더에 복사해 값만 바꿔 돌린다 ──
  const S = path.join(tmp, 'app/scripts'), RES = path.join(tmp, 'android/app/src/main/res')
  fs.mkdirSync(path.join(S, 'art3d/out'), { recursive: true })
  for (const d of ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi', 'anydpi-v26']) fs.mkdirSync(path.join(RES, 'mipmap-' + d), { recursive: true })
  fs.copyFileSync(path.join(APP, 'scripts/icon-png.mjs'), path.join(S, 'icon-png.mjs'))
  const code = fs.readFileSync(path.join(APP, 'scripts/icon-android.mjs'), 'utf8').replace(/const BODY_DP = \d+/, `const BODY_DP = ${BODY_DP}`).replace(/const SHIFT = \[[^\]]*\]/, `const SHIFT = [${SX}, ${SY}]`)
  fs.writeFileSync(path.join(S, 'icon-android.mjs'), code)
  for (const n of NAMES.slice(0, 4)) fs.copyFileSync(path.join(OUT, `${n}.png`), path.join(S, 'art3d/out', `${n}.png`))
  console.log(execFileSync(process.execPath, [path.join(S, 'icon-android.mjs')], { encoding: 'utf8' }).trim())

  const mip = (n) => uri(path.join(RES, 'mipmap-xxxhdpi', n + '.png')), own = path.join(APP, 'scripts/art3d/out')
  const src = { all: uri(path.join(OUT, 'all.png')), small: uri(path.join(OUT, 'small-all.png')), mask: uri(path.join(own, 'body-mask.png')), shadow: uri(path.join(own, 'body-shadow.png')), bg: mip('ic_launcher_background'), fg: mip('ic_launcher_foreground'), mono: mip('ic_launcher_monochrome'), old: mip('ic_launcher'), round: mip('ic_launcher_round') }
  save(path.join(OUT, 'check.png'), await js(`(${sheet})(${JSON.stringify(src)}, ${JSON.stringify(`BODY_DP ${BODY_DP} · SHIFT [${SX}, ${SY}]`)})`))
  ws.close()
} finally {
  child.kill()
  await wait(400)
  fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5 })
}

/** 브라우저 안에서 돈다: 맥 합성(icons.py와 같은 방법) + 작은 크기 + 안드로이드 모양 */
async function sheet(src, label) {
  const im = {}
  for (const k in src) { im[k] = new Image(); im[k].src = src[k]; await im[k].decode() }
  const mk = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; return [c, x] }
  const alpha = (g) => { const [c, x] = mk(1024); x.drawImage(g, 0, 0); const d = x.getImageData(0, 0, 1024, 1024); for (let i = 0; i < d.data.length; i += 4) { d.data[i + 3] = d.data[i]; d.data[i] = d.data[i + 1] = d.data[i + 2] = 0 } x.putImageData(d, 0, 0); return c }
  const M = alpha(im.mask), SH = alpha(im.shadow)
  const mac = (q) => { const [t, y] = mk(1024); y.drawImage(q, 0, 0); y.globalCompositeOperation = 'destination-in'; y.drawImage(M, 0, 0); const [c, x] = mk(1024); x.drawImage(SH, 0, 0); x.drawImage(t, 0, 0); return c }
  const down = (c, n) => { let s = c.width; while (s / 2 >= n) { s /= 2; const [d, x] = mk(s); x.drawImage(c, 0, 0, s, s); c = d } return c }
  const A = mac(im.all), B = mac(im.small)
  // 108dp 층에서 가운데 72dp만 보인다
  const droid = (shape, one) => { const n = 288, [c, x] = mk(n); x.beginPath(); shape === 'circle' ? x.arc(n / 2, n / 2, n / 2, 0, 7) : x.roundRect(0, 0, n, n, n * 0.28); x.clip(); if (one) { x.fillStyle = '#d6e3ff'; x.fillRect(0, 0, n, n); const [t, y] = mk(432); y.drawImage(im.mono, 0, 0); y.globalCompositeOperation = 'source-in'; y.fillStyle = '#27437a'; y.fillRect(0, 0, 432, 432); x.drawImage(t, -72, -72) } else { x.drawImage(im.bg, -72, -72); x.drawImage(im.fg, -72, -72) } return c }
  const [cv, x] = mk(2000, 1960)
  x.fillStyle = '#f5f7fb'; x.fillRect(0, 0, 2000, 1960); x.fillStyle = '#1b2130'; x.fillRect(1060, 520, 940, 480)
  const say = (t, X, Y, c = '#1b2333') => { x.fillStyle = c; x.font = '700 24px "Apple SD Gothic Neo"'; x.textAlign = 'center'; x.fillText(t, X, Y) }
  x.drawImage(A, 0, 0)
  say('맥 아이콘 1024 (기존 몸통 모양·그림자)', 512, 1010)
  const row = (Y, c) => { let X = 1120; for (const n of [128, 64, 32, 16]) { x.drawImage(down(n > 64 ? A : B, n), X, Y + (128 - n) / 2, n, n); X += n + 50 } X = 1600; for (const n of [128, 64, 32, 16]) { x.drawImage(down(A, n), X, Y + (128 - n) / 2, n, n); X += n + 24 } say('실제 쓸 것 (64 이하는 전용)', 1300, Y + 180, c); say('비교: 전부 큰 그림', 1760, Y + 180, c) }
  row(100, '#1b2333'); row(600, '#e9eefb')
  const zoom = (q, n, X, Y) => { x.imageSmoothingEnabled = false; x.drawImage(down(q, n), X, Y, 192, 192); x.imageSmoothingEnabled = true }
  zoom(B, 32, 1120, 310); zoom(B, 16, 1330, 310); zoom(A, 32, 1600, 310); zoom(A, 16, 1800, 310)
  const cells = [[droid('circle'), '원형'], [droid('sq'), '둥근 사각'], [droid('circle', 1), '단색(원형)'], [droid('sq', 1), '단색(둥근 사각)'], [im.old, '옛 네모'], [im.round, '옛 원형']]
  cells.forEach(([c, t], i) => { const X = 30 + i * 325; x.drawImage(c, X, 1080, 288, 288); say(t, X + 144, 1410); x.drawImage(down(c, 48), X + 60, 1440, 48, 48); x.drawImage(down(c, 96), X + 150, 1430, 96, 96) })
  say('안드로이드 ' + label, 1000, 1060)
  x.drawImage(B, 30, 1540, 400, 400); say('전용 그림 (맥 모양)', 640, 1750)
  return cv.toDataURL('image/png')
}
