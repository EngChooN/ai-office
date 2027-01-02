// 받은 화면(<이름>/*.jpg, 1/60초마다 한 장)을 그대로 60fps 영상으로 잇는다: node join.mjs st-hook st-room …
import { readFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { fileURLToPath } from 'node:url'
export const join = async (dir, w = 2666, h = 1920) => {
  const f = spawn('/opt/homebrew/bin/ffmpeg', ['-loglevel', 'error', '-y', '-framerate', String(JSON.parse(readFileSync(`${dir}.json`, 'utf8')).fps), '-i', `${dir}/%05d.jpg`, '-vf', `scale=${w}:${h}:flags=lanczos,format=yuv420p`, '-c:v', 'libx264', '-crf', '12', '-preset', 'veryfast', `${dir}.mp4`], { stdio: 'inherit' })
  const [code] = await once(f, 'close'); if (code) throw new Error(`${dir} 잇기 실패`)
}
if (process.argv[1] === fileURLToPath(import.meta.url)) for (const k of process.argv.slice(2)) await join(`${process.env.REEL_DIR ?? '/tmp/reel-3d'}/rec/${k}`)
