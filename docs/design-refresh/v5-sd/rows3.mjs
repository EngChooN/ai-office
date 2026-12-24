// 3단계 보조: 참고 프레임 실루엣의 줄별 안쪽 칸 범위를 서기(IN)와 비교해, 새로 채워야 할 줄을 참고 색 글자와 함께 보여 준다.
import { refOnCanvasOf } from './habbo-ne-2.mjs'
import { IN as SE } from './habbo-se-1c.mjs'
import { IN as NE } from './habbo-ne-2.mjs'
const W = 24, H = 48
export function interior(ref) {
  const m = (x, y) => x >= 0 && y >= 0 && x < W && y < H && !!ref[y * W + x]
  const rows = {}
  for (let y = 0; y < H; y++) {
    const ins = []
    for (let x = 0; x < W; x++) if (m(x, y) && ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !m(x + a, y + b))) ins.push(x)
    if (ins.length) rows[y] = [ins[0], ins.length, ins.at(-1) - ins[0] + 1 === ins.length]
  }
  return rows
}
if (process.argv[1].endsWith('rows3.mjs')) {
  const [file, base] = process.argv.slice(2)
  const B = base === 'NE' ? NE : SE
  const ref = refOnCanvasOf(file)
  const r = interior(ref)
  const cols = new Map(); let n = 0
  const ch = (v) => { if (!v) return '.'; if (v === '#000000') return 'o'; if (!cols.has(v)) cols.set(v, 'abcdefghijklmnpqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'[n++]); return cols.get(v) }
  for (let y = 0; y < H; y++) {
    const row = r[y], b = B[y]
    const same = row && b && row[0] === b[0] && row[1] === b[1].length && row[2]
    const line = Array.from({ length: W }, (_, x) => ch(ref[y * W + x])).join('')
    if (!row && !b) continue
    console.log(String(y).padStart(2), same ? '  ' : '**', line, row ? `in ${row[0]}+${row[1]}${row[2] ? '' : ' 끊김'}` : '-', b ? `| ${b[0]} ${b[1]}` : '')
  }
}
