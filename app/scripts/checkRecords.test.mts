// 검사 기록 규칙 (기획서 5절)

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { checksLine, parseChecks, pruneChecks, upsertCheck, validChecks, type CheckRecord } from '../src/shared/checkRecords.ts'

const H = 3600_000
const D = 24 * H
const NOW = 1_800_000_000_000
const FULL = 'dd116a8d0123456789abcdef0123456789abcdef'
const rec = (o: Partial<CheckRecord> = {}): CheckRecord => ({
  root: '/r', commit: FULL, kind: 'typecheck', command: 'npx tsc --noEmit', passed: true, summary: '오류 0', staffId: 's', staffName: '정리드', at: NOW - H, ...o,
})
const ok = { root: '/r', head: FULL, isClean: true, now: NOW }

test('validChecks: 같은 root·HEAD·통과·24시간 안·깨끗함 → 쓸 수 있음', () => {
  assert.equal(validChecks([rec()], ok).length, 1)
})

test('validChecks: HEAD 다름 · 실패 · 24시간 지남 · 저장 안 한 변경 · 다른 root → 없음', () => {
  assert.equal(validChecks([rec()], { ...ok, head: 'ffff0000aaaa' }).length, 0)
  assert.equal(validChecks([rec({ passed: false })], ok).length, 0)
  assert.equal(validChecks([rec({ at: NOW - D - 1 })], ok).length, 0)
  assert.equal(validChecks([rec()], { ...ok, isClean: false }).length, 0)
  assert.equal(validChecks([rec()], { ...ok, root: '/other' }).length, 0)
})

test('validChecks: 짧은 번호·전체 번호가 섞여도 같은 저장 번호', () => {
  assert.equal(validChecks([rec({ commit: FULL.slice(0, 8) })], ok).length, 1)
  assert.equal(validChecks([rec()], { ...ok, head: FULL.slice(0, 10) }).length, 1)
})

test('upsertCheck: 같은 root+commit+kind는 최신 한 줄 (짧은·전체 번호 혼용)', () => {
  let l = upsertCheck([], rec({ summary: 'a' }))
  l = upsertCheck(l, rec({ commit: FULL.slice(0, 8), summary: 'b', at: NOW }))
  assert.equal(l.length, 1)
  assert.equal(l[0].summary, 'b')
  l = upsertCheck(l, rec({ kind: 'test' }))
  assert.equal(l.length, 2)
  l = upsertCheck(l, rec({ root: '/x' }))
  assert.equal(l.length, 3)
})

test('pruneChecks: 7일 지난 줄 삭제 · 200줄 넘으면 오래된 것부터', () => {
  assert.equal(pruneChecks([rec({ at: NOW - 7 * D - 1 }), rec({ kind: 'test', at: NOW - 6 * D })], NOW).length, 1)
  const many = Array.from({ length: 230 }, (_, i) => rec({ commit: 'abc' + String(i).padStart(4, '0') + '1', at: NOW - 1000 + i }))
  const p = pruneChecks(many, NOW)
  assert.equal(p.length, 200)
  assert.equal(Math.min(...p.map((r) => r.at)), NOW - 1000 + 30)
})

test('parseChecks: 깨진 값·모르는 칸 무시', () => {
  assert.deepEqual(parseChecks(null), [])
  assert.deepEqual(parseChecks('x'), [])
  assert.deepEqual(parseChecks({}), [])
  const good = rec()
  const out = parseChecks([good, null, 3, { root: '/r' }, { ...good, kind: 'zzz' }, { ...good, passed: 'yes' }, { ...good, extra: 1 }])
  assert.equal(out.length, 2)
  assert.equal('extra' in out[1], false)
})

test('checksLine: 기록 0개면 빈 글, 있으면 저장 번호 앞 8자와 종류가 들어감', () => {
  assert.equal(checksLine([], 'ko', NOW), '')
  const s = checksLine([rec(), rec({ kind: 'test', staffName: '강백엔' })], 'ko', NOW)
  assert.ok(s.includes('dd116a8d'), s)
  assert.ok(!s.includes('dd116a8d0'), s)
  assert.ok(s.includes('정리드') && s.includes('강백엔'), s)
})
