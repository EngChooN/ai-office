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
  RIBBON_CELL_BYTES,
  RIBBON_DIRS,
  RIBBON_FOOT,
  RIBBON_PARTS,
  RIBBON_SHEETS,
  RIBBON_CACHE_LIMIT,
  RibbonCache,
  ribbonCacheLimitFor,
  ribbonFileOf,
  ribbonFrameCount,
  ribbonSheetBytes,
  ribbonSheetOf,
  ribbonSrcCell,
  ribbonStripBytes,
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

test('합성 보관(RibbonCache)도 같은 그림을 준다 — 앉기·일어서기는 같은 칸을 같이 쓴다', () => {
  const cache = new RibbonCache(SHEETS)
  const look = LOOKS[1][1]
  for (const dir of RIBBON_DIRS)
    for (const action of RIBBON_ACTIONS) for (const f of [0, ribbonFrameCount(action) - 1]) assert.equal(firstDiff(cache.frame(look, action, dir, f), composeBefore(look, action, dir, f)), null, `${action} ${dir} ${f}`)
  // 방향마다 쪽 파일 4 × 첫·끝 칸 2 — 일어서기 첫·끝 장 = 앉기 끝·첫 칸이라 늘지 않는다
  assert.equal(cache.count, 4 * RIBBON_SHEETS.length * 2)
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

// ── 합성 보관(RibbonCache) — 칸 단위 바이트 셈 · 오래 안 쓴 칸부터 버리기(LRU) · retain · clear · toImage (2026-12-18)
// ── 그리기용 대기열: draw(대체 칸) · request · pump(예산) — 그리는 도중엔 합성하지 않는다 (12-18 끊김 개선)
const C = RIBBON_CELL_BYTES
const S9 = ribbonStripBytes('idle')
const L0 = LOOKS[0][1]
const L1 = LOOKS[1][1]
const L2 = LOOKS[2][1]
const [SE, SW, NE, NW] = RIBBON_DIRS
/** 가짜 시계 — 칸 하나 합성(toImage 한 번)마다 cost ms 흐른다 */
function fakeClock(cost = 1) {
  const c = { t: 0, now: () => c.t, toImage: (cv: Cv) => ((c.t += cost), cv) }
  return c
}

test('RibbonCache 바이트: bytes() = 보관 칸 수 × 20,736 = 실제 Cv px.byteLength 합 (toImage 없음)', () => {
  assert.equal(C, 20_736)
  assert.equal(S9, 9 * C)
  assert.equal(ribbonStripBytes('work'), 6 * C)
  const cache = new RibbonCache(SHEETS, { limitBytes: Infinity })
  const seen = new Set<Cv>()
  for (const look of [L0, L2])
    for (const dir of [SE, NW])
      for (const action of RIBBON_ACTIONS) for (let f = 0; f < ribbonFrameCount(action); f++) seen.add(cache.frame(look, action, dir, f))
  const cells = 2 * 2 * (9 + 9 + 9 + 6) // 생김새 2 × 방향 2 × 쪽 파일 4의 칸 (일어서기는 앉기 칸)
  assert.equal(cache.count, cells)
  assert.equal(seen.size, cells)
  assert.equal(cache.bytes(), cells * C)
  assert.equal(cache.bytes(), [...seen].reduce((n, cv) => n + cv.px.byteLength, 0))
  assert.equal(cache.composed, cells, '칸마다 한 번만 합성 (줄 통째가 아님)')
  assert.equal(cache.evicted, 0)
})

test('RibbonCache 칸 단위: 한 칸만 부르면 그 칸만 합성한다 (줄 통째 9장이 아님)', () => {
  const clock = fakeClock()
  const cache = new RibbonCache(SHEETS, { limitBytes: Infinity, toImage: clock.toImage })
  cache.frame(L1, 'walk', SE, 3)
  assert.deepEqual([cache.composed, cache.count, cache.bytes(), clock.t], [1, 1, C, 1])
})

test('RibbonCache LRU: 상한 3칸 — 가장 오래 안 쓴 칸부터 버리고, 최근에 다시 쓴 칸은 남는다', () => {
  const cache = new RibbonCache(SHEETS, { limitBytes: 3 * C })
  for (const d of [SE, SW, NE]) cache.frame(L0, 'idle', d, 0)
  assert.deepEqual([cache.count, cache.bytes(), cache.composed, cache.evicted], [3, 3 * C, 3, 0])
  cache.frame(L0, 'idle', SE, 0) // SE를 다시 씀 → 가장 오래된 건 SW
  assert.equal(cache.composed, 3)
  cache.frame(L0, 'idle', NW, 0) // 넘침 → SW 버림
  assert.deepEqual([cache.count, cache.bytes(), cache.composed, cache.evicted], [3, 3 * C, 4, 1])
  cache.frame(L0, 'idle', SE, 0)
  cache.frame(L0, 'idle', NE, 0)
  assert.equal(cache.composed, 4, 'SE·NE는 남아 있어야 함')
  cache.frame(L0, 'idle', SW, 0) // 버린 SW는 다시 합성, 이번엔 가장 오래된 NW를 버림
  assert.deepEqual([cache.composed, cache.evicted], [5, 2])
  cache.frame(L0, 'idle', NW, 0)
  assert.equal(cache.composed, 6, 'NW는 버려졌어야 함')
  cache.frame(L0, 'idle', SE, 4) // 같은 방향 다른 열 = 다른 칸
  assert.equal(cache.composed, 7)
  assert.ok(cache.bytes() <= cache.limitBytes)
})

test('RibbonCache LRU: 무작위 400번 (frame·draw+pump·get 섞어) — 모형 LRU와 count·bytes·composed·evicted·peakBytes가 매번 같다', () => {
  const limit = 12 * C
  const cache = new RibbonCache(SHEETS, { limitBytes: limit })
  const model: string[] = []
  let composed = 0
  let evicted = 0
  let peak = 0
  let seed = 12345
  const rnd = (n: number) => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff), seed % n)
  const looks = [L0, L2]
  const touch = (key: string) => {
    const at = model.indexOf(key)
    if (at >= 0) model.push(model.splice(at, 1)[0])
    return at >= 0
  }
  const add = (key: string) => {
    model.push(key)
    composed++
    peak = Math.max(peak, model.length * C) // 버리기 전 순간이 최대
    while (model.length * C > limit && model.length > 1) {
      model.shift()
      evicted++
    }
  }
  for (let i = 0; i < 400; i++) {
    const li = rnd(looks.length)
    const action = RIBBON_ACTIONS[rnd(RIBBON_ACTIONS.length)]
    const dir = RIBBON_DIRS[rnd(RIBBON_DIRS.length)]
    const f = rnd(ribbonFrameCount(action))
    const key = `${li}|${ribbonSheetOf(action)}|${dir}|${slim.actions[action].columns[f]}`
    const how = rnd(3)
    if (how === 0) {
      const got = cache.frame(looks[li], action, dir, f)
      if (!touch(key)) add(key)
      if (i % 25 === 0) assert.equal(firstDiff(got, composeBefore(looks[li], action, dir, f)), null, `${i}번째 그림`)
    } else if (how === 1) {
      // 그리기: 없으면 대기열 → 예산 넉넉히 한 번 처리하면 그 칸이 생긴다
      const d = cache.draw(looks[li], action, dir, f)
      if (!touch(key)) {
        assert.ok(d.fallback || d.img === null, '없던 칸은 정상 칸으로 나오지 않는다')
        cache.pump(Infinity)
        add(key)
      } else assert.equal(d.fallback, false)
    } else {
      const got = cache.get(looks[li], action, dir, f)
      assert.equal(got !== undefined, touch(key))
    }
    assert.deepEqual([cache.count, cache.bytes(), cache.composed, cache.evicted, cache.peakBytes], [model.length, model.length * C, composed, evicted, peak], `${i}번째`)
    assert.ok(cache.bytes() <= limit)
    assert.equal(cache.pending, 0)
  }
  assert.ok(evicted > 0, '시험 중에 버림이 일어나야 함')
})

