// 비개발자 UX D·C4 — 성능 등급 별칭·직무 추천, 업무 지침 예시 칩·기본 지침 자동 채움 — npm test
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { aliasOf, CLAUDE_MODEL_ROWS, codexAlias, recommendedModelFor } from '../src/renderer/features/modelOptions.ts'
import { addGuideLine, defaultGuideFor, GUIDE_CHIPS, guideAfterRoleChange } from '../src/shared/hireGuide.ts'
import { DICT } from '../src/shared/i18n/dict/index.ts'
import { ROLE_PRESETS } from '../src/shared/types.ts'

const src = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('별칭 표: Fable=최고 정교함, Opus=정교함, Sonnet=균형, Haiku=빠름, 기본 행은 별칭 없음', () => {
  assert.deepEqual(
    CLAUDE_MODEL_ROWS.map((r) => (r.value === 'default' ? null : aliasOf(r.value))),
    [null, '최고 정교함', '정교함', '균형', '빠름'],
  )
  assert.equal(aliasOf('default', true), null)
})

test('GPT 별칭: mini·nano는 빠름, 나머지는 정교함', () => {
  assert.equal(codexAlias('gpt-6-mini'), 'fast')
  assert.equal(codexAlias('gpt-6'), 'high')
  assert.equal(aliasOf('gpt-6-mini', true), '빠름')
})

test('직무별 추천: 프리셋은 표에 있는 등급만 가리키고, 자유 직무·직접 입력은 추천 없음', () => {
  const values = new Set(CLAUDE_MODEL_ROWS.map((r) => r.value))
  for (const r of ROLE_PRESETS) {
    const m = recommendedModelFor(r)
    if (r === '자유 직무') assert.equal(m, null)
    else assert.ok(m && m !== 'default' && values.has(m), r)
  }
  assert.equal(recommendedModelFor('번역 검수'), null)
  assert.equal(recommendedModelFor('디자이너'), 'sonnet')
})

test('별칭 사전: 4개 언어 모두 채워져 있다', () => {
  for (const k of ['model.alias.top', 'model.alias.high', 'model.alias.balanced', 'model.alias.fast', 'hireGuide.chip.polite', 'hireGuide.chip.ask', 'hireGuide.chip.table', 'autonomy.fullRun', 'autonomy.fullRunNote'] as const)
    for (const l of ['ko', 'en', 'ja', 'zh'] as const) assert.ok(DICT[k][l].trim(), `${k} ${l}`)
})

test('예시 칩 3개: 누르면 지침 끝에 한 줄 더하고, 이미 있으면 다시 더하지 않는다', () => {
  assert.equal(GUIDE_CHIPS.length, 3)
  assert.equal(addGuideLine('', '존댓말로 짧게 답하기'), '- 존댓말로 짧게 답하기')
  const once = addGuideLine('- 먼저 인사하기\n', '숫자는 표로 정리')
  assert.equal(once, '- 먼저 인사하기\n- 숫자는 표로 정리')
  assert.equal(addGuideLine(once, '숫자는 표로 정리'), once)
})

test('기본 지침: 프리셋 직무마다 있고 자유 직무는 비어 있다', () => {
  for (const r of ROLE_PRESETS) {
    if (r === '자유 직무') assert.equal(defaultGuideFor(r), '')
    else assert.ok(defaultGuideFor(r).startsWith('- '), r)
  }
  assert.equal(defaultGuideFor('번역 검수'), '')
})

test('직무를 바꾸면: 빈 칸·기본 그대로면 새 기본으로, 사람이 고친 글은 그대로', () => {
  assert.equal(guideAfterRoleChange('', '팀장', '디자이너'), defaultGuideFor('디자이너'))
  assert.equal(guideAfterRoleChange(defaultGuideFor('팀장'), '팀장', 'QA'), defaultGuideFor('QA'))
  assert.equal(guideAfterRoleChange('- 내가 쓴 규칙', '팀장', 'QA'), '- 내가 쓴 규칙')
  assert.equal(guideAfterRoleChange(defaultGuideFor('QA'), 'QA', ''), '')
})

test('화면 연결: 고용 창은 카드(Claude·GPT 같은 모양)·칩·기본 지침, 직원 정보는 승인 방식 한 줄, 승인 줄에 [앞으로 묻지 않기]', () => {
  const hire = src('src/renderer/features/HireDialog.tsx')
  assert.match(hire, /<CodexModelCards/)
  assert.match(hire, /guideAfterRoleChange/)
  assert.doesNotMatch(hire, /· \{tpl\.source\}/)
  assert.match(src('src/renderer/features/staffPanel/InfoCards.tsx'), /t\('hire\.approval'\)/)
  assert.match(src('src/renderer/features/today/PendingDetail.tsx'), /\{ruleBtn\}/)
  assert.match(src('src/renderer/features/Autonomy.tsx'), /autonomy\.full/)
})
