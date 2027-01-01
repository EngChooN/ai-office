// 사무실에서 바로 답하기 판 판단 (shared/officeAskUi.ts) — 보여 줄 건·목록/상세/처리됨/전달됨·판 자리
import test from 'node:test'
import assert from 'node:assert/strict'
import { canOpenOfficeAsk, initialPick, listHeadKind, MAP_WIDE_MIN, nextAfterSent, officeAskItems, officeAskPlace, officeAskView, PANEL_GAP, PANEL_W_NARROW, PANEL_W_WIDE } from '../src/shared/officeAskUi.ts'
import { LANGS } from '../src/shared/i18n/index.ts'
import pcOfficeAsk from '../src/shared/i18n/dict/pcOfficeAsk.ts'
import type { Approval, Staff, Task } from '../src/shared/types.ts'

const ap = (id: string, createdAt: number, o: Partial<Approval> = {}): Approval => ({ id, staffId: 'kim', toolName: 'AskUserQuestion', summary: '', createdAt, ...o })
const question = (id: string, createdAt: number) => ap(id, createdAt, { questions: [{ question: '다시 여는 날이 언제인가요?', header: '', options: [], multiSelect: false }] })
const person = (id: string, approvals: Approval[]) => ({ id, approvals }) as Pick<Staff, 'id' | 'approvals'>
const planTask = (id: string, assigneeId: string, proposedAt: number, o: Partial<Task> = {}) => ({ id, assigneeId, status: 'doing', updatedAt: proposedAt, plan: { status: 'waiting', proposedAt }, ...o }) as unknown as Task
const none = new Set<string>()

test('건 모으기: 그 직원의 질문·허락 요청·확인 대기 계획만, 오래 기다린 것부터', () => {
  const staff = [person('kim', [question('q2', 300), ap('a1', 100)]), person('lee', [question('x', 50)])]
  const tasks = [planTask('p1', 'kim', 200), planTask('p2', 'lee', 10), planTask('p3', 'kim', 5, { status: 'done' } as Partial<Task>)]
  const items = officeAskItems('kim', staff, tasks)
  assert.deepEqual(
    items.map((x) => [x.kind, x.key]),
    [
      ['approval', 'ap:a1'],
      ['plan', 'plan:p1'],
      ['question', 'ap:q2'],
    ],
  )
  assert.deepEqual(officeAskItems('nobody', staff, tasks), [])
})

test('누를 수 있는지: 결재·질문이 있거나 대표 응답 대기 업무가 있을 때', () => {
  assert.equal(canOpenOfficeAsk({ approvals: [] }, false), false)
  assert.equal(canOpenOfficeAsk({ approvals: [] }, true), true)
  assert.equal(canOpenOfficeAsk({ approvals: [ap('a', 1)] }, false), true)
})

test('처음 고르기: 한 건이면 바로 상세, 여러 건이면 목록', () => {
  assert.equal(initialPick([{ key: 'ap:1' }]), 'ap:1')
  assert.equal(initialPick([{ key: 'ap:1' }, { key: 'ap:2' }]), null)
  assert.equal(initialPick([]), null)
})

test('화면: 고른 건이 있으면 상세, 없으면 목록', () => {
  const items = [{ key: 'ap:1' }, { key: 'ap:2' }]
  assert.deepEqual(officeAskView({ items, pickedKey: null, heldKeys: none, sentKey: null }), { mode: 'list' })
  assert.deepEqual(officeAskView({ items, pickedKey: 'ap:2', heldKeys: none, sentKey: null }), { mode: 'detail', key: 'ap:2', isKept: false })
})

test('화면: 누르는 사이 다른 곳에서 처리됨 → 이미 처리됐어요 (남은 건 수와 함께)', () => {
  assert.deepEqual(officeAskView({ items: [], pickedKey: null, heldKeys: none, sentKey: null }), { mode: 'gone', key: null, left: 0 })
  assert.deepEqual(officeAskView({ items: [{ key: 'ap:2' }], pickedKey: 'ap:1', heldKeys: none, sentKey: null }), { mode: 'gone', key: 'ap:1', left: 1 })
})

test('화면: 이 판에서 보내는 중·실패한 건은 목록에서 빠져도 상세를 붙잡는다 (쓴 답 유지)', () => {
  assert.deepEqual(officeAskView({ items: [], pickedKey: 'ap:1', heldKeys: new Set(['ap:1']), sentKey: null }), { mode: 'detail', key: 'ap:1', isKept: true })
})

