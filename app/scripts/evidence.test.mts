// 완료 보고 증거 감지 (기획서 8절)

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { evidenceOf, hasAnyEvidence, lacksEvidence } from '../src/shared/evidence.ts'

const ev = (result: string, extra: object = {}) => evidenceOf({ result, ...extra })
const NONE = { commit: false, test: false, capture: false, file: false }

test('"됐습니다."만 → 넷 다 없음', () => {
  assert.deepEqual(ev('됐습니다.'), NONE)
  assert.equal(hasAnyEvidence(ev('됐습니다.')), false)
})

test('저장 번호: 숫자·글자 섞인 7~40자 16진수만', () => {
  assert.equal(ev('저장 번호 dd116a8d 입니다').commit, true)
  assert.equal(ev('commit dd116a8dfe0123456789abcdef0123456789abcd').commit, true)
  assert.equal(ev('번호 12345678').commit, false, '숫자만')
  assert.equal(ev('deadbeef').commit, false, '글자만')
  assert.equal(ev('dd116a').commit, false, '6자')
  assert.equal(ev('dd116a8dxyz').commit, false, '낱말 일부')
  assert.equal(ev('dd116a8d를 저장').commit, true)
})

test('저장 번호: 시작·검토 번호가 둘 다 있고 다르면', () => {
  assert.equal(ev('끝', { startCommit: 'aaa', reviewCommit: 'bbb' }).commit, true)
  assert.equal(ev('끝', { startCommit: 'aaa', reviewCommit: 'aaa' }).commit, false)
  assert.equal(ev('끝', { startCommit: null, reviewCommit: 'bbb' }).commit, false)
  assert.equal(ev('끝', { startCommit: 'aaa' }).commit, false)
})

test('시험 결과: 같은 줄에 시험 낱말 + 결과 낱말', () => {
  assert.equal(ev('npm test 통과 312건').test, true)
  assert.equal(ev('시험은 못 돌렸습니다').test, false)
  assert.equal(ev('시험 통과를 확인 못 함').test, false, '부정 줄')
  assert.equal(ev('tsc\n통과').test, false, '줄이 다르면 아님')
  assert.equal(ev('통과했습니다').test, false, '시험 낱말 없음')
  assert.equal(ev('시험 돌림').test, false, '결과 낱말 없음')
})

test('시험 낱말 4개 언어', () => {
  assert.equal(ev('시험 통과').test, true)
  assert.equal(ev('테스트 실패 2건').test, true)
  assert.equal(ev('검사 통과').test, true)
  assert.equal(ev('tsc pass').test, true)
  assert.equal(ev('all tests passed').test, true)
  assert.equal(ev('test: 3 fail').test, true)
  assert.equal(ev('npm test ✓').test, true)
  assert.equal(ev('Could not run tests, fail unknown').test, false)
  assert.equal(ev('テスト成功').test, true)
  assert.equal(ev('テストは実行できなかった。成功').test, false)
  assert.equal(ev('测试通过').test, true)
  assert.equal(ev('测试 12 개').test, true)
  assert.equal(ev('没能运行测试 通过').test, false)
})

test('캡처 · 결과 파일 · 주소', () => {
  assert.equal(ev('끝', { hasCapture: true }).capture, true)
  assert.equal(ev('끝').capture, false)
  assert.equal(ev('끝', { artifacts: [{}] }).file, true)
  assert.equal(ev('끝', { resultFiles: ['a'] }).file, true)
  assert.equal(ev('끝', { artifacts: [], resultFiles: [] }).file, false)
  assert.equal(ev('/Users/a/out/report.html 에 만들었어요').file, true)
  assert.equal(ev('https://example.com/x 에 올림').file, true)
  assert.equal(ev('and/or 둘 중 하나').file, false)
})

test('lacksEvidence: 옛 카드(evidence 없음) · 보고 빔 · 상태', () => {
  assert.equal(lacksEvidence({ status: 'done', result: '됐습니다' }, []), false)
  assert.equal(lacksEvidence({ status: 'done', result: '  ', evidence: NONE }, []), false)
  assert.equal(lacksEvidence({ status: 'doing', result: '됐습니다', evidence: NONE }, []), false)
  assert.equal(lacksEvidence({ status: 'review', result: '됐습니다', evidence: NONE }, []), true)
  assert.equal(lacksEvidence({ status: 'done', result: '됐습니다', evidence: NONE }, []), true)
  assert.equal(lacksEvidence({ status: 'done', result: '됐습니다', evidence: { ...NONE, file: true } }, []), false)
})

test('lacksEvidence: 기획 상위는 하위 중 하나라도 증거 있으면 표시 없음', () => {
  const plan = { status: 'done', result: '취합', evidence: NONE, plan: {} }
  assert.equal(lacksEvidence(plan, [{ evidence: NONE }, { evidence: { ...NONE, test: true } }]), false)
  assert.equal(lacksEvidence(plan, [{ evidence: NONE }, {}]), true)
  assert.equal(lacksEvidence(plan, []), true)
})
