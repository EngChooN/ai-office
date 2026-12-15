// 사무실 리뉴얼 가구 그림 — 원본과 일치 · 그림 이름 대응 · r3 반전 · 기준점 · 의자 층 — pnpm test
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { artItem, artMeetingTable, artPodium, Cv } from '../src/renderer/map/iso/isoArt.ts'
import { AWAITED_ART, backFileOf, FIXED_ART, floorApexY, isBackView, isEmptyLayer, isFlipped, isMirrored, OFFICE_ART, officeKeyOf, officePixels, sheetFor } from '../src/renderer/map/iso/officeSprite.ts'
import { specOf, spotsOf, type Rot } from '../src/shared/iso/furniture.ts'
import { HH, HW } from '../src/shared/iso/grid.ts'
import { isTableFacingSeat, meetingLayoutOfTier } from '../src/shared/iso/meeting.ts'
import { appPathOf, backPathOf } from './office-art-sync.mts'
import { readPng } from './readPng.mts'

const SRC = new URL('../../docs/design-refresh/office-renewal/assets/', import.meta.url)
const APP = new URL('../src/renderer/map/iso/office/', import.meta.url)
const hash = (u: URL) => createHash('sha1').update(readFileSync(u)).digest('hex')

test('앱 안 manifest·png가 디자인 원본과 같다 (원본을 고치면 npm run sync:office-art)', () => {
  assert.deepEqual(JSON.parse(readFileSync(new URL('manifest.json', APP), 'utf8')), JSON.parse(readFileSync(new URL('manifest.json', SRC), 'utf8')))
  for (const e of Object.values(OFFICE_ART)) assert.equal(hash(new URL(appPathOf(e.file), APP)), hash(new URL(e.file, SRC)), e.file)
  const furn = Object.values(OFFICE_ART).filter((e) => e.kind === 'furniture' || e.kind === 'furniture-large')
  assert.equal(readdirSync(APP).filter((f) => f.endsWith('.png') && !f.endsWith('-ne.png')).length, furn.length)
})

/** png 그림판 크기 (IHDR) */
const pngSize = (u: URL) => {
  const b = readFileSync(u)
  return [b.readUInt32BE(16), b.readUInt32BE(20)]
}

test('뒷모습 -ne.png: 원본에 있으면 앱에도 같은 것, 앞모습이 manifest에 있고 그림판 크기가 같다', () => {
  const fronts = new Map(Object.values(OFFICE_ART).map((e) => [backFileOf(e.file), e]))
  const backs = readdirSync(APP).filter((f) => f.endsWith('-ne.png'))
  for (const f of backs) {
    const e = fronts.get(f)
    assert.ok(e, `${f} 앞모습이 manifest에 없음`)
    assert.ok(existsSync(new URL(backPathOf(e.file)!, SRC)), `${f} 원본에서 지워졌는데 앱에 남음`)
    assert.deepEqual(pngSize(new URL(f, APP)), pngSize(new URL(appPathOf(e.file), APP)), f)
  }
  for (const e of Object.values(OFFICE_ART)) {
    const back = backPathOf(e.file)
    if (back && existsSync(new URL(back, SRC))) assert.equal(hash(new URL(appPathOf(back), APP)), hash(new URL(back, SRC)), back)
  }
  assert.equal(backFileOf('furniture/aquarium.png'), 'aquarium-ne.png')
  assert.equal(backPathOf('furniture/aquarium.png'), 'furniture/aquarium-ne.png')
  assert.equal(backPathOf('floor/floor-grass.png'), null)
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
  // 휴게 구역 탁자 3종·메뉴판은 12-15 새 그림 (품목 id = 그림 이름)
  assert.equal(officeKeyOf('zone-low-table'), 'zone-low-table')
  // 칸 크기·자리가 같은 예전 고정 소품 12종 (12-08 64절)
  const props: Record<string, string> = { 'prop-aquarium': 'aquarium', 'prop-arcade': 'arcade', 'prop-pingpong': 'lv-pingpong', 'prop-napPod': 'lv-sleep-pod', 'prop-reception': 'lv-reception', 'prop-bbq': 'lv-bbq', 'prop-fountain': 'lv-fountain', 'prop-plant': 'fern', 'prop-lamp': 'floor-lamp', 'prop-trophies': 'lv-trophy-case', 'prop-lobbyTrophies': 'lv-trophy-case', 'prop-sofa': 'lv-waiting-sofa' }
  for (const [prop, key] of Object.entries(props)) {
    assert.equal(officeKeyOf(prop), key, prop)
    assert.deepEqual(specOf(prop).size, specOf(key).size, prop)
    assert.deepEqual(specOf(prop).spots?.map((s) => [s.at, s.face]), specOf(key).spots?.map((s) => [s.at, s.face]), prop)
    for (const r of [0, 1, 2, 3] as const) assert.equal(isFlipped(prop, r), isFlipped(key, r), `${prop} r${r}`)
  }
  for (const id of ['fixed-stairs', 'fixed-stairs-up', 'fixed-stairs-down', 'fixed-stairs-both']) assert.equal(officeKeyOf(id), 'x-stairs')
  assert.equal(officeKeyOf('fixed-elevator'), 'x-elevator')
  assert.equal(officeKeyOf('fixed-entrance'), 'x-door')
  assert.equal(officeKeyOf('cork-board'), null)
})

