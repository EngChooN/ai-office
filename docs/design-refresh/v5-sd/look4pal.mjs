// 색 바꾼 확인 격자: node look4pal.mjs <이름> <배율> <한줄칸수> '<칸 JSON>' — 칸에 pal(지정색 3단 대신 넣을 색) 지정 가능, 없으면 미리보기 색
import fs from 'node:fs'
import { grid } from './look4.mjs'
import { PREVIEW } from './gen4.mjs'
const [name, k, cols, json] = process.argv.slice(2)
fs.writeFileSync(`step4/${name}.png`, grid(JSON.parse(json), +cols, +k, '#DCDFE4', (c) => c.pal ?? PREVIEW))