test('RibbonCache: 상한이 한 칸보다 작아도 frame은 그림을 주고 칸 1개만 남는다', () => {
  const cache = new RibbonCache(SHEETS, { limitBytes: 1 })
  const a = cache.frame(L1, 'walk', SE, 3)
  assert.equal(firstDiff(a, composeBefore(L1, 'walk', SE, 3)), null)
  assert.deepEqual([cache.count, cache.bytes(), cache.evicted], [1, C, 0])
  const b = cache.frame(L1, 'work', SW, 5)
  assert.equal(firstDiff(b, composeBefore(L1, 'work', SW, 5)), null)
  assert.deepEqual([cache.count, cache.bytes(), cache.evicted], [1, C, 1])
  assert.equal(cache.peakBytes, 2 * C, '버리기 직전 순간(앞 칸 + 새 칸)이 최대')
  const c = new RibbonCache(SHEETS, { limitBytes: 0 })
  assert.equal(firstDiff(c.frame(L0, 'idle', NE, 0), composeBefore(L0, 'idle', NE, 0)), null)
  assert.equal(c.count, 1)
})

test('RibbonCache: limitBytes 함수 — 값이 바뀌면 다음 frame에서 그 값으로 줄인다', () => {
  let lim = Infinity
  const cache = new RibbonCache(SHEETS, { limitBytes: () => lim })
  for (const d of RIBBON_DIRS) cache.frame(L0, 'idle', d, 0)
  assert.deepEqual([cache.count, cache.evicted], [4, 0])
  lim = 2 * C
  assert.equal(cache.limitBytes, 2 * C)
  assert.equal(cache.count, 4, 'frame 전에는 줄이지 않는다')
  cache.frame(L0, 'idle', NW, 0) // 적중 — 그래도 줄인다
  assert.deepEqual([cache.count, cache.bytes(), cache.evicted, cache.composed], [2, 2 * C, 2, 4])
  cache.frame(L0, 'idle', NE, 0) // 남은 건 가장 최근 두 칸(NE·NW)
  assert.equal(cache.composed, 4)
  lim = -5 // 음수여도 지금 쓴 칸은 남는다
  cache.frame(L0, 'idle', NW, 0)
  assert.deepEqual([cache.count, cache.bytes()], [1, C])
  lim = NaN // 예산 계산 실수로 NaN이 와도 끝없이 늘지 않는다 (0으로 침)
  cache.frame(L0, 'idle', SE, 0)
  cache.frame(L0, 'idle', SW, 0)
  assert.deepEqual([cache.count, cache.bytes()], [1, C])
})

