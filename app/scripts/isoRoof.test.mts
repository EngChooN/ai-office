// 옥상 층 (2026-12-15 옥상 A안) — Lv.18부터 5층 위에 옥상, 낮은 레벨엔 없음, 1~5층 그림은 그대로 — pnpm test
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import { clampFloor, clampViewFloor, levelRowOf, officeOf, ROOF_LEVEL, roofFloorOf, viewFloorsOf } from '../src/shared/officeLevel.ts'
import { COMPANY_LEVELS } from '../src/shared/types.ts'
import { CellKind, edgesOf, kindAt, ROOF_PLAN_FLOOR } from '../src/shared/iso/plan.ts'
import { roomOf } from '../src/shared/iso/levels.ts'
import { fixedTiles } from '../src/shared/iso/place.ts'
import { cellsOf, spotsOf } from '../src/shared/iso/furniture.ts'
import { buildWalkMap, canEnter, reachable } from '../src/shared/iso/path.ts'
import { ROOF_UID, ROOF_VISIT_CAP, roofDeckOf, roofItemsOf, roofSizeOf } from '../src/shared/iso/roof.ts'
import { artPlanEdges, artPlanRoom, finishOf } from '../src/renderer/map/iso/isoArt.ts'
import { drawRoofBackdrop } from '../src/renderer/map/iso/roofBackdrop.ts'

test('옥상은 Lv.18(5층 타워)부터 — 그 아래 레벨엔 옥상 층이 없다', () => {
  assert.equal(ROOF_LEVEL, 18)
  for (let lv = 1; lv < ROOF_LEVEL; lv++) {
    assert.equal(roofFloorOf(lv), null, `Lv.${lv}`)
    assert.equal(viewFloorsOf(lv), officeOf(lv).floors, `Lv.${lv}`)
  }
  for (let lv = ROOF_LEVEL; lv <= 20; lv++) {
    assert.equal(officeOf(lv).floors, 5)
    assert.equal(roofFloorOf(lv), 6, `Lv.${lv}`)
    assert.equal(viewFloorsOf(lv), 6, `Lv.${lv}`)
  }
  assert.equal(ROOF_PLAN_FLOOR, 6)
})

test('보는 층 보정: 옥상은 Lv.18부터 고를 수 있고, 팀 층(clampFloor)으로는 못 간다', () => {
  assert.equal(clampViewFloor(6, 17), 1)
  assert.equal(clampViewFloor(6, 18), 6)
  assert.equal(clampViewFloor(7, 20), 1)
  assert.equal(clampViewFloor(5, 18), 5)
  assert.equal(clampFloor(6, 18), 1)
})

test('옥상 평면: 한 변 (칸 크기 − 8)의 정사각형, 모든 칸 야외, 회의실 없이 계단실 탑과 문 앞 출입구', () => {
  for (const lv of [18, 19, 20]) {
    const room = roomOf(lv, 6)
    const n = roofSizeOf(levelRowOf(lv).grid)
    assert.equal(room.roof, true)
    assert.equal(room.cols, n)
    assert.equal(room.rows, n)
    for (let gy = 0; gy < n; gy++) for (let gx = 0; gx < n; gx++) assert.equal(kindAt(room, gx, gy), CellKind.Outdoor)
    const fixed = fixedTiles(lv, 6)
    assert.ok(!fixed.some((t) => t.kind === 'meeting' || t.kind === 'meetingDoor'), '회의실 없음')
    assert.deepEqual(fixed.filter((t) => t.kind === 'stairs').map((t) => `${t.gx},${t.gy}`).sort(), ['0,0', '0,1', '1,0', '1,1'])
    assert.deepEqual(fixed.filter((t) => t.kind === 'entrance').map((t) => [t.gx, t.gy]), [[2, 1]])
  }
})

test('옥상 경계: 네 변 모두 난간 — 뒤 두 변은 허리 높이 콘크리트(22px, PixelLab 그림 높이), 앞 두 변은 유리 난간', () => {
  const room = roomOf(18, 6)
  const edges = edgesOf(room)
  assert.ok(edges.every((e) => e.kind === 'rail'))
  const n = room.cols
  assert.equal(edges.filter((e) => e.side === 'x-').length, n)
  assert.equal(edges.filter((e) => e.side === 'y+').length, n)
  const pieces = artPlanEdges(room, finishOf(18))
  for (const p of pieces) {
    const isBack = p.side === 'x-' || p.side === 'y-'
    if (isBack) assert.equal(p.box.h, 22, `${p.key}`)
    else assert.ok(p.box.h < 22, `${p.key}`)
  }
})

