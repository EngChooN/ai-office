// 하보식 시트 준비 — 칸 자르기·반전 1칸 보정·지정색 바꾸기·레이어 겹치기 (docs/design-refresh/v5-sd/apply-plan.md) — pnpm test
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import zlib from 'node:zlib'
import { Cv } from '../src/renderer/map/iso/isoArt.ts'
import { ACT_POSES } from '../src/renderer/map/iso/personArt.ts'
import { CELL_H, CELL_W, composeCell, cutCell, KEY_COLORS, layerFiles, paletteOf, recolor, SHEET_POSES, sheetKey } from '../src/renderer/map/iso/habboSheet.ts'
import { decodeLook, encodeLook, HAIR_COLORS, PANTS, SKINS, TOP_COLORS, type Look } from '../src/shared/look.ts'

/** 8비트 RGBA png → Cv (시험용 최소 해독기) */
function readPng(url: URL): Cv {
  const buf = fs.readFileSync(url)
  let w = 0
  let h = 0
  const idat: Buffer[] = []
  for (let o = 8; o < buf.length; ) {
    const len = buf.readUInt32BE(o)
    const type = buf.toString('ascii', o + 4, o + 8)
    const data = buf.subarray(o + 8, o + 8 + len)
    if (type === 'IHDR') {
      w = data.readUInt32BE(0)
      h = data.readUInt32BE(4)
      assert.equal(data[8], 8)
      assert.equal(data[9], 6, 'RGBA png만')
    } else if (type === 'IDAT') idat.push(data)
    o += 12 + len
  }
  const raw = zlib.inflateSync(Buffer.concat(idat))
  const cv = new Cv(w, h)
  const stride = w * 4
  const prev = new Uint8Array(stride)
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)]
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1))
    const cur = new Uint8Array(stride)
    for (let x = 0; x < stride; x++) {
      const a = x >= 4 ? cur[x - 4] : 0
      const b = prev[x]
      const c = x >= 4 ? prev[x - 4] : 0
      const p = a + b - c
      const pred = f === 1 ? a : f === 2 ? b : f === 3 ? (a + b) >> 1 : f === 4 ? (Math.abs(p - a) <= Math.abs(p - b) && Math.abs(p - a) <= Math.abs(p - c) ? a : Math.abs(p - b) <= Math.abs(p - c) ? b : c) : 0
      cur[x] = (line[x] + pred) & 255
    }
    cv.px.set(cur, y * stride)
    prev.set(cur)
  }
  return cv
}

const SHEET = new URL('../../docs/design-refresh/v5-sd/sheet/habbo-sheet.png', import.meta.url)
const KEY_4CELL = new URL('./fixtures/habbo-key-4cell.png', import.meta.url)
const at = (cv: Cv, x: number, y: number) => [...cv.px.subarray((y * cv.w + x) * 4, (y * cv.w + x) * 4 + 4)]
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const LOOK: Look = { hairStyle: 1, hairColor: 2, skin: 3, top: 2, topColor: 4, pants: 5, face: 1, head: 3 }

test('열은 26칸: 서기·걷기4·타자2 + 연출 자세 19칸, personArt 연출 자세 이름을 다 포함', () => {
  assert.equal(SHEET_POSES.length, 26)
  assert.deepEqual(SHEET_POSES.slice(0, 7), ['stand', 'walk1', 'walk2', 'walk3', 'walk4', 'type1', 'type2'])
  for (const p of ACT_POSES) assert.ok((SHEET_POSES as readonly string[]).includes(p), p)
})

test('지금 시트(3단계 실제 색): 7칸 자르기, 연출 자세 칸은 아직 없어 null', () => {
  const sheet = readPng(SHEET)
  assert.equal(sheet.w, 7 * CELL_W)
  assert.equal(sheet.h, 2 * CELL_H)
  for (const pose of SHEET_POSES.slice(0, 7))
    for (const dir of ['SE', 'NE', 'SW', 'NW'] as const) {
      const cell = cutCell(sheet, pose, dir)!
      assert.equal(cell.w, CELL_W)
      assert.equal(cell.h, CELL_H)
      assert.ok(cell.px.some((v, i) => i % 4 === 3 && v > 0), `${pose} ${dir} 빈 칸`)
    }
  assert.equal(cutCell(sheet, 'carry', 'SE'), null)
  // 원본 칸 그대로 (SE 걷기2 = 열 2, 행 0 · NE 타자1 = 열 5, 행 1)
  const se = cutCell(sheet, 'walk2', 'SE')!
  const ne = cutCell(sheet, 'type1', 'NE')!
  for (let y = 0; y < CELL_H; y++)
    for (let x = 0; x < CELL_W; x++) {
      assert.deepEqual(at(se, x, y), at(sheet, 2 * CELL_W + x, y))
      assert.deepEqual(at(ne, x, y), at(sheet, 5 * CELL_W + x, CELL_H + y))
    }
})

test('SW·NW = 좌우 반전 + 오른쪽 1칸 (앵커 x16 유지)', () => {
  const sheet = readPng(SHEET)
  for (const [src, dst] of [['SE', 'SW'], ['NE', 'NW']] as const) {
    const a = cutCell(sheet, 'stand', src)!
    const b = cutCell(sheet, 'stand', dst)!
    for (let y = 0; y < CELL_H; y++) {
      for (let x = 1; x < CELL_W; x++) assert.deepEqual(at(b, x, y), at(a, CELL_W - x, y))
      assert.equal(at(b, 0, y)[3], 0)
    }
  }
  // 발 앵커 줄(y44)의 발 픽셀 가운데가 반전 전후 같은 자리 근처에 있다
  const mid = (cv: Cv) => {
    const xs = [...Array(CELL_W).keys()].filter((x) => at(cv, x, 44)[3] > 0)
    return (xs[0] + xs[xs.length - 1]) / 2
  }
  const se = cutCell(sheet, 'stand', 'SE')!
  const sw = cutCell(sheet, 'stand', 'SW')!
  assert.equal(mid(sw) - 16, 16 - mid(se))
})

