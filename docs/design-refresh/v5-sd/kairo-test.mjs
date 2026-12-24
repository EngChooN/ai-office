// 작업용: 카이로소프트식 캐릭터 몇 장을 10배로 찍어 모양만 확인
import fs from 'node:fs'
import { png } from '../v4/preview-v2.mjs'
import { drawFigure, W, H } from './kairo-se.mjs'
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const toPng = (f, k) => { const o = new Uint8ClampedArray(W * k * H * k * 4); for (let y = 0; y < H * k; y++) for (let x = 0; x < W * k; x++) { const c = f.c[(y / k | 0) * W + (x / k | 0)]; if (c) o.set([...rgb(c), 255], (y * W * k + x) * 4) } return png(W * k, H * k, o) }
fs.mkdirSync('step-kairo', { recursive: true })
for (const [n, f] of Object.entries({ se: drawFigure('SE', 'stand'), ne: drawFigure('NE', 'stand'), w0: drawFigure('SE', 'walk0'), w1: drawFigure('SE', 'walk1') })) fs.writeFileSync(`step-kairo/t-${n}.png`, toPng(f, 10))
