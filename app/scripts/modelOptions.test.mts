// 페이블 모델: 화면 모델 목록(고용 창·직원 패널)의 순서·누락 방지와 실제 호출 이름 — npm test
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { CLAUDE_MODEL_ROWS, codexDefaultLabel, codexDefaultWarning, codexRows, isNewModel, modelLine, usageDotsText, USAGE_DOTS } from '../src/renderer/features/modelOptions.ts'
import { codexDots } from '../src/main/ai/codexPricing.ts'
import { describeStep } from '../src/main/secretaryDescribe.ts'
import { CLAUDE_MODEL_CHOICES } from '../src/shared/slashCommands.ts'

const src = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('화면 목록 순서: 기본 → Fable → Opus → Sonnet → Haiku, 앱이 아는 Claude 모델이 하나도 빠지지 않는다', () => {
  assert.deepEqual(
    CLAUDE_MODEL_ROWS.map((r) => r.value),
    ['default', 'fable', 'opus', 'sonnet', 'haiku'],
  )
  assert.deepEqual([...CLAUDE_MODEL_ROWS.map((r) => r.value)].sort(), [...CLAUDE_MODEL_CHOICES].sort())
})

test('사용량 점: 기본은 점 없음, 나머지는 1~5칸이고 위에서 아래로 줄어든다, NEW는 Fable만', () => {
  const dots = CLAUDE_MODEL_ROWS.map((r) => r.dots)
  assert.equal(dots[0], 0)
  for (let i = 2; i < dots.length; i++) assert.ok(dots[i] <= dots[i - 1], `${i}`)
  for (const d of dots.slice(1)) assert.ok(d >= 1 && d <= USAGE_DOTS)
  assert.deepEqual(CLAUDE_MODEL_ROWS.filter((r) => r.newUntil).map((r) => r.value), ['fable'])
  assert.equal(usageDotsText(3), '●●●○○')
  assert.equal(usageDotsText(0), '')
})

const codexOf = (models: string[], defaultModel = models[0]) => ({ models, defaultModel, modelDots: Object.fromEntries(models.flatMap((m) => (codexDots(m) ? [[m, codexDots(m)!]] : []))) })
const NEW9 = codexOf(['gpt-6.3-astra', 'gpt-6.2-astra', 'gpt-6.2-sol', 'gpt-6.1-terra', 'gpt-6.1-sol', 'gpt-6-astra', 'gpt-6-sol', 'gpt-6-luna', 'gpt-5.6-luna'])
const OLD6 = codexOf(['gpt-6.1-terra', 'gpt-6.1-sol', 'gpt-6-astra', 'gpt-6-sol', 'gpt-6-luna', 'gpt-5.6-luna'])

test('GPT 목록 9종: 기획서 §3.3 표의 이름·별칭·점·순서 그대로', () => {
  const { current, previous, missing } = codexRows(NEW9)
  assert.deepEqual(current.map((r) => modelLine(r)), ['GPT-6.3 Astra · 최고 정교함  ●●●●●', 'GPT-6.2 Sol · 균형  ●●●○○', 'GPT-6.1 Terra · 알뜰함  ●●○○○', 'GPT-6 Luna · 빠름  ●○○○○'])
  assert.deepEqual(previous.map((r) => modelLine(r)), ['GPT-6.2 Astra · 이전 세대  ●●●●●', 'GPT-6 Astra · 이전 세대  ●●●●●', 'GPT-6.1 Sol · 이전 세대  ●●●○○', 'GPT-6 Sol · 이전 세대  ●●●○○', 'GPT-5.6 Luna · 이전 세대  ●○○○○'])
  assert.equal(missing, null)
  assert.deepEqual([...current, ...previous].filter((r) => r.newUntil).map((r) => r.value), ['gpt-6.3-astra'])
})

