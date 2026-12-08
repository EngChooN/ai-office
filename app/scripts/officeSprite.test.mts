// 사무실 리뉴얼 가구 그림 — 원본과 일치 · 그림 이름 대응 · r3 반전 · 기준점 · 의자 층 — pnpm test
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { artItem, Cv } from '../src/renderer/map/iso/isoArt.ts'
import { floorApexY, isEmptyLayer, isFlipped, isMirrored, OFFICE_ART, officeKeyOf, officePixels } from '../src/renderer/map/iso/officeSprite.ts'
import { specOf } from '../src/shared/iso/furniture.ts'
import { HH, HW } from '../src/shared/iso/grid.ts'
import { appPathOf } from './office-art-sync.mts'

const SRC = new URL('../../docs/design-refresh/office-renewal/assets/', import.meta.url)
const APP = new URL('../src/renderer/map/iso/office/', import.meta.url)
const hash = (u: URL) => createHash('sha1').update(readFileSync(u)).digest('hex')

test('앱 안 manifest·png가 디자인 원본과 같다 (원본을 고치면 npm run sync:office-art)', () => {
  assert.deepEqual(JSON.parse(readFileSync(new URL('manifest.json', APP), 'utf8')), JSON.parse(readFileSync(new URL('manifest.json', SRC), 'utf8')))
  for (const e of Object.values(OFFICE_ART)) assert.equal(hash(new URL(appPathOf(e.file), APP)), hash(new URL(e.file, SRC)), e.file)
  const furn = Object.values(OFFICE_ART).filter((e) => e.kind === 'furniture' || e.kind === 'furniture-large')
  assert.equal(readdirSync(APP).filter((f) => f.endsWith('.png')).length, furn.length)
})

test('그림 이름: 자리 책상은 모니터 뒷면(없으면 흰 책상 뒷면), 기본 의자·화분·고정 칸·예전 소품 셋은 별칭, 나머지 소품은 코드 그림', () => {
  assert.equal(officeKeyOf('desk'), 'x-desk-white-2')
  assert.equal(officeKeyOf('desk-gold'), 'desk-gold-back')
  assert.equal(officeKeyOf('desk-gold~flip'), 'desk-gold-back')
  assert.equal(officeKeyOf('lv-folding-desk'), 'lv-folding-desk-back')
  assert.equal(officeKeyOf('desk-oak'), 'x-desk-white-2')
  assert.equal(officeKeyOf('lv-meeting-table'), 'lv-meeting-table')
  assert.equal(officeKeyOf('chair'), 'chair-mesh')
  assert.equal(officeKeyOf('chair-gaming'), 'chair-gaming')
  assert.equal(officeKeyOf('aquarium'), 'aquarium')
  assert.equal(officeKeyOf('partition-low-glass~j-e'), 'partition-low-glass')
  assert.equal(isFlipped('partition-low-glass~j-e', 0), isFlipped('partition-low-glass', 0))
  assert.equal(officeKeyOf('prop-printer'), 'x-printer')
  assert.equal(officeKeyOf('prop-trash'), 'x-trash')
  assert.equal(officeKeyOf('prop-cooler'), 'x-water-cooler')
  assert.equal(officeKeyOf('prop-cabinets'), null)
  for (const id of ['fixed-stairs', 'fixed-stairs-up', 'fixed-stairs-down', 'fixed-stairs-both']) assert.equal(officeKeyOf(id), 'x-stairs')
  assert.equal(officeKeyOf('fixed-elevator'), 'x-elevator')
  assert.equal(officeKeyOf('fixed-entrance'), 'x-door')
  assert.equal(officeKeyOf('cork-board'), null)
})

test('방향: 홀수는 반전, 짝수는 그대로', () => {
  assert.deepEqual([0, 1, 2, 3].map((r) => isMirrored(r as 0 | 1 | 2 | 3)), [false, true, false, true])
})

const sheet = () => {
  const cv = new Cv(64, 64)
  cv.write(61 * 64 + 10, [255, 0, 0, 255])
  return cv
}

test('앞 꼭짓점: 맨 아래 점 하나면 그 높이, 바닥이 넓은 줄이면 V자로 감싸 그보다 아래', () => {
  assert.equal(floorApexY(sheet(), 10.5), 62)
  const flat = new Cv(64, 64)
  for (let x = 20; x <= 40; x++) flat.write(50 * 64 + x, [0, 0, 0, 255])
  assert.equal(floorApexY(flat, 30.5), 51 + Math.round((10 * HH) / HW))
})

