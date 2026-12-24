// 작은 아이콘 전/후 비교판 → ../tray-preview.png
// 사용: node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON docs/design-refresh/app-icon-renewal/tool/tray-preview.mjs  (저장소 루트, Node 24)
// 맥 '전'은 before/tray.ts.txt의 옛 trayMacBitmap을 타입만 지워 그대로 돌린다. 안드로이드 벡터는 Chromium canvas(Path2D, evenodd)로 그린다.
import fs from 'node:fs'
import path from 'node:path'
import { createRequire, stripTypeScriptTypes } from 'node:module'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const DIR = path.resolve(HERE, '..')
const ROOT = path.resolve(DIR, '../../..')
const { encodePng, decodePng } = await import(path.join(ROOT, 'app/scripts/icon-png.mjs'))
const { trayMacBitmap, trayPart } = await import(path.join(ROOT, 'app/src/main/trayIconShape.ts'))
const { chromium } = createRequire(path.join(process.env.HOME, 'gwanak-hiking/package.json'))('playwright')

// 옛 맥 함수
const oldSrc = fs.readFileSync(path.join(DIR, 'before/tray.ts.txt'), 'utf8')
const a = oldSrc.indexOf('export function trayMacBitmap')
const b = oldSrc.indexOf('\n}\n', a) + 3
const oldMac = new Function(`${stripTypeScriptTypes(oldSrc.slice(a, b).replace('export ', ''), { mode: 'strip' })}; return trayMacBitmap`)()

const read = (rel) => decodePng(fs.readFileSync(path.join(rel.startsWith('/') ? rel : path.join(ROOT, rel))))
const url = (w, h, rgba) => `data:image/png;base64,${encodePng(w, h, rgba).toString('base64')}`
// 알파 마스크를 색으로 칠해 바탕 위에 (템플릿 이미지 흉내)
function tint(alpha, n, fg, bg) {
  const out = Buffer.alloc(n * n * 4)
  for (let i = 0; i < n * n; i++) {
    const k = alpha[i * 4 + 3] / 255
    for (let c = 0; c < 3; c++) out[i * 4 + c] = Math.round(fg[c] * k + bg[c] * (1 - k))
    out[i * 4 + 3] = 255
  }
  return url(n, n, out)
}
function over(img, bg) {
  const n = img.w
  const out = Buffer.alloc(n * n * 4)
  for (let i = 0; i < n * n; i++) {
    const k = img.rgba[i * 4 + 3] / 255
    for (let c = 0; c < 3; c++) out[i * 4 + c] = Math.round(img.rgba[i * 4 + c] * k + bg[c] * (1 - k))
    out[i * 4 + 3] = 255
  }
  return url(n, n, out)
}
const LIGHT = [236, 236, 236], DARK = [40, 40, 44], BLACK = [0, 0, 0], WHITE = [255, 255, 255]
const WIN_LIGHT = [243, 243, 243], WIN_DARK = [32, 32, 32]

const macRows = []
for (const [label, fn, png18] of [['전', oldMac, 'docs/design-refresh/app-icon-renewal/before/app-build/trayTemplate.png'], ['후', trayMacBitmap, 'app/build/trayTemplate.png']]) {
  const t18 = read(png18)
  const cells = []
  for (const dot of [false, true]) {
    const bmp = fn(dot)
    cells.push({ cap: `36px ${dot ? '점 있음' : '점 없음'} · 밝은 막대`, src: tint(bmp, 36, BLACK, LIGHT), n: 36 })
    cells.push({ cap: `36px ${dot ? '점 있음' : '점 없음'} · 어두운 막대`, src: tint(bmp, 36, WHITE, DARK), n: 36 })
  }
  cells.push({ cap: 'trayTemplate.png 18px · 밝은', src: tint(t18.rgba, 18, BLACK, LIGHT), n: 18 })
  cells.push({ cap: '18px · 어두운', src: tint(t18.rgba, 18, WHITE, DARK), n: 18 })
  macRows.push({ label: `맥 메뉴바 ${label}`, cells })
}
const winRows = []
for (const [label, dir] of [['전', 'docs/design-refresh/app-icon-renewal/before/app-build'], ['후', 'app/build']]) {
  const cells = []
  for (const f of ['trayWin.png', 'trayWin@2x.png']) {
    const img = read(`${dir}/${f}`)
    cells.push({ cap: `${img.w}px · 밝은 작업표시줄`, src: over(img, WIN_LIGHT), n: img.w })
    cells.push({ cap: `${img.w}px · 어두운 작업표시줄`, src: over(img, WIN_DARK), n: img.w })
  }
  winRows.push({ label: `윈도우 알림 영역 ${label}`, cells })
}
const pathOf = (rel) => fs.readFileSync(path.join(rel.startsWith('/') ? rel : path.join(ROOT, rel)), 'utf8').match(/android:pathData="([^"]+)"/)[1]
const andr = [
  ['안드로이드 알림 전', pathOf(path.join(DIR, 'before/android/drawable/ic_notification.xml')), /fillType="evenOdd"/.test(fs.readFileSync(path.join(DIR, 'before/android/drawable/ic_notification.xml'), 'utf8'))],
  ['안드로이드 알림 후', pathOf('android/app/src/main/res/drawable/ic_notification.xml'), true],
]
// 벡터 ↔ 공통 모양 대조용 마스크 (240px, 칸 가운데 표본)
const M = 240
const mask = []
for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) {
  const p = trayPart(((x + 0.5) * 24) / M, ((y + 0.5) * 24) / M)
  mask.push(p && p !== 'check' ? 1 : 0)
}

