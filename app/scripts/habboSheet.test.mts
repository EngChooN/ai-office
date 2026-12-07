// 하보식 시트 준비 — 칸 자르기·반전 1칸 보정·지정색 바꾸기·레이어 겹치기 (docs/design-refresh/v5-sd/apply-plan.md) — pnpm test
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import zlib from 'node:zlib'
import { Cv } from '../src/renderer/map/iso/isoArt.ts'
import { ACT_POSES } from '../src/renderer/map/iso/personArt.ts'
import { bustOf, CELL_H, CELL_W, composeCell, contentTop, COVERING_HEADS, cutCell, hideUnderHat, KEY_COLORS, layerFiles, paletteOf, recolor, SHEET_DIR_OF, SHEET_POSES, sheetKey, sheetPoseOf } from '../src/renderer/map/iso/habboSheet.ts'
import { decodeLook, encodeLook, FACE_ITEMS, HAIR_COLORS, HAIR_STYLES, HEAD_ITEMS, PANTS, SKINS, TOP_COLORS, TOPS, type Look } from '../src/shared/look.ts'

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

const SHEET_DIR = new URL('../../docs/design-refresh/v5-sd/sheet/', import.meta.url)
const DIRS = ['SE', 'NE', 'SW', 'NW'] as const

test('4단계 시트: 832×96, 26칸 × 2행 모두 잘리고 비어 있지 않다', () => {
  const sheet = readPng(SHEET)
  assert.equal(sheet.w, SHEET_POSES.length * CELL_W)
  assert.equal(sheet.h, 2 * CELL_H)
  for (const pose of SHEET_POSES)
    for (const dir of DIRS) {
      const cell = cutCell(sheet, pose, dir)!
      assert.ok(cell, `${pose} ${dir} 잘리지 않음`)
      assert.equal(cell.w, CELL_W)
      assert.equal(cell.h, CELL_H)
      assert.ok(cell.px.some((v, i) => i % 4 === 3 && v > 0), `${pose} ${dir} 빈 칸`)
    }
  // 원본 칸 그대로 (SE 걷기2 = 열 2, 행 0 · NE 컵 들기 = 열 18, 행 1)
  const se = cutCell(sheet, 'walk2', 'SE')!
  const ne = cutCell(sheet, 'cup', 'NE')!
  for (let y = 0; y < CELL_H; y++)
    for (let x = 0; x < CELL_W; x++) {
      assert.deepEqual(at(se, x, y), at(sheet, 2 * CELL_W + x, y))
      assert.deepEqual(at(ne, x, y), at(sheet, 18 * CELL_W + x, CELL_H + y))
    }
})

test('레이어 파일: 모든 생김새 조합의 파일이 있고 832×96, 칸마다 x0 줄은 비움', () => {
  const files = new Set<string>()
  for (let top = 0; top < TOPS.length; top++)
    for (let hairStyle = 0; hairStyle < HAIR_STYLES.length; hairStyle++)
      for (let face = 0; face < FACE_ITEMS.length; face++)
        for (let head = 0; head < HEAD_ITEMS.length; head++)
          for (const l of layerFiles({ ...LOOK, top, hairStyle, face, head })) files.add(l.file)
  assert.equal(files.size, 1 + TOPS.length + HAIR_STYLES.length + (FACE_ITEMS.length - 1) + (HEAD_ITEMS.length - 1))
  for (const file of files) {
    const url = new URL(file, SHEET_DIR)
    assert.ok(fs.existsSync(url), `${file} 없음`)
    const cv = readPng(url)
    assert.deepEqual([cv.w, cv.h], [SHEET_POSES.length * CELL_W, 2 * CELL_H], file)
    for (let col = 0; col < SHEET_POSES.length; col++)
      for (let y = 0; y < cv.h; y++) assert.equal(at(cv, col * CELL_W, y)[3], 0, `${file} 열 ${col} x0 y${y}`)
  }
})

