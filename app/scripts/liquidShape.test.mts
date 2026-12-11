// 리퀴드 유리 모양 '약' (lib/liquidShape) — 테두리 빛 그림의 오리기 틀이 모양과 같은 자리에 있는지 (12-11 대표 제보: 오른쪽·아래에만 굵은 테두리)
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { SHAPE_PAD, rimImage, shapePath } from '../src/renderer/lib/liquidShape.ts'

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