test('옥상 가구: 판 안·서로 안 겹침·계단실/출입구 비움·벤치는 출입구에서 걸어 닿는다', () => {
  for (const lv of [18, 20]) {
    const room = roomOf(lv, 6)
    const items = roofItemsOf(room.cols, 6)
    const fixed = fixedTiles(lv, 6)
    const taken = new Set(fixed.map((t) => `${t.gx},${t.gy}`))
    for (const it of items) {
      assert.ok(it.uid.startsWith(ROOF_UID))
      for (const c of cellsOf(it)) {
        assert.ok(c.gx >= 0 && c.gy >= 0 && c.gx < room.cols && c.gy < room.rows, `${it.uid} 판 밖`)
        const k = `${c.gx},${c.gy}`
        assert.ok(!taken.has(k), `${it.uid} 겹침 ${k}`)
        taken.add(k)
      }
    }
    // 쉬는 가구는 나무 데크 위에
    const d = roofDeckOf(room.cols)
    for (const it of items.filter((i) => !i.itemId.startsWith('roof-')))
      for (const c of cellsOf(it)) assert.ok(c.gx >= d.gx && c.gy >= d.gy && c.gx < d.gx + d.w && c.gy < d.gy + d.d, `${it.uid} 데크 밖`)
    const m = buildWalkMap(room, items, fixed)
    const seen = reachable(m, { gx: 2, gy: 1 })
    const benchSpots = items.filter((i) => i.itemId === 'lv-hall-bench').flatMap((i) => spotsOf(i))
    assert.ok(benchSpots.length >= 2)
    for (const s of benchSpots) assert.ok(canEnter(m, seen, s), `벤치 자리 ${s.gx},${s.gy}`)
  }
  assert.ok(ROOF_VISIT_CAP >= 1 && ROOF_VISIT_CAP <= 4)
})

test('1~5층 바닥·벽·경계 그림과 고정 칸은 옥상을 넣기 전과 같다 (Lv.1~20 × 1~5층)', () => {
  // 옥상 작업 직전(5b2b6c19) 코드 그림으로 잰 값. 1~5층 그림을 일부러 바꿨으면 이 값을 새로 재서 바꾼다
  const h = createHash('sha1')
  for (let lv = 1; lv <= 20; lv++)
    for (let f = 1; f <= 5; f++) {
      const room = roomOf(lv, f)
      assert.ok(!room.roof)
      const art = artPlanRoom(room, finishOf(lv))
      h.update(`${lv}:${f}:${art.cv.w}x${art.cv.h}:${art.o}`)
      h.update(art.cv.px)
      for (const p of artPlanEdges(room, finishOf(lv))) {
        h.update(p.key + p.o)
        h.update(p.cv.px)
      }
      h.update(JSON.stringify(fixedTiles(lv, f)))
    }
  assert.equal(h.digest('hex'), '282f95f304f9cacb88f23ffceefda9ae2cf4b1d5')
})

test('옥상 배경: 맨 위·양옆·아래 끝은 앱 바탕색으로 녹아 네모 판이 보이지 않는다', () => {
  const { cv, o } = drawRoofBackdrop(18, false)
  const BG = [0x1b, 0x1e, 0x25, 255]
  const at = (x: number, y: number) => cv.read(y * cv.w + x)
  for (const x of [0, Math.floor(cv.w / 2), cv.w - 1]) assert.deepEqual(at(x, 0), BG, `위 ${x}`)
  for (const y of [Math.floor(cv.h / 2), cv.h - 1]) {
    assert.deepEqual(at(0, y), BG, `왼 ${y}`)
    assert.deepEqual(at(cv.w - 1, y), BG, `오른 ${y}`)
  }
  // 옥상 판 바로 위는 하늘색 (바탕색 아님)
  const sky = at(o.x, o.y - 10)
  assert.ok(sky[2] > 180 && sky[2] > sky[0], `하늘 ${sky}`)
  // 옥상 판 앞 꼭짓점 아래는 외벽
  const wall = at(o.x - 40, o.y + 18 * 16 * 2 + 60)
  assert.notDeepEqual(wall, BG)
})

test('4층 야외 정원 이름은 하늘 정원 — 새 옥상과 헷갈리지 않게', () => {
  assert.equal(COMPANY_LEVELS[16].title, '하늘 정원')
})
