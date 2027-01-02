// 창 크기를 끄는 중에 배치가 바로 바뀌는지: 폭이 선을 넘을 때만 다시 그린다 (features/officeFloat)
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const src = (p: string) => readFileSync(new URL(`../src/renderer/${p}`, import.meta.url), 'utf8')
const float = src('features/officeFloat.tsx')
const fn = float.match(/export const bandOf = \(w: number, breaks: readonly number\[\]\) => (.+)/)![1]
const bandOf = new Function('w', 'breaks', `return ${fn}`) as (w: number, b: number[]) => number
assert.equal(bandOf(599, [600]), 0)
assert.equal(bandOf(600, [600]), 1)
assert.equal(bandOf(440, [441, 606]), 0)
assert.equal(bandOf(606, [441, 606]), 2)
// 선을 넘지 않은 걸음은 그리지 않고, 손을 떼면 끄는 중의 폭을 지운다
assert.match(float, /if \(bandOf\(r\.w, breaks\) === band\) return/)
assert.match(float, /\(isCancelled\) => \{\n\s+setDragW\(null\)/)
assert.match(src('map/office3d/Office3dWindow.tsx'), /breaks: BREAKS/)
assert.match(src('features/browserPane/BrowserPane.tsx'), /breaks: BREAKS/)
// 브라우저 페이지도 끄는 동안 따라온다 (미루기만 하지 않는다)
assert.match(src('features/browserPane/PageView.tsx'), /timer \?\?= setTimeout/)
console.log('windowBreaks ok')