test('방향: 홀수는 반전, 짝수는 그대로', () => {
  assert.deepEqual([0, 1, 2, 3].map((r) => isMirrored(r as 0 | 1 | 2 | 3)), [false, true, false, true])
})

test('뒷모습: r1·r2만 -ne, 없으면 앞모습으로 대신', () => {
  assert.deepEqual([0, 1, 2, 3].map((r) => isBackView(r as Rot)), [false, true, true, false])
  assert.deepEqual([0, 1, 2, 3].map((r) => sheetFor(r as Rot, 'front', 'back')), ['front', 'back', 'back', 'front'])
  assert.deepEqual([0, 1, 2, 3].map((r) => sheetFor(r as Rot, 'front', null)), ['front', 'front', 'front', 'front'])
})

// 그린 그림이 보는 방향 — 앞모습은 r0(↙) 또는 반전이 반대인 가구면 r3(↘), 뒷모습은 그 반대(↗·↖). 반전은 ↙↔↘, ↖↔↗
const MIRROR: Record<Rot, Rot> = { 0: 3, 3: 0, 1: 2, 2: 1 }
const drawnFacing = (itemId: string, r: Rot): Rot => {
  const front: Rot = isFlipped(itemId, 0) ? 3 : 0
  const png: Rot = isBackView(r) ? (front === 0 ? 2 : 1) : front
  return isFlipped(itemId, r) ? MIRROR[png] : png
}

test('4방향: 그린 그림(앞·뒷모습 + 반전)이 가구 방향(FACE_STEP r0 ↙ · r1 ↖ · r2 ↗ · r3 ↘)을 본다', () => {
  for (const id of ['watermelon-bar', 'aquarium', 'bookshelf', 'sofa-green', 'lv-waiting-sofa', 'chair', 'chair-gaming', 'lv-folding-chair', 'desk', 'desk-gold~flip', 'lv-ceo-desk', 'pool-table', 'prop-sofa', 'prop-aquarium', 'hall-chair'])
    for (const r of [0, 1, 2, 3] as const) assert.equal(drawnFacing(id, r), r, `${id} r${r}`)
})

test('앉는 가구 4방향: 앉은 직원은 가구 방향을 보고, 의자 그림 한 장은 늘 등받이 층(r1·r2는 직원 앞 = 화면 쪽)', () => {
  for (const id of ['chair', 'chair-gaming', 'lv-folding-chair', 'sofa-green', 'lv-waiting-sofa', 'prop-sofa'])
    for (const r of [0, 1, 2, 3] as const) {
      for (const s of spotsOf({ itemId: id, gx: 0, gy: 0, rot: r }).filter((s) => s.use === 'sit')) assert.equal(s.face, r, `${id} r${r} 앉은 방향`)
      if (!id.startsWith('chair') && id !== 'lv-folding-chair') continue
      assert.equal(isEmptyLayer(id, 'seat', true), true)
      assert.equal(isEmptyLayer(id, 'back', true), false)
      // 등받이 상자가 앉은 자리(칸 가운데)보다 화면 쪽(gx + gy 큼)인 방향 = 뒷모습 방향
      const back = artItem(id, r, 'back').box
      assert.equal(back.x + back.w / 2 + back.y + back.d / 2 > 1, isBackView(r), `${id} r${r} 등받이 위치`)
    }
})

test('강당 의자(1석): 객석은 모두 단상(r2 ↗)을 보고, 그 방향은 뒷모습(-ne)을 반전해 그린다', () => {
  assert.ok(OFFICE_ART['hall-chair'] && existsSync(new URL(backPathOf(OFFICE_ART['hall-chair'].file)!, SRC)))
  assert.ok(meetingLayoutOfTier('hall').seats.every((s) => s.face === 2))
  assert.equal(isBackView(2), true)
  assert.equal(isFlipped('hall-chair', 2), true)
})

test('회의 의자: 테이블을 보는 방향(tableFace) — 앞·오른쪽 의자는 뒷모습(r1·r2), 뒤·왼쪽은 화면 쪽 face와 같다 (12-08 66절)', () => {
  for (const tier of ['folding', 'wood', 'oak', 'walnut', 'board'] as const) {
    const l = meetingLayoutOfTier(tier)
    for (const s of l.seats) {
      assert.equal(isBackView(s.tableFace), !isTableFacingSeat(l, s), `${tier} ${s.gx},${s.gy}`)
      if (isTableFacingSeat(l, s)) assert.equal(s.tableFace, s.face, `${tier} ${s.gx},${s.gy}`)
    }
  }
  assert.ok(meetingLayoutOfTier('hall').seats.every((s) => s.tableFace === 2))
})

