// 녹화(record.mjs)를 잘라 붙여 매일 릴스(1080×1920)와 표지를 만든다. 색·글자 크기·비울 자리는 ../style.md를 따른다.
//   사용: node reel/edit.mjs <월일 폴더, 예: 1226> [--rec /tmp/daily/rec]  → <폴더>/reel.mp4, cover.jpg, timeline.json, overview.png
// 장면표는 <폴더>/reel.mjs의 default 함수가 돌려준다. 초는 녹화 파일의 시각, 자리(crop)는 360폭 화면의 [위, 아래] 픽셀이다. x: [왼쪽, 오른쪽]을 주면 그 폭만큼 더 크게 보인다. w: 화면 조각의 폭(기본 920)을 줄이면 가운데에 작게 놓인다.
import { homedir } from 'node:os'
const { chromium } = await import(`${homedir()}/gwanak-hiking/node_modules/@playwright/test/index.mjs`)
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const argv = process.argv.slice(2)
const REC = argv.includes('--rec') ? argv[argv.indexOf('--rec') + 1] : '/tmp/daily/rec'
const DAY = resolve(HERE, '..', argv[0])
const TMP = join(REC, `edit-${argv[0]}`)
rmSync(TMP, { recursive: true, force: true })
mkdirSync(TMP, { recursive: true })
const ff = (args) => new Promise((ok, fail) => {
  spawn('/opt/homebrew/bin/ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: ['ignore', 'inherit', 'inherit'] })
    .on('close', (code) => (code ? fail(new Error('ffmpeg 실패')) : ok()))
})
const FPS = 30
const X = 80, W = 920, TOP = 600, R = 52 // 앱 화면 조각의 자리
const SAFE_R = 900 // 자막은 오른쪽 180px을 비운다
const table = await import(pathToFileURL(join(DAY, 'reel.mjs')).href) // 녹화 이름이 다르면 reel.mjs에서 raws로 내보낸다
const ev = Object.fromEntries((table.raws ?? ['use', 'excel', 'pick']).map((k) => [k, JSON.parse(readFileSync(`${REC}/${k}.json`, 'utf8')).events]))
const { scenes, cover, ending, endingSize = 112 } = table.default(ev)

// ── 바탕·자막 그림 ──
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } })
const COLOR = { purple: { bg: '#6041DB', cap: '#fff', chipBg: 'rgba(255,255,255,.18)', chip: '#fff' }, light: { bg: '#FBFAFF', cap: '#1B1930', chipBg: '#E9E3FF', chip: '#4a2fc0' } }
const br = (s) => s.replace(/\n/g, '<br>')
const chip = (text, c) => `<div style="position:absolute;left:${X}px;top:280px;padding:6px 28px;border-radius:40px;background:${c.chipBg};color:${c.chip};font-size:42px;line-height:56px;font-weight:700;white-space:nowrap" data-in>${text}</div>`
const title = (text, c, size = 88) => `<div style="position:absolute;left:${X}px;top:362px;font-size:${size}px;line-height:1.24;font-weight:800;letter-spacing:-.03em;color:${c.cap};white-space:nowrap" data-in>${br(text)}</div>`
const shot = async (file, body, opt = {}) => {
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>*{margin:0;box-sizing:border-box}html,body{width:1080px;height:1920px;overflow:hidden;background:${opt.bg ?? 'transparent'};font-family:'Apple SD Gothic Neo',sans-serif;-webkit-font-smoothing:antialiased}</style>${body}`)
  await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode())]))
  const over = await page.evaluate(([l, r, t, b]) => [...document.querySelectorAll('[data-in]')].filter((e) => {
    const q = e.getBoundingClientRect()
    return q.left < l - 1 || q.right > r + 1 || q.top < t || q.bottom > b
  }).map((e) => e.innerText), [X, opt.right ?? SAFE_R, 270, opt.bottom ?? TOP - 10])
  if (over.length) throw new Error(`안전 자리 밖: ${over.join(' / ')}`)
  await page.screenshot({ path: file, omitBackground: !opt.bg, ...(file.endsWith('.jpg') ? { type: 'jpeg', quality: 94 } : {}) })
}
// 인스타 버튼·글에 가려도 되는 아래쪽은 앱의 직원 그림으로 채운다 (1225/make-staff.mts로 만든 네 명)
const STAFF = `<div style="position:absolute;left:80px;top:1512px;width:1152px;height:288px;background:url(data:image/png;base64,${readFileSync(join(HERE, '../1225/shots/03-staff.png')).toString('base64')}) 0 0/1152px 288px;image-rendering:pixelated;clip-path:inset(0 232px 0 0)"></div>`
const plate = (h, w = W) => `position:absolute;left:${X + (W - w) / 2}px;top:${TOP}px;width:${w}px;height:${h}px;border-radius:${R}px`
let t = 0
for (const s of scenes) {
  const speed = s.speed ?? 1
  s.len = Math.round(((s.to - s.from) / speed + (s.hold ?? 0) + (s.freeze ?? 0)) * FPS) / FPS
  s.start = t
  t += s.len
  s.x ??= [0, 360] // 가로로도 확대할 때만 [왼쪽, 오른쪽]
  s.w ??= W
  s.h = Math.round(((s.crop[1] - s.crop[0]) * s.w) / (s.x[1] - s.x[0]) / 2) * 2
  if (TOP + s.h > 1690) throw new Error(`${s.id}: 화면 조각이 너무 아래까지 감`)
  const c = COLOR[s.bg ?? 'light']
  await shot(`${TMP}/base-${s.id}.png`, `<div style="${plate(s.h, s.w)};background:#fff;box-shadow:0 24px 70px rgba(27,18,86,.${s.bg === 'purple' ? 45 : 20})"></div>${chip(s.chip ?? '예시 회사 데이터', c)}${STAFF}`, { bg: c.bg })
  // 위 끝에 반쯤 걸린 줄은 흰 바탕으로 서서히 지운다
  await shot(`${TMP}/mask-${s.id}.png`, `<div style="position:absolute;inset:0;background:#000"></div><div style="${plate(s.h, s.w)};background:${s.fadeTop ? 'linear-gradient(#000 0,#000 26px,#fff 110px)' : '#fff'}"></div>`)
  for (const [i, cap] of s.caps.entries()) {
    cap.file = `${TMP}/cap-${s.id}-${i}.png`
    await shot(cap.file, title(cap.text, c))
  }
}
const end = { start: t, len: 2.8 }
const total = t + end.len
const icon = pathToFileURL(resolve(HERE, '../../../../app/build/icon.png')).href
const local = join(TMP, 'local.html') // file:// 그림을 쓰려면 파일에서 열어야 한다
writeFileSync(local, '<!doctype html>')
await page.goto(pathToFileURL(local).href)
await shot(`${TMP}/ending.png`, `<img src="${icon}" style="position:absolute;left:54px;top:270px;width:270px;height:270px">
  <div data-in style="position:absolute;left:80px;top:560px;font-size:${endingSize}px;line-height:1.2;font-weight:800;letter-spacing:-.035em;color:#fff;white-space:nowrap">${br(ending)}</div>
  <div data-in style="position:absolute;left:80px;top:878px;padding:22px 36px;border-radius:36px;background:#fff;color:#6041DB;font-size:50px;line-height:1.3;font-weight:800;white-space:nowrap">프로필 링크 →<br>AI Office 무료 다운로드</div>
  <div data-in style="position:absolute;left:80px;top:1096px;font-size:42px;line-height:1.4;font-weight:600;color:#E6DFFF;white-space:nowrap">맥(M1 이후)·윈도우<br>AI 사용량은 내 계정에 잡혀요</div>${STAFF}`, { bg: '#6041DB', bottom: 1240 })

// ── 장면 자르기 (한꺼번에) ──
const enc = ['-r', String(FPS), '-c:v', 'libx264', '-crf', '12', '-preset', 'fast', '-pix_fmt', 'yuv420p']
const still = (f) => ['-loop', '1', '-framerate', String(FPS), '-i', f]
await Promise.all([
  ...scenes.map((s) => ff(['-i', `${REC}/${s.raw}.mp4`, ...still(`${TMP}/base-${s.id}.png`), ...still(`${TMP}/mask-${s.id}.png`), '-filter_complex', [
    `[0:v]trim=start=${s.from.toFixed(3)}:end=${s.to.toFixed(3)},setpts=(PTS-STARTPTS)/${s.speed ?? 1},fps=${FPS},tpad=start_duration=${s.hold ?? 0}:start_mode=clone:stop_duration=${(s.freeze ?? 0) + 1}:stop_mode=clone,crop=${(s.x[1] - s.x[0]) * 3}:${(s.crop[1] - s.crop[0]) * 3}:${s.x[0] * 3}:${s.crop[0] * 3},scale=${s.w}:${s.h}:flags=lanczos,setsar=1,pad=1080:1920:${X + (W - s.w) / 2}:${TOP},format=gbrp[v]`,
    '[2:v]format=gray[m]', '[v][m]alphamerge,format=gbrap[p]', '[1:v]format=gbrp[b]', '[b][p]overlay=format=gbrp[out]',
  ].join(';'), '-map', '[out]', '-t', s.len.toFixed(4), ...enc, `${TMP}/${s.id}.mp4`])),
  ff([...still(`${TMP}/ending.png`), '-t', String(end.len), ...enc, `${TMP}/ending.mp4`]),
])

// ── 소리 자리 (소리 파일은 v2-teaser의 것: 모두 계산으로 만든 소리) ──
const sfx = [['ding', end.start + 0.1, 0.5]]
for (const s of scenes) {
  const at = (x) => s.start + (s.hold ?? 0) + (x - s.from) / (s.speed ?? 1)
  for (const x of s.taps ?? []) sfx.push(['tap', at(x) + 0.04, 0.9])
  for (const x of s.pops ?? []) sfx.push(['pop', at(x), 0.75])
  for (const x of s.dings ?? []) sfx.push(['ding', at(x), 0.6])
}

// ── 잇기 ──
const AUDIO = resolve(HERE, '../../v2-teaser/video/audio')
const caps = scenes.flatMap((s) => s.caps.map((c, i) => ({ ...c, white: s.bg === 'purple', from: s.start + (c.at ?? 0), to: s.start + (s.caps[i + 1]?.at ?? s.len) })))
for (let i = caps.length - 1; i > 0; i--) if (caps[i].text === caps[i - 1].text && caps[i].white === caps[i - 1].white) caps[i - 1].to = caps.splice(i, 1)[0].to // 이어지는 같은 자막은 하나로 (사이에 한 장 비는 것을 막음)
const files = [...scenes.map((s) => `${TMP}/${s.id}.mp4`), `${TMP}/ending.mp4`]
const inputs = files.flatMap((f) => ['-i', f])
let n = files.length
const fc = [`${files.map((_, i) => `[${i}:v]`).join('')}concat=n=${n}:v=1[v0]`]
caps.forEach((c, i) => {
  inputs.push('-loop', '1', '-framerate', String(FPS), '-t', (c.to - c.from).toFixed(3), '-i', c.file)
  fc.push(`[${n++}:v]format=rgba,${i && caps[i - 1].text !== c.text ? 'fade=t=in:st=0:d=0.14:alpha=1,' : ''}setpts=PTS+${c.from.toFixed(3)}/TB[c${i}]`, `[v${i}][c${i}]overlay=eof_action=pass:format=gbrp[v${i + 1}]`)
})
inputs.push('-i', `${AUDIO}/bed.wav`)
fc.push(`[${n++}:a]atrim=0:${total.toFixed(3)},volume=0.8[a0]`)
sfx.forEach(([k, at, vol], i) => {
  inputs.push('-i', `${AUDIO}/${k}.wav`)
  fc.push(`[${n++}:a]volume=${vol},adelay=${Math.max(0, Math.round(at * 1000))}:all=1[a${i + 1}]`)
})
fc.push(`${sfx.map((_, i) => `[a${i + 1}]`).join('')}[a0]amix=inputs=${sfx.length + 1}:normalize=0:duration=longest,atrim=0:${total.toFixed(3)},loudnorm=I=-16:TP=-1.5:LRA=11,afade=t=out:st=${(total - 1.6).toFixed(2)}:d=1.6,aresample=48000[aout]`, `[v${caps.length}]scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[vout]`)
const OUT = join(DAY, 'reel.mp4')
await ff([...inputs, '-filter_complex', fc.join(';'), '-map', '[vout]', '-map', '[aout]', '-t', total.toFixed(3), '-r', String(FPS), '-c:v', 'libx264', '-profile:v', 'high', '-level', '4.1', '-preset', 'fast', '-crf', '18', '-pix_fmt', 'yuv420p', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart', OUT])

// ── 표지 (프로필 칸에서 3:4로 잘려도 y 240~1680은 남는다) · 한눈에 보기 ──
// cover.white: 이 밝기보다 밝은 곳은 흰색으로 (유리판 뒤 글자가 비칠 때)
const ch = Math.round(((cover.crop[1] - cover.crop[0]) * W) / 360)
await ff(['-ss', String(cover.at), '-i', `${REC}/${cover.raw}.mp4`, '-frames:v', '1', '-vf', `crop=1080:${(cover.crop[1] - cover.crop[0]) * 3}:0:${cover.crop[0] * 3}${cover.white ? `,format=gbrp,lutrgb=${['r', 'g', 'b'].map((c) => `${c}='if(gt(val,${cover.white}),255,val)'`).join(':')}` : ''}`, `${TMP}/cover-part.png`])
await shot(join(DAY, 'cover.jpg'), `${chip('AI Office 2.0', COLOR.purple)}<div data-in style="position:absolute;left:80px;top:372px;font-size:112px;line-height:1.2;font-weight:800;letter-spacing:-.035em;color:#fff;white-space:nowrap">${br(cover.title)}</div>
  <img src="${pathToFileURL(`${TMP}/cover-part.png`).href}" style="position:absolute;left:80px;top:720px;width:${W}px;height:${ch}px;border-radius:${R}px;box-shadow:0 24px 70px rgba(27,18,86,.45)">
  <div style="position:absolute;left:80px;top:${720 + ch + 34}px;font-size:42px;font-weight:600;color:#E6DFFF">${cover.note ?? '화면은 예시 회사 데이터예요'}</div>${STAFF}`, { bg: '#6041DB', right: 1000, bottom: 700 })
await browser.close()
await ff(['-i', OUT, '-vf', `fps=1,scale=270:-1,tile=7x${Math.ceil(total / 7)}`, '-frames:v', '1', join(DAY, 'overview.png')])
const round = (x) => +x.toFixed(2)
writeFileSync(join(DAY, 'timeline.json'), JSON.stringify({ seconds: round(total), captions: caps.map((c) => ({ text: c.text, from: round(c.from), to: round(c.to) })), sounds: sfx.map(([k, at]) => ({ k, at: round(at) })) }, null, 1) + '\n')
console.log('완성', OUT, round(total), '초')