test('RibbonCache retain: 남길 생김새 × 동작만 남는다 — 일어서기만 남겨도 앉기 칸 유지, 다른 생김새 칸은 사라짐', () => {
  const cache = new RibbonCache(SHEETS, { limitBytes: Infinity })
  cache.frame(L0, 'idle', SE, 0)
  cache.frame(L0, 'sit', SE, 0)
  cache.frame(L0, 'sit', SW, 0)
  cache.frame(L0, 'work', SE, 0)
  cache.frame(L2, 'idle', SE, 0)
  cache.frame(L2, 'sit', SE, 0)
  assert.equal(cache.count, 6)
  // 같은 생김새를 다른 객체로 넘겨도 (생김새 값으로 묶음), 동작은 일회용 반복자여도 된다
  cache.retain([{ look: structuredClone(L0), actions: (['stand'] as RibbonAction[]).values() }])
  assert.deepEqual([cache.count, cache.bytes()], [2, 2 * C])
  cache.frame(L0, 'sit', SE, 0)
  cache.frame(L0, 'stand', SW, 8) // 일어서기 끝 장 = 앉기 첫 칸
  assert.equal(cache.composed, 6, 'L0 앉기 칸 2개는 남아 있어야 함')
  cache.frame(L2, 'sit', SE, 0)
  cache.frame(L0, 'idle', SE, 0)
  assert.equal(cache.composed, 8, 'L2 앉기·L0 대기 칸은 버려졌어야 함')
  cache.retain([
    { look: L0, actions: ['idle', 'idle', 'walk'] },
    { look: L2, actions: ['sit'] },
    { look: L2, actions: ['sit'] },
  ])
  assert.deepEqual([cache.count, cache.bytes()], [2, 2 * C])
  cache.retain([])
  assert.deepEqual([cache.count, cache.bytes()], [0, 0])
  cache.retain([])
  assert.equal(cache.bytes(), 0)
  // 버린 생김새는 대체 칸으로도 안 나온다 (생김새 색인도 함께 비움)
  assert.deepEqual(cache.draw(L0, 'idle', NE, 0), { img: null, fallback: false })
})

