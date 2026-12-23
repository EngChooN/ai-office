// 녹화(record.mjs) + 소리(make-sound.mjs) + 끝 카드(ending.png)를 이어 1080×1920 릴스를 만든다.
//   node edit.mjs [--rec /tmp/teaser/rec]   → v2-teaser-reel.mp4, cover.jpg, timeline.json
import { chromium } from '/Users/joonyoung/gwanak-hiking/node_modules/@playwright/test/index.mjs'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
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
const ev = Object.fromEntries(['use', 'excel', 'examples'].map((k) => [k, JSON.parse(readFileSync(`${REC}/${k}.json`, 'utf8')).events]))
const u = ev.use
const FPS = 30
// 폰 화면 자리 (360×660 화면을 1.95배)
const P = { x: 189, y: 380, w: 702, h: 1288, r: 54 }

// 장면: 녹화의 [from, to]초. hold = 첫 장면을 멈춰 두는 초. caps = [시작, 끝, 글] (장면 안의 초)
const FIRST = u.send + 0.17 + 7.8 // 착수 보고가 올라오는 때 (record.mjs의 storyfirst)
const GAP = 1.9
const reports = [0, 1, 2, 3].map((i) => FIRST + GAP * i)
const SCENES = [
  { id: 'hook', raw: 'excel', from: ev.excel.open + 0.95, to: ev.excel.open + 3.35, rise: true, caps: [[0, 9, '메모 한 줄이 엑셀이 됐어요']] },
  { id: 'today', raw: 'use', from: 0.5, to: u.memo + 0.55, hold: 1.3, sfx: [['whoosh', 0]], taps: [u.memo], caps: [[0, 1.5, 'AI Office 2.0, 이렇게 써요'], [1.5, 9, '켜면 오늘 할 일부터']] },
  { id: 'memo', raw: 'use', from: u.memo + 0.55, to: u.sent - 0.25, taps: [u.note, u.assign, u.staff, u.send], caps: [[0, u.assign - 0.35 - (u.memo + 0.55), '메모에 적어 둔 한 줄'], [u.assign - 0.35 - (u.memo + 0.55), u.send + 0.25 - (u.memo + 0.55), '[시키기] 누르고 직원만 골라요'], [u.send + 0.25 - (u.memo + 0.55), 99, '바로 일을 시작해요']] },
  { id: 'thread', raw: 'use', from: FIRST - 0.55, to: reports[3] + 2, badge: true, pops: reports.slice(0, 3), dings: [reports[3]], caps: [[0, reports[3] - FIRST + 0.55, '어디까지 했는지 알려 줘요'], [reports[3] - FIRST + 0.55, 99, '다 되면 완료 보고까지']] },
  { id: 'excel', raw: 'excel', from: 0.35, to: ev.excel.open + 3.4, taps: [ev.excel.open], caps: [[0, 99, '결과는 엑셀 파일로']] },
  { id: 'examples', raw: 'examples', from: 0.15, to: ev.examples.job + 1.9, taps: [ev.examples.job], caps: [[0, 99, '예시만 골라도 시작돼요']] },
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
// 바탕은 끝 카드와 같은 색 (위에 구멍 난 폰 틀을 얹는다)
await shot(`${TMP}/frame.png`, `<svg width="1080" height="1920" style="position:absolute"><defs><mask id="m"><rect width="1080" height="1920" fill="#fff"/><rect x="${P.x}" y="${P.y}" width="${P.w}" height="${P.h}" rx="${P.r}" fill="#000"/></mask><filter id="s" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="18" stdDeviation="26" flood-color="#1b2540" flood-opacity=".22"/></filter></defs><g mask="url(#m)"><rect width="1080" height="1920" fill="#f2f2f7"/><rect x="${P.x - 12}" y="${P.y - 12}" width="${P.w + 24}" height="${P.h + 24}" rx="${P.r + 12}" fill="#15171c" filter="url(#s)"/></g></svg><div style="position:absolute;left:0;right:0;top:${P.y + P.h + 34}px;text-align:center;font-size:27px;color:#6b6f7a">예시 회사 데이터로 찍은 화면이에요</div>`)
await shot(`${TMP}/badge.png`, `<div style="position:absolute;left:0;right:0;top:184px;text-align:center"><span style="display:inline-block;padding:9px 24px;border-radius:40px;background:#e1e4ec;color:#4b5060;font-size:30px;font-weight:600">빨리 감기</span></div>`)
const caps = []
for (const s of SCENES)
  for (const [i, [a, b, text]] of (s.caps ?? []).entries()) {
    const file = `${TMP}/cap-${s.id}-${i}.png`
    const box = await shot(file, `<div style="position:absolute;left:0;right:0;top:252px;text-align:center"><span data-cap style="display:inline-block;white-space:nowrap;font-size:${text.length > 15 ? 62 : 70}px;line-height:1.25;font-weight:800;letter-spacing:-1.5px;color:#15171c">${text}</span></div>`)
    if (box.l < 120 || box.r > 960 || box.t < 250 || box.b > P.y - 14 || Math.abs(box.l + box.r - 1080) > 2) throw new Error(`자막이 안전 자리 밖: ${text} ${JSON.stringify(box)}`)
    caps.push({ file, text, from: s.start + a, to: s.start + Math.min(b, s.len) })
  }

// ── 장면 자르기 ──
for (const [i, s] of SCENES.entries()) {
  s.file = `${TMP}/${i}-${s.id}.mp4`
  const enc = ['-r', String(FPS), '-c:v', 'libx264', '-crf', '12', '-preset', 'fast', '-pix_fmt', 'yuv420p', s.file]
  if (s.image) {
    ff(['-loop', '1', '-framerate', String(FPS), '-t', String(s.len), '-i', s.image, '-vf', 'scale=1080:1920', ...enc])
    continue
  }
  // 첫 장면은 폰 화면이 아래에서 툭 올라온다
  const y = s.rise ? `'${P.y}+1300*pow(max(0,1-t/0.4),3)'` : P.y
  ff(['-i', `${REC}/${s.raw}.mp4`, '-loop', '1', '-framerate', String(FPS), '-i', `${TMP}/frame.png`, ...(s.badge ? ['-loop', '1', '-framerate', String(FPS), '-i', `${TMP}/badge.png`] : []),
    '-filter_complex', `color=c=0xf2f2f7:s=1080x1920:r=${FPS},format=gbrp[bg];[0:v]trim=start=${s.from.toFixed(3)}:end=${s.to.toFixed(3)},setpts=PTS-STARTPTS${s.hold ? `,tpad=start_duration=${s.hold}:start_mode=clone` : ''},tpad=stop_duration=1:stop_mode=clone,scale=${P.w}:${P.h}:flags=lanczos,setsar=1,format=gbrp[v];[bg][v]overlay=x=${P.x}:y=${y}:format=gbrp[a];[a][1:v]overlay=format=gbrp[b]${s.badge ? ';[b][2:v]overlay=format=gbrp[c]' : ''}`,
    '-map', s.badge ? '[c]' : '[b]', '-t', s.len.toFixed(4), ...enc])
}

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
ff(['-ss', String(ev.excel.open + 3), '-i', `${REC}/excel.mp4`, '-frames:v', '1', '-vf', 'crop=1080:1000:0:766,pad=1080:1920:0:920:0xffffff', `${TMP}/cover-bg.png`])
await page.goto(`${pathToFileURL(join(HERE, 'cover.html'))}?img=${encodeURIComponent(pathToFileURL(`${TMP}/cover-bg.png`).href)}`)
await page.evaluate(() => document.fonts.ready)
await page.waitForTimeout(400)
await page.screenshot({ path: join(HERE, 'cover.jpg'), type: 'jpeg', quality: 93 })
await browser.close()
const round = (x) => +x.toFixed(2)
writeFileSync(join(HERE, 'timeline.json'), JSON.stringify({ seconds: round(total), scenes: SCENES.map((s) => ({ id: s.id, from: round(s.start), to: round(s.start + s.len) })), captions: caps.map((c) => ({ text: c.text, from: round(c.from), to: round(c.to) })), sounds: sfx.map(([k, at]) => ({ k, at: round(at) })) }, null, 1))
console.log('완성', OUT, round(total), '초')
