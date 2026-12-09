// D5 매뉴얼 편집(한글 파일 이름 안내·예시로 채우기·되돌아가기 1~5) · D6 빠른 대화 시작 창 문구 — pnpm test
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { LANGS, setLang } from '../src/shared/i18n/index.ts'
import uxdManual from '../src/shared/i18n/dict/uxdManual.ts'
import { hasNonLatin, slugFromTitle, isValidManualName } from '../src/shared/manualName.ts'
import { exampleBody, exampleSteps } from '../src/shared/manualTemplates.ts'
import { MAX_LOOP_CHOICES, loopChoices, manualProblems } from '../src/shared/manualForm.ts'
import type { ManualInput } from '../src/shared/types.ts'

const src = (p: string) => readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8')

test('hasNonLatin: 한글·일본어·악센트가 섞이면 true, 영문·숫자·기호만이면 false', () => {
  for (const s of ['주간보고', 'weekly-보고', '週報', 'café']) assert.equal(hasNonLatin(s), true, s)
  for (const s of ['', 'weekly-report', 'Weekly Report 2', 'a_b.c']) assert.equal(hasNonLatin(s), false, s)
})

test('한글 이름은 막지 않고(autoName) 저장할 때 영문 자동 이름이 된다', () => {
  const base: ManualInput = { name: '주간 보고', autoName: true, title: '제목', description: '설명', kind: 'personal', scope: 'user', projectDir: null, body: '1. 하기', steps: [] }
  assert.deepEqual(manualProblems(base), [])
  // 직접 친 영문 이름이 규칙에 어긋나면 여전히 알려 준다
  assert.equal(manualProblems({ ...base, name: 'a', autoName: false })[0]?.field, 'name')
  // main이 쓰는 변환 결과는 규칙에 맞는 영문 이름
  assert.ok(isValidManualName(slugFromTitle('주간 보고', () => 0.5)))
  assert.equal(slugFromTitle('주간 weekly report'), 'weekly-report')
})

test('예시로 채우기: 4개 언어 모두 번호 줄 본문과 단계가 비어 있지 않다', () => {
  try {
    for (const lang of LANGS) {
      const body = exampleBody(lang)
      assert.ok(body.trim(), lang)
      assert.ok(body.split('\n').every((l) => /^\d+\.\s/.test(l)), `${lang}: 번호 줄만`)
      setLang(lang)
      const steps = exampleSteps()
      assert.ok(steps.length >= 2, lang)
      for (const s of steps) assert.ok(s.title.trim() && s.role.trim() && s.instruction.trim(), `${lang} ${s.id}`)
    }
  } finally {
    setLang('ko')
  }
})

test('되돌아가기 횟수 선택지는 1~5, 범위 밖 기존 값은 남긴다', () => {
  assert.deepEqual([...MAX_LOOP_CHOICES], [1, 2, 3, 4, 5])
  assert.deepEqual(loopChoices(2), [1, 2, 3, 4, 5])
  assert.deepEqual(loopChoices(7), [1, 2, 3, 4, 5, 7])
})

test('새 문구 키는 4개 언어가 다 있고, 화면 소스에서 쓰인다', () => {
  for (const [k, v] of Object.entries(uxdManual)) for (const lang of LANGS) assert.ok((v as Record<string, string>)[lang]?.trim(), `${k} ${lang}`)
  const editor = src('renderer/features/ManualEditor.tsx')
  for (const k of ['uxd.manual.moreTag', 'uxd.manual.nameKoreanNote', 'uxd.manual.example.fill', 'uxd.manual.example.note', 'uxd.manual.example.askTitle', 'uxd.manual.loops.n']) assert.ok(editor.includes(`'${k}'`), k)
  assert.ok(!editor.includes('type="number"'), '되돌아가기 숫자 칸은 고르기로 바뀜')
  const quick = src('renderer/features/QuickChat.tsx')
  for (const k of ['uxd.quick.folderDesc', 'quick.start.folder', 'quick.approval.label', 'quick.approval.acceptEditsHint', 'talk.quick.noFolder']) assert.ok(quick.includes(`'${k}'`), k)
})