test('RibbonCache retain: 대기열도 같은 기준으로 줄인다 — 남는 직원 칸만 합성', () => {
  const cache = new RibbonCache(SHEETS, { limitBytes: Infinity })
  cache.request(L0, 'walk', SE, 0, 1)
  cache.request(L2, 'walk', SE, 0, 1)
  cache.draw(L2, 'idle', SW, 0)
  cache.request(L0, 'sit', NE, 0, 2)
  assert.equal(cache.pending, 4)
  cache.retain([{ look: L0, actions: ['walk', 'stand'] }])
  assert.equal(cache.pending, 2)
  cache.pump(Infinity)
  assert.deepEqual([cache.composed, cache.count], [2, 2])
  assert.equal(cache.has(L0, 'walk', SE, 0), true)
  assert.equal(cache.has(L0, 'sit', NE, 0), true)
  assert.equal(cache.has(L2, 'walk', SE, 0), false)
})

test('RibbonCache clear: bytes·count·대기열 0, 다시 frame하면 새로 합성(composed 증가), 측정값(peak·composed)은 유지', () => {
  const cache = new RibbonCache(SHEETS)
  cache.frame(L1, 'idle', SE, 0)
  cache.frame(L1, 'work', SE, 0)
  cache.request(L1, 'walk', SE, 0)
  const peak = cache.peakBytes
  cache.clear()
  assert.deepEqual([cache.bytes(), cache.count, cache.composed, cache.peakBytes, cache.pending], [0, 0, 2, peak, 0])
  const again = cache.frame(L1, 'idle', SE, 7)
  assert.equal(cache.composed, 3)
  assert.deepEqual([cache.bytes(), cache.count], [C, 1])
  assert.equal(firstDiff(again, composeBefore(L1, 'idle', SE, 7)), null)
  cache.clear()
  cache.clear()
  assert.equal(cache.bytes(), 0)
})

test('RibbonCache: 버린 뒤 다시 합성한 그림이 원래와 픽셀 동일', () => {
  const cache = new RibbonCache(SHEETS, { limitBytes: C })
  for (const [look, action, dir, f] of [
    [L1, 'walk', NE, 4],
    [L2, 'stand', SW, 2],
    [L0, 'work', NW, 5],
  ] as [RibbonLook, RibbonAction, RibbonDir, number][]) {
    const first = cache.frame(look, action, dir, f)
    const copy = new Cv(first.w, first.h)
    copy.px.set(first.px)
    cache.frame(L1, 'idle', SE, 0) // 상한 1칸 → 위 칸을 버림
    const evicted = cache.evicted
    const again = cache.frame(look, action, dir, f)
    assert.notEqual(again, first, '버렸으니 새로 합성했어야 함')
    assert.equal(cache.evicted, evicted + 1)
    assert.equal(firstDiff(again, copy), null, `${action} ${dir} ${f}`)
    assert.equal(firstDiff(again, composeBefore(look, action, dir, f)), null, `${action} ${dir} ${f}`)
  }
})

test('RibbonCache toImage: 칸마다 한 번만 부르고 frame은 변환본을 준다, 적중 때는 다시 안 부른다', () => {
  let calls = 0
  const cache = new RibbonCache<{ cv: Cv; id: number }>(SHEETS, { toImage: (cv) => ({ cv, id: calls++ }) })
  const w2 = cache.frame(L1, 'work', SE, 2)
  assert.equal(calls, 1, '부른 칸 하나만')
  assert.equal(firstDiff(w2.cv, composeBefore(L1, 'work', SE, 2)), null)
  const ids = Array.from({ length: 6 }, (_, f) => cache.frame(L1, 'work', SE, f).id)
  assert.deepEqual(ids, [1, 2, 0, 3, 4, 5], '칸마다 다른 변환본 한 벌, 이미 있던 2번 칸은 그대로')
  assert.equal(cache.frame(L1, 'work', SE, 2), w2, '적중 때 같은 변환본')
  assert.equal(calls, 6)
  const st = cache.frame(L1, 'stand', SE, 0)
  assert.equal(calls, 7)
  assert.equal(cache.frame(L1, 'sit', SE, 8), st, '일어서기 첫 장 = 앉기 마지막 장 (같은 칸)')
  assert.equal(calls, 7)
  assert.equal(firstDiff(st.cv, composeBefore(L1, 'stand', SE, 0)), null)
  assert.equal(cache.bytes(), 7 * C, '바이트는 변환본과 상관없이 칸 수로 센다')
})

