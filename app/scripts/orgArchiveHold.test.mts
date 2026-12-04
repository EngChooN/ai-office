// 3단계 백엔드: 프로젝트 끝내기(보관·다시 열기), 같은 이름 팀 거절, 보류 항목 하나만 바로 시작 — 실제 Office를 엔진 없이 띄워 본다
// (fireReturnsTasks.test.mts와 같은 방식: 가짜 electron + officeLoaderHooks, 엔진은 가짜)

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { register } from 'node:module'
import { after, afterEach, beforeEach, test } from 'node:test'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'org-archive-hold-'))
process.env.HOME = path.join(root, 'home')
fs.mkdirSync(process.env.HOME)
const g = globalThis as unknown as { __electron: unknown }
let userData = ''
g.__electron = {
  app: { getPath: () => userData, getVersion: () => '0.0.0', getLocale: () => 'ko', getAppPath: () => process.cwd(), isPackaged: false, on() {} },
  net: { isOnline: () => true, fetch: () => assert.fail('시험에서는 AI 서버에 묻지 않는다') },
}
register('./officeLoaderHooks.mjs', import.meta.url)

const { Office } = await import('../src/main/office.ts')
const { ClaudeRuntime } = await import('../src/main/ai/claude.ts')
const db = await import('../src/main/db.ts')
const { startLocalMcp, stopLocalMcp } = await import('../src/main/mcp/localMcp.ts')
const { isBlocked, isInvalidArgs } = await import('../src/shared/errors.ts')
const { findSameNameTeam, teamNameKey } = await import('../src/shared/teamName.ts')
const { SECRETARY_TOOLS } = await import('../src/shared/secretaryTools.ts')
const { OFFICE_METHODS } = await import('../src/shared/officeApiShape.ts')
const { METHOD_ACCESS } = await import('../src/shared/workspace.ts')
const { V2_METHODS } = await import('../src/main/remote/v2.ts')
const { DICT } = await import('../src/shared/i18n/dict/index.ts')

await startLocalMcp()
after(() => {
  stopLocalMcp()
  db.closeDb()
  fs.rmSync(root, { recursive: true, force: true })
})

class FakeClaude extends ClaudeRuntime {
  private open = false
  override get isOpen() {
    return this.open
  }
  override start() {
    this.open = true
  }
  override close() {
    super.close()
    this.open = false
  }
  override dispose() {
    this.open = false
  }
  override async interrupt() {}
}

type OfficeT = InstanceType<typeof Office>
let office: OfficeT
const boot = () => {
  office = new Office({ makeRuntime: (_p, onEvent) => new FakeClaude(onEvent), isNetBack: async () => true })
  office.start()
}

beforeEach(() => {
  db.closeDb()
  userData = fs.mkdtempSync(path.join(root, 'ud-'))
  db.openDb()
  boot()
})
afterEach(async () => {
  office.stop()
  await new Promise((r) => setTimeout(r, 50))
})

const hire = (name: string) => office.hire({ name, role: '개발', avatar: 0, provider: 'claude', model: 'default', cwd: root, systemPrompt: '', approvalMode: 'default', teamId: null }).id
const newLab = (name: string, memberIds: string[] = [], leadId: string | null = null) => office.createLab({ name, color: '#336699', goal: '목표', cwd: null, leadId, memberIds })
const throwsWith = (fn: () => unknown, check: (e: unknown) => boolean, label: string) => {
  let caught: unknown = null
  try {
    fn()
  } catch (e) {
    caught = e
  }
  assert.ok(caught && check(caught), `${label}: ${String(caught)}`)
  return caught as Error & { reason?: string }
}

// ── ② 프로젝트 끝내기 = 보관

