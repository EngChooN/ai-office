// 큰 일 마무리: 큰 코드를 쓰고 도우미 확인 없이 끝내려 하면 한 번 돌려보낸다 · 확인은 더 똑똑한 모델이 · 리더는 기본으로 한 명에게 맡긴다

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BIG_WORK_FILES, BIG_WORK_LINES, BigWorkWatch, checkerModelNote } from '../src/shared/bigWork.ts'
import { t } from '../src/shared/i18n/index.ts'

const LANGS = ['ko', 'en', 'ja', 'zh'] as const
const code = (n: number) => Array.from({ length: n }, (_, i) => `const a${i} = ${i}`).join('\n')
const write = (w: BigWorkWatch, file: string, n: number) => w.note('Write', { file_path: file, content: code(n) })

test('작은 일은 돌려보내지 않는다', () => {
  const w = new BigWorkWatch()
  write(w, '/p/a.ts', 40)
  w.note('Edit', { file_path: '/p/b.ts', old_string: 'x', new_string: code(10) })
  assert.equal(w.takeNudge(), false)
})

test('파일이 적어도 코드가 많으면 한 번만 돌려보내고, 다음 턴은 새로 센다', () => {
  const w = new BigWorkWatch()
  write(w, '/p/server.mjs', BIG_WORK_LINES)
  assert.equal(w.takeNudge(), true)
  assert.equal(w.takeNudge(), false, '한 턴에 한 번')
  w.reset()
  assert.equal(w.takeNudge(), false)
  write(w, '/p/server.mjs', BIG_WORK_LINES)
  assert.equal(w.takeNudge(), true)
})

test('고친 코드 파일이 여럿이어도 큰 일', () => {
  const w = new BigWorkWatch()
  for (let i = 0; i < BIG_WORK_FILES; i++) w.note('Edit', { file_path: `/p/f${i}.ts`, new_string: 'x' })
  assert.equal(w.takeNudge(), true)
})

test('도우미를 불렀으면 그대로 끝낸다', () => {
  const w = new BigWorkWatch()
  write(w, '/p/a.ts', BIG_WORK_LINES)
  w.note('Agent', { prompt: '확인' })
  assert.equal(w.takeNudge(), false)
})

test('시험·문서·자료 파일과 같은 파일 다시 쓰기는 부풀려 세지 않는다', () => {
  const w = new BigWorkWatch()
  for (const f of ['/p/README.md', '/p/data.json', '/p/a.test.ts', '/p/tests/b.ts', 'C:\\p\\__tests__\\c.ts', '/p/test_d.py']) write(w, f, BIG_WORK_LINES)
  for (let i = 0; i < 5; i++) write(w, '/p/a.ts', 100)
  assert.equal(w.takeNudge(), false)
  for (const bad of [undefined, null, 'x', { file_path: 3 }]) w.note('Write', bad)
  w.note('MultiEdit', { file_path: '/p/a.ts', edits: [null, { new_string: code(BIG_WORK_LINES) }] })
  assert.equal(w.takeNudge(), true)
})

test('확인자 모델: Claude 직원은 Opus로 올리고, 이미 Opus·Fable이거나 GPT면 지정하지 않는다', () => {
  assert.match(checkerModelNote({ provider: 'claude', model: 'sonnet' }), /opus/)
  assert.match(checkerModelNote({ provider: 'claude', model: 'default' }), /opus/)
  assert.equal(checkerModelNote({ provider: 'claude', model: 'fable' }), '')
  assert.equal(checkerModelNote({ provider: 'claude', model: 'opus' }), '')
  assert.equal(checkerModelNote({ provider: 'codex', model: 'default' }), '')
})

test('지침은 네 언어 모두에 있고 빈칸이 남지 않는다', () => {
  for (const lang of LANGS) {
    // Claude는 앱이 확인 방법을 붙이고, GPT는 지침에서 읽는다
    for (const key of ['staff.checkerMark', 'staff.checkerAsk'] as const) {
      const brief = t(key, { brief: t('staff.checkerBrief', {}, lang) }, lang)
      assert.ok(brief.includes('CHECK_RESULT') && !/\{\w+\}/.test(brief), `${lang} ${key}`)
    }
    const guide = t('staff.bigWorkGuide', { tool: 'Agent', model: ' (model: "opus")', brief: t('staff.checkerMark', {}, lang) }, lang)
    assert.ok(guide.includes('Agent') && guide.includes('(model: "opus")') && !/\{\w+\}/.test(guide), lang)
    assert.ok(t('staff.bigWorkNudge', {}, lang).length > 100, lang)
    const lead = t('staff.leadGuide', {}, lang)
    assert.ok(lead.includes('parallel') && lead.includes('skipReview'), lang)
  }
  const ko = t('staff.leadGuide', {}, 'ko')
  assert.match(ko, /기본은 한 명이 처음부터 끝까지/)
  assert.match(ko, /약속을 먼저/)
  assert.match(ko, /빠르게/)
  assert.doesNotMatch(ko, /순서대로가 기본/)
})