test('지정색 12개 → 직원 팔레트, 그 밖의 색은 그대로', () => {
  const sheet = readPng(KEY_4CELL)
  const pal = paletteOf(LOOK)
  assert.equal(pal.size, 12)
  const cell = composeCell([sheet], 'stand', 'SE', LOOK)!
  const keys = Object.values(KEY_COLORS).flat()
  keys.forEach((k, i) => assert.deepEqual(at(cell, 4 + i, 10), [...pal.get(parseInt(k.slice(1), 16))!, 255], k))
  // 기본 톤은 look.ts 팔레트 그대로, 머리 밝음·윗옷 그늘도 팔레트 값
  assert.deepEqual(at(cell, 5, 10).slice(0, 3), rgb(HAIR_COLORS[2][0]))
  assert.deepEqual(at(cell, 4, 10).slice(0, 3), rgb(HAIR_COLORS[2][1]))
  assert.deepEqual(at(cell, 8, 10).slice(0, 3), rgb(SKINS[3]))
  assert.deepEqual(at(cell, 11, 10).slice(0, 3), rgb(TOP_COLORS[4][0]))
  assert.deepEqual(at(cell, 12, 10).slice(0, 3), rgb(TOP_COLORS[4][1]))
  assert.deepEqual(at(cell, 14, 10).slice(0, 3), rgb(PANTS[5]))
  assert.deepEqual(at(cell, 4, 11), [...rgb('#2e2a40'), 255])
  assert.deepEqual(at(cell, 16, 44), [...rgb('#2e2a40'), 255])
  // 다른 칸·방향 (NW 걷기1은 반전되어 x31 → x1)
  assert.deepEqual(at(composeCell([sheet], 'walk1', 'SE', LOOK)!, 1, 1).slice(0, 3), rgb(SKINS[3]))
  assert.deepEqual(at(composeCell([sheet], 'stand', 'NE', LOOK)!, 20, 30).slice(0, 3), rgb(PANTS[5]))
  assert.deepEqual(at(composeCell([sheet], 'walk1', 'NW', LOOK)!, 1, 47).slice(0, 3), rgb(HAIR_COLORS[2][0]))
  assert.equal(composeCell([sheet], 'walk2', 'SE', LOOK), null)
})

test('recolor는 원본을 바꾸지 않고 투명 칸은 건드리지 않는다', () => {
  const cv = new Cv(2, 1)
  cv.write(0, [255, 0, 0, 255])
  const out = recolor(cv, paletteOf(LOOK))
  assert.deepEqual(at(cv, 0, 0), [255, 0, 0, 255])
  assert.deepEqual(at(out, 0, 0).slice(0, 3), rgb(SKINS[3]))
  assert.deepEqual(at(out, 1, 0), [0, 0, 0, 0])
})

test('레이어: 몸 → 윗옷 → 머리 뒤 → 머리 앞 → 얼굴 → 장식, 없는 레이어는 건너뛰고 몸이 없으면 null', () => {
  const layer = (color: number[], ...xs: number[]) => {
    const cv = new Cv(CELL_W, CELL_H)
    for (const x of xs) cv.write(5 * CELL_W + x, [...color, 255] as [number, number, number, number])
    return cv
  }
  const OUT = [1, 2, 3]
  const body = layer([4, 5, 6], 0, 1, 2, 3, 4, 5)
  const top = layer([7, 8, 9], 1, 2, 3, 4, 5)
  const hair = layer([10, 11, 12], 3, 4, 5)
  const face = layer(OUT, 4, 5)
  const head = layer([13, 14, 15], 5)
  const cell = composeCell([body, top, null, hair, face, head], 'stand', 'SE', LOOK)!
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((x) => at(cell, x, 5).slice(0, 3)), [[4, 5, 6], [7, 8, 9], [7, 8, 9], [10, 11, 12], OUT, [13, 14, 15]])
  assert.equal(composeCell([null, top], 'stand', 'SE', LOOK), null)
})

test('레이어 파일 목록: 얼굴·장식 0은 빠지고 순서는 고정', () => {
  assert.deepEqual(layerFiles(LOOK).map((l) => l.file), ['habbo-sheet.png', 'habbo-top-2.png', 'habbo-hair-1-back.png', 'habbo-hair-1.png', 'habbo-face-1.png', 'habbo-head-3.png'])
  assert.deepEqual(layerFiles({ ...LOOK, face: 0, head: 0 }).map((l) => l.kind), ['body', 'top', 'hairBack', 'hair'])
})

test('캐시 키는 보이는 값만 — 같은 생김새는 공유, 장식이 다르면 다른 키', () => {
  const a = encodeLook(LOOK)
  assert.equal(sheetKey('stand', 'SE', a), 'hb-stand-SE-1.2.3.2.4.5.1.3')
  assert.equal(sheetKey('stand', 'SE', 3), sheetKey('stand', 'SE', encodeLook(decodeLook(3))))
  assert.notEqual(sheetKey('stand', 'SE', a), sheetKey('stand', 'SE', encodeLook({ ...LOOK, head: 4 })))
})