test('archiveLab: 진행 중 목록에서 끝낸 목록으로 옮기고 endedAt을 적는다 — 멤버 기록은 남고 직원 labIds에서는 빠진다', () => {
  const a = hire('가')
  const lab = newLab('랩A', [a], a)
  assert.deepEqual(office.snapshot().staff.find((s) => s.id === a)?.labIds, [lab.id])
  const before = Date.now()
  const ended = office.archiveLab(lab.id)
  assert.ok((ended.endedAt ?? 0) >= before)
  const snap = office.snapshot()
  assert.equal(snap.labs.some((l) => l.id === lab.id), false, '진행 중 목록에서 빠짐')
  assert.deepEqual(snap.archivedLabs?.map((l) => l.id), [lab.id], '끝낸 목록에 있음')
  assert.deepEqual(snap.archivedLabs?.[0].memberIds, [a], '멤버 기록은 그대로')
  assert.deepEqual(snap.staff.find((s) => s.id === a)?.labIds, [], '직원 소속 프로젝트에서는 빠짐')
  // 두 번 끝내도 그대로 (오류 없음)
  assert.equal(office.archiveLab(lab.id).endedAt, ended.endedAt)
})

test('archiveLab: 앱을 다시 켜도 끝낸 프로젝트는 끝낸 목록에 남는다 (db에 endedAt 저장)', () => {
  const lab = newLab('다시 켜기')
  office.archiveLab(lab.id)
  office.stop()
  boot()
  const snap = office.snapshot()
  assert.equal(snap.labs.some((l) => l.id === lab.id), false)
  assert.ok(snap.archivedLabs?.some((l) => l.id === lab.id && typeof l.endedAt === 'number'))
})

test('archiveLab: 진행 중인 업무 카드가 있으면 BlockedError(lab_busy)로 거절하고 그대로 둔다', () => {
  const lab = newLab('바쁜 랩')
  const card = office.createTask({ title: '하는 중', detail: '', teamId: null, labId: lab.id })
  office.updateTask(card.id, { status: 'doing' })
  const e = throwsWith(() => office.archiveLab(lab.id), isBlocked, '거절')
  assert.equal(e.reason, 'lab_busy')
  assert.match(e.message, /바쁜 랩.*1건/)
  assert.ok(office.snapshot().labs.some((l) => l.id === lab.id), '그대로 진행 중')
  // 끝난 카드(검토·완료)만 남으면 끝낼 수 있다 — 카드의 labId는 기록으로 남는다
  office.updateTask(card.id, { status: 'done' })
  office.archiveLab(lab.id)
  assert.equal(office.snapshot().tasks.find((x) => x.id === card.id)?.labId, lab.id)
})

test('archiveLab·unarchiveLab: 없는 프로젝트는 InvalidArgsError', () => {
  throwsWith(() => office.archiveLab('nope'), isInvalidArgs, 'archive')
  throwsWith(() => office.unarchiveLab('nope'), isInvalidArgs, 'unarchive')
})

test('unarchiveLab: 진행 중으로 되돌리고 endedAt을 지운다 — 그사이 퇴사한 멤버·리더는 뺀다', () => {
  const a = hire('남는 사람')
  const b = hire('떠날 사람')
  const lab = newLab('되살릴 랩', [a, b], b)
  office.archiveLab(lab.id)
  office.fire(b)
  const back = office.unarchiveLab(lab.id)
  assert.equal(back.endedAt, undefined)
  assert.deepEqual(back.memberIds, [a])
  assert.equal(back.leadId, null)
  const snap = office.snapshot()
  assert.ok(snap.labs.some((l) => l.id === lab.id))
  assert.equal(snap.archivedLabs?.length, 0)
  assert.deepEqual(snap.staff.find((s) => s.id === a)?.labIds, [lab.id])
})

test('deleteLab은 끝낸 프로젝트도 지운다 (연습 정리 등 기존 호출 유지)', () => {
  const lab = newLab('지울 랩')
  office.archiveLab(lab.id)
  office.deleteLab(lab.id)
  assert.equal(office.snapshot().archivedLabs?.length, 0)
})

