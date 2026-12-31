// 3D 사무실(2.1.0) 릴스 편집: tool/로 찍은 녹화를 잘라 붙여 1080×1920 영상과 표지를 만든다.
//   사용: node reel3d/edit.mjs <폴더, 예: 0101-3d> [--rec /tmp/reel-3d/rec]  → <폴더>/reel.mp4, cover.jpg, timeline.json, overview.png
// 장면표는 <폴더>/reel.mjs. 장면 종류
//   full: 녹화를 화면 가득 (사무실 전경). 위쪽만 보라로 덮어 자막이 읽히게 한다
//     dy: 그림을 아래로 내리는 픽셀 (560까지. 빈 위쪽은 보라에 가린다)
//   crop/x: 대화 화면 조각. 360×640 화면의 [위, 아래]·[왼쪽, 오른쪽] 픽셀. 바탕은 사무실 그림(bg)에 보라를 덮은 것
//     right: 조각 오른쪽에 붙일 흰 여백 픽셀 (오른쪽 끝 단추를 x 900 안으로 들일 때. 바탕이 흰 화면만)
//     say: 화면 속 작은 글의 핵심을 카드 아래에 크게 다시 쓴 것 (화면에 있는 말 그대로)
//   pc: 앱 창 전체(1280×792를 2배로 찍은 것)를 모니터 그림 안에. 창 단추 셋은 캡처에 안 잡혀 앱의 실제 자리에 그려 넣는다
//     say: 화면 속 말을 모니터 아래에 크게 / lens: [x, y, 폭, 높이] 창의 그 부분을 살아 있는 채로 크게. 둘 다 sayAt(녹화 시각)에 나타난다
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
const FPS = 30, X = 120, W = 840, TOP = 620, R = 52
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
// PC: 화면 840×520, 테두리 14
const PY = 612, PH = 520, LENS = { w: 720, bottom: 1238 }
const monitor = (y, inside = '') => `<div style="position:absolute;left:470px;top:${y + PH}px;width:140px;height:112px;background:linear-gradient(#b9bccb,#e4e6ef);clip-path:polygon(12% 0,88% 0,100% 100%,0 100%)"></div>
  <div style="position:absolute;left:380px;top:${y + PH + 110}px;width:320px;height:18px;border-radius:12px 12px 6px 6px;background:#eceef5;box-shadow:0 16px 34px rgba(27,18,86,.5)"></div>
  <div style="position:absolute;left:${X - 14}px;top:${y - 14}px;width:${W + 28}px;height:${PH + 28}px;border-radius:26px;background:#15171c;box-shadow:0 28px 80px rgba(27,18,86,.5)"></div>${inside}`