test('화면: 방금 보낸 건은 전달됨이 먼저, 이미 끝났다고 돌아온 건은 처리됨', () => {
  assert.deepEqual(officeAskView({ items: [], pickedKey: 'ap:1', heldKeys: new Set(['ap:1']), sentKey: 'ap:1' }), { mode: 'sent', key: 'ap:1' })
  assert.deepEqual(officeAskView({ items: [{ key: 'ap:1' }, { key: 'ap:2' }], pickedKey: 'ap:1', heldKeys: none, sentKey: null, goneKeys: new Set(['ap:1']) }), { mode: 'gone', key: 'ap:1', left: 1 })
})

test('보낸 뒤: 남은 건 없으면 닫기, 한 건이면 그 건, 여러 건이면 목록', () => {
  assert.deepEqual(nextAfterSent([]), { action: 'close' })
  assert.deepEqual(nextAfterSent([{ key: 'ap:2' }]), { action: 'pick', key: 'ap:2' })
  assert.deepEqual(nextAfterSent([{ key: 'ap:2' }, { key: 'ap:3' }]), { action: 'pick', key: null })
})

test('목록 머리: 모두 질문이면 답변 대기, 결재가 섞이면 확인 대기', () => {
  assert.equal(listHeadKind([{ kind: 'question' }, { kind: 'question' }]), 'answer')
  assert.equal(listHeadKind([{ kind: 'question' }, { kind: 'approval' }]), 'check')
})

test('판 자리 1400: 그림 안 폭 440, 직원 반대편, 가장자리 16', () => {
  const map = { left: 256, top: 262, width: 802, height: 550 }
  const vp = { w: 1400, h: 900 }
  // 직원이 오른쪽 → 판은 왼쪽
  const right = officeAskPlace(map, vp, 900)
  assert.equal(right.width, PANEL_W_WIDE)
  assert.equal(right.left, map.left + PANEL_GAP)
  assert.equal(right.top, map.top + PANEL_GAP)
  assert.ok(right.maxHeight <= vp.h * 0.8 && right.maxHeight <= vp.h - PANEL_GAP - right.top)
  // 직원이 왼쪽 → 판은 오른쪽
  const left = officeAskPlace(map, vp, 300)
  assert.equal(left.left, map.left + map.width - PANEL_GAP - PANEL_W_WIDE)
})

test('판 자리 1024: 그림이 좁으면 폭 360, 화면 오른쪽 16', () => {
  const map = { left: 224, top: 262, width: 458, height: 418 }
  assert.ok(map.width < MAP_WIDE_MIN)
  const p = officeAskPlace(map, { w: 1024, h: 768 }, 500)
  assert.equal(p.width, PANEL_W_NARROW)
  assert.equal(p.left, 1024 - PANEL_GAP - PANEL_W_NARROW)
  assert.ok(p.maxHeight >= 360)
})

test('판 자리: 그림이 화면 아래쪽이면 판을 위로 올려 높이를 지킨다, 최대 80%', () => {
  const p = officeAskPlace({ left: 0, top: 700, width: 900, height: 300 }, { w: 1200, h: 800 }, 100)
  assert.ok(p.top >= PANEL_GAP)
  assert.ok(p.maxHeight <= 800 * 0.8 + 1e-9)
  assert.ok(p.top + p.maxHeight <= 800 - PANEL_GAP + 1e-9)
  assert.ok(p.maxHeight >= 360)
})

test('글귀: officeAsk. 접두사, 네 언어 모두 채움', () => {
  for (const [key, e] of Object.entries(pcOfficeAsk)) {
    assert.ok(key.startsWith('officeAsk.'), key)
    for (const lang of LANGS) assert.ok((e as Record<string, string>)[lang]?.trim(), `${key} ${lang}`)
  }
})

test('결재 상세(긴 내용)는 판을 위로 올려 화면 높이 80%를 쓴다', async () => {
  const { officeAskPlace } = await import('../src/shared/officeAskUi.ts')
  const map = { left: 256, top: 262, width: 802, height: 550 }
  const short = officeAskPlace(map, { w: 1400, h: 900 }, 900)
  const tall = officeAskPlace(map, { w: 1400, h: 900 }, 900, true)
  assert.ok(tall.top < short.top)
  assert.equal(tall.maxHeight, 720)
  assert.ok(tall.top + tall.maxHeight <= 900 - 16)
})

test('맨 위 줄을 비켜야 하면 판이 그 아래에서 시작하고 화면 밖으로 나가지 않는다', () => {
  const map = { left: 0, top: 0, width: 1000, height: 625 }
  for (const isTall of [false, true]) {
    const p = officeAskPlace(map, { w: 1000, h: 625 }, 600, isTall, 52)
    assert.equal(p.top >= 52, true)
    assert.equal(p.top + p.maxHeight <= 625 - PANEL_GAP, true)
  }
})
