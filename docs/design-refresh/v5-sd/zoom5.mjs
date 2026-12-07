// 5단계 확인: 칸 하나를 12배 + 좌표 눈금. node zoom5.mjs <출력> '<칸 JSON 배열>'  (위쪽 0~29줄만)
import fs from 'node:fs'
import { execSync } from 'node:child_process'
import { grid } from './look4.mjs'
const [out, json] = process.argv.slice(2), L = JSON.parse(json), K = 12
fs.writeFileSync('/tmp/z5.png', grid(L, L.length, K))
const w = L.length * 34 * K, lines = []
for (let n = 0; n < L.length; n++) for (let x = 0; x <= 32; x++) { const X = (n * 34 + 1 + x) * K; lines.push(`line ${X},${K} ${X},${31 * K}`) }
for (let y = 0; y <= 30; y++) lines.push(`line 0,${(1 + y) * K} ${w},${(1 + y) * K}`)
const lab = []
for (let n = 0; n < L.length; n++) for (let x = 0; x < 32; x += 2) lab.push(`text ${(n * 34 + 1 + x) * K + 2},${K - 2} '${x}'`)
for (let y = 0; y < 30; y += 2) lab.push(`text 1,${(2 + y) * K - 2} '${y}'`)
execSync(`magick /tmp/z5.png -crop ${w}x${32 * K}+0+0 +repage -stroke '#00000030' -strokewidth 1 -draw "${lines.join(' ')}" -stroke none -fill '#C00' -pointsize 10 -draw "${lab.join(' ')}" ${out}`)
