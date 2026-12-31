// 받은 화면(<이름>/*.jpg + <이름>.txt의 시간)을 고른 30fps 영상으로 잇는다: node join.mjs office room …
// ffmpeg의 그림 잇기(concat)는 1/25초 단위로 반올림해 화면이 덜컥거리므로, 1/30초마다 그때 화면을 직접 골라 넣는다.
import { readFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { fileURLToPath } from 'node:url'
export const join = async (dir, w = 1080, h = 1920) => {
  const rows = [...readFileSync(`${dir}.txt`, 'utf8').matchAll(/file '(.+)'\nduration (.+)/g)]
  const names = rows.map((r) => `${dir}/${r[1].split('/').at(-1)}`)
  const at = [0]; for (const r of rows) at.push(at.at(-1) + +r[2])
  const f = spawn('/opt/homebrew/bin/ffmpeg', ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', '30', '-i', '-', '-vf', `scale=${w}:${h}:flags=lanczos,format=yuv420p`, '-c:v', 'libx264', '-crf', '12', '-preset', 'veryfast', `${dir}.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] })
  const total = Math.round(at.at(-1) * 30)
  let same = 0, last = -1
  for (let n = 0, i = 0; n < total; n++) {
    while (i + 1 < names.length && at[i + 1] <= n / 30 + 0.004) i++
    if (i === last) same++
    last = i
    if (!f.stdin.write(readFileSync(names[i]))) await once(f.stdin, 'drain')
  }
  f.stdin.end(); await once(f, 'close')
  console.log(dir.split('/').at(-1), total, '장, 같은 장면이 이어진 수', same)
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await Promise.all(process.argv.slice(2).map((k) => join(`${process.env.REEL_DIR ?? '/tmp/reel-3d'}/rec/${k}`)))
