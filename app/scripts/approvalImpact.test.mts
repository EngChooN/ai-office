// 결재 카드 영향 표 (파일·밖으로 보냄·돈): 확실할 때만 단언하고 애매하면 unknown, 결재 저장·복원에도 남는다 — npm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { approvalImpactOf } from '../src/shared/approvalImpact.ts'
import { toPending, toRestoredApproval } from '../src/main/pendingApprovals.ts'
import type { Approval, ApprovalImpact, EffectGuess } from '../src/shared/types.ts'

const imp = (files: ApprovalImpact['files'], external: ApprovalImpact['external'], money: ApprovalImpact['money']): ApprovalImpact => ({ files, external, money })
const bash = (command: string, guess?: EffectGuess) => approvalImpactOf('Bash', { command }, guess)
const UNKNOWN = imp('unknown', 'unknown', 'unknown')

test('질문은 영향 표가 없다', () => {
  assert.equal(approvalImpactOf('AskUserQuestion', { questions: [] }), undefined)
})

test('파일 도구: 고치기는 change, 읽기는 none — 둘 다 이 PC 안이라 돈 none', () => {
  for (const t of ['Write', 'Edit', 'MultiEdit', 'NotebookEdit']) assert.deepEqual(approvalImpactOf(t, { file_path: 'a.ts' }), imp('change', 'none', 'none'), t)
  for (const t of ['Read', 'Grep', 'Glob']) assert.deepEqual(approvalImpactOf(t, { pattern: 'x' }), imp('none', 'none', 'none'), t)
})

test('웹·브라우저 보기는 받아오기만, 돈은 단언하지 않는다', () => {
  assert.deepEqual(approvalImpactOf('WebFetch', { url: 'https://a.com' }), imp('none', 'fetch', 'unknown'))
  assert.deepEqual(approvalImpactOf('mcp__office-browser__browser_navigate', { url: 'https://a.com' }), imp('none', 'fetch', 'unknown'))
  // 클릭·입력은 무엇을 보낼지 모른다
  assert.deepEqual(approvalImpactOf('mcp__office-browser__browser_click', { ref: 'e1' }), UNKNOWN)
})

test('컴퓨터 조작·외부 도구·모르는 도구는 전부 unknown', () => {
  for (const t of ['mcp__office-computer__computer', 'mcp__slack__post', 'SomethingNew']) assert.deepEqual(approvalImpactOf(t, {}), UNKNOWN, t)
  assert.deepEqual(approvalImpactOf('Bash', {}), UNKNOWN)
})

test('셸 규칙으로 푼 명령', () => {
  assert.deepEqual(bash('ls -la'), imp('none', 'none', 'none'))
  assert.deepEqual(bash('rm -rf build'), imp('delete', 'none', 'none'))
  assert.deepEqual(bash('mkdir out'), imp('change', 'none', 'none'))
  assert.deepEqual(bash('git commit -m "x"'), imp('change', 'none', 'none'))
  assert.deepEqual(bash('git push origin main'), imp('none', 'send', 'unknown'))
  // 대상이 안 적힌 push는 규칙으로 못 풀어도 보내기는 남는다
  assert.equal(bash('git push')?.external, 'send')
  assert.deepEqual(bash('git pull origin main'), imp('change', 'fetch', 'unknown'))
})

test('경로가 붙은 실행 파일도 이름으로 판단한다', () => {
  const wget = bash('/usr/bin/wget https://example.com/a.zip')
  assert.equal(wget?.files, 'change')
  assert.equal(wget?.external, 'fetch')
  assert.equal(bash('/usr/bin/curl https://example.com/a')?.files, 'none')
  assert.equal(bash('/bin/mkdir out')?.files, 'change')
  assert.equal(bash('/bin/rm -rf out')?.files, 'delete')
})

test('내려받기: curl은 화면으로만, wget은 파일로 쓴다', () => {
  const curl = bash('curl https://example.com')
  const wget = bash('wget https://example.com/a.zip')
  assert.equal(curl?.external, 'fetch')
  assert.equal(curl?.files, 'none')
  assert.equal(wget?.external, 'fetch')
  assert.equal(wget?.files, 'change')
})

test('규칙으로 못 푼 명령: AI 추정이 없거나 unsure면 unknown', () => {
  const cmd = 'python3 tool.py --mode fast'
  assert.deepEqual(bash(cmd), UNKNOWN)
  assert.deepEqual(bash(cmd, { verbs: ['read'], unsure: true }), UNKNOWN)
})

test('AI 추정이 확실하면 그 낱말로 채우되, 실행·설치는 여전히 unknown', () => {
  const cmd = 'jq .name package.json'
  assert.deepEqual(bash(cmd, { verbs: ['read'] }), imp('none', 'none', 'none'))
  assert.deepEqual(bash(cmd, { verbs: ['modify', 'fetch'] }), imp('change', 'fetch', 'unknown'))
  assert.deepEqual(bash(cmd, { verbs: ['run'] }), UNKNOWN)
  // 스크립트 실행은 AI가 읽기라 해도 안을 못 보니 unknown
  assert.deepEqual(bash('python3 tool.py --mode fast', { verbs: ['read'] }), UNKNOWN)
  // 설치는 밖에서 받아오므로 돈 none을 주지 않는다
  assert.equal(bash(cmd, { verbs: ['install'] })?.money, 'unknown')
})

test('위험(삭제·보내기)은 AI 추정 없이도, AI가 빼려 해도 남는다', () => {
  const del = bash('find . -name "*.tmp" -delete')
  assert.equal(del?.files, 'delete')
  assert.equal(bash('find . -name "*.tmp" -delete', { verbs: ['read'] })?.files, 'delete')
  assert.equal(bash('python3 up.py', { verbs: ['send'], unsure: true })?.external, 'send')
})

test('숨은 글자가 섞인 명령은 unknown', () => {
  assert.deepEqual(bash('ls ‮-la'), UNKNOWN)
})

test('결재 저장·복원 때 영향 표가 남는다 (예전 결재엔 없음)', () => {
  const a: Approval = { id: 'a1', staffId: 's1', toolName: 'Bash', summary: 'rm -rf build', impact: imp('delete', 'none', 'none'), createdAt: 1 }
  const p = toPending(a, 't1')
  assert.deepEqual(p.impact, a.impact)
  assert.deepEqual(toRestoredApproval(p).impact, a.impact)
  const { impact: _, ...old } = p
  assert.equal('impact' in toRestoredApproval(old), false)
})