test('GPT 기본: 지금 모델 이름과 주의 문구 — 비싼 기본일 때만, 가벼운 쪽은 Sol → 점이 적은 것 → 짧은 문구', () => {
  assert.equal(codexDefaultLabel(NEW9), '기본 (GPT-6.3 Astra)')
  assert.match(codexDefaultWarning(NEW9)!, /GPT-6\.3 Astra.*GPT-6\.2 Sol/)
  assert.equal(codexDefaultLabel(OLD6), '기본 (GPT-6.1 Terra)')
  assert.equal(codexDefaultWarning(OLD6), null)
  assert.match(codexDefaultWarning(codexOf(['gpt-6.3-astra', 'gpt-6.1-terra', 'gpt-6-luna']))!, /GPT-6 Luna/)
  assert.doesNotMatch(codexDefaultWarning(codexOf(['gpt-6.3-astra']))!, /가벼운/)
})

test('GPT 목록을 못 받았거나 옛·모르는 모델이어도 깨지지 않고, 저장된 값이 남는다', () => {
  for (const none of [null, undefined, codexOf([], '')]) {
    assert.equal(codexDefaultLabel(none), '기본')
    assert.equal(codexDefaultWarning(none), null)
    const r = codexRows(none, 'gpt-6.2-sol')
    assert.deepEqual([r.current, r.previous, r.missing?.value, r.missing?.name], [[], [], 'gpt-6.2-sol', 'GPT-6.2 Sol'])
  }
  // 예전 PC에 붙은 휴대폰: 점 정보가 없다
  assert.deepEqual(codexRows({ models: ['gpt-6-sol'], defaultModel: 'gpt-6-sol' }).current.map((r) => modelLine(r)), ['GPT-6 Sol · 균형'])
  const odd = codexRows(codexOf(['o9-preview', 'gpt-6.2-mini', 'gpt-6-sol'], 'gpt-6-sol'), 'gpt-5-old')
  assert.deepEqual(odd.current.map((r) => modelLine(r)).sort(), ['GPT-6 Sol · 균형  ●●●○○', 'GPT-6.2 Mini · 빠름', 'o9-preview'])
  assert.equal(odd.missing?.name, 'GPT-5 Old')
})

test('NEW 기한: 그날까지 보이고 다음 날부터 사라진다', () => {
  assert.equal(isNewModel('2027-01-31', new Date(2027, 0, 31, 23, 59)), true)
  assert.equal(isNewModel('2027-01-31', new Date(2027, 1, 1)), false)
  assert.equal(isNewModel(undefined), false)
})

test('비서 확인 카드 내용: 모델은 코드 이름 대신 화면 이름', () => {
  const text = (model: string) => describeStep('updateStaff', ['s1', { model }], () => '김프론트')
  assert.match(text('opus'), /Opus 5\.6/)
  assert.match(text('gpt-6.2-sol'), /GPT-6\.2 Sol/)
  assert.doesNotMatch(text('default'), /default/)
})

test('실제 호출 이름은 버전까지 고정(fable 5-2·opus 5-6·sonnet 5-6), 저장 규칙 목록(엔진·팩·불러오기)에 fable', () => {
  assert.match(src('src/main/ai/claude.ts'), /fable: 'claude-fable-5-2'/)
  assert.match(src('src/main/ai/claude.ts'), /opus: 'claude-opus-5-6'/)
  assert.match(src('src/main/ai/claude.ts'), /sonnet: 'claude-sonnet-5-6'/)
  assert.match(src('src/shared/engineModel.ts'), /CLAUDE_MODELS = new Set\(\['default', 'fable',/)
  assert.match(src('src/shared/staffPack.ts'), /'fable'/)
  assert.match(src('src/main/agents.ts'), /'fable'/)
})

test('고용 창·직원 패널은 같은 목록(modelOptions)을 쓴다 — 목록이 두 벌로 갈라지지 않게', () => {
  assert.match(src('src/renderer/features/ModelCards.tsx'), /from '\.\/modelOptions'/)
  assert.match(src('src/renderer/features/HireDialog.tsx'), /<ModelCards /)
  for (const f of ['staffPanel/InfoCards', 'staffPanel/ExternalActions', 'QuickChat', 'secretary/ConfirmCard']) {
    assert.match(src(`src/renderer/features/${f}.tsx`), /CLAUDE_MODEL_ROWS\.map/, f)
    assert.doesNotMatch(src(`src/renderer/features/${f}.tsx`), />(Fable|Opus|Sonnet|Haiku)\b/, f)
  }
  assert.doesNotMatch(src('src/renderer/features/staffPanel/InfoCards.tsx'), /\['default', 'opus'/)
})