test('다시 받은 그림은 새 그림(대표 책상은 전용 앞면, 반전 안 함), 긴 변이 ↗인 가구는 반전이 반대', () => {
  assert.equal(officeKeyOf('dino'), 'dino')
  assert.equal(officeKeyOf('lv-ceo-desk'), 'lv-ceo-desk')
  assert.deepEqual([0, 3].map((r) => isFlipped('lv-ceo-desk', r as 0 | 3)), [false, true])
  assert.deepEqual([0, 3].map((r) => isFlipped('pool-table', r as 0 | 3)), [false, true])
  assert.deepEqual([0, 3].map((r) => isFlipped('bookshelf', r as 0 | 3)), [true, false])
})

test('manifest 칸 수(cells)가 앱 차지 칸과 같다 — 자리 책상 뒷면은 그 책상 크기', () => {
  // 앱이 안 쓰는 책상 앞모습·x-* 예비 그림만 cells가 없다
  const furn = Object.entries(OFFICE_ART).filter(([, e]) => e.cells)
  assert.ok(furn.length > 150)
  // 색 책상(desk-*)은 따로 놓지 않고 자리 책상(desk)에 입히는 색이라 그 크기
  const ownerOf = (key: string) => (key === 'x-desk-white-2' || /^desk-.*-back$/.test(key) ? 'desk' : key.replace(/-back$/, ''))
  for (const [id, e] of furn) assert.equal(specOf(ownerOf(id)).size.join('x'), e.cells, id)
})

test('기준점(그림 아래 가운데)이 차지 칸 앞 꼭짓점 높이·가운데 가로에 온다 — r0·r3, 1×1·2×1', () => {
  const e = OFFICE_ART['watermelon-bar']
  for (const r of [0, 3] as const) {
    const base = artItem('watermelon-bar', r)
    // 앞 꼭짓점 자리(기준점 아랫선 바로 위, 칸 가운데에서 (w−d)·HW/2 옆)에 한 점만 있는 원본 그림 — 앞 꼭짓점 높이 = 기준점 높이
    const dot = new Cv(64, 64)
    dot.write((e.anchor[1] - 1) * 64 + Math.floor(e.anchor[0] + ((r === 3 ? -1 : 1) * (base.w - base.d) * HW) / 2), [255, 0, 0, 255])
    const p = officePixels('watermelon-bar', dot, e, r, base)
    const ax = r === 3 ? 63 - e.anchor[0] : e.anchor[0]
    assert.equal(p.o[0] + ((p.w - p.d) * HW) / 2, ax)
    assert.equal(p.o[1] + (p.w + p.d) * HH, e.anchor[1])
    assert.deepEqual(p.box, base.box)
    assert.deepEqual([p.w, p.d], [base.w, base.d])
  }
})

test('r3은 좌우 반전', () => {
  const e = OFFICE_ART['watermelon-bar']
  assert.ok(officePixels('watermelon-bar', sheet(), e, 0, artItem('watermelon-bar', 0)).cv.has(61 * 64 + 10))
  assert.ok(officePixels('watermelon-bar', sheet(), e, 3, artItem('watermelon-bar', 3)).cv.has(61 * 64 + 53))
})

test('자리 책상 뒷면·의자·소파 그림은 반전이 반대 (↘로 그려져 r0에서 뒤집는다)', () => {
  assert.deepEqual([0, 3].map((r) => isFlipped('desk', r as 0 | 3)), [true, false])
  assert.deepEqual([0, 3].map((r) => isFlipped('desk-gold~flip', r as 0 | 3)), [true, false])
  assert.deepEqual([0, 3].map((r) => isFlipped('chair', r as 0 | 3)), [true, false])
  assert.deepEqual([0, 3].map((r) => isFlipped('sofa-green', r as 0 | 3)), [true, false])
  assert.deepEqual([0, 3].map((r) => isFlipped('watermelon-bar', r as 0 | 3)), [false, true])
})

test('의자: 등받이 층에 한 장, 좌석 층은 빔 (등받이 없는 코드 그림이면 반대)', () => {
  assert.equal(isEmptyLayer('chair', 'seat', true), true)
  assert.equal(isEmptyLayer('chair', 'back', true), false)
  assert.equal(isEmptyLayer('chair', 'seat', false), false)
  assert.equal(isEmptyLayer('chair', undefined, true), false)
  assert.equal(isEmptyLayer('aquarium', 'seat', true), false)
  const e = OFFICE_ART['chair-mesh']
  const empty = officePixels('chair', sheet(), e, 0, artItem('chair', 0, 'seat'), 'seat', true)
  assert.equal(empty.box.h, 0)
  assert.equal(empty.cv.w, 1)
})