test('RibbonCache peakBytes: 지금까지의 최대치 (줄여도·비워도 유지, 더 커지면 갱신)', () => {
  let lim = Infinity
  const cache = new RibbonCache(SHEETS, { limitBytes: () => lim })
  assert.equal(cache.peakBytes, 0)
  for (const d of [SE, SW, NE]) cache.frame(L0, 'idle', d, 0)
  assert.equal(cache.peakBytes, 3 * C)
  lim = C
  cache.frame(L0, 'idle', SE, 0)
  assert.deepEqual([cache.bytes(), cache.peakBytes], [C, 3 * C])
  cache.frame(L0, 'idle', NW, 0)
  assert.deepEqual([cache.bytes(), cache.peakBytes], [C, 3 * C])
  cache.clear()
  assert.equal(cache.peakBytes, 3 * C)
  lim = Infinity
  for (const d of RIBBON_DIRS) cache.frame(L0, 'idle', d, 0)
  cache.frame(L0, 'work', SE, 0)
  assert.equal(cache.peakBytes, 5 * C)
})

test('draw: 그리는 도중엔 합성하지 않는다 — 없으면 대기열(우선 0)에 넣고 생략(null), pump 뒤에는 정상 칸', () => {
  const clock = fakeClock()
  const cache = new RibbonCache(SHEETS, { limitBytes: Infinity, toImage: clock.toImage, now: clock.now })
  assert.deepEqual(cache.draw(L1, 'walk', SE, 2), { img: null, fallback: false })
  assert.deepEqual([cache.composed, clock.t, cache.pending, cache.blanks], [0, 0, 1, 1], '합성 안 함, 시간 안 흐름')
  cache.draw(L1, 'walk', SE, 2) // 같은 칸을 또 그려도 대기열엔 한 번
  assert.equal(cache.pending, 1)
  assert.equal(cache.pump(5), 1)
  const d = cache.draw(L1, 'walk', SE, 2)
  assert.equal(d.fallback, false)
  assert.equal(firstDiff(d.img!, composeBefore(L1, 'walk', SE, 2)), null)
})

test('draw 대체 칸 순서: 같은 줄 가까운 열 → 같은 방향 다른 동작 → 다른 방향 → 생략. 다른 생김새로는 대신하지 않는다', () => {
  const cache = new RibbonCache(SHEETS, { limitBytes: Infinity })
  const col = (a: RibbonAction, f: number) => slim.actions[a].columns[f]
  const same = (img: Cv | null, look: RibbonLook, a: RibbonAction, d: RibbonDir, f: number) => img !== null && firstDiff(img, composeBefore(look, a, d, f)) === null
  cache.frame(L2, 'walk', SE, 0) // 다른 생김새 — 대체로 쓰면 안 됨
  assert.equal(cache.draw(L1, 'walk', SE, 4).img, null)
  cache.frame(L1, 'idle', SW, 0) // 다른 방향
  let d = cache.draw(L1, 'walk', SE, 4)
  assert.ok(d.fallback && same(d.img, L1, 'idle', SW, 0), '③ 다른 방향')
  cache.frame(L1, 'work', SE, 3) // 같은 방향 다른 동작
  d = cache.draw(L1, 'walk', SE, 4)
  assert.ok(d.fallback && same(d.img, L1, 'work', SE, 3), '② 같은 방향 다른 동작')
  cache.frame(L1, 'walk', SE, 0)
  cache.frame(L1, 'walk', SE, 6)
  cache.frame(L1, 'walk', SE, 3)
  d = cache.draw(L1, 'walk', SE, 4)
  assert.ok(d.fallback && same(d.img, L1, 'walk', SE, 3), `① 같은 줄 가장 가까운 열(${col('walk', 3)} ↔ ${col('walk', 4)})`)
  assert.equal(cache.fallbacks, 3)
  assert.equal(cache.blanks, 1)
  // 대체 칸은 최근 사용으로 올리지 않는다
  const lru = new RibbonCache(SHEETS, { limitBytes: 2 * C })
  lru.frame(L1, 'walk', SE, 3)
  lru.frame(L1, 'walk', SE, 5)
  lru.draw(L1, 'walk', SE, 4) // 3번 칸을 대체로 줌 (5번도 같은 거리지만 앞선 것)
  lru.pump(Infinity) // 4번 합성 → 가장 오래된 3번이 버려져야 함
  assert.deepEqual([lru.has(L1, 'walk', SE, 3), lru.has(L1, 'walk', SE, 5), lru.has(L1, 'walk', SE, 4)], [false, true, true])
})