const lights = (y) => ['#ff5f57', '#febc2e', '#28c840'].map((c, i) => `<i style="position:absolute;left:${X + (16 + i * 20) * W / 1280}px;top:${y + 15 * W / 1280}px;width:9px;height:9px;border-radius:50%;background:${c}"></i>`).join('')
const lensH = (s) => Math.round((s.lens[3] * LENS.w) / s.lens[2] / 2) * 2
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
let t = 0
for (const s of scenes) {
  s.speed ??= 1
  s.len = Math.round(((s.to - s.from) / s.speed + (s.freeze ?? 0)) * FPS) / FPS
  s.start = t; t += s.len
  if (s.pc) {
    await shot(`${TMP}/base-${s.id}.png`, `${tinted('bg.png', 0.88)}${monitor(PY)}`)
    await shot(`${TMP}/mask-${s.id}.png`, `<div style="position:absolute;inset:0;background:#000"></div><div style="position:absolute;left:${X}px;top:${PY}px;width:${W}px;height:${PH}px;border-radius:14px;background:#fff"></div>`)
    if (s.say) await shot(`${TMP}/say-${s.id}.png`, `<div data-in style="position:absolute;left:50%;bottom:${1920 - LENS.bottom}px;transform:translateX(-50%);padding:16px 40px;border-radius:34px;background:#fff;color:#4A2FC0;font-size:60px;line-height:1.24;font-weight:800;letter-spacing:-.02em;text-align:center;white-space:nowrap;box-shadow:0 0 0 5px #6041DB,0 18px 50px rgba(27,18,86,.5)">${br(s.say)}</div>`, true)
    if (s.lens) await shot(`${TMP}/say-${s.id}.png`, `<div style="position:absolute;left:${540 - LENS.w / 2 - 22}px;top:${LENS.bottom - lensH(s) - 6}px;width:${LENS.w + 44}px;height:${lensH(s) + 12}px;border-radius:34px;background:#fff;box-shadow:0 0 0 5px #6041DB,0 18px 50px rgba(27,18,86,.5)"></div>`, true)
  } else if (!s.full) {
    s.x ??= [49, 360]; s.right ??= 0
    s.h = Math.round(((s.crop[1] - s.crop[0]) * W) / (s.x[1] - s.x[0] + s.right) / 2) * 2
    if (TOP + s.h > 1640) throw new Error(`${s.id}: 화면 조각이 너무 아래까지 감 (${TOP + s.h})`)
    await shot(`${TMP}/base-${s.id}.png`, `${tinted('bg.png', 0.88)}<div style="${plate(s.h)};background:#fff;box-shadow:0 24px 70px rgba(27,18,86,.45)"></div>`)
    await shot(`${TMP}/mask-${s.id}.png`, `<div style="position:absolute;inset:0;background:#000"></div><div style="${plate(s.h)};background:#fff"></div>`)
  }
  s.text = `${TMP}/text-${s.id}.png`
  if (s.pc) await shot(s.text, `${lights(PY)}${s.brand ? pill(262 + 8, s.brand, 46, true) : pill(276, '예시 회사 화면')}${title(s.cap, 354, 90)}${s.brand ? pill(1166, '예시 회사 화면') : ''}`, true)
  else await shot(s.text, `${s.full ? shade() : ''}${s.brand ? pill(272, s.brand, 50, true) : pill(280, '예시 회사 화면')}${title(s.cap, s.brand ? 384 : 362)}${s.brand ? pill(626, '예시 회사 화면') : ''}${s.say ? mid(TOP + s.h + 28, 'padding:18px 44px;border-radius:36px;background:#fff;color:#6041DB;font-size:64px;line-height:1.26;font-weight:800;letter-spacing:-.02em', s.say) : ''}`, true)
}
const end = { start: t, len: ending.len ?? 3 }
const total = t + end.len
await shot(`${TMP}/ending.png`, `${tinted('bg.png', 0.9)}<img src="${url(join(HERE, 'icon-2.1.0.png'))}" style="position:absolute;left:395px;top:262px;width:290px">
  ${title(ending.title, 562, 92)}
  ${mid(806, 'font-size:50px;line-height:1.3;font-weight:700;letter-spacing:-.03em;color:#fff', ending.more)}
  ${mid(900, 'padding:20px 44px;border-radius:36px;background:#fff;color:#6041DB;font-size:50px;line-height:1.3;font-weight:800', '프로필 링크에서\nAI Office 무료 다운로드')}
  ${mid(1106, 'font-size:42px;line-height:1.4;font-weight:700;color:#fff', '맥(M1 이후)·윈도우\nAI 사용량은 내 계정에 잡혀요')}`)
if (cover.pc) await shot(join(DAY, 'cover.jpg'), `${tinted('bg.png', 0.88)}${pill(290, cover.brand, 50, true)}${title(cover.title, 400, 112)}${pill(700, cover.note)}
  ${monitor(830, `<img src="${url(`${TMP}/cover.png`)}" style="position:absolute;left:${X}px;top:830px;width:${W}px;height:${PH}px;border-radius:14px">`)}${lights(830)}`)
else await shot(join(DAY, 'cover.jpg'), `<img src="${url(`${TMP}/cover.png`)}" style="position:absolute;left:0;top:${cover.dy ?? 0}px;width:1080px">${shade(680)}${pill(290, cover.brand, 50, true)}${title(cover.title, 400, 112)}${pill(700, cover.note)}`)
await browser.close()

