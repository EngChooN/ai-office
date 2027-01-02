// 3D 사무실(2.1.0) 릴스 편집: tool/로 찍은 녹화를 잘라 붙여 1080×1920 영상과 표지를 만든다.
//   사용: node reel3d/edit.mjs <폴더, 예: 0101-3d> [--rec /tmp/reel-3d/rec]  → <폴더>/reel.mp4, cover.jpg, timeline.json, overview.png
// 장면표는 <폴더>/reel.mjs. 장면 종류
//   full: 녹화를 화면 가득 (사무실 전경). 위쪽만 보라로 덮어 자막이 읽히게 한다
//     dy: 그림을 아래로 내리는 픽셀 (560까지. 빈 위쪽은 보라에 가린다)
//   crop/x: 대화 화면 조각. 360×640 화면의 [위, 아래]·[왼쪽, 오른쪽] 픽셀. 바탕은 사무실 그림(bg)에 보라를 덮은 것
//     right: 조각 오른쪽에 붙일 흰 여백 픽셀 (오른쪽 끝 단추를 x 900 안으로 들일 때. 바탕이 흰 화면만)
//     say: 화면 속 작은 글의 핵심을 카드 아래에 크게 다시 쓴 것 (화면에 있는 말 그대로)
//   view: PC 창 녹화를 화면 가득 (창 크기는 녹화의 css, 없으면 1100×792). [[녹화 시각, 왼쪽, 위, 폭], …] 자리 사이를 부드럽게 옮기며 확대한다 (높이는 폭×16/9, 높이 792면 폭은 445까지). 위쪽은 흐린 앱 화면에 보라를 덮어 제목을 얹는다
//     veil: 위쪽 보라가 끝나기 시작하는 높이 (기본 610). 제목이 한 줄이면 줄여서 화면을 더 보인다
//     lens: [왼쪽, 위, 폭, 높이] 창의 그 부분을 살아 있는 채로 크게, sayAt(녹화 시각)에 나타난다. 인스타 글에 가리는 맨 아래 입력칸에만 쓴다
// 글자는 x 180~900 안에서 가운데, 중요한 것은 y 270~1240 안 (../style.md)
import { homedir } from 'node:os'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
const { chromium } = await import(`${homedir()}/gwanak-hiking/node_modules/@playwright/test/index.mjs`)