test('pump 예산: 칸 하나 1ms일 때 예산 4ms → 4칸, 남은 건 다음 프레임. 예산을 넘지 않는다', () => {
  const clock = fakeClock(1)
  const cache = new RibbonCache(SHEETS, { limitBytes: Infinity, toImage: clock.toImage, now: clock.now })
  for (let f = 0; f < 9; f++) cache.request(L1, 'walk', SE, f)
  assert.equal(cache.pending, 9)
  for (const [budget, want] of [
    [4, 4],
    [4.5, 4],
    [2, 1], // 남은 1칸: 2ms 예산에 2칸까지 되지만 1칸만 남음
  ] as const) {
    const t0 = clock.t
    const n = cache.pump(budget)
    assert.ok(clock.t - t0 <= budget, `예산 ${budget}ms를 넘음: ${clock.t - t0}`)
    assert.equal(n, Math.min(want, 9 - (cache.composed - n)), `예산 ${budget}`)
  }
  assert.equal(cache.pending, 0)
  assert.equal(cache.composed, 9)
  assert.equal(cache.pump(4), 0, '빈 대기열')
  assert.equal(cache.pump(0), 0, '예산 0이면 아무것도 안 함')
})

test('pump 예산: 칸 하나가 예산보다 길면 첫 칸만 하고 멈춘다 (느린 기기에서도 나아감)', () => {
  const clock = fakeClock(7)
  const cache = new RibbonCache(SHEETS, { limitBytes: Infinity, toImage: clock.toImage, now: clock.now })
  for (let f = 0; f < 3; f++) cache.request(L0, 'idle', NE, f)
  assert.equal(cache.pump(5), 1)
  assert.equal(cache.pump(5), 1)
  assert.equal(cache.pending, 1)
})

test('pump 순서: 우선 0(그리다 없던 칸) → 1(곧 쓸 칸) → 2(미리 데우기), 같은 우선순위는 넣은 순서. 덜 급한 칸이 다시 급해지면 끌어올린다', () => {
  const order: string[] = []
  const cache = new RibbonCache<string>(SHEETS, { limitBytes: Infinity, toImage: () => String(order.length) })
  const name = new Map<string, string>()
  const req = (id: string, look: RibbonLook, a: RibbonAction, d: RibbonDir, f: number, p: 0 | 1 | 2) => {
    name.set(`${look === L0 ? 0 : 1}|${a}|${d}|${f}`, id)
    if (p === 0) cache.draw(look, a, d, f)
    else cache.request(look, a, d, f, p)
  }
  req('p2-a', L0, 'idle', SE, 0, 2)
  req('p1-a', L0, 'walk', SE, 0, 1)
  req('p2-b', L0, 'idle', SW, 0, 2)
  req('p0-a', L1, 'walk', NE, 1, 0)
  req('p1-b', L1, 'work', NE, 0, 1)
  req('p0-b', L1, 'idle', NW, 2, 0)
  cache.request(L0, 'idle', SW, 0, 1) // p2-b가 곧 쓸 칸이 됨 → 우선 1 끝으로
  cache.request(L1, 'walk', NE, 1, 2) // 이미 더 급한 줄(0)에 있음 → 그대로
  assert.equal(cache.pending, 6)
  const keyOrder: string[] = []
  // 한 칸씩 처리하며 무엇이 생겼는지 본다
  const all: [string, RibbonLook, RibbonAction, RibbonDir, number][] = [...name.entries()].map(([k, id]) => {
    const [l, a, d, f] = k.split('|')
    return [id, l === '0' ? L0 : L1, a as RibbonAction, d as RibbonDir, Number(f)]
  })
  while (cache.pending) {
    const before = new Set(all.filter(([, l, a, d, f]) => cache.has(l, a, d, f)).map(([id]) => id))
    cache.pump(Number.MIN_VALUE) // 예산 아주 작게 → 첫 칸만 (첫 칸은 늘 합성)
    for (const [id, l, a, d, f] of all) if (!before.has(id) && cache.has(l, a, d, f)) keyOrder.push(id)
  }
  assert.deepEqual(keyOrder, ['p0-a', 'p0-b', 'p1-a', 'p1-b', 'p2-b', 'p2-a'])
})

