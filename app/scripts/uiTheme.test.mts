// 바깥 UI 화면 모드: 기본값·저장값 정리·모드 해석·첫 페인트 스크립트 단위 테스트 — npm test
// 색 테마(라벤더·레트로 등 15종)는 2026-12-04에 없앴다. 다크 색은 DARK_COLORS_READY가 true가 될 때까지 칠하지 않는다
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { DARK_COLORS_READY, DEFAULT_UI_MODE, DEFAULT_UI_SKIN, effectiveMode, resolveMode, sanitizeUi, UI_MODES, UI_SKINS, UI_THEME_CACHE_KEY, WINDOW_BG, type UiMode, type UiSkin } from '../src/shared/uiTheme.ts'
import { DEFAULT_SETTINGS, withSettingsDefaults, type Settings } from '../src/shared/types.ts'

const read = (f: string) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')

test('기본값: 기기 설정 따르기, 색 테마 칸은 없다', () => {
  assert.equal(DEFAULT_SETTINGS.uiMode, 'system')
  assert.equal('uiTheme' in DEFAULT_SETTINGS, false)
  assert.equal(DEFAULT_SETTINGS.uiSkin, DEFAULT_UI_SKIN)
})

test('화면 테마(uiSkin): 기존·도트 게임 중 하나, 모르는 값·없는 값은 기본값', () => {
  assert.deepEqual(UI_SKINS, ['classic', 'game'])
  assert.equal(withSettingsDefaults({}).uiSkin, DEFAULT_UI_SKIN)
  assert.equal(withSettingsDefaults({ uiSkin: 'game' }).uiSkin, 'game')
  assert.equal(withSettingsDefaults({ uiSkin: 'neon' as UiSkin }).uiSkin, DEFAULT_UI_SKIN)
})

test('옛 설정(칸 없음)은 기본값으로, 모르는 모드도 기본값으로', () => {
  const old = withSettingsDefaults({ theme: 'mint' })
  assert.equal(old.uiMode, DEFAULT_UI_MODE)
  assert.equal(old.theme, 'mint')
  const bad = withSettingsDefaults({ uiMode: 'neon' as UiMode })
  assert.equal(bad.uiMode, 'system')
  assert.deepEqual(sanitizeUi({ uiMode: 'dark' }), { uiMode: 'dark', uiSkin: DEFAULT_UI_SKIN })
  assert.deepEqual(sanitizeUi(null), { uiMode: 'system', uiSkin: DEFAULT_UI_SKIN })
})

test('옛 색 테마 값(retro·christmas·lavender 등)이 남은 설정도 오류 없이 읽고, 그 값은 버린다', () => {
  for (const uiTheme of ['retro', 'christmas', 'lavender', 'holly', 'gold']) {
    const saved = { uiMode: 'dark', uiTheme, theme: 'night', dayNight: 'night' } as unknown as Partial<Settings>
    const s = withSettingsDefaults(saved)
    assert.equal('uiTheme' in s, false, uiTheme)
    // 저장된 모드는 그대로, 사무실 지도 테마도 그대로
    assert.equal(s.uiMode, 'dark')
    assert.equal(s.theme, 'night')
    assert.equal(s.dayNight, 'night')
    // 실제로 칠하는 모드: 다크 색이 없으면 라이트
    assert.equal(resolveMode(s.uiMode, true), DARK_COLORS_READY ? 'dark' : 'light')
  }
  assert.deepEqual(sanitizeUi({ uiMode: 'light', uiTheme: 'retro' } as { uiMode: unknown }), { uiMode: 'light', uiSkin: DEFAULT_UI_SKIN })
})

test('resolveMode·effectiveMode: 다크 색 스위치를 따른다', () => {
  for (const d of [true, false]) assert.equal(resolveMode('light', d), 'light')
  if (DARK_COLORS_READY) {
    assert.equal(resolveMode('system', true), 'dark')
    assert.equal(resolveMode('system', false), 'light')
    for (const d of [true, false]) assert.equal(resolveMode('dark', d), 'dark')
    for (const m of UI_MODES) assert.equal(effectiveMode(m), m)
  } else {
    // 다크 색이 아직 없다 — 무엇을 골라도 라이트 (저장값은 바꾸지 않는다)
    for (const m of UI_MODES) for (const d of [true, false]) assert.equal(resolveMode(m, d), 'light', `${m}/${d}`)
    for (const m of UI_MODES) assert.equal(effectiveMode(m), 'light')
  }
})

