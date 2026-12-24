// 외관 화면(새 그림 동네) 카메라·누르기 판정의 화면 px 변환 (docs/specs/office-iso-spaces.md 2-2절) — pnpm test
// 동네 배치(blockLayout)는 png를 읽어야 해 여기선 판정 함수를 가짜로 둔다
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Pt } from '../src/renderer/map/iso/exteriorArt.ts'
import { clampCamera, fitScale, isOnOffice, MAX_CANVAS_SIDE, sharpScale, zoomCameraAt } from '../src/renderer/map/exteriorLayout.ts'

/** 1200×800 동네, 가운데 (500~700, 300~500) 사각형만 내 건물 */
const W = 1200
const H = 800
const L = { W, H, hit: (x: number, y: number) => x >= 500 && x < 700 && y >= 300 && y < 500 }

test('외관 누르기: 화면 px → 논리 px 변환이 배율·축소·잘림에 맞다', () => {
  for (const [hostW, hostH] of [
    [1440, 900],
    [700, 500],
  ]) {
    const scale = fitScale({ w: 900, h: 600 }, hostW, hostH)
    const rects = [
      // 가운데 정렬로 왼쪽이 화면 밖으로 잘림
      { left: (hostW - W * scale) / 2 + 120, top: 44, width: W * scale, height: H * scale },
      { left: -37, top: -12, width: W * scale, height: H * scale },
      // CSS로 창보다 작게·크게 늘어난 경우 (배율이 정수가 아님)
      { left: 10, top: 20, width: W * scale * 0.75, height: H * scale * 0.75 },
      { left: -200, top: -90, width: W * scale * 1.6, height: H * scale * 1.6 },
    ]
    for (const r of rects) {
      const client = ([x, y]: Pt): Pt => [r.left + (x * r.width) / W, r.top + (y * r.height) / H]
      const tag = `${hostW}×${hostH} 화면 ${r.width}×${r.height}@${r.left},${r.top}`
      assert.ok(isOnOffice(L, r, ...client([600, 400])), `${tag} 건물 가운데`)
      assert.ok(isOnOffice(L, r, ...client([501, 301])), `${tag} 건물 모서리 안`)
      assert.equal(isOnOffice(L, r, ...client([499, 400])), false, `${tag} 건물 왼쪽 밖`)
      assert.equal(isOnOffice(L, r, ...client([600, 520])), false, `${tag} 건물 아래 밖`)
    }
  }
  assert.equal(isOnOffice(L, { left: 0, top: 0, width: 0, height: 0 }, 0, 0), false, '크기 0이면 반응 없음')
})

test('외관 카메라: 확대 범위(처음 배율의 0.6~4배)와 확대 기준점', () => {
  const fit = 1.5
  assert.equal(clampCamera({ x: 600, y: 400, zoom: 100 }, fit, W, H, 1000, 600).zoom, fit * 4)
  assert.equal(clampCamera({ x: 600, y: 400, zoom: 0.01 }, fit, W, H, 1000, 600).zoom, fit * 0.6)
  // 거리 밖으로 너무 나가지 않는다
  const far = clampCamera({ x: -5000, y: 9000, zoom: 2 }, fit, W, H, 1000, 600)
  assert.deepEqual([far.x, far.y], [250, 650])
  // 확대 기준점(화면 점)은 그 자리에 남는다
  const cam = { x: 600, y: 400, zoom: 2 }
  const next = zoomCameraAt(cam, 3, 800, 100, 1000, 600)
  const worldAt = (c: typeof cam, sx: number, sy: number) => [c.x + (sx - 500) / c.zoom, c.y + (sy - 300) / c.zoom]
  assert.deepEqual(worldAt(next, 800, 100), worldAt(cam, 800, 100))
})

test('외관 캔버스 배율 K: 화면 배율을 올림한 정수, 캔버스 한 변 한도 안', () => {
  assert.equal(sharpScale(3.71, 688, 435), 4)
  assert.equal(sharpScale(3, 688, 435), 3)
  assert.equal(sharpScale(3.0000001, 688, 435), 3)
  assert.equal(sharpScale(0.6, 688, 435), 1)
  // 많이 확대하면 한 변 4096을 넘지 않게 줄인다 (688 × 5 = 3440, × 6 = 4128)
  assert.equal(sharpScale(9.2, 688, 435), 5)
  assert.ok(688 * sharpScale(20, 688, 435) <= MAX_CANVAS_SIDE)
  assert.equal(sharpScale(2, 5000, 300), 1)
})