test('지정색은 정확한 값만: 몸 시트에 지정색과 1~8 차이 나는 비슷한 색이 없다', () => {
  const keys = Object.values(KEY_COLORS).flat().map(rgb)
  const sheet = readPng(SHEET)
  for (let i = 0; i < sheet.w * sheet.h; i++) {
    if (!sheet.has(i)) continue
    const c = sheet.read(i)
    assert.equal(c[3], 255, `반투명 칸 ${i}`)
    for (const k of keys) {
      const d = Math.max(...k.map((v, j) => Math.abs(v - c[j])))
      assert.ok(d === 0 || d > 8, `지정색 근처 색 ${c} (칸 ${i})`)
    }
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

test('레이어: 몸 → 윗옷 → 머리 → 얼굴 → 장식, 없는 레이어는 건너뛰고 몸이 없으면 null', () => {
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
  const cell = composeCell([body, top, hair, face, head], 'stand', 'SE', LOOK)!
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((x) => at(cell, x, 5).slice(0, 3)), [[4, 5, 6], [7, 8, 9], [7, 8, 9], [10, 11, 12], OUT, [13, 14, 15]])
  assert.equal(composeCell([null, top], 'stand', 'SE', LOOK), null)
})

test('레이어 파일 목록: 얼굴·장식 0은 빠지고 순서는 고정', () => {
  assert.deepEqual(layerFiles(LOOK).map((l) => l.file), ['habbo-sheet.png', 'habbo-top-2.png', 'habbo-hair-1.png', 'habbo-face-1.png', 'habbo-head-3.png'])
  assert.deepEqual(layerFiles({ ...LOOK, face: 0, head: 0 }).map((l) => l.kind), ['body', 'top', 'hair'])
})

test('캐시 키는 보이는 값만 — 같은 생김새는 공유, 장식이 다르면 다른 키', () => {
  const a = encodeLook(LOOK)
  assert.equal(sheetKey('stand', 'SE', a), 'hb-stand-SE-1.2.3.2.4.5.1.3')
  assert.equal(sheetKey('stand', 'SE', 3), sheetKey('stand', 'SE', encodeLook(decodeLook(3))))
  assert.notEqual(sheetKey('stand', 'SE', a), sheetKey('stand', 'SE', encodeLook({ ...LOOK, head: 4 })))
})

test('덮는 모자(2·3·5)는 모자 밖으로 삐져나온 머리를 가리고, 헤드셋·머리핀은 그대로 겹친다', () => {
  assert.deepEqual([...COVERING_HEADS], [2, 3, 5])
  // 모자: x10~20, y8~12 · 머리: x5~25, y4~16
  const hat = new Cv(CELL_W, CELL_H)
  const hair = new Cv(CELL_W, CELL_H)
  for (let y = 8; y <= 12; y++) for (let x = 10; x <= 20; x++) hat.write(y * CELL_W + x, [1, 1, 1, 255])
  for (let y = 4; y <= 16; y++) for (let x = 5; x <= 25; x++) hair.write(y * CELL_W + x, [2, 2, 2, 255])
  const out = hideUnderHat(hair, hat)
  assert.equal(at(out, 15, 5)[3], 0, '모자 위')
  assert.equal(at(out, 6, 9)[3], 0, '모자 왼쪽 바깥')
  assert.equal(at(out, 24, 10)[3], 0, '모자 오른쪽 바깥')
  assert.equal(at(out, 6, 11)[3], 255, '모자 맨 아래 − 1 줄부터는 옆머리 그대로')
  assert.equal(at(out, 15, 14)[3], 255, '모자 아래')
  assert.equal(at(hair, 15, 5)[3], 255, '원본은 그대로')
  // composeCell: 비니(3)면 가리고 머리핀(4)이면 그대로 — 머리 x5,y5 칸
  const lay = (cv: Cv) => { const s = new Cv(CELL_W * SHEET_POSES.length, CELL_H * 2); s.blit(cv, 0, 0); return s }
  const body = lay(new Cv(CELL_W, CELL_H))
  body.write(CELL_H * body.w - 1, [0, 0, 0, 255])
  const pixel = (head: number) => at(composeCell([body, null, lay(hair), lay(hat)], 'stand', 'SE', { ...LOOK, face: 0, head })!, 15, 5)[3]
  assert.equal(pixel(3), 0)
  assert.equal(pixel(4), 255)
  // 실제 시트: 가리기는 머리를 늘리지 않고, 덮는 모자마다 가려지는 머리가 어딘가엔 있다 (그림이 바뀌어도 유지되는 조건만)
  // 8단계 포니테일(3)은 두상에 붙어 모자 밖으로 안 삐져나옴 = 0칸이 정상
  const sheet = (f: string) => readPng(new URL(f, SHEET_DIR))
  const alpha = (cv: Cv) => cv.px.filter((v, i) => i % 4 === 3 && v > 0).length
  const total = [0, 0]
  for (let style = 0; style < HAIR_STYLES.length; style++) {
    const hairSheet = sheet(`habbo-hair-${style}.png`)
    const hidden = COVERING_HEADS.filter((h) => h !== 5).map((h) => {
      const hatSheet = sheet(`habbo-head-${h}.png`)
      let n = 0
      for (const pose of SHEET_POSES)
        for (const dir of ['SE', 'NE'] as const) {
          const a = cutCell(hairSheet, pose, dir)!
          n += alpha(a) - alpha(hideUnderHat(a, cutCell(hatSheet, pose, dir)!))
        }
      return n
    })
    assert.ok(hidden.every((n) => n >= 0), `머리 ${style}: ${hidden}`)
    hidden.forEach((n, i) => (total[i] += n))
  }
  assert.ok(total.every((n) => n > 0), `모자별 가려진 칸: ${total}`)
})

test('앱이 묶는 시트(iso/sheet)는 시안 폴더의 정식 시트와 같다', () => {
  const APP_DIR = new URL('../src/renderer/map/iso/sheet/', import.meta.url)
  const files = fs.readdirSync(SHEET_DIR).filter((f) => f.endsWith('.png') && f !== 'habbo-sheet-preview.png')
  assert.deepEqual(fs.readdirSync(APP_DIR).filter((f) => f.endsWith('.png')).sort(), files.sort())
  for (const f of files) assert.ok(fs.readFileSync(new URL(f, APP_DIR)).equals(fs.readFileSync(new URL(f, SHEET_DIR))), f)
})

test('장면 자세 → 시트 칸: 걷기류 4장·타자 2장, 앉기는 타자 1번, 연출 자세는 같은 이름', () => {
  assert.deepEqual([0, 1, 2, 3, 4].map((n) => sheetPoseOf('walk1', n, 0)), ['walk1', 'walk2', 'walk3', 'walk4', 'walk1'])
  assert.equal(sheetPoseOf('walk2', 2, 0), 'walk3')
  assert.equal(sheetPoseOf('carryWalk2', 3, 0), 'carryWalk4')
  assert.equal(sheetPoseOf('cupWalk1', 1, 0), 'cupWalk2')
  assert.deepEqual([sheetPoseOf('type', 0, 0), sheetPoseOf('type', 0, 1), sheetPoseOf('sit', 0, 1)], ['type1', 'type2', 'type1'])
  for (const p of ACT_POSES) assert.ok((SHEET_POSES as readonly string[]).includes(sheetPoseOf(p, 0, 0)), p)
  assert.deepEqual(SHEET_DIR_OF, { front: 'SW', frontRight: 'SE', back: 'NW', backRight: 'NE' })
})

test('머리 윗줄·흉상 자르기', () => {
  const cv = new Cv(CELL_W, CELL_H)
  for (let y = 5; y <= 44; y++) for (let x = 10; x <= 20; x++) cv.write(y * CELL_W + x, [9, 9, 9, 255])
  assert.equal(contentTop(cv), 5)
  assert.equal(contentTop(new Cv(4, 4)), 4)
  const b = bustOf(cv, 10)
  assert.deepEqual([b.w, b.h], [11, 10])
  assert.equal(at(b, 0, 0)[3], 255)
})
