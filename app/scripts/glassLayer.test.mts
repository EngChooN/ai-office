// 유리 층 검사 (86절, docs/design-refresh/glass-audit-1210 code-inventory §7) — 새 부품·새 화면이 유리를 빠뜨리지 않게 소스·CSS만 읽는 정적 검사. pnpm test
// 실제로 그려진 모습(흐림·겹침·밝기)은 못 본다 — 화면 확인(오큐에이)이 짝이다
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'

const SRC = path.join(import.meta.dirname, '../src/renderer')
const read = (rel: string) => fs.readFileSync(path.join(SRC, rel), 'utf8')
const CSS = read('index.css')

const tsxFiles: string[] = []
const walk = (d: string) => {
  for (const f of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, f.name)
    if (f.isDirectory()) walk(p)
    else if (p.endsWith('.tsx')) tsxFiles.push(p)
  }
}
walk(SRC)
const rel = (p: string) => path.relative(SRC, p).split(path.sep).join('/')

/** 맨 바깥(@media·@supports·@layer 밖) 규칙 블록만: [선택자, 내용] */
function topBlocks(css: string): [string, string][] {
  const out: [string, string][] = []
  const s = css.replace(/\/\*[\s\S]*?\*\//g, '')
  let depth = 0
  let start = 0
  let sel = ''
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '{') {
      if (depth === 0) {
        sel = s.slice(start, i).trim()
        start = i + 1
      }
      depth++
    } else if (s[i] === '}') {
      depth--
      if (depth === 0) {
        out.push([sel, s.slice(start, i)])
        start = i + 1
      }
    } else if (s[i] === ';' && depth === 0) start = i + 1
  }
  return out
}