const Z = 8
const cellHtml = (c) => `<figure><div class="pair"><img src="${c.src}" style="width:${c.n}px;height:${c.n}px"><img src="${c.src}" style="width:${c.n * Z}px;height:${c.n * Z}px"></div><figcaption>${c.cap}</figcaption></figure>`
const html = `<!doctype html><meta charset="utf-8"><style>
body{margin:0;padding:24px;background:#fafafa;font:14px -apple-system,'Apple SD Gothic Neo',sans-serif;color:#222;width:max-content}
h1{font-size:20px;margin:0 0 4px} p.note{margin:0 0 16px;color:#666}
.row{display:flex;gap:18px;align-items:flex-start;margin:0 0 18px;padding:14px;background:#fff;border:1px solid #e2e2e2;border-radius:10px}
.row>h2{writing-mode:horizontal-tb;width:120px;flex:none;font-size:15px;margin:0}
figure{margin:0} figcaption{font-size:12px;color:#555;margin-top:4px}
.pair{display:flex;gap:8px;align-items:flex-start}
img,canvas{image-rendering:pixelated;display:block}
</style><h1>작은 아이콘 전/후 — 메뉴바·알림 영역·안드로이드 알림</h1><p class="note">각 칸: 실제 크기(왼쪽) + ${Z}배 확대(오른쪽). 맥은 템플릿이라 시스템이 막대 색에 맞춰 칠한다(흉내). 점 = 새 버전 표시.</p>
${[...macRows, ...winRows].map((r) => `<div class="row"><h2>${r.label}</h2>${r.cells.map(cellHtml).join('')}</div>`).join('')}
<div id="andr"></div><p class="note" id="cmp"></p>
<script>
const andr = ${JSON.stringify(andr)}, mask = ${JSON.stringify(mask)}, M = ${M}, Z = ${Z}
const draw = (d, n, evenOdd, fg, bg) => { const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, n, n); g.scale(n / 24, n / 24); g.fillStyle = fg; g.fill(new Path2D(d), evenOdd ? 'evenodd' : 'nonzero'); return c }
const big = (src, k) => { const c = document.createElement('canvas'); c.width = c.height = src.width * k; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(src, 0, 0, c.width, c.height); return c }
for (const [label, d, eo] of andr) {
  const row = document.createElement('div'); row.className = 'row'; row.innerHTML = '<h2>' + label + '</h2>'
  for (const [bg, cap] of [['#3c3c3c', '24px · 어두운 상태 표시줄'], ['#1a73e8', '24px · 색 바탕 알림']]) {
    const s = draw(d, 24, eo, '#fff', bg); const f = document.createElement('figure'); const p = document.createElement('div'); p.className = 'pair'
    p.append(s, big(s, Z)); f.append(p); const cp = document.createElement('figcaption'); cp.textContent = cap; f.append(cp); row.append(f)
  }
  const f = document.createElement('figure'); f.append(draw(d, 192, eo, '#fff', '#3c3c3c')); const cp = document.createElement('figcaption'); cp.textContent = '벡터 그대로 192px'; f.append(cp); row.append(f)
  document.getElementById('andr').append(row)
}
// 후 벡터와 공통 모양(trayIconShape.ts) 대조
const c = draw(andr[1][1], M, true, '#fff', '#000'), px = c.getContext('2d').getImageData(0, 0, M, M).data
let diff = 0; for (let i = 0; i < M * M; i++) if ((px[i * 4] > 127 ? 1 : 0) !== mask[i]) diff++
window.vectorDiff = diff / (M * M)
document.getElementById('cmp').textContent = '안드로이드 벡터 ↔ 공통 모양(맥·윈도우와 같은 정의) 240px 대조: 다른 점 ' + (diff / (M * M) * 100).toFixed(2) + '% (가장자리 계단 차이)'
</script>`

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 800, height: 600 }, deviceScaleFactor: 1 })
await page.setContent(html)
const diff = await page.evaluate(() => window.vectorDiff)
await page.screenshot({ path: path.join(DIR, 'tray-preview.png'), fullPage: true })
await browser.close()
console.log(`tray-preview.png 저장, 벡터↔공통 모양 다른 점 ${(diff * 100).toFixed(2)}%`)
