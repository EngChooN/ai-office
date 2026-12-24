// 녹화(record.mjs) + 소리(make-sound.mjs) + 끝 카드(ending.png)를 이어 1080×1920 릴스를 만든다.
//   node edit.mjs [--rec /tmp/teaser/rec]   → v2-teaser-reel.mp4, cover.jpg, timeline.json
import { chromium } from '/Users/joonyoung/gwanak-hiking/node_modules/@playwright/test/index.mjs'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { spawn, spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const argv = process.argv.slice(2)
const REC = argv.includes('--rec') ? argv[argv.indexOf('--rec') + 1] : '/tmp/teaser/rec'
const TMP = join(REC, 'edit')
rmSync(TMP, { recursive: true, force: true })
mkdirSync(TMP, { recursive: true })
const ff = (args) => {
  const r = spawnSync('/opt/homebrew/bin/ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' })
  if (r.status) throw new Error('ffmpeg 실패')
}
const ffAsync = (args) =>
  new Promise((ok, fail) => {
    spawn('/opt/homebrew/bin/ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: ['ignore', 'inherit', 'inherit'] }).on('close', (code) => (code ? fail(new Error('ffmpeg 실패')) : ok()))
  })
const ev = Object.fromEntries(['use', 'excel', 'examples'].map((k) => [k, JSON.parse(readFileSync(`${REC}/${k}.json`, 'utf8')).events]))
const u = ev.use
const FPS = 30
// 폰 화면 자리 (360×610 화면을 1.95배). 안내·자막은 인스타 위쪽 메뉴에 안 가리게 y 270 아래에 둔다
const P = { x: 189, y: 466, w: 702, h: 1190, r: 54 }
const BADGE_TOP = 274
const CAP_TOP = 348
// 확대판: 폰 화면의 한 부분(css 자리 x·y·w·h)을 폭 Z.w로 키워 폰 앞에 띄운다
const Z = { x: 48, w: 984, r: 44 }

// 표의 자리와 '오늘 할 일' 목록의 자리 (아래 메뉴는 뺀다)
const TABLE = { x: 28, y: 208, w: 304, h: 306 }
const LIST = { x: 16, y: 222, w: 328, h: 290 }
// 업무 대화의 보고 카드 자리: 머리 막대(뒤에 지나간 글자가 비친다)와 아래 입력칸을 뺀다
const THREAD = { x: 0, y: 96, w: 360, h: 365 }
// 확대판 위 끝에 걸린 머리 막대 밑선과 반쯤 잘린 줄을 가린다. [시작, 끝(장면 안의 초), 색, x, y, w, h] (녹화 픽셀, 확대판 왼쪽 위 기준)
// 녹화를 다시 하면 보고가 올라오며 화면이 바뀌는 때(4.533·6.433초)와 자리를 다시 잰다
const THREAD_COVERS = [
  [0, 4.533, 'white', 0, 0, 1080, 78], // 대표 이름 줄, '나회계 받음'
  [4.533, 6.433, 'white', 0, 0, 1080, 78], // 착수 보고 카드의 잘린 줄 — 카드 옆선은 위 끝까지 잇는다
  [4.533, 6.433, '0xe4e4e7', 186, 0, 3, 78],
  [4.533, 6.433, '0xe4e4e7', 950, 0, 3, 78],
  [6.433, 99, 'white', 0, 0, 1080, 30], // 완료 보고 카드는 위 끝 선부터 다 보인다
  [6.433, 99, 'white', 0, 30, 183, 14], // 카드 양옆에 남은 막대 그림자
  [6.433, 99, 'white', 957, 30, 123, 14],
]
// 장면: 녹화의 [from, to]초. hold = 첫 장면을 멈춰 두는 초. zoom = 확대판 {자리, top, from(나타나는 때, 장면 안의 초), covers(가릴 곳)}. caps = [시작, 끝, 글] (장면 안의 초)
const FIRST = u.sendDone + 0.06 + 7.8 // 착수 보고가 올라오는 때 (record.mjs의 storyfirst)
const GAP = 1.9
const MEMO = u.assign - 1.5 // 메모 글 장면이 시작하는 때 (불러오는 빈 화면은 잘라 낸다)
const reports = [0, 1, 2, 3].map((i) => FIRST + GAP * i)
const SCENES = [
  { id: 'hook', raw: 'excel', from: ev.excel.openDone + 0.85, to: ev.excel.openDone + 3.05, rise: true, caps: [[0, 9, '메모 한 줄이 엑셀이 됐어요']] },
  // 목록은 처음부터 확대판으로 보여 준다 (폰 화면의 아래 메뉴 뒤에 글자가 비치는 때라 가린다). 메뉴는 목록 끝에서 누른다
  { id: 'today', raw: 'use', from: 0.5, to: u.list + 0.7, hold: 1.3, sfx: [['whoosh', 0]], zoom: { ...LIST, top: 808, from: 0 }, caps: [[0, 1.4, 'AI Office 2.0, 이렇게 써요'], [1.4, 9, '켜면 오늘 할 일부터']] },
  { id: 'menu', raw: 'use', from: u.memo - 0.8, to: u.memoDone + 0.4, taps: [u.memo], caps: [[0, 9, '메뉴에서 메모를 열어요']] },
  { id: 'notes', raw: 'use', from: u.note - 0.9, to: u.noteDone + 0.1, taps: [u.note], caps: [[0, 9, '메모에 적어 둔 한 줄']] },
  { id: 'memo', raw: 'use', from: MEMO, to: u.sendDone + 1.65, taps: [u.assign, u.staff, u.send], caps: [[0, u.assign - 0.35 - (MEMO), '메모에 적어 둔 한 줄'], [u.assign - 0.35 - (MEMO), u.send + 0.25 - (MEMO), '[시키기] 누르고 직원만 골라요'], [u.send + 0.25 - (MEMO), 99, '바로 일을 시작해요']] },
  { id: 'thread', raw: 'use', from: FIRST - 0.55, to: reports[3] + 1.4, badge: '예시 · 빨리 감기', zoom: { ...THREAD, top: 459, from: 0, covers: THREAD_COVERS }, pops: reports.slice(0, 3), dings: [reports[3]], caps: [[0, reports[3] - FIRST + 0.55, '어디까지 했는지 알려 줘요'], [reports[3] - FIRST + 0.55, 99, '다 되면 완료 보고까지']] },
  { id: 'excel', raw: 'excel', from: 0.35, to: ev.excel.openDone + 3.3, zoom: { ...TABLE, top: 640, from: ev.excel.openDone + 0.9 - 0.35 }, taps: [ev.excel.open], caps: [[0, 99, '결과는 엑셀 파일로']] },
  { id: 'examples', raw: 'examples', from: 0.5, to: ev.examples.typed + 1, taps: [ev.examples.card, ev.examples.blank], caps: [[0, 99, '예시 고르고 빈칸만 채워요']] },
  { id: 'ending', image: join(HERE, 'ending.png'), dur: 2.6 },
]
let t = 0
for (const s of SCENES) {
  s.len = Math.round((s.dur ?? s.to - s.from + (s.hold ?? 0)) * FPS) / FPS
  s.start = t
  t += s.len
}
const total = t

// ── 틀·자막 그림 ──
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } })
const FONT = "font-family:'Pretendard','Apple SD Gothic Neo',sans-serif;-webkit-font-smoothing:antialiased"
const shot = async (file, body) => {
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>*{margin:0;box-sizing:border-box}html,body{width:1080px;height:1920px;overflow:hidden;background:transparent;${FONT}}</style>${body}`)
  await page.evaluate(() => document.fonts.ready)
  const box = await page.evaluate(() => {
    const c = document.querySelector('[data-cap]')
    if (!c) return null
    const r = c.getBoundingClientRect()
    return { l: r.left, r: r.right, t: r.top, b: r.bottom }
  })
  await page.screenshot({ path: file, omitBackground: true })
  return box
}
await page.goto(pathToFileURL(join(HERE, 'ending.html')).href)
await page.evaluate(() => document.fonts.ready)
await page.screenshot({ path: join(HERE, 'ending.png') })
// 바탕은 끝 카드와 같은 색 (위에 구멍 난 폰 틀을 얹는다)
await shot(`${TMP}/frame.png`, `<svg width="1080" height="1920" style="position:absolute"><defs><mask id="m"><rect width="1080" height="1920" fill="#fff"/><rect x="${P.x}" y="${P.y}" width="${P.w}" height="${P.h}" rx="${P.r}" fill="#000"/></mask><filter id="s" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="18" stdDeviation="26" flood-color="#1b2540" flood-opacity=".22"/></filter></defs><g mask="url(#m)"><rect width="1080" height="1920" fill="#f2f2f7"/><rect x="${P.x - 12}" y="${P.y - 12}" width="${P.w + 24}" height="${P.h + 24}" rx="${P.r + 12}" fill="#15171c" filter="url(#s)"/></g></svg>`)
// 안내 딱지는 장면마다 자막 바로 위 같은 자리에 둔다
for (const s of SCENES.filter((x) => x.raw)) await shot(`${TMP}/badge-${s.id}.png`, `<div style="position:absolute;left:0;right:0;top:${BADGE_TOP}px;text-align:center"><span style="display:inline-block;padding:8px 28px;border-radius:40px;background:#dfe3ec;color:#3b4050;font-size:38px;line-height:46px;font-weight:700">${s.badge ?? '예시 화면'}</span></div>`)
// 확대판 바탕(그림자)과 둥근 모서리 틀
for (const s of SCENES.filter((x) => x.zoom)) {
  const z = s.zoom
  z.outH = Math.round((Z.w * z.h) / z.w / 2) * 2
  const at = `position:absolute;left:${Z.x}px;top:${z.top}px;width:${Z.w}px;height:${z.outH}px;border-radius:${Z.r}px`
  await shot(`${TMP}/zoom-${s.id}.png`, `<div style="${at};background:#fff;box-shadow:0 0 0 5px #15171c,0 22px 60px rgba(27,37,64,.38)"></div>`)
  await shot(`${TMP}/mask-${s.id}.png`, `<div style="position:absolute;inset:0;background:#000"></div><div style="${at};background:#fff"></div>`)
}
const caps = []
for (const s of SCENES)
  for (const [i, [a, b, text]] of (s.caps ?? []).entries()) {
    const file = `${TMP}/cap-${s.id}-${i}.png`
    const box = await shot(file, `<div style="position:absolute;left:0;right:0;top:${CAP_TOP}px;text-align:center"><span data-cap style="display:inline-block;white-space:nowrap;font-size:${text.length > 15 ? 62 : 70}px;line-height:1.25;font-weight:800;letter-spacing:-1.5px;color:#15171c">${text}</span></div>`)
    if (box.l < 120 || box.r > 960 || box.t < 270 || box.b > P.y - 14 || Math.abs(box.l + box.r - 1080) > 2) throw new Error(`자막이 안전 자리 밖: ${text} ${JSON.stringify(box)}`)
    caps.push({ file, text, from: s.start + a, to: s.start + Math.min(b, s.len) })
  }

// ── 장면 자르기 (한꺼번에) ──
await Promise.all(SCENES.map(async (s, i) => {
  s.file = `${TMP}/${i}-${s.id}.mp4`
  const enc = ['-r', String(FPS), '-c:v', 'libx264', '-crf', '12', '-preset', 'fast', '-pix_fmt', 'yuv420p', s.file]
  if (s.image) {
    return ffAsync(['-loop', '1', '-framerate', String(FPS), '-t', String(s.len), '-i', s.image, '-vf', 'scale=1080:1920', ...enc])
  }
  // 첫 장면은 폰 화면이 아래에서 툭 올라온다
  const y = s.rise ? `'${P.y}+1300*pow(max(0,1-t/0.4),3)'` : P.y
  const still = (file) => ['-loop', '1', '-framerate', String(FPS), '-i', file]
  const z = s.zoom
  const clip = `trim=start=${s.from.toFixed(3)}:end=${s.to.toFixed(3)},setpts=PTS-STARTPTS${s.hold ? `,tpad=start_duration=${s.hold}:start_mode=clone` : ''},tpad=stop_duration=1:stop_mode=clone`
  const fc = [
    `color=c=0xf2f2f7:s=1080x1920:r=${FPS},format=gbrp[bg]`,
    `[0:v]${clip}${z ? ',split[v0][z0]' : '[v0]'}`,
    `[v0]scale=${P.w}:${P.h}:flags=lanczos,setsar=1,format=gbrp[v]`,
    `[bg][v]overlay=x=${P.x}:y=${y}:format=gbrp[a]`,
    '[a][1:v]overlay=format=gbrp[b]',
    `[b][2:v]overlay=format=gbrp[${z ? 'c' : 'out'}]`,
  ]
  if (z) {
    const fade = z.from ? `fade=t=in:st=${z.from.toFixed(3)}:d=0.2:alpha=1` : 'null'
    // 반 프레임 앞당겨 바뀌는 프레임부터 정확히 가린다
    const covers = (z.covers ?? []).map(([a, b, color, x, y, w, h]) => `drawbox=x=${x}:y=${y}:w=${w}:h=${h}:color=${color}:t=fill:enable='gte(t,${(a - 0.5 / FPS).toFixed(4)})*lt(t,${(b - 0.5 / FPS).toFixed(4)})',`).join('')
    fc.push(
      `[z0]crop=${z.w * 3}:${z.h * 3}:${z.x * 3}:${z.y * 3},${covers && `format=gbrp,${covers}`}scale=${Z.w}:${z.outH}:flags=lanczos,setsar=1,pad=1080:1920:${Z.x}:${z.top},format=gbrp[z1]`,
      '[4:v]format=gray[zm]',
      `[z1][zm]alphamerge,format=gbrap,${fade}[z2]`,
      `[3:v]format=gbrap,${fade}[z3]`,
      '[c][z3]overlay=format=gbrp[d]',
      '[d][z2]overlay=format=gbrp[out]',
    )
  }
  await ffAsync(['-i', `${REC}/${s.raw}.mp4`, ...still(`${TMP}/frame.png`), ...still(`${TMP}/badge-${s.id}.png`), ...(z ? [...still(`${TMP}/zoom-${s.id}.png`), ...still(`${TMP}/mask-${s.id}.png`)] : []),
    '-filter_complex', fc.join(';'), '-map', '[out]', '-t', s.len.toFixed(4), ...enc])
}))

// ── 소리 자리 ──
const sfx = []
for (const s of SCENES) {
  const at = (x) => s.start + (s.hold ?? 0) + x - s.from
  for (const x of s.taps ?? []) sfx.push(['tap', at(x) + 0.04, 0.9])
  for (const x of s.pops ?? []) sfx.push(['pop', at(x), 0.75])
  for (const x of s.dings ?? []) sfx.push(['ding', at(x), 0.6])
  for (const [k, x] of s.sfx ?? []) sfx.push([k, s.start + x, 0.7])
}
sfx.push(['ding', SCENES.at(-1).start + 0.1, 0.5])

// ── 잇기 ──
const inputs = SCENES.flatMap((s) => ['-i', s.file])
const fc = [`${SCENES.map((_, i) => `[${i}:v]`).join('')}concat=n=${SCENES.length}:v=1[v0]`]
let n = SCENES.length
caps.forEach((c, i) => {
  inputs.push('-loop', '1', '-framerate', String(FPS), '-t', (c.to - c.from).toFixed(3), '-i', c.file)
  fc.push(`[${n++}:v]format=rgba,fade=t=in:st=0:d=0.14:alpha=1,setpts=PTS+${c.from.toFixed(3)}/TB[c${i}]`, `[v${i}][c${i}]overlay=eof_action=pass:format=gbrp[v${i + 1}]`)
})
inputs.push('-i', join(HERE, 'audio/bed.wav'))
fc.push(`[${n++}:a]atrim=0:${total.toFixed(3)},volume=0.8[a0]`)
sfx.forEach(([k, at, vol], i) => {
  inputs.push('-i', join(HERE, `audio/${k}.wav`))
  fc.push(`[${n++}:a]volume=${vol},adelay=${Math.max(0, Math.round(at * 1000))}:all=1[a${i + 1}]`)
})
fc.push(`${sfx.map((_, i) => `[a${i + 1}]`).join('')}[a0]amix=inputs=${sfx.length + 1}:normalize=0:duration=longest,atrim=0:${total.toFixed(3)},loudnorm=I=-16:TP=-1.5:LRA=11,afade=t=out:st=${(total - 1.6).toFixed(2)}:d=1.6,aresample=48000[aout]`, `[v${caps.length}]scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[vout]`)
const OUT = join(HERE, 'v2-teaser-reel.mp4')
ff([...inputs, '-filter_complex', fc.join(';'), '-map', '[vout]', '-map', '[aout]', '-t', total.toFixed(3), '-r', String(FPS), '-c:v', 'libx264', '-profile:v', 'high', '-level', '4.1', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart', OUT])

// ── 표지: 엑셀 표가 아래쪽에 오게 올려 배경으로 쓴다 ──
ff(['-ss', String(ev.excel.openDone + 3), '-i', `${REC}/excel.mp4`, '-frames:v', '1', '-vf', 'crop=1080:1000:0:750,pad=1080:1920:0:920:0xffffff', `${TMP}/cover-bg.png`])
await page.goto(`${pathToFileURL(join(HERE, 'cover.html'))}?img=${encodeURIComponent(pathToFileURL(`${TMP}/cover-bg.png`).href)}`)
await page.evaluate(() => document.fonts.ready)
await page.waitForTimeout(400)
await page.screenshot({ path: join(HERE, 'cover.jpg'), type: 'jpeg', quality: 93 })
await browser.close()
const round = (x) => +x.toFixed(2)
writeFileSync(join(HERE, 'timeline.json'), JSON.stringify({ seconds: round(total), scenes: SCENES.map((s) => ({ id: s.id, from: round(s.start), to: round(s.start + s.len) })), captions: caps.map((c) => ({ text: c.text, from: round(c.from), to: round(c.to) })), sounds: sfx.map(([k, at]) => ({ k, at: round(at) })) }, null, 1))
console.log('완성', OUT, round(total), '초')
