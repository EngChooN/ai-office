// 리본 직원 슬림 시트 — 변환 전(원본 21행 시트)·후(동작별 쪽 파일) 합성 결과 픽셀 동일, 칸·발 기준점 보존 (새 사무실 시험 전용, 2026-12-18)
// 슬림 시트 다시 만들기: npm run slim:ribbon (scripts/office-new/slim-ribbon.mts)
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { Cv } from '../src/renderer/map/iso/isoArt.ts'
import { cutFrame } from '../src/renderer/map/iso/pixelLabSprite.ts'
import { KIND_OF, mainColorOf, recolorRibbon, type RibbonPart } from '../src/renderer/map/iso/ribbonRecolor.ts'
import {
  composeRibbon,
  DEFAULT_LOOK,
  RIBBON_ACTIONS,
  RIBBON_CELL,
  RIBBON_DIRS,
  RIBBON_FOOT,
  RIBBON_PARTS,
  RIBBON_SHEETS,
  RibbonCache,
  ribbonFileOf,
  ribbonFrameCount,
  ribbonSheetBytes,
  ribbonSheetOf,
  ribbonSrcCell,
  type RibbonAction,
  type RibbonDir,
  type RibbonLook,
  type RibbonSheets,
} from '../src/renderer/map/iso/ribbonSheet.ts'
import slim from '../src/renderer/map/iso/ribbon-slim/manifest.json' with { type: 'json' }
import { CATALOG, footOf } from '../src/shared/officeNew/catalog.ts'
import { STAFF_ACTION_SHEET } from '../src/shared/officeNew/parts.ts'
import { pngChunks, readPng } from './readPng.mts'
import { writePng } from './writePng.mts'

const SRC = new URL('../../docs/design-refresh/office-new/ribbon-pixellab/', import.meta.url)
const SLIM = new URL('../src/renderer/map/iso/ribbon-slim/', import.meta.url)
const orig = JSON.parse(fs.readFileSync(new URL('manifest.json', SRC), 'utf8'))
const FULL = Object.fromEntries(RIBBON_PARTS.map((p) => [p, readPng(new URL(orig.parts[p].file, SRC))])) as Record<RibbonPart, Cv>
const SHEETS: RibbonSheets = Object.fromEntries(RIBBON_PARTS.map((p) => [p, Object.fromEntries(RIBBON_SHEETS.map((s) => [s, readPng(new URL(ribbonFileOf(p, s), SLIM))]))]))

/**
 * 변환 전 합성 = 옛 ribbonSheet.ts(3ce1b360)의 composeCell 그대로: 원본 시트의 원본 행·열을 잘라 겹치고, 주된 색은 원본 전체 시트에서 잰다.
 * 비교 기준이라 새 코드(설명서 변환·main 값)를 쓰지 않고 원본 설명서만 읽는다
 */
function composeBefore(look: RibbonLook, action: RibbonAction, dir: RibbonDir, n: number): Cv {
  const a = orig.actions[action]
  const row: number = a.rows[dir]
  const col: number = a.columns[n % a.columns.length]
  const out = new Cv(72, 72)
  for (const part of orig.drawOrder as RibbonPart[]) {
    const cloth = part === 'top' || part === 'bottoms' || part === 'shoes'
    if (cloth && !look.cloth[part].on) continue
    const src: RibbonPart = look.hat && part === orig.parts.hat.replaces ? 'hat' : part
    let cell = cutFrame(FULL[src], row, col, false)
    const hex = src === 'body' ? look.skin : src === 'hair' || src === 'hat' ? look.hair : src === 'top' || src === 'bottoms' || src === 'shoes' ? look.cloth[src].color : null
    const kind = KIND_OF[src]
    if (hex && kind) cell = recolorRibbon(cell, mainColorOf(FULL[src], kind), kind, hex)
    out.blit(cell, 0, 0)
  }
  return out
}

/** 고정 생김새 3가지: 원본 그대로 · 색 전부 바꾸고 모자 · 옷 일부 벗음 */
const LOOKS: [string, RibbonLook][] = [
  ['기본', DEFAULT_LOOK],
  ['색 전부 + 모자', { hair: '#3a5fcd', skin: '#8d5524', hat: true, cloth: { top: { on: true, color: '#e05a47' }, bottoms: { on: true, color: '#2e7d32' }, shoes: { on: true, color: '#ffd54f' } } }],
  ['윗옷·신발 벗음', { ...DEFAULT_LOOK, hair: '#f2c14e', cloth: { top: { on: false, color: null }, bottoms: { on: true, color: '#6a1b9a' }, shoes: { on: false, color: null } } }],
]

const firstDiff = (a: Cv, b: Cv) => {
  for (let i = 0; i < a.px.length; i++) if (a.px[i] !== b.px[i]) return `픽셀 ${(i >> 2) % a.w},${Math.floor((i >> 2) / a.w)}`
  return null
}

test('변환 전·후 합성 픽셀 동일: 고정 생김새 3종 × 4방향 × 모든 동작(대기·걷기·업무·착석·일어서기) × 모든 장', () => {
  let n = 0
  for (const [name, look] of LOOKS)
    for (const dir of RIBBON_DIRS)
      for (const action of RIBBON_ACTIONS)
        for (let f = 0; f < ribbonFrameCount(action); f++) {
          const before = composeBefore(look, action, dir, f)
          const after = composeRibbon(SHEETS, look, action, dir, f)
          assert.equal(firstDiff(before, after), null, `${name} ${action} ${dir} ${f}장`)
          assert.ok(before.px.some((v, i) => i % 4 === 3 && v > 0), `${name} ${action} ${dir} ${f}장이 비어 있음`)
          n++
        }
  assert.equal(n, LOOKS.length * 4 * (9 + 9 + 9 + 6 + 9))
})