const HERE = dirname(fileURLToPath(import.meta.url))
const argv = process.argv.slice(2)
const REC = argv.includes('--rec') ? argv[argv.indexOf('--rec') + 1] : '/tmp/reel-3d/rec'
const DAY = resolve(HERE, '..', argv[0])
const TMP = join(REC, `edit-${argv[0]}`)
const AUDIO = resolve(HERE, '../../v2-teaser/video/audio')
const FPS = 60, X = 120, W = 840, TOP = 620, R = 52
// 한 번에 3개까지만 돌린다 (전부 한꺼번에 돌리면 컴퓨터가 멈칫한다)
const line = []; let busy = 0
const next = () => { while (busy < 3 && line.length) { busy++; line.shift()() } }
const ff = async (args) => {
  await new Promise((go) => { line.push(go); next() })
  try { await run(args) } finally { busy--; next() }
}
const run = (args) => new Promise((ok, fail) => {
  spawn('/opt/homebrew/bin/ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: ['ignore', 'inherit', 'inherit'] })
    .on('close', (code) => (code ? fail(new Error('ffmpeg 실패')) : ok()))
})
rmSync(TMP, { recursive: true, force: true }); mkdirSync(TMP, { recursive: true })
const table = await import(pathToFileURL(join(DAY, 'reel.mjs')).href)
const ev = Object.fromEntries(table.raws.map((k) => [k, JSON.parse(readFileSync(`${REC}/${k}.json`, 'utf8')).events]))
const frames = Object.fromEntries(table.raws.map((k) => {
  const q = JSON.parse(readFileSync(`${REC}/${k}.json`, 'utf8'))
  if (q.fps !== FPS) throw new Error(`${k}: ${FPS}fps로 찍은 녹화가 아님. 다시 찍는다`)
  return [k, q.frames]
}))
const { scenes, bg, cover, ending } = table.default(ev)
const frame = (raw, at, out) => ff(['-ss', String(at), '-i', `${REC}/${raw}.mp4`, '-frames:v', '1', `${TMP}/${out}`])
await Promise.all([frame(bg.raw, bg.at, 'bg.png'), frame(cover.raw, cover.at, 'cover.png')])

// ── 글자·바탕 그림 ──
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } })
writeFileSync(join(TMP, 'local.html'), '<!doctype html>') // file:// 그림을 쓰려면 파일에서 열어야 한다
await page.goto(pathToFileURL(join(TMP, 'local.html')).href)
const br = (s) => s.replace(/\n/g, '<br>')
const url = (f) => pathToFileURL(f).href
const mid = (top, css, text) => `<div data-in style="position:absolute;left:50%;top:${top}px;transform:translateX(-50%);text-align:center;white-space:nowrap;${css}">${br(text)}</div>`
const pill = (top, text, size = 42, solid = false) => mid(top, `padding:6px 30px;border-radius:60px;font-size:${size}px;line-height:1.35;font-weight:${solid ? 800 : 700};${solid ? 'background:#fff;color:#6041DB' : 'background:#4a2fc0;color:#fff'}`, text)
const title = (text, top = 362, size = 92) => mid(top, `font-size:${size}px;line-height:1.24;font-weight:800;letter-spacing:-.03em;color:#fff`, text)
const shade = (y = 610) => `<div style="position:absolute;inset:0;background:linear-gradient(#6041DB 0,#6041DB ${y}px,rgba(96,65,219,0) ${y + 170}px)"></div>`
const tinted = (f, a) => `<img src="${url(`${TMP}/${f}`)}" style="position:absolute;left:-40px;top:-70px;width:1160px;filter:blur(5px)"><div style="position:absolute;inset:0;background:rgba(96,65,219,${a})"></div>`
const plate = (h) => `position:absolute;left:${X}px;top:${TOP}px;width:${W}px;height:${h}px;border-radius:${R}px`
// PC 창 녹화(CSS 1100×792)를 세로 화면으로 자르기
const sizes = Object.fromEntries(table.raws.map((k) => [k, JSON.parse(readFileSync(`${REC}/${k}.json`, 'utf8')).css ?? [1100, 792]])), LENS = { w: 640, bottom: 1200 }
const lensH = (s) => Math.round((s.lens[3] * LENS.w) / s.lens[2] / 2) * 2
/** 자리표를 ffmpeg 식으로: 누른 장면 n번째 그림(on)의 왼쪽·위·폭. 자리 사이는 천천히 출발해 천천히 멈춘다 */
const along = (s, i) => {
  const at = (v) => ((v[0] - s.from) / s.speed) * FPS
  let e = String(s.view.at(-1)[i])
  for (let k = s.view.length - 2; k >= 0; k--) {
    const [a, b] = [s.view[k], s.view[k + 1]], u = `clip((on-${at(a).toFixed(2)})/${(at(b) - at(a)).toFixed(2)},0,1)`
    e = `if(lt(on,${at(b).toFixed(2)}),${a[i]}+${(b[i] - a[i]).toFixed(3)}*${u}*${u}*(3-2*${u}),${e})`
  }
  return e
}
const glide = (s) => {
  const PC = sizes[s.raw]
  for (const [t, x, y, w] of s.view) if (x < 0 || y < 0 || x + w > PC[0] || y + (w * 16) / 9 > PC[1] + 0.1) throw new Error(`${s.id} ${t}: 창 밖을 비춤`)
  const [x, y, w] = [1, 2, 3].map((i) => along(s, i)), L = `(${x})/${PC[0]}*W`, T = `(${y})/${PC[1]}*H`, R = `(${x}+${w})/${PC[0]}*W`, B = `(${y}+(${w})*16/9)/${PC[1]}*H`
  return `perspective=x0='${L}':y0='${T}':x1='${R}':y1='${T}':x2='${L}':y2='${B}':x3='${R}':y3='${B}':interpolation=cubic:sense=source:eval=frame,scale=1080:1920:flags=lanczos,setsar=1`
}
/** 위쪽을 흐리게 깔아 제목 뒤로 앱 화면이 비치게 */
const haze = (i) => [`split[v0][v1]`, `[v1]gblur=sigma=16,format=gbrp[h]`, `[${i}:v]format=gray[hm]`, '[h][hm]alphamerge,format=gbrap[hz]', '[v0]format=gbrp[vg]', '[vg][hz]overlay=format=gbrp[r]']
const veil = (y = 610) => `<div style="position:absolute;inset:0;background:linear-gradient(rgba(96,65,219,.9) 0,rgba(96,65,219,.86) ${y}px,rgba(96,65,219,0) ${y + 150}px)"></div>`
const shot = async (file, body, clear = false) => {
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>*{margin:0;box-sizing:border-box}html,body{width:1080px;height:1920px;overflow:hidden;background:${clear ? 'transparent' : '#6041DB'};font-family:'Apple SD Gothic Neo',sans-serif;-webkit-font-smoothing:antialiased}</style>${body}`)
  await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode())]))
  const over = await page.evaluate(() => [...document.querySelectorAll('[data-in]')].filter((e) => {
    const q = e.getBoundingClientRect()
    return q.left < 179 || q.right > 901 || q.top < 269 || q.bottom > 1241
  }).map((e) => `${e.innerText} ${JSON.stringify(e.getBoundingClientRect())}`))
  if (over.length) throw new Error(`안전 자리 밖: ${over.join(' / ')}`)
  await page.screenshot({ path: file, omitBackground: clear, ...(file.endsWith('.jpg') ? { type: 'jpeg', quality: 94 } : {}) })
}
const hazeMask = (y, f) => shot(`${TMP}/${f}`, `<div style="position:absolute;inset:0;background:linear-gradient(#fff 0,#fff ${y}px,#000 ${y + 150}px)"></div>`)
for (const y of new Set(scenes.map((s) => s.veil ?? 610))) await hazeMask(y, `haze-${y}.png`)
let t = 0
for (const s of scenes) {
  // 녹화와 완성본이 모두 60장이라, 장 번호로 잘라 한 장도 겹치거나 고르지 않게 건너뛰지 않는다 (빠르기는 1·2·3배만)
  s.speed ??= 1
  if (!Number.isInteger(s.speed)) throw new Error(`${s.id}: 빠르기는 1·2·3배만 (그 사이는 장면이 고르지 않게 빠져 떨린다)`)
  s.a = Math.max(0, Math.round(s.from * FPS)); s.b = s.a + Math.round(((s.to - s.from) * FPS) / s.speed) * s.speed
  if (s.b > frames[s.raw]) throw new Error(`${s.id}: 녹화(${frames[s.raw]}장)보다 뒤를 씀 (${s.b})`)
  s.from = s.a / FPS; s.to = s.b / FPS
  s.len = Math.round(((s.to - s.from) / s.speed + (s.freeze ?? 0)) * FPS) / FPS
  s.start = t; t += s.len
  if (s.view) {
    if (s.lens) await shot(`${TMP}/say-${s.id}.png`, `<div style="position:absolute;left:${540 - LENS.w / 2 - 26}px;top:${LENS.bottom - lensH(s) - 12}px;width:${LENS.w + 52}px;height:${lensH(s) + 24}px;border-radius:44px;background:#fff;box-shadow:0 0 0 5px #6041DB,0 18px 50px rgba(27,18,86,.5)"></div>`, true)
  } else if (!s.full) {
    s.x ??= [49, 360]; s.right ??= 0
    s.h = Math.round(((s.crop[1] - s.crop[0]) * W) / (s.x[1] - s.x[0] + s.right) / 2) * 2
    if (TOP + s.h > 1640) throw new Error(`${s.id}: 화면 조각이 너무 아래까지 감 (${TOP + s.h})`)
    await shot(`${TMP}/base-${s.id}.png`, `${tinted('bg.png', 0.88)}<div style="${plate(s.h)};background:#fff;box-shadow:0 24px 70px rgba(27,18,86,.45)"></div>`)
    await shot(`${TMP}/mask-${s.id}.png`, `<div style="position:absolute;inset:0;background:#000"></div><div style="${plate(s.h)};background:#fff"></div>`)
  }
  s.text = `${TMP}/text-${s.id}.png`
  await shot(s.text, `${s.view ? veil(s.veil) : s.full ? shade() : ''}${s.brand ? pill(272, s.brand, 50, true) : pill(280, '예시 회사 화면')}${title(s.cap, s.brand ? 384 : 362)}${s.brand ? pill(398 + 114 * s.cap.split('\n').length, '예시 회사 화면') : ''}${s.say ? mid(TOP + s.h + 28, 'padding:18px 44px;border-radius:36px;background:#fff;color:#6041DB;font-size:64px;line-height:1.26;font-weight:800;letter-spacing:-.02em', s.say) : ''}`, true)
}
const end = { start: t, len: ending.len ?? 3 }
const total = t + end.len
await shot(`${TMP}/ending.png`, `${tinted('bg.png', 0.9)}<img src="${url(join(HERE, 'icon-2.1.0.png'))}" style="position:absolute;left:395px;top:262px;width:290px">
  ${title(ending.title, 562, 92)}
  ${mid(806, 'font-size:50px;line-height:1.3;font-weight:700;letter-spacing:-.03em;color:#fff', ending.more)}
  ${mid(900, 'padding:20px 44px;border-radius:36px;background:#fff;color:#6041DB;font-size:50px;line-height:1.3;font-weight:800', '프로필 링크에서\nAI Office 무료 다운로드')}
  ${mid(1106, 'font-size:42px;line-height:1.4;font-weight:700;color:#fff', '맥(M1 이후)·윈도우\nAI 사용량은 내 계정에 잡혀요')}`)
if (cover.view) {
  await hazeMask(700, 'haze-cover.png')
  await ff(['-i', `${TMP}/cover.png`, '-i', `${TMP}/haze-cover.png`, '-filter_complex', `[0:v]${glide({ id: 'cover', raw: cover.raw, from: 0, speed: 1, view: [[0, ...cover.view]] })},${haze(1).join(';')}`, '-map', '[r]', '-frames:v', '1', `${TMP}/cover-v.png`])
  await shot(join(DAY, 'cover.jpg'), `<img src="${url(`${TMP}/cover-v.png`)}" style="position:absolute;inset:0">${veil(700)}${pill(290, cover.brand, 50, true)}${title(cover.title, 400, 112)}${pill(700, cover.note)}`)
} else await shot(join(DAY, 'cover.jpg'), `<img src="${url(`${TMP}/cover.png`)}" style="position:absolute;left:0;top:${cover.dy ?? 0}px;width:1080px">${shade(680)}${pill(290, cover.brand, 50, true)}${title(cover.title, 400, 112)}${pill(700, cover.note)}`)
await browser.close()

// ── 장면 자르기 (한꺼번에) → 잇기 ──
const enc = ['-r', String(FPS), '-c:v', 'libx264', '-crf', '12', '-preset', 'veryfast', '-pix_fmt', 'yuv420p']
const still = (f) => ['-loop', '1', '-framerate', String(FPS), '-i', f]
await Promise.all([...scenes.map((s) => {
  const cut = `[0:v]trim=start_frame=${s.a}:end_frame=${s.b}${s.speed > 1 ? `,select='not(mod(n,${s.speed}))'` : ''},setpts=N/(${FPS}*TB),tpad=stop_duration=${(s.freeze ?? 0) + 1}:stop_mode=clone`
  const out = ['-map', '[out]', '-t', s.len.toFixed(4), ...enc, `${TMP}/${s.id}.mp4`]
  if (s.view) {
    const g = [`${cut}${s.lens ? ',split=2[a][z];[a]' : ','}${glide(s)},${haze(1).join(';')}`, '[r][2:v]overlay=format=gbrp[t]']
    const PC = sizes[s.raw]
    if (!s.lens) g.push('[t]null[out]')
    else {
      const k = `crop=iw*${s.lens[2] / PC[0]}:ih*${s.lens[3] / PC[1]}:iw*${s.lens[0] / PC[0]}:ih*${s.lens[1] / PC[1]},scale=${LENS.w}:${lensH(s)}:flags=lanczos,setsar=1`
      const fade = `format=rgba,fade=in:st=${((s.sayAt - s.from) / s.speed).toFixed(3)}:d=0.2:alpha=1`
      g.push(`[3:v]${fade}[k]`, `[z]${k},${fade}[l]`, '[t][k]overlay=format=gbrp[t1]', `[t1][l]overlay=${540 - LENS.w / 2}:${LENS.bottom - lensH(s)}:format=gbrp[out]`)
    }
    return ff(['-i', `${REC}/${s.raw}.mp4`, '-i', `${TMP}/haze-${s.veil ?? 610}.png`, '-i', s.text, ...(s.lens ? still(`${TMP}/say-${s.id}.png`) : []), '-filter_complex', g.join(';'), ...out])
  }
  if (s.full) return ff(['-i', `${REC}/${s.raw}.mp4`, '-i', s.text, '-filter_complex', `${cut},pad=1080:1920+${s.dy ?? 0}:0:${s.dy ?? 0},crop=1080:1920:0:0,format=gbrp[v];[v][1:v]overlay=format=gbrp[out]`, ...out])
  return ff(['-i', `${REC}/${s.raw}.mp4`, ...still(`${TMP}/base-${s.id}.png`), '-i', `${TMP}/mask-${s.id}.png`, '-i', s.text, '-filter_complex', [
    `${cut},crop=${(s.x[1] - s.x[0]) * 3}:${(s.crop[1] - s.crop[0]) * 3}:${s.x[0] * 3}:${s.crop[0] * 3},pad=iw+${s.right * 3}:ih:0:0:white,scale=${W}:${s.h}:flags=lanczos,setsar=1,pad=1080:1920:${X}:${TOP},format=gbrp[v]`,
    '[2:v]format=gray[m]', '[v][m]alphamerge,format=gbrap[p]', '[1:v]format=gbrp[b]', '[b][p]overlay=format=gbrp[q]', '[q][3:v]overlay=format=gbrp[out]',
  ].join(';'), ...out])
}), ff([...still(`${TMP}/ending.png`), '-t', String(end.len), ...enc, `${TMP}/ending.mp4`])])
// 배경 음악(108박, 18마디 = 40초)이 영상보다 짧으면 9·10째 마디를 되풀이해 늘린다. 맺음 두 마디는 그대로 끝에 온다
const BAR = 240 / 108, more = Math.max(0, Math.ceil((total - 40.4) / (BAR * 2)))
const bed = (src) => {
  if (!more) return [`${src}anull[bed]`]
  const g = [`${src}asplit=${more + 1}${Array.from({ length: more + 1 }, (_, i) => `[b${i}]`).join('')}`]
  for (let i = 0; i <= more; i++) g.push(`[b${i}]atrim=${(i ? BAR * 8 : 0).toFixed(4)}:${i < more ? (BAR * 10 + 0.03).toFixed(4) : 40},asetpts=PTS-STARTPTS[c${i}]`)
  for (let i = 1; i <= more; i++) g.push(`[${i > 1 ? `d${i - 1}` : 'c0'}][c${i}]acrossfade=d=0.03[${i < more ? `d${i}` : 'bed'}]`)
  return g
}
const sfx = [['ding', end.start + 0.1, 0.5]]
for (const s of scenes) for (const [k, list, vol] of [['tap', s.taps, 0.9], ['pop', s.pops, 0.75], ['ding', s.dings, 0.6]]) for (const x of list ?? []) sfx.push([k, s.start + (x - s.from) / s.speed, vol])
const files = [...scenes.map((s) => s.id), 'ending'].map((id) => `${TMP}/${id}.mp4`)
const n = files.length
const OUT = join(DAY, 'reel.mp4')
await ff([...[...files, `${AUDIO}/bed.wav`, ...sfx.map(([k]) => `${AUDIO}/${k}.wav`)].flatMap((f) => ['-i', f]), '-filter_complex', [
  `${files.map((_, i) => `[${i}:v]`).join('')}concat=n=${n}:v=1,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[vout]`,
  ...bed(`[${n}:a]`), `[bed]apad,atrim=0:${total.toFixed(3)},volume=0.8[a0]`,
  ...sfx.map(([, at, vol], i) => `[${n + 1 + i}:a]volume=${vol},adelay=${Math.round(at * 1000)}:all=1[a${i + 1}]`),
  `${sfx.map((_, i) => `[a${i + 1}]`).join('')}[a0]amix=inputs=${sfx.length + 1}:normalize=0:duration=longest,atrim=0:${total.toFixed(3)},loudnorm=I=-16:TP=-1.5:LRA=11,afade=t=out:st=${(total - 1.6).toFixed(2)}:d=1.6,aresample=48000[aout]`,
].join(';'), '-map', '[vout]', '-map', '[aout]', '-t', total.toFixed(3), '-r', String(FPS), '-c:v', 'libx264', '-profile:v', 'high', '-level', '4.2', '-preset', 'fast', '-crf', '18', '-pix_fmt', 'yuv420p', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart', OUT])
await ff(['-i', OUT, '-vf', `fps=1,scale=270:-1,tile=8x${Math.ceil(Math.round(total) / 8)}`, '-frames:v', '1', join(DAY, 'overview.png')])
const round = (x) => +x.toFixed(2)
writeFileSync(join(DAY, 'timeline.json'), JSON.stringify({ seconds: round(total), captions: [...scenes.map((s) => ({ text: s.cap, from: round(s.start), to: round(s.start + s.len) })), { text: ending.title, from: round(end.start), to: round(total) }], sounds: sfx.map(([k, at]) => ({ k, at: round(at) })) }, null, 1) + '\n')
console.log('완성', OUT, round(total), '초')
