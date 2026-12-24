// 리퀴드 유리 모양 '약' (lib/liquidShape) — 테두리 빛 그림의 오리기 틀이 모양과 같은 자리에 있는지 (12-11 대표 제보: 오른쪽·아래에만 굵은 테두리)
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { SHAPE_PAD, cornerStyle, rimImage, shapePath } from '../src/renderer/lib/liquidShape.ts'

const svgOf = (w: number, h: number) => {
  const d = shapePath(w, h, 'pill', h / 2)
  const url = rimImage(d, w, h, { r1: '#fff', r2: '#ccc', r3: '#999', hair: '#000', sh: '#000' })
  return decodeURIComponent(url.slice('url("data:image/svg+xml,'.length, -2))
}

test('오리기 틀(clipPath)엔 translate가 없다 — 쓰는 path의 translate가 틀에도 먹어서, 틀에 또 주면 18px 밀린다', () => {
  const svg = svgOf(876, 50)
  const clip = /<clipPath id="c">(.*?)<\/clipPath>/.exec(svg)?.[1] ?? ''
  assert.ok(clip.includes('<path d="M'), clip)
  assert.ok(!clip.includes('translate'), clip)
})

test('테두리 빛 path는 그림자 여백만큼 옮겨 그리고 그 틀로 오린다', () => {
  const svg = svgOf(200, 40)
  assert.match(svg, new RegExp(`<path d="M[^"]+" transform="translate\\(${SHAPE_PAD} ${SHAPE_PAD}\\)" fill="none" stroke="url\\(#g\\)" stroke-width="2" clip-path="url\\(#c\\)"/>`))
})

// 95절: 나머지 유리 부품은 같은 '약' 곡률을 모서리 모양(border-radius + corner-shape)으로 — 오리는 모양(shapePath)과 모서리가 같아야 한다
test('알약은 모서리 가로 1.25배·세로 반, 곡선 superellipse(log2 2.3) — shapePath 알약 모서리와 같은 값', () => {
  const s = cornerStyle(200, 40, [9999, 9999, 9999, 9999])
  assert.equal(s.radius, '25px 25px 25px 25px / 20px 20px 20px 20px')
  assert.equal(s.shape, `superellipse(${Math.log2(2.3).toFixed(3)})`)
})

test('동그라미는 50%, 판은 둥글기 1.2배·지수 3, 각진 모서리(0)는 각진 채로', () => {
  assert.equal(cornerStyle(40, 40, [20, 20, 20, 20]).radius, '50%')
  const sheet = cornerStyle(390, 500, [24, 24, 0, 0])
  assert.equal(sheet.radius, '28.8px 28.8px 0px 0px / 28.8px 28.8px 0px 0px')
  assert.equal(sheet.shape, `superellipse(${Math.log2(3).toFixed(3)})`)
})

test('짧은 알약은 모서리 가로가 폭의 반을 넘지 않는다', () => {
  assert.equal(cornerStyle(44, 40, [20, 20, 20, 20]).radius, '22px 22px 22px 22px / 20px 20px 20px 20px')
})