test('startRun: 끝낸 프로젝트로는 절차를 시작하지 않는다', () => {
  const lab = newLab('절차 랩')
  office.archiveLab(lab.id)
  assert.equal(office.startRun({ manualName: 'anything', scope: { kind: 'lab', id: lab.id }, input: '' }), null)
})

// ── ⑤ 같은 이름 팀 거절

test('teamNameKey·findSameNameTeam: 앞뒤 공백·대소문자 무시, 자기 자신·다른 PC 프로젝트·연습 팀은 제외', () => {
  assert.equal(teamNameKey('  Design Team '), 'design team')
  const teams = [
    { id: '1', name: '디자인팀', kind: 'hired' as const },
    { id: '2', name: 'Dev', kind: 'hired' as const },
    { id: 'proj:x', name: 'proj', kind: 'project' as const },
    { id: '3', name: '연습팀', kind: 'hired' as const, isPractice: true },
  ]
  assert.equal(findSameNameTeam(' 디자인팀 ', teams)?.id, '1')
  assert.equal(findSameNameTeam('dev', teams)?.id, '2')
  assert.equal(findSameNameTeam('DEV', teams, '2'), null, '자기 자신은 제외')
  assert.equal(findSameNameTeam('PROJ', teams), null)
  assert.equal(findSameNameTeam('연습팀', teams), null)
  assert.equal(findSameNameTeam('   ', teams), null)
})

test('createTeam: 같은 이름(공백·대소문자 무시)이면 BlockedError(team_name_taken) + 쉬운 문구, 이름은 앞뒤 공백을 지워 저장', () => {
  const t1 = office.createTeam('  Design ', '#111111')
  assert.equal(t1.name, 'Design')
  const e = throwsWith(() => office.createTeam('design', '#222222'), isBlocked, '같은 이름')
  assert.equal(e.reason, 'team_name_taken')
  assert.equal(e.message, '같은 이름의 팀이 있어요: Design. 다른 이름을 지어 주세요.')
  throwsWith(() => office.createTeam(' DESIGN  ', '#222222'), isBlocked, '공백·대문자')
  assert.equal(office.snapshot().teams.filter((x) => x.kind === 'hired').length, 1, '새 팀이 생기지 않음')
})

test('updateTeam: 다른 팀 이름으로 바꾸면 거절, 자기 이름의 대소문자만 바꾸기는 통과', () => {
  const a = office.createTeam('Alpha', '#111111')
  const b = office.createTeam('Beta', '#222222')
  const e = throwsWith(() => office.updateTeam(b.id, { name: ' alpha ' }), isBlocked, '겹침')
  assert.equal(e.reason, 'team_name_taken')
  assert.equal(office.snapshot().teams.find((x) => x.id === b.id)?.name, 'Beta', '그대로')
  office.updateTeam(a.id, { name: 'ALPHA ' })
  assert.equal(office.snapshot().teams.find((x) => x.id === a.id)?.name, 'ALPHA')
  // 이름 말고 다른 것만 바꿀 때는 검사하지 않는다
  office.updateTeam(b.id, { color: '#333333' })
})

// ── ④ 보류 항목 하나만 바로 시작

type HoldInternals = {
  planUsage: { type: string; percent: number | null; resetsAt: number | null; status: string; updatedAt: number }[]
  holdJob(job: { kind: 'schedule' | 'task'; id: string; label: string; staffId: string; parentId?: string }): boolean
  advancePlan(parentId: string): void
}

