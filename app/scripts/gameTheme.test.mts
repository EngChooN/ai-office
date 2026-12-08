// 도트 게임 테마(game-theme.css) 색 대비 단위 테스트 — npm test
// 글자/바탕 짝이 WCAG 4.5:1을 넘는지 밝게(원목)·어둡게(야근 밤) 모두 본다. 근거: docs/design-refresh/app-theme-game/decisions.md
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'

const css = fs.readFileSync(new URL('../src/renderer/theme/game/game-theme.css', import.meta.url), 'utf8')
const block = (sel: string) => new RegExp(`${sel} \\{([\\s\\S]*?)\\n\\}`).exec(css)![1]
const tokens = (b: string) => Object.fromEntries([...b.matchAll(/--([a-z0-9-]+): (#[0-9a-f]{6});/gi)].map((m) => [m[1], m[2]]))

const light = tokens(block(":root\\[data-skin='game'\\]"))
const dark = { ...light, ...tokens(block(":root\\[data-skin='game'\\]\\[data-mode='dark'\\]")) }

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const ratio = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

// [글자, 바탕]
const PAIRS: [string, string][] = [
  ['text', 'page'], ['text', 'surface'], ['text', 'surface-2'], ['text', 'sel'],
  ['text-2', 'page'], ['text-2', 'surface'], ['text-3', 'surface'],
  ['primary', 'page'], ['primary', 'surface'], ['primary-foreground', 'primary'], ['primary-foreground', 'primary-fill'],
  ['ok', 'ok-bg'], ['wait', 'wait-bg'], ['err', 'err-bg'], ['err', 'surface'],
]

for (const [name, t] of [['원목(밝게)', light], ['야근 밤(어둡게)', dark]] as const) {
  test(`${name}: 글자/바탕 대비 4.5:1 이상`, () => {
    for (const [fg, bg] of PAIRS) {
      assert.ok(t[fg] && t[bg], `${fg}/${bg} 값 없음`)
      const r = ratio(t[fg], t[bg])
      assert.ok(r >= 4.5, `${fg} ${t[fg]} / ${bg} ${t[bg]} = ${r.toFixed(2)}`)
    }
  })
}

test('모서리 둥글림 없음·틀 그림은 흐림 없이', () => {
  for (const r of ['r-card', 'r-in', 'r-pill', 'r-menu', 'r-menu-item']) assert.match(css, new RegExp(`--${r}: 0px;`))
  for (const m of css.matchAll(/border-image: [^;]+;/g)) assert.match(css.slice(m.index!, m.index! + 200), /image-rendering: pixelated/)
})

test('틀 그림·글꼴 파일이 있다', () => {
  for (const m of css.matchAll(/url\('\.\/([^']+)'\)/g)) assert.ok(fs.existsSync(new URL(`../src/renderer/theme/game/${m[1]}`, import.meta.url)), m[1])
  assert.ok(fs.existsSync(new URL('../src/renderer/theme/game/fonts/OFL.md', import.meta.url)), '글꼴 라이선스(SIL OFL)')
})