/** @media·@supports 블록 안 내용 (머리 줄이 pattern에 맞는 것) */
function atBlocks(css: string, head: RegExp): string[] {
  const s = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const out: string[] = []
  for (const m of s.matchAll(/@(media|supports)[^{]*\{/g)) {
    if (!head.test(m[0])) continue
    let depth = 1
    let i = m.index! + m[0].length
    const from = i
    for (; i < s.length && depth > 0; i++) {
      if (s[i] === '{') depth++
      else if (s[i] === '}') depth--
    }
    out.push(s.slice(from, i - 1))
  }
  return out
}

const decls = (body: string) => {
  const m = new Map<string, string>()
  for (const d of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) m.set(d[1], d[2].trim())
  return m
}

/** 밝음·어둠 토큰 — 맨 바깥 :root / 어두운 화면 블록을 차례로 덮어 쓴 값 */
function tokens(mode: 'light' | 'dark'): Map<string, string> {
  const light = new Set([':root', ":root:not([data-skin='game'])"])
  const dark = new Set(["[data-mode='dark']", ":root:not([data-skin='game'])[data-mode='dark']"])
  const out = new Map<string, string>()
  for (const [sel, body] of topBlocks(CSS)) {
    if (light.has(sel) || (mode === 'dark' && dark.has(sel))) for (const [k, v] of decls(body)) out.set(k, v)
  }
  return out
}

type RGBA = [number, number, number, number]
function resolve(t: Map<string, string>, v: string, depth = 0): string {
  assert.ok(depth < 10, `변수 순환: ${v}`)
  return v.replace(/var\((--[\w-]+)\)/g, (_, k) => {
    assert.ok(t.has(k), `토큰 ${k}이(가) 없습니다`)
    return resolve(t, t.get(k)!, depth + 1)
  })
}
function colors(v: string): RGBA[] {
  const out: RGBA[] = []
  for (const m of v.matchAll(/rgba?\(([^)]+)\)|#([0-9a-fA-F]{6})\b/g)) {
    if (m[2]) out.push([parseInt(m[2].slice(0, 2), 16), parseInt(m[2].slice(2, 4), 16), parseInt(m[2].slice(4, 6), 16), 1])
    else {
      const [r, g, b, a = '1'] = m[1].split(',').map((x) => x.trim())
      out.push([+r, +g, +b, +a])
    }
  }
  return out
}
const color = (t: Map<string, string>, name: string) => {
  const c = colors(resolve(t, `var(${name})`))
  assert.equal(c.length, 1, `${name}은(는) 색 하나여야 합니다`)
  return c[0]
}
const over = (top: RGBA, bottom: [number, number, number]): [number, number, number] => [0, 1, 2].map((i) => top[i] * top[3] + bottom[i] * (1 - top[3])) as [number, number, number]
const lum = (c: [number, number, number]) => {
  const ch = c.map((x) => {
    const v = x / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2]
}
const ratio = (a: [number, number, number], b: [number, number, number]) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}
const WHITE: [number, number, number] = [255, 255, 255]
const BLACK: [number, number, number] = [0, 0, 0]

test('T1 부품 4종이 층을 읽고 data-layer를 단다', () => {
  for (const f of ['components/ui/button.tsx', 'components/ui/input.tsx', 'components/ui/segmented.tsx', 'components/ui/chip.tsx']) {
    const s = read(f)
    assert.match(s, /useLayer\(/, `${f}가 층을 읽지 않습니다(useLayer)`)
    assert.match(s, /data-layer=\{/, `${f}가 data-layer를 달지 않습니다`)
  }
})

test('T2 버튼 변형마다 plate 재질이 정해져 있다', () => {
  const s = read('components/ui/button.tsx')
  const block = s.match(/variant:\s*\{([\s\S]*?)\n\s{6}\},/)
  assert.ok(block, 'button.tsx variants를 찾지 못했습니다')
  const keys = [...block[1].matchAll(/^\s{8}(\w+):/gm)].map((m) => m[1]).sort()
  // 새 변형이 생기면 plate 재질(질감·주 버튼 파란 유리·제외)을 정하고 이 목록을 고친다
  assert.deepEqual(keys, ['default', 'destructive', 'ghost', 'outline', 'secondary'], `버튼 변형이 바뀌었습니다(${keys.join(', ')}) — index.css ⑦ plate 재질을 정하고 이 검사를 고치세요`)
  assert.ok(CSS.includes(`[data-slot='button'][data-layer='plate']:not([data-variant='default'], [data-variant='destructive'])`), '보조·테두리·투명 버튼의 plate 질감 규칙이 없습니다')
  assert.ok(CSS.includes(`:is([data-slot='button'][data-layer='plate'][data-variant='default'], :root:not([data-solid]) [data-page-scroll] [data-slot='button']:not([data-layer])[data-variant='default']`), '주 버튼의 plate·페이지 안(파란 유리 질감) 규칙이 없습니다')
})

test('T3 화면에 붙어 떠 있는 요소가 평면이면 허용 목록에 사유가 있다', () => {
  const allow = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'glass-allowlist.json'), 'utf8')) as { entries: { file: string; match: string; reason: string }[] }
  for (const e of allow.entries) {
    assert.ok(e.match && e.match.trim().length > 0, `${e.file}: 허용 항목에 match(요소를 가리키는 className 조각)가 없습니다`)
    assert.ok(e.reason && e.reason.trim().length > 5, `${e.file} '${e.match}': 허용 사유가 없습니다`)
  }
  const hits: { file: string; line: number; c: string }[] = []
  for (const f of tsxFiles) {
    const s = fs.readFileSync(f, 'utf8')
    for (const m of s.matchAll(/className=(?:"([^"]*)"|\{cn\(([\s\S]*?)\)\}|\{'([^']*)'\}|\{`([^`]*)`\})/g)) {
      const c = m[1] ?? m[2] ?? m[3] ?? m[4] ?? ''
      const isPinned = /(^|[\s:'"])(fixed|sticky)(\s|'|"|$)/.test(c) && /(^|[\s:'"-])(top-|bottom-|inset-x-)/.test(c)
      // float-bar: 직원 창 결재 막대 줄 — 흐림 띠 대신 대화와 같은 위 흐림을 그린다 (99절)
      // <FloatLayer className=…>: 감싸는 판 없이 안 버튼마다 떠 있는 유리(float)가 된다 — 평면 아님 (12-15 대표, 9e7ee5c5)
      const isFloatLayer = /<FloatLayer\s+$/.test(s.slice(Math.max(0, m.index - 20), m.index))
      if (isPinned && !isFloatLayer && !/glass|lg-|head-blur|float-bar|island|mo-dialog/.test(c)) hits.push({ file: rel(f), line: s.slice(0, m.index).split('\n').length, c })
    }
  }
  // 요소 단위로 짝짓는다 — 파일별 개수만 보면 하나 고치고 다른 평면을 넣어도 못 잡는다
  const used = new Map(allow.entries.map((e) => [e, [] as typeof hits]))
  for (const h of hits) {
    const ok = allow.entries.filter((e) => e.file === h.file && h.c.includes(e.match))
    assert.ok(ok.length > 0, `${h.file}:${h.line} 떠 있는 줄이 평면입니다. FloatLayer·유리로 감싸거나 scripts/glass-allowlist.json에 이 요소를 가리키는 match와 사유를 적으세요`)
    assert.equal(ok.length, 1, `${h.file}:${h.line} 허용 항목 ${ok.length}개에 함께 맞습니다(${ok.map((e) => `'${e.match}'`).join(', ')}) — match를 이 요소에만 맞게 고치세요`)
    used.get(ok[0])!.push(h)
  }
  for (const [e, hs] of used) {
    // 고쳐서 사라졌으면 항목도 지운다(남아 있으면 같은 자리에 평면이 다시 생겨도 못 잡는다)
    assert.ok(hs.length > 0, `${e.file} '${e.match}': 맞는 요소가 없습니다 — 고쳐졌으면 glass-allowlist.json에서 이 항목을 지우세요`)
    assert.equal(hs.length, 1, `${e.file} '${e.match}': 평면 요소 ${hs.length}곳(${hs.map((h) => h.line).join('·')}행)에 맞습니다 — match가 모호하니 한 요소에만 맞게 고치세요`)
  }
})

test('T4 확인 크기 창은 모두 세로 알약(isVertical), 창 틀은 유리 판·버튼 줄 표시를 유지한다', () => {
  for (const f of tsxFiles) {
    const lines = fs.readFileSync(f, 'utf8').split('\n')
    lines.forEach((l, i) => {
      if (!/size="confirm"/.test(l)) return
      const near = lines.slice(Math.max(0, i - 6), i + 7).join('\n')
      // 켜진 속성만 센다 — 값 없는 isVertical 또는 isVertical={true}. ={false}·조건식은 세로 알약이 꺼질 수 있어 실패
      assert.match(near, /(^|\s)isVertical(=\{true\})?(?=\s|\/?>|$)/m, `${rel(f)}:${i + 1} 확인 크기 창이 세로 알약 규칙을 못 받습니다(isVertical이 없거나 켜져 있지 않음)`)
    })
  }
  const dialog = read('components/ui/dialog.tsx')
  assert.match(dialog, /'mo-dialog glass-panel /, 'DialogContent가 유리 판(glass-panel)이 아닙니다')
  assert.match(dialog, /data-dlg-actions/, 'DialogFooter가 버튼 줄 표시(data-dlg-actions)를 잃었습니다')
  assert.match(read('features/work/WorkDialog.tsx'), /data-dlg-actions/, 'WorkDialog 버튼 줄이 data-dlg-actions를 잃었습니다')
})

test('T5 층을 켜는 틀이 빠지지 않았다', () => {
  assert.match(read('components/ui/page.tsx'), /<FloatLayer className="page-actions/, 'Page 머리 버튼 줄이 FloatLayer 밖입니다')
  const dialog = read('components/ui/dialog.tsx')
  assert.match(dialog, /<LayerProvider value="content">\{children\}<\/LayerProvider>/, 'DialogContent가 바깥 층을 끊지 않습니다(본문은 content)')
  // 창 버튼 줄은 유리 질감 없이 단색(12-15 모달 통일) — DialogFooter·WorkDialog 줄은 plate를 켜지 않는다
  assert.doesNotMatch(dialog, /<LayerProvider value="plate">/, 'DialogFooter 버튼이 다시 plate(유리 질감)가 됐습니다')
  assert.doesNotMatch(read('features/work/WorkDialog.tsx'), /<LayerProvider value="plate">/, 'WorkDialog 버튼 줄이 다시 plate(유리 질감)가 됐습니다')
  assert.match(dialog, /'mo-dialog glass-panel dialog-surface /, 'DialogContent가 창 판 공용(dialog-surface)을 쓰지 않습니다')
  assert.match(read('components/pop-menu.tsx'), /<LayerProvider value="content">/, 'PopMenu 판이 바깥 층을 끊지 않습니다')
  assert.match(read('layout/PhoneShell.tsx'), /role="status" className="glass-menu /, '폰 안내 한 줄(F2)이 유리가 아닙니다')
  // 폰 아래 떠 있는 줄(glass-strong) 안 버튼은 plate
  assert.match(read('map/DecorDrawer.tsx'), /<LayerProvider value="plate">/, 'map/DecorDrawer.tsx의 떠 있는 줄 버튼이 plate가 아닙니다')
  // 감싸는 유리 틀을 뺀 아래 버튼 줄은 FloatLayer — 버튼마다 떠 있는 유리 (12-15 대표, 9e7ee5c5)
  for (const f of ['features/staffList/StaffProfile.tsx', 'features/today/parts.tsx', 'features/results/ResultDetail.tsx', 'features/QuickChatPage.tsx']) assert.match(read(f), /<FloatLayer className=/, `${f}의 아래 버튼 줄이 FloatLayer(버튼마다 떠 있는 유리)가 아닙니다`)
})

/** 선택자 목록을 괄호 밖 쉼표로만 나눈다 (:is(a, b) 안은 그대로) */
function splitTop(sel: string): string[] {
  const out: string[] = []
  let depth = 0
  let from = 0
  for (let i = 0; i < sel.length; i++) {
    if (sel[i] === '(') depth++
    else if (sel[i] === ')') depth--
    else if (sel[i] === ',' && depth === 0) {
      out.push(sel.slice(from, i))
      from = i + 1
    }
  }
  out.push(sel.slice(from))
  return out
}

test('T6 층 재질 규칙은 게임 테마 밖에서만', () => {
  const s = CSS.replace(/\/\*[\s\S]*?\*\//g, '')
  for (const m of s.matchAll(/[^{};]*(\[data-layer|\[data-layer-root|\.mat-plate|\[data-slot='chip'\])[^{};]*\{/g)) {
    const sel = m[0]
    for (const part of splitTop(sel.slice(0, -1))) {
      if (!/\[data-layer|\.mat-plate|\[data-slot='chip'\]/.test(part)) continue
      assert.match(part, /:not\(\[data-skin='game'\]\)/, `게임 테마 가드가 없습니다: ${part.trim()}`)
    }
  }
  assert.match(CSS, /:root:not\(\[data-skin='game'\]\) \{\s*\n?\s*--mat-plate-sheen/, '--mat-* 변수가 게임 테마 밖에 정의되지 않았습니다')
})

test('T7 투명도 줄이기·대비 높이기·흐림 미지원 3블록이 재질 변수를 다시 정한다', () => {
  // 투명도 줄이기는 설정 스위치로도 켜져 미디어 쿼리 대신 <html data-solid> 규칙(114절, lib/uiTheme paintSolid)
  const solid = /^:root\[data-solid\]:not\(\[data-skin='game'\]\).*\{.*$/m.exec(CSS)?.[0] ?? ''
  assert.match(solid, /--mat-plate-bg:/, 'data-solid 규칙에 --mat-plate-bg가 없습니다')
  assert.match(solid, /--mat-float-bg:/, 'data-solid 규칙에 --mat-float-bg가 없습니다')
  const cases: [string, RegExp][] = [
    ['prefers-contrast: more', /prefers-contrast:\s*more\)\s*\{$/],
    ['@supports not backdrop-filter', /@supports not \(\(backdrop-filter/],
  ]
  for (const [name, head] of cases) {
    const blocks = atBlocks(CSS, head).filter((b) => b.includes('--mat-'))
    assert.ok(blocks.length > 0, `${name} 블록에 --mat- 변수가 없습니다`)
    const body = blocks.join('\n')
    assert.match(body, /--mat-plate-bg:/, `${name} 블록에 --mat-plate-bg가 없습니다`)
    assert.match(body, /--mat-float-bg:/, `${name} 블록에 --mat-float-bg가 없습니다`)
  }
})

test('T8 plate 글자 대비 — 판 뒤가 흰색·검정인 최악 배경에서 4.5 이상', () => {
  for (const mode of ['light', 'dark'] as const) {
    const t = tokens(mode)
    const overlay = color(t, '--overlay-bg')
    const sheen = colors(resolve(t, 'var(--mat-plate-sheen)'))
    assert.ok(sheen.length >= 2, '빛 띠(--mat-plate-sheen) 색을 읽지 못했습니다')
    const fills = [color(t, '--mat-plate-fill'), color(t, '--mat-plate-fill-hover')]
    const text = color(t, '--mat-plate-text')
    // 창 판(작업 창·확인 창·폰 짧은 시트)은 덮개 위, 떠 있는 줄(glass-strong)은 바로 내용 위, 카드는 불투명
    const grounds: [string, (back: [number, number, number]) => [number, number, number]][] = [
      ...['--glass-bg-dialog-work', '--glass-bg-dialog', '--mat-sheet-bg'].map((p) => [p, (back: [number, number, number]) => over(color(t, p), over(overlay, back))] as [string, (b: [number, number, number]) => [number, number, number]]),
      ['--glass-bg-strong', (back) => over(color(t, '--glass-bg-strong'), back)],
      ['--surface', () => over(color(t, '--surface'), BLACK)],
      ['--surface-2', () => over(color(t, '--surface-2'), BLACK)],
    ]
    for (const [name, ground] of grounds) {
      for (const back of [WHITE, BLACK]) {
        for (const fill of fills) {
          for (const s of sheen) {
            const bg = over(s, over(fill, ground(back)))
            const r = ratio(bg, [text[0], text[1], text[2]])
            assert.ok(r >= 4.5, `${mode} plate 글자 대비 ${r.toFixed(2)} < 4.5 (${name}, 뒤 ${back === WHITE ? '흰색' : '검정'})`)
          }
        }
      }
    }
    // plate 위 주 버튼: 파란 유리 질감 위 흰 글자
    for (const p of ['--glass-primary-bg', '--glass-primary-bg-hover']) {
      for (const back of [WHITE, BLACK]) {
        const bg = over(color(t, p), over(color(t, '--glass-bg-dialog-work'), over(overlay, back)))
        const r = ratio(bg, WHITE)
        assert.ok(r >= 4.5, `${mode} plate 주 버튼 흰 글자 대비 ${r.toFixed(2)} < 4.5 (${p})`)
      }
    }
  }
})

test('T9 부품을 안 쓰고 직접 만든 <button>·<input>이 늘지 않는다', () => {
  let buttons = 0
  let inputs = 0
  for (const f of tsxFiles) {
    const s = fs.readFileSync(f, 'utf8')
    buttons += (s.match(/<button\b/g) ?? []).length
    inputs += (s.match(/<input\b/g) ?? []).length
  }
  // 12-10 기준선. 부품(Button·Input)으로 바꿔 줄었으면 이 숫자도 낮춘다
  // 315→326·39→41: 같은 날 새 기능 갈래(feature/v2-new-features)를 합치며 이 규칙 전에 만든 화면의 카드·스위치·펼치기 단추 11개, 체크 상자 2개가 들어옴
  // 326→324: 말풍선 올림 메뉴의 답장·복사 단추를 한 조각(talkKit BubbleMenuButton)으로 (12-18)
  // 324→325: 도움말 서랍 '더 알아보기'에 '이런 방법도 있어요' 줄 — 옆 줄들과 같은 서랍 줄 모양 (처음 안내 2.0, 12-19)
  assert.ok(buttons <= 325, `직접 쓴 <button>이 늘었습니다(325→${buttons}) — components/ui/button을 쓰세요`)
  assert.ok(inputs <= 41, `직접 쓴 <input>이 늘었습니다(41→${inputs}) — components/ui/input을 쓰세요`)
})

test('T10 게임 테마에서는 판 띠(.glass-band) 유리가 꺼진다 — 판 색 단색·흐림 없음', () => {
  const s = CSS.replace(/\/\*[\s\S]*?\*\//g, '')
  // 가장 안쪽 규칙 블록(@layer·@media 안 포함): [선택자, 내용]
  const rules = [...s.matchAll(/([^{};]+)\{([^{}]*)\}/g)].filter((m) => /\.glass-band\b/.test(m[1]))
  assert.ok(rules.length > 0, '.glass-band 규칙이 없습니다')
  let base = false
  for (const [, sel, body] of rules) {
    for (const part of splitTop(sel)) {
      if (!/\.glass-band\b/.test(part) || /:not\(\[data-skin='game'\]\)/.test(part)) continue
      assert.doesNotMatch(body, /backdrop-filter\s*:\s*(?!none\b)/, `게임 테마 가드 없이 흐림을 켭니다: ${part.trim()}`)
      const bg = body.match(/background\s*:\s*([^;]+)/)?.[1] ?? ''
      assert.doesNotMatch(bg, /color-mix|transparent|rgba|--panel-bg|--panel-band|--glass-bg/, `게임 테마 가드 없이 반투명 바탕을 씁니다: ${part.trim()}`)
      if (/^\.glass-band$/.test(part.trim()) && bg) base = true
    }
  }
  assert.ok(base, '게임 테마용 판 색 단색 기본 규칙(.glass-band)이 없습니다')
})

test('T11 창 판(.dialog-surface) 안 선택칸은 입력칸과 같은 평면 — 흐림·굴절·유리 가장자리 없음 (12-15 대표)', () => {
  const blocks = topBlocks(CSS)
  const flat = blocks.find(([sel]) => /\.dialog-surface \.glass-select:not\(:disabled, #lgx\)/.test(sel) && /:not\(\[data-skin='game'\]\)/.test(sel))
  assert.ok(flat, '창 안 선택칸 평면 규칙이 없습니다')
  const body = flat[1]
  assert.match(body, /background\s*:[^;]*var\(--select-chevron\)[^;]*var\(--fill\)/, '바탕이 꺾쇠 + var(--fill)이 아닙니다')
  assert.match(body, /(?<!-webkit-)backdrop-filter\s*:\s*none/, '흐림이 꺼지지 않았습니다')
  assert.match(body, /-webkit-backdrop-filter\s*:\s*none/, '흐림(-webkit-)이 꺼지지 않았습니다')
  assert.match(body, /box-shadow\s*:\s*none/, '유리 가장자리가 남아 있습니다')
  // 굴절(⑩) 선택칸 규칙은 창 안을 뺀다
  for (const [sel] of blocks) {
    if (!/data-refract='on'/.test(sel)) continue
    for (const part of splitTop(sel)) {
      if (/^\s*:root\[data-refract='on'\]:not\(\[data-skin='game'\]\) \.glass-select:(?!.*\.dialog-surface)/.test(part)) assert.fail(`굴절 선택칸 규칙이 창 안을 빼지 않습니다: ${part.trim()}`)
    }
  }
})

test('T12 창 판 안 세그먼트(막대·손잡이·떨어진 알약)는 유리 색 변수를 단색으로 덮는다 (12-15 대표 — 업무 카드 탭)', () => {
  const blocks = topBlocks(CSS)
  const vars = blocks.find(([sel]) => /^\s*:root:not\(\[data-skin='game'\]\) \.dialog-surface \[data-slot='segmented'\]\s*$/.test(sel))
  assert.ok(vars, '창 안 세그먼트 변수 덮어쓰기 규칙이 없습니다')
  const body = vars[1]
  assert.match(body, /--glass-bg\s*:\s*var\(--fill\)/, '떨어진 알약 바탕이 입력칸 회색이 아닙니다')
  assert.match(body, /--glass-edge\s*:\s*none/, '떨어진 알약 유리 가장자리가 남아 있습니다')
  assert.match(body, /--glass-sel-edge\s*:\s*none/, '고른 알약 유리 가장자리가 남아 있습니다')
  assert.match(body, /--lg-on\s*:\s*#fff/, '막대 손잡이가 흰 단색이 아닙니다')
  const thumb = blocks.find(([sel]) => /\.dialog-surface \[data-slot='segmented'\] > \.mo-thumb\.lg-on:not\(#lgx\)/.test(sel))
  assert.ok(thumb, '창 안 손잡이 규칙이 없습니다')
  assert.match(thumb[1], /(?<!-webkit-)backdrop-filter\s*:\s*none/, '손잡이 흐림이 꺼지지 않았습니다')
})

test('T12 브라우저 칸 판은 굴절 유리에서 뺀다 — 걸면 중계 그림이 바뀔 때마다 앱 화면 전체가 초당 30장으로 느려진다 (12-23 측정)', () => {
  assert.match(read('lib/liquidGlass.ts'), /^ {2}'\.glass:not\([^']*\[data-browser-pane\] \*\)',$/m)
  // 판 자체는 유리가 아닌 불투명 바탕이다 (12-30 대표: 둥근 판 없이 꽉 채움)
  const pane = read('features/browserPane/BrowserPane.tsx').split('data-browser-pane').at(-1)!.slice(0, 400)
  assert.match(pane, /className=\{cn\('bg-surface /)
  assert.doesNotMatch(pane, /glass/)
})

test('투명도를 줄이면 유리 버튼은 마우스를 올려도 비치지 않는다 (밝음·어둠)', () => {
  // 호버 규칙이 :where로 쓴 불투명 규칙보다 점수가 높아, 올리는 순간 비치는 흰색으로 돌아갔다 (2027-01-02)
  for (const head of ['', "[data-mode='dark'] "]) assert.ok(CSS.includes(`${head}.glass-field:is(button):hover:not(:disabled):where(:root[data-solid] *)`), `${head}유리 버튼의 불투명 호버 규칙이 없습니다`)
})
