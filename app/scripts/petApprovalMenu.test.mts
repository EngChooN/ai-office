// 바탕화면 비서 결재 카드 ⋯ 메뉴(③): 자동 승인 판단 공유 · ⌘K 결재 요약 · 비서 작은 창 통로 — pnpm test
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { alwaysApproveConfirm, alwaysApproveOffer } from '../src/shared/approvalRules.ts'
import { compactOverview } from '../src/main/secretaryCompact.ts'
import { tk } from '../src/shared/i18n/index.ts'
import type { Approval, OfficeSnapshot, Staff } from '../src/shared/types.ts'

const read = (p: string) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const approval = (id: string, extra: Partial<Approval> = {}): Approval => ({ id, staffId: 's1', toolName: 'Read', summary: 'a.txt', createdAt: 1, ...extra })
const staffWith = (approvals: Approval[], kind: Staff['kind'] = 'hired') => [{ id: 's1', kind, name: '김직원', role: '개발', approvals } as unknown as Staff]
const RULE = { toolName: 'Read', patterns: [] }
const staffAt = (kind: Staff['kind'], status: Staff['status']) => [{ ...staffWith([], kind)[0], status }]

test('alwaysApproveOffer: 브라우저는 PC에서만, 규칙은 있을 때만, 명령 규칙은 휴대폰에서 없음', () => {
  assert.deepEqual(alwaysApproveOffer({ browserAutoOffer: true }, false), { kind: 'browser' })
  assert.equal(alwaysApproveOffer({ browserAutoOffer: true }, true), null)
  assert.equal(alwaysApproveOffer({}, false), null)
  assert.equal(alwaysApproveOffer({ alwaysRule: RULE }, false)?.kind, 'rule')
  assert.equal(alwaysApproveOffer({ alwaysRule: RULE }, true)?.kind, 'rule')
  assert.equal(alwaysApproveOffer({ alwaysRule: { toolName: 'Bash', patterns: ['npm test'] } }, true), null)
  assert.equal(alwaysApproveOffer({ alwaysRule: { toolName: 'Bash', patterns: ['npm test'] } }, false)?.kind, 'rule')
  assert.match(alwaysApproveConfirm({ kind: 'browser' }, '김직원'), /김직원/)
})

test('본 창 버튼도 같은 판단 함수를 쓴다 (복사하지 않는다)', () => {
  const src = read('src/renderer/features/AutoApprove.tsx')
  assert.match(src, /alwaysApproveOffer\(approval, IS_REMOTE_SCREEN\)/)
  assert.match(src, /alwaysApproveConfirm\(offer, staffName\)/)
})

test('작은 창 통로: 앱 창과 같은 화면을 쓰고, 창 조작은 비서 창들이 보낸 것만 받는다', () => {
  const preload = read('src/preload.ts')
  // 앱 창 전용 통로(업데이트·다른 PC 창 등)는 작은 창에 열지 않는다
  assert.match(preload, /if \(!isPocket\) contextBridge\.exposeInMainWorld\(name, value\)/)
  assert.match(read('src/main/petWindow.ts'), /if \(this\.isMine\(e\)\) fn\(\.\.\.args\)/)
})

test('맥: 캐릭터 창과 작은 창 모두 눌러도 앱 전체가 앞으로 나오지 않는 종류다', () => {
  assert.equal(read('src/main/petWindow.ts').match(/type: petPanelType\(process\.platform\)/g)?.length, 2)
})

test('⌘K 결재 요약: 효과 문장이 있으면 카드 제목과 같은 문장, 없으면 도구: 원문', () => {
  const withEffect = approval('e1', { toolName: 'Write', summary: '/tmp/x.ts', effectI18n: tk('approval.effect.fileWrite', { path: '/tmp/x.ts' }) })
  const plain = approval('p1', { toolName: 'Read', summary: 'a.txt' })
  const s = { ...staffWith([withEffect, plain])[0], status: 'waiting', statusSince: 0, activity: '', teamId: null, provider: 'claude', labIds: [] } as unknown as Staff
  const snap = { staff: [s], teams: [], labs: [], tasks: [], schedules: [], settings: {}, autoApprove: { isActive: false, counts: {} } } as unknown as OfficeSnapshot
  const text = compactOverview(snap, 'approvals')
  assert.match(text, /\[e1\] 김직원 · .*x\.ts.* \(Write\)/)
  assert.doesNotMatch(text, /\[e1\] 김직원 · Write: /)
  assert.match(text, /\[p1\] 김직원 · Read: a\.txt/)
})