test('보류에 넣으면 heldAt(대기 시작 시각)이 붙고, releasePlanHoldItem은 그 항목만 빼고 시작한다', () => {
  const a = hire('한도 직원')
  const o = office as unknown as HoldInternals
  o.planUsage = [{ type: 'five_hour', percent: 99, resetsAt: Date.now() + 3_600_000, status: 'allowed', updatedAt: Date.now() }]
  const before = Date.now()
  assert.equal(o.holdJob({ kind: 'task', id: 'c1', label: '하위 1', staffId: a, parentId: 'p1' }), true)
  assert.equal(o.holdJob({ kind: 'task', id: 'c2', label: '하위 2', staffId: a, parentId: 'p2' }), true)
  const items = office.snapshot().planHold?.items ?? []
  assert.deepEqual(items.map((i) => i.id), ['c1', 'c2'])
  for (const i of items) assert.ok(i.heldAt >= before && i.heldAt <= Date.now(), 'heldAt')
  assert.equal('parentId' in items[0], false, '화면에는 parentId를 내보내지 않음')

  // 시작할 때 그 항목만 보류 검사를 건너뛴다 (다른 항목은 여전히 보류)
  const seen: { id: string; heldAgain: boolean; otherHeld: boolean }[] = []
  o.advancePlan = (pid: string) => {
    seen.push({
      id: pid,
      heldAgain: o.holdJob({ kind: 'task', id: 'c1', label: '하위 1', staffId: a, parentId: pid }),
      otherHeld: o.holdJob({ kind: 'task', id: 'c3', label: '하위 3', staffId: a, parentId: 'p3' }),
    })
  }
  office.releasePlanHoldItem('c1')
  assert.deepEqual(seen, [{ id: 'p1', heldAgain: false, otherHeld: true }])
  assert.deepEqual((office.snapshot().planHold?.items ?? []).map((i) => i.id), ['c2', 'c3'], 'c1만 빠짐')
  // 한 번만 건너뛴다 — 끝난 뒤 같은 항목이 다시 오면 보류
  assert.equal(o.holdJob({ kind: 'task', id: 'c1', label: '하위 1', staffId: a, parentId: 'p1' }), true)
})

test('releasePlanHoldItem: 없는 항목이면 InvalidArgsError(쉬운 문구)', () => {
  const e = throwsWith(() => office.releasePlanHoldItem('nope'), isInvalidArgs, '없는 항목')
  assert.match(e.message, /보류 중인 일을 찾지 못했어요/)
})

// ── 등록 (화면·휴대폰·비서·원격 권한)

test('새 메서드가 OfficeApi 목록·원격 v2·권한·비서 분류·비서 문구(4개 언어)에 모두 등록됐다', () => {
  for (const m of ['archiveLab', 'unarchiveLab', 'releasePlanHoldItem'] as const) {
    assert.ok((OFFICE_METHODS as readonly string[]).includes(m), `${m} OFFICE_METHODS`)
    assert.ok(m in V2_METHODS, `${m} v2`)
    assert.equal(METHOD_ACCESS[m], 'write', `${m} 권한`)
    assert.equal(SECRETARY_TOOLS[m].kind, 'change', `${m} 비서 확인 카드`)
    const entry = (DICT as Record<string, Record<string, string>>)[`secretary.tool.${m}`]
    for (const lang of ['ko', 'en', 'ja', 'zh']) assert.ok(entry?.[lang], `${m} ${lang}`)
  }
  assert.equal(SECRETARY_TOOLS.archiveLab.label, '프로젝트 끝내기')
  assert.equal(SECRETARY_TOOLS.deleteLab.label, '프로젝트 없애기')
  for (const k of ['officeMsg.teamNameTaken', 'officeMsg.labBusy', 'officeMsg.labMissing', 'planHold.itemMissing', 'autoApprove.todayPassed', 'tray.autoTodayUntil', 'tray.autoFullAsk', 'tray.autoErrorTitle', 'dialog.autoFullAsk', 'dialog.autoFullWarn', 'dialog.autoFullNow']) {
    const entry = (DICT as Record<string, Record<string, string>>)[k]
    for (const lang of ['ko', 'en', 'ja', 'zh']) assert.ok(entry?.[lang], `${k} ${lang}`)
  }
})