for (const file of ['index.html', 'remote.html']) {
  test(`${file} 첫 페인트 스크립트가 resolveMode·sanitizeUi와 같은 답을 내고 data-theme를 쓰지 않는다`, () => {
    const src = /<script id="ui-theme-boot">([\s\S]*?)<\/script>/.exec(read(file))?.[1]
    assert.ok(src)
    assert.ok(src.includes(UI_THEME_CACHE_KEY))
    assert.doesNotMatch(src, /dataset\.theme|lavender|retro|christmas/)
    // 스크립트 안 스위치가 DARK_COLORS_READY와 같아야 한다
    assert.match(src, new RegExp(`var DARK_READY = ${DARK_COLORS_READY}\\b`))
    const run = (cached: string | null, prefersDark: boolean) => {
      const dataset: Record<string, string> = {}
      const style: Record<string, string> = {}
      const env = {
        localStorage: { getItem: () => cached },
        window: { matchMedia: () => ({ matches: prefersDark }) },
        document: { documentElement: { dataset, style } },
      }
      new Function('localStorage', 'window', 'document', src)(env.localStorage, env.window, env.document)
      return { dataset, style }
    }
    for (const mode of [...UI_MODES, 'weird']) {
      // 옛 캐시엔 theme이 들어 있다 — 무시해야 한다. skin은 'game'일 때만 data-skin
      for (const theme of [undefined, 'retro', 'christmas', 'lavender']) {
        for (const skin of [undefined, 'classic', 'game', 'weird']) {
          for (const dark of [true, false]) {
            const got = run(JSON.stringify({ mode, theme, skin }), dark)
            const ui = sanitizeUi({ uiMode: mode, uiSkin: skin })
            const want = resolveMode(ui.uiMode, dark)
            assert.deepEqual(got.dataset, { mode: want, ...(ui.uiSkin === 'game' ? { skin: 'game' } : {}) }, `${mode}/${theme}/${skin}/${dark}`)
            assert.equal(got.style.colorScheme, want)
          }
        }
      }
    }
    assert.deepEqual(run(null, true).dataset, { mode: resolveMode('system', true) })
    assert.deepEqual(run('{broken', false).dataset, { mode: 'light' })
  })
}

test('창 바탕: 칠하는 테마의 바탕·글자와 같다 (게임 테마는 바깥 테두리 --gt-edge·윗줄 글자 --gt-hud-ink)', () => {
  assert.equal(WINDOW_BG.classic.light.background, '#F2F2F7')
  assert.equal(WINDOW_BG.classic.dark.background, '#111216')
  const css = read('src/renderer/theme/game/game-theme.css')
  const block = (sel: string) => new RegExp(`${sel} \\{([\\s\\S]*?)\\n\\}`).exec(css)![1]
  const tok = (b: string, n: string) => new RegExp(`--${n}: (#[0-9a-f]{6});`, 'i').exec(b)![1].toUpperCase()
  const light = block(":root\\[data-skin='game'\\]")
  const dark = block(":root\\[data-skin='game'\\]\\[data-mode='dark'\\]")
  assert.deepEqual(WINDOW_BG.game.light, { background: tok(light, 'gt-edge'), symbol: tok(light, 'gt-hud-ink') })
  assert.deepEqual(WINDOW_BG.game.dark, { background: tok(dark, 'gt-edge'), symbol: tok(dark, 'gt-hud-ink') })
})

test('main: 창 바탕·nativeTheme가 다크 색 스위치를 거친다', () => {
  const main = read('src/main/index.ts')
  assert.match(main, /nativeTheme\.themeSource = source/)
  assert.match(main, /effectiveMode\(mode\)/)
  assert.doesNotMatch(main, /settings\.uiTheme|UiThemeId/)
})

test('윈도우 창 버튼: 제목 표시줄 겹침 높이는 44px', () => {
  const main = read('src/main/index.ts')
  assert.equal([...main.matchAll(/height: 44\b/g)].length, 2)
})