test('합성 보관(RibbonCache)도 같은 그림을 준다 — 앉기·일어서기는 같은 줄을 같이 쓴다', () => {
  const cache = new RibbonCache(SHEETS)
  const look = LOOKS[1][1]
  for (const dir of RIBBON_DIRS)
    for (const action of RIBBON_ACTIONS) for (const f of [0, ribbonFrameCount(action) - 1]) assert.equal(firstDiff(cache.frame(look, action, dir, f), composeBefore(look, action, dir, f)), null, `${action} ${dir} ${f}`)
  assert.equal(cache.count, 4 * RIBBON_SHEETS.length)
})

test('쪽 파일의 모든 칸 = 원본 시트의 그 칸 (부위 7 × 쪽 파일 4 × 4방향 × 열)', () => {
  for (const part of RIBBON_PARTS)
    for (const s of RIBBON_SHEETS) {
      const meta = slim.sheets[s]
      const cv = SHEETS[part]![s]!
      assert.deepEqual([cv.w, cv.h], meta.size, `${part}-${s} 크기`)
      slim.dirs.forEach((dir, r) =>
        meta.srcColumns.forEach((col, c) => {
          const want = cutFrame(FULL[part], meta.srcRows[dir as RibbonDir], col, false)
          assert.equal(firstDiff(cutFrame(cv, r, c, false), want), null, `${part}-${s} ${dir} 열${col}`)
        }),
      )
    }
})

test('칸·발 기준점·겹침 순서 보존, 안 쓰는 행(0·5~8) 없음, 원본 칸 번호가 원본 설명서와 맞음', () => {
  assert.equal(RIBBON_CELL, orig.canvas[0])
  assert.deepEqual([RIBBON_FOOT.x, RIBBON_FOOT.y], orig.anchor)
  assert.deepEqual([RIBBON_FOOT.x, RIBBON_FOOT.y], CATALOG.style.staffFoot)
  assert.deepEqual(slim.drawOrder, orig.drawOrder)
  const used = new Set(RIBBON_SHEETS.flatMap((s) => Object.values(slim.sheets[s].srcRows)))
  for (const r of [0, ...orig.unusedRows]) assert.ok(!used.has(r), `행 ${r}`)
  for (const action of RIBBON_ACTIONS)
    for (const dir of RIBBON_DIRS)
      for (let f = 0; f < ribbonFrameCount(action); f++)
        assert.deepEqual(ribbonSrcCell(action, dir, f), { row: orig.actions[action].rows[dir], col: orig.actions[action].columns[f] }, `${action} ${dir} ${f}`)
  for (const part of RIBBON_PARTS) {
    const kind = KIND_OF[part]
    assert.deepEqual(slim.parts[part].main, kind ? [...mainColorOf(FULL[part], kind)] : null, `${part} 주된 색은 원본 전체 시트 기준`)
  }
})

test('장마다 발 기준점 표(footMeasured 14칸)가 슬림 형식에서도 모두 찾아진다', () => {
  const cells = Object.entries(CATALOG.style.footMeasured).flatMap(([row, cols]) => Object.entries(cols).map(([col, y]) => ({ row: Number(row), col: Number(col), y })))
  assert.equal(cells.length, 14)
  for (const c of cells) {
    const hit = RIBBON_ACTIONS.flatMap((a) => RIBBON_DIRS.flatMap((d) => Array.from({ length: ribbonFrameCount(a) }, (_, f) => ribbonSrcCell(a, d, f)))).find((s) => s.row === c.row && s.col === c.col)
    assert.ok(hit, `행 ${c.row} 열 ${c.col}을 쓰는 장이 없음`)
    assert.deepEqual(footOf(hit.row, hit.col, { useMeasured: true }), [36, c.y])
  }
})

test('동작 → 쪽 파일 표가 공유 코드(sheetsNeeded)와 같다', () => {
  for (const a of RIBBON_ACTIONS) assert.equal(STAFF_ACTION_SHEET[a], ribbonSheetOf(a), a)
})

test('쪽 파일은 이 도구로 만든 그대로(다시 만들어도 같은 바이트) · 원본 색 정보(cHRM) 유지 · 해독 크기 감소', () => {
  for (const part of RIBBON_PARTS)
    for (const s of RIBBON_SHEETS) {
      const file = new URL(ribbonFileOf(part, s), SLIM)
      const keep = pngChunks(fs.readFileSync(new URL(orig.parts[part].file, SRC))).filter((c) => c.type === 'cHRM')
      assert.ok(writePng(readPng(file), keep).equals(fs.readFileSync(file)), `${part}-${s}: npm run slim:ribbon 다시 돌릴 것`)
    }
  const before = RIBBON_PARTS.length * 648 * 1512 * 4
  const all = RIBBON_PARTS.length * RIBBON_SHEETS.reduce((n, s) => n + ribbonSheetBytes(s), 0)
  assert.ok(all < before * 0.72, `전부 불러와도 ${(all / 2 ** 20).toFixed(2)}MB`)
})
