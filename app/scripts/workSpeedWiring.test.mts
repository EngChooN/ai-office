// 업무 속도·품질 개선 연결 규칙: 폴더 없는 직원에게 프로젝트 안내 파일 · 직원 안내 글 키 · 시작 지시문 길이 여유

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { labGuideDocs } from '../src/shared/refDocs.ts'
import { t } from '../src/shared/i18n/index.ts'

test('labGuideDocs: 폴더 정한 직원은 추가 없음 · 폴더 없는 직원은 CLAUDE.md가 있는 프로젝트만 · 중복 없음', () => {
  const exists = (p: string) => p === '/w/a/CLAUDE.md' || p === '/w/b/CLAUDE.md'
  assert.deepEqual(labGuideDocs([{ cwd: '/w/a' }], true, exists), [])
  assert.deepEqual(labGuideDocs([{ cwd: '/w/a' }], false, exists), ['/w/a/CLAUDE.md'])
  assert.deepEqual(labGuideDocs([{ cwd: '/w/c' }, { cwd: null }], false, exists), [])
  assert.deepEqual(labGuideDocs([{ cwd: '/w/a/' }, { cwd: '/w/a' }, { cwd: '/w/b' }], false, exists), ['/w/a/CLAUDE.md', '/w/b/CLAUDE.md'])
})

test('새 안내 글: 4개 언어 모두 있고, 증거 안내가 시작 지시문 상한(8,000자)에 크게 부담이 안 된다', () => {
  for (const lang of ['ko', 'en', 'ja', 'zh'] as const) {
    const proof = t('staff.reportProof', undefined, lang)
    assert.ok(proof.length > 20 && proof.length < 400, `${lang} 길이 ${proof.length}`)
    assert.ok(t('staff.msg.doneWhen', undefined, lang).startsWith('##'))
    assert.ok(t('staff.tool.plan.size', undefined, lang).includes('small'))
    assert.ok(t('notify.ownerWait', { name: 'A', time: '1' }, lang).length > 3)
  }
})
