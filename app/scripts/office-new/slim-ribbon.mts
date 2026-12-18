// 리본 직원 슬림 시트 만들기 (새 사무실 시험 전용, 2026-12-18) — npm run slim:ribbon
// 원본: docs/design-refresh/office-new/ribbon-pixellab/<부위>.png (648×1512, 21행×9열, 이디자 산출물 — 읽기만 하고 고치지 않는다)
// 결과: src/renderer/map/iso/ribbon-slim/<부위>-<동작>.png + manifest.json
//  - 안 쓰는 행(0 회전 · 5~8 미사용 work)은 버리고, 동작별(idle·walk·sit·work)로 쪽 파일을 나눈다. stand는 sit 거꾸로라 파일 없음
//  - 쪽 파일 = 4행(방향) × 그 동작이 쓰는 열만. 칸 크기 72·칸 안 위치·발 기준점 (36,57)은 그대로(칸을 통째로 옮기기만 한다)
//  - 색 입히기 기준 색(main)은 원본 전체 시트에서 재서 설명서에 적는다 — 쪽 파일로 다시 재면 값이 바뀔 수 있다
//  - 원본 칸 번호(srcRows·srcColumns)를 남겨 장마다 발 기준점 표(style.footMeasured, 원본 행·열 기준)가 그대로 맞게 한다
// 다시 돌려도 같은 바이트가 나온다. 결과가 원본 칸과 같은지는 scripts/ribbonSlim.test.mts가 전부 본다
import fs from 'node:fs'
import { Cv } from '../../src/renderer/map/iso/isoArt.ts'
import { cutFrame } from '../../src/renderer/map/iso/pixelLabSprite.ts'
import { KIND_OF, mainColorOf, type RibbonPart } from '../../src/renderer/map/iso/ribbonRecolor.ts'
import { pngChunks, readPng } from '../readPng.mts'
import { writePng } from '../writePng.mts'

const SRC = new URL('../../../docs/design-refresh/office-new/ribbon-pixellab/', import.meta.url)
const OUT = new URL('../../src/renderer/map/iso/ribbon-slim/', import.meta.url)
const src = JSON.parse(fs.readFileSync(new URL('manifest.json', SRC), 'utf8'))

/** 쪽 파일 순서·이름 = 동작 이름. stand는 sit 쪽 파일을 거꾸로 */
const SHEETS = ['idle', 'walk', 'sit', 'work'] as const
const SHEET_OF: Record<string, (typeof SHEETS)[number]> = { idle: 'idle', walk: 'walk', sit: 'sit', work: 'work', stand: 'sit' }
const DIRS = ['south-east', 'north-east', 'north-west', 'south-west'] as const
const CELL: number = src.canvas[0]

type Act = { rows: Record<string, number>; columns: number[]; loop: boolean }
const actions = src.actions as Record<string, Act>

// 쪽 파일마다: 원본 행(방향별)과 쓰는 원본 열(그 쪽 파일을 쓰는 모든 동작의 열을 모아 정렬)
const sheets = Object.fromEntries(
  SHEETS.map((s) => {
    const users = Object.entries(actions).filter(([a]) => SHEET_OF[a] === s)
    for (const [a, m] of users)
      for (const d of DIRS) if (m.rows[d] !== actions[s].rows[d]) throw new Error(`${a} ${d}: ${s}와 다른 행을 쓴다 — 쪽 파일 하나로 못 묶음`)
    const srcColumns = [...new Set(users.flatMap(([, m]) => m.columns))].sort((a, b) => a - b)
    return [s, { srcRows: Object.fromEntries(DIRS.map((d) => [d, actions[s].rows[d]])), srcColumns, size: [srcColumns.length * CELL, DIRS.length * CELL] }]
  }),
) as Record<(typeof SHEETS)[number], { srcRows: Record<string, number>; srcColumns: number[]; size: [number, number] }>

for (const r of [0, ...src.unusedRows]) if (SHEETS.some((s) => Object.values(sheets[s].srcRows).includes(r))) throw new Error(`안 쓰는 행 ${r}을 쓰는 동작이 있다`)

const parts = Object.keys(src.parts) as RibbonPart[]
const outParts: Record<string, { files: Record<string, string>; main: number[] | null }> = {}
fs.mkdirSync(OUT, { recursive: true })
for (const part of parts) {
  const file = new URL(src.parts[part].file, SRC)
  const full = readPng(file)
  if (full.w !== 9 * CELL || full.h !== 21 * CELL) throw new Error(`${part}: 시트 크기 ${full.w}×${full.h}`)
  const keep = pngChunks(fs.readFileSync(file)).filter((c) => c.type === 'cHRM') // 브라우저가 원본과 같게 색을 읽도록
  const files: Record<string, string> = {}
  for (const s of SHEETS) {
    const { srcRows, srcColumns, size } = sheets[s]
    const cv = new Cv(size[0], size[1])
    DIRS.forEach((d, r) => srcColumns.forEach((col, c) => cv.blit(cutFrame(full, srcRows[d], col, false), c * CELL, r * CELL)))
    files[s] = `${part}-${s}.png`
    fs.writeFileSync(new URL(files[s], OUT), writePng(cv, keep))
  }
  const kind = KIND_OF[part]
  outParts[part] = { files, main: kind ? [...mainColorOf(full, kind)] : null }
}

const manifest = {
  note: '자동 생성 — scripts/office-new/slim-ribbon.mts. 손으로 고치지 말 것. 칸·발 기준점은 원본과 같고, 행 = dirs 순서, 열 = srcColumns 순서',
  source: 'docs/design-refresh/office-new/ribbon-pixellab/manifest.json',
  canvas: src.canvas,
  anchor: src.anchor,
  drawOrder: src.drawOrder,
  hatReplaces: src.parts.hat.replaces,
  dirs: DIRS,
  sheets,
  actions: Object.fromEntries(
    Object.entries(actions).map(([a, m]) => {
      const s = SHEET_OF[a]
      return [a, { sheet: s, columns: m.columns.map((c) => sheets[s].srcColumns.indexOf(c)), loop: m.loop }]
    }),
  ),
  parts: outParts,
}
fs.writeFileSync(new URL('manifest.json', OUT), JSON.stringify(manifest, null, 2) + '\n')

const before = parts.length * 9 * CELL * 21 * CELL * 4
const after = parts.length * SHEETS.reduce((n, s) => n + sheets[s].size[0] * sheets[s].size[1] * 4, 0)
console.log(`부위 ${parts.length} × 쪽 파일 ${SHEETS.length} = ${parts.length * SHEETS.length}장`)
console.log(`전부 불러올 때 해독 크기: ${(before / 2 ** 20).toFixed(2)}MB → ${(after / 2 ** 20).toFixed(2)}MB`)