// ── 장면 자르기 (한꺼번에) → 잇기 ──
const enc = ['-r', String(FPS), '-c:v', 'libx264', '-crf', '12', '-preset', 'veryfast', '-pix_fmt', 'yuv420p']
const still = (f) => ['-loop', '1', '-framerate', String(FPS), '-i', f]
await Promise.all([...scenes.map((s) => {
  const cut = `[0:v]trim=start=${s.from.toFixed(3)}:end=${s.to.toFixed(3)},setpts=(PTS-STARTPTS)/${s.speed},fps=${FPS},tpad=stop_duration=${(s.freeze ?? 0) + 1}:stop_mode=clone`
  const out = ['-map', '[out]', '-t', s.len.toFixed(4), ...enc, `${TMP}/${s.id}.mp4`]
  if (s.pc) {
    const at = s.sayAt === undefined ? 0 : (s.sayAt - s.from) / s.speed, fade = `format=rgba,fade=in:st=${at.toFixed(3)}:d=0.2:alpha=1`
    const g = [`${cut},split=2[a][z]`, `[a]scale=${W}:${PH}:flags=lanczos,setsar=1,pad=1080:1920:${X}:${PY},format=gbrp[v]`, '[2:v]format=gray[m]', '[v][m]alphamerge,format=gbrap[p]', '[1:v]format=gbrp[b]', '[b][p]overlay=format=gbrp[q]', '[q][3:v]overlay=format=gbrp[r0]']
    if (s.say || s.lens) g.push(`[4:v]${fade}[k]`, `[r0][k]overlay=format=gbrp[r1]`)
    if (s.lens) g.push(`[z]crop=${s.lens[2] * 2}:${s.lens[3] * 2}:${s.lens[0] * 2}:${s.lens[1] * 2},scale=${LENS.w}:${lensH(s)}:flags=lanczos,setsar=1,${fade}[l]`, `[r1][l]overlay=${540 - LENS.w / 2}:${LENS.bottom - lensH(s)}:format=gbrp[out]`)
    else g.push('[z]nullsink', `[${s.say ? 'r1' : 'r0'}]null[out]`)
    return ff(['-i', `${REC}/${s.raw}.mp4`, ...still(`${TMP}/base-${s.id}.png`), '-i', `${TMP}/mask-${s.id}.png`, '-i', s.text, ...(s.say || s.lens ? still(`${TMP}/say-${s.id}.png`) : []), '-filter_complex', g.join(';'), ...out])
  }
  if (s.full) return ff(['-i', `${REC}/${s.raw}.mp4`, '-i', s.text, '-filter_complex', `${cut},pad=1080:1920+${s.dy ?? 0}:0:${s.dy ?? 0},crop=1080:1920:0:0,format=gbrp[v];[v][1:v]overlay=format=gbrp[out]`, ...out])
  return ff(['-i', `${REC}/${s.raw}.mp4`, ...still(`${TMP}/base-${s.id}.png`), '-i', `${TMP}/mask-${s.id}.png`, '-i', s.text, '-filter_complex', [
    `${cut},crop=${(s.x[1] - s.x[0]) * 3}:${(s.crop[1] - s.crop[0]) * 3}:${s.x[0] * 3}:${s.crop[0] * 3},pad=iw+${s.right * 3}:ih:0:0:white,scale=${W}:${s.h}:flags=lanczos,setsar=1,pad=1080:1920:${X}:${TOP},format=gbrp[v]`,
    '[2:v]format=gray[m]', '[v][m]alphamerge,format=gbrap[p]', '[1:v]format=gbrp[b]', '[b][p]overlay=format=gbrp[q]', '[q][3:v]overlay=format=gbrp[out]',
  ].join(';'), ...out])
}), ff([...still(`${TMP}/ending.png`), '-t', String(end.len), ...enc, `${TMP}/ending.mp4`])])
const sfx = [['ding', end.start + 0.1, 0.5]]
for (const s of scenes) for (const [k, list, vol] of [['tap', s.taps, 0.9], ['pop', s.pops, 0.75], ['ding', s.dings, 0.6]]) for (const x of list ?? []) sfx.push([k, s.start + (x - s.from) / s.speed, vol])
const files = [...scenes.map((s) => s.id), 'ending'].map((id) => `${TMP}/${id}.mp4`)
const n = files.length
const OUT = join(DAY, 'reel.mp4')
await ff([...[...files, `${AUDIO}/bed.wav`, ...sfx.map(([k]) => `${AUDIO}/${k}.wav`)].flatMap((f) => ['-i', f]), '-filter_complex', [
  `${files.map((_, i) => `[${i}:v]`).join('')}concat=n=${n}:v=1,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[vout]`,
  `[${n}:a]atrim=0:${total.toFixed(3)},volume=0.8[a0]`,
  ...sfx.map(([, at, vol], i) => `[${n + 1 + i}:a]volume=${vol},adelay=${Math.round(at * 1000)}:all=1[a${i + 1}]`),
  `${sfx.map((_, i) => `[a${i + 1}]`).join('')}[a0]amix=inputs=${sfx.length + 1}:normalize=0:duration=longest,atrim=0:${total.toFixed(3)},loudnorm=I=-16:TP=-1.5:LRA=11,afade=t=out:st=${(total - 1.6).toFixed(2)}:d=1.6,aresample=48000[aout]`,
].join(';'), '-map', '[vout]', '-map', '[aout]', '-t', total.toFixed(3), '-r', String(FPS), '-c:v', 'libx264', '-profile:v', 'high', '-level', '4.1', '-preset', 'fast', '-crf', '18', '-pix_fmt', 'yuv420p', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart', OUT])
await ff(['-i', OUT, '-vf', `fps=1,scale=270:-1,tile=8x${Math.ceil(Math.round(total) / 8)}`, '-frames:v', '1', join(DAY, 'overview.png')])
const round = (x) => +x.toFixed(2)
writeFileSync(join(DAY, 'timeline.json'), JSON.stringify({ seconds: round(total), captions: [...scenes.map((s) => ({ text: s.cap, from: round(s.start), to: round(s.start + s.len) })), { text: ending.title, from: round(end.start), to: round(total) }], sounds: sfx.map(([k, at]) => ({ k, at: round(at) })) }, null, 1) + '\n')
console.log('완성', OUT, round(total), '초')