test('새로 그리는 그림: manifest에 품목 id 이름으로 들어오면 바로 쓴다', () => {
  for (const id of AWAITED_ART) {
    if (OFFICE_ART[id]) {
      assert.equal(officeKeyOf(id), id, id)
      continue
    }
    assert.equal(officeKeyOf(id), null, id)
    OFFICE_ART[id] = { kind: 'furniture', file: `furniture/${id}.png`, size: [64, 64], bbox: [0, 0, 64, 64], anchor: [32, 63] }
    try {
      assert.equal(officeKeyOf(id), id, id)
    } finally {
      delete OFFICE_ART[id]
    }
  }
})

test('서류함·주방·커피 코너·회의 의자 4종은 앞·뒷모습이 다 들어왔다 (12-08 66절)', () => {
  for (const id of ['prop-cabinets', 'prop-kitchen', 'prop-coffeeCorner', 'chair-leather', 'chair-wood', 'chair-mesh', 'lv-folding-chair']) {
    assert.equal(officeKeyOf(id), id, id)
    assert.ok(existsSync(new URL(backPathOf(OFFICE_ART[id].file)!, SRC)), `${id} 뒷모습`)
  }
})

test('회의실 긴 탁자 4종×4~7칸·단상: 코드 그림과 그림판 크기가 같고, 기준점 = 코드 그림 앞 꼭짓점 (뒷모습 없음)', () => {
  const fixed: [string, ReturnType<typeof artPodium>][] = [[FIXED_ART.podium, artPodium()]]
  for (const kind of ['pine', 'oak', 'walnut', 'board'] as const) for (let len = 4; len <= 7; len++) fixed.push([FIXED_ART.meetingTable(kind, len), artMeetingTable(kind, len)])
  for (const [key, code] of fixed) {
    const e = OFFICE_ART[key]
    assert.ok(e, key)
    assert.deepEqual(e.size, [code.cv.w, code.cv.h], key)
    assert.deepEqual(e.anchor, [code.o[0] + ((code.w - code.d) * HW) / 2, code.o[1] + (code.w + code.d) * HH], key)
    assert.equal(e.cells, `${code.w}x${code.d}`, key)
    assert.ok(!existsSync(new URL(backPathOf(e.file)!, SRC)), `${key}는 고정 그림이라 뒷모습이 없다`)
  }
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
  // 옅은 바닥 그림자(알파 128 미만)는 칸 밖으로 번져 있어 빼고 잰다 (68절)
  const shadowed = sheet()
  shadowed.write(63 * 64 + 10, [72, 46, 52, 48])
  assert.equal(floorApexY(shadowed, 10.5), 62)
})

test('서류함·주방·커피 코너 앞·뒤: 바닥 V자가 같고, 몸체가 차지 칸 안, 옅은 바닥 그림자가 있다 (68절)', () => {
  for (const id of ['prop-cabinets', 'prop-kitchen', 'prop-coffeeCorner']) {
    const e = OFFICE_ART[id]
    const [w, d] = e.cells!.split('x').map(Number)
    const vx = e.anchor[0] + ((w - d) * HW) / 2
    const front = readPng(new URL(e.file, SRC))
    const back = readPng(new URL(backPathOf(e.file)!, SRC))
    assert.equal(floorApexY(back, vx), floorApexY(front, vx), id)
    for (const cv of [front, back]) {
      let left = Infinity
      let right = -Infinity
      let shadow = 0
      for (let i = 0; i < cv.w * cv.h; i++) {
        const a = cv.px[i * 4 + 3]
        if (a >= 128) {
          left = Math.min(left, i % cv.w)
          right = Math.max(right, i % cv.w)
        } else if (a > 0) shadow++
      }
      // 칸 마름모 가로 = 앞 꼭짓점 vx − w·HW … vx + d·HW
      assert.ok(left >= vx - w * HW && right < vx + d * HW, `${id} 몸체 ${left}~${right}`)
      assert.ok(shadow > 100, `${id} 바닥 그림자`)
    }
  }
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
  // 회의실·강당 고정 그림(FIXED_ART)은 품목이 아니라 따로 (isoArt 코드 그림 크기)
  const ownerOf = (key: string) => (key === 'x-desk-white-2' || /^desk-.*-back$/.test(key) ? 'desk' : key.replace(/-back$/, ''))
  for (const [id, e] of furn) if (!/^(meet|hall)-/.test(id)) assert.equal(specOf(ownerOf(id)).size.join('x'), e.cells, id)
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