test('pump 미리 데우기(우선 2): 상한에 빈자리가 없으면 쓰는 칸을 밀어내지 않고 버린다, 우선 0·1은 상한을 넘겨서라도 만든다', () => {
  const cache = new RibbonCache(SHEETS, { limitBytes: 2 * C })
  cache.frame(L0, 'idle', SE, 0)
  cache.frame(L0, 'idle', SW, 0)
  cache.request(L0, 'idle', NE, 0, 2)
  cache.pump(Infinity)
  assert.deepEqual([cache.count, cache.evicted, cache.dropped, cache.has(L0, 'idle', SE, 0)], [2, 0, 1, true])
  cache.request(L0, 'idle', NE, 0, 1)
  cache.pump(Infinity)
  assert.deepEqual([cache.count, cache.evicted, cache.has(L0, 'idle', NE, 0), cache.has(L0, 'idle', SE, 0)], [2, 1, true, false])
})

test('pump: 쪽 파일이 없는 칸(불러오기 전·retain으로 빠짐)은 합성하지 않고 버린다 — 오류로 멈추지 않음', () => {
  const partial: RibbonSheets = Object.fromEntries(RIBBON_PARTS.map((p) => [p, { idle: SHEETS[p]!.idle }]))
  const cache = new RibbonCache(partial, { limitBytes: Infinity })
  cache.request(L0, 'walk', SE, 0)
  cache.request(L0, 'idle', SE, 0)
  assert.equal(cache.pump(Infinity), 1)
  assert.deepEqual([cache.dropped, cache.pending, cache.has(L0, 'idle', SE, 0)], [1, 0, true])
})

test('층 전환 흉내: 새 생김새 60명 첫 칸을 우선 1로 넣으면 칸 1ms·예산 5ms에서 12프레임 안에 끝나고, 프레임마다 예산을 넘지 않는다', () => {
  const clock = fakeClock(1)
  const cache = new RibbonCache(SHEETS, { limitBytes: ribbonCacheLimitFor(60), toImage: clock.toImage, now: clock.now })
  const hairs = ['#111111', '#222222', '#333333', '#444444', '#555555', '#666666']
  const tops = ['#aa0000', '#00aa00', '#0000aa', '#aaaa00', '#00aaaa', '#aa00aa', '#ffffff', '#000000', '#888888', '#123456']
  const looks: RibbonLook[] = Array.from({ length: 60 }, (_, i) => ({ ...DEFAULT_LOOK, hair: hairs[i % 6], cloth: { ...DEFAULT_LOOK.cloth, top: { on: true, color: tops[Math.floor(i / 6)] } } }))
  for (const l of looks) cache.request(l, 'work', SE, 0, 1)
  let frames = 0
  while (cache.pending) {
    const t0 = clock.t
    cache.pump(5)
    assert.ok(clock.t - t0 <= 5)
    frames++
  }
  assert.equal(frames, 12)
  // 다 데운 뒤 그리면 대체·생략 없이 정상 칸
  for (const l of looks) assert.equal(cache.draw(l, 'work', SE, 0).fallback, false)
  assert.deepEqual([cache.fallbacks, cache.blanks], [0, 0])
})

test('ribbonCacheLimitFor: 최저 6MB(26명까지, NaN·Infinity도 6MB), 보이는 직원이 많으면 1명당 1.25줄(가장 큰 줄 186,624B)', () => {
  const big = 9 * RIBBON_CELL_BYTES
  assert.equal(big, 186_624)
  for (const n of [0, -3, 1, 24, 26, NaN, Infinity, -Infinity]) assert.equal(ribbonCacheLimitFor(n), RIBBON_CACHE_LIMIT, `n=${n}`)
  assert.ok(ribbonCacheLimitFor(27) > RIBBON_CACHE_LIMIT, '27명부터 6MB를 넘는다')
  assert.equal(ribbonCacheLimitFor(30), 38 * big)
  assert.equal(ribbonCacheLimitFor(60), 75 * big)
  // 상한 안에 보이는 직원마다 가장 큰 줄 하나씩은 늘 들어간다 (버리고 다시 만들기 반복 방지)
  for (let n = 1; n <= 200; n++) assert.ok(ribbonCacheLimitFor(n) >= n * big, `n=${n}`)
})
