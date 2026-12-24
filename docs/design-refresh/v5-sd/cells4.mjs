// 칸 하나씩 4배 png로 (비교 그림 재료): node cells4.mjs <폴더> '<칸 JSON 배열>'
import fs from 'node:fs'
import { grid } from './look4.mjs'
const [dir, json] = process.argv.slice(2)
fs.mkdirSync(dir, { recursive: true })
JSON.parse(json).forEach((c, n) => fs.writeFileSync(`${dir}/${String(n).padStart(2, '0')}.png`, grid([c], 1, 4)))
