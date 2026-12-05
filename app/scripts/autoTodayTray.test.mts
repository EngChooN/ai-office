// 자동결재 '오늘 18시까지'·메뉴바 '모든 결재 맡기기…' 확인 단계·매뉴얼 고친 시각 — electron 없이
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { AUTO_TODAY_UNTIL, autoWindow, isTodayUntil, planToConfig, todayUntilEndsAt } from '../src/shared/autoApprove.ts'
import { isRemoteAutoAllowed } from '../src/main/remoteGuard.ts'
import { buildTrayMenu, type TrayMenuActions } from '../src/main/trayMenu.ts'
import { listManuals, saveManual } from '../src/main/manuals.ts'
import { V2_FIELDS } from '../src/main/remote/v2.ts'
import { AUTO_APPROVE_OFF, type OfficeSnapshot } from '../src/shared/types.ts'

const at = (h: number, m = 0) => new Date(2026, 11, 4, h, m).getTime()

// ── 오늘 18시까지

test('todayUntilEndsAt: 오늘 18:00의 시각, 이미 지났거나(같은 분 포함) 형식이 틀리면 null', () => {
  assert.equal(AUTO_TODAY_UNTIL, '18:00')
  assert.equal(todayUntilEndsAt(at(9)), at(18))
  assert.equal(todayUntilEndsAt(at(17, 59)), at(18))
  assert.equal(todayUntilEndsAt(at(18)), null, '18:00 정각이면 고를 수 없음')
  assert.equal(todayUntilEndsAt(at(22)), null)
  assert.equal(todayUntilEndsAt(at(9), '12:30'), at(12, 30))
  assert.equal(todayUntilEndsAt(at(9), '25:00'), null)
})

test("planToConfig 'today': 끝 시각이 오늘 18시인 N시간 설정으로 저장, 지났으면 null — 끝나면 저절로 꺼진다", () => {
  const c = planToConfig({ mode: 'today' }, at(10))
  assert.deepEqual(c, { mode: 'hours', until: at(18) })
  assert.deepEqual(planToConfig({ mode: 'today', until: '18:00', isFull: true }, at(10)), { mode: 'hours', until: at(18), isFull: true })
  assert.equal(planToConfig({ mode: 'today' }, at(18, 30)), null)
  assert.equal(autoWindow(c!, at(17)).isActive, true)
  assert.equal(autoWindow(c!, at(18)).isActive, false)
  assert.equal(isTodayUntil(c!, at(12)), true)
  assert.equal(isTodayUntil(planToConfig({ mode: 'hours', hours: 4 }, at(10))!, at(12)), false)
  assert.equal(isTodayUntil({ mode: 'off' }, at(12)), false)
})

test("원격: '오늘 18시까지'는 남은 시간이 12시간 안일 때만, 지났으면 거절", () => {
  assert.equal(isRemoteAutoAllowed({ mode: 'today' }, at(9)), true, '9시간 남음')
  assert.equal(isRemoteAutoAllowed({ mode: 'today' }, at(5, 59)), false, '12시간 넘게 남음')
  assert.equal(isRemoteAutoAllowed({ mode: 'today' }, at(19)), false, '지남')
  assert.equal(isRemoteAutoAllowed({ mode: 'hours', hours: 4 }, at(9)), true, '기존 N시간 그대로')
  assert.deepEqual(V2_FIELDS.setAutoApprove?.[0], ['mode', 'hours', 'until', 'start', 'end'], '휴대폰에서 until을 넘길 수 있고 isFull은 여전히 뺀다')
})

// ── 메뉴바

const calls: string[] = []
const actions: TrayMenuActions = {
  open: () => calls.push('open'),
  openView: () => calls.push('view'),
  installUpdate: () => calls.push('update'),
  decide: () => calls.push('decide'),
  setAutoApprove: (p) => calls.push(`auto:${JSON.stringify(p)}`),
  setAutoFull: (v) => calls.push(`full:${v}`),
  askAutoFull: () => calls.push('askFull'),
  stopAll: () => calls.push('stopAll'),
  quickTask: () => calls.push('quickTask'),
  talkToSecretary: () => calls.push('secretary'),
  setRemoteEnabled: () => calls.push('remote'),
}
const snap = (autoApprove: OfficeSnapshot['autoApprove'] = AUTO_APPROVE_OFF) =>
  ({ staff: [], teams: [], labs: [], settings: { isDeskPetOn: false }, autoApprove }) as unknown as OfficeSnapshot
const extra = (now: number) => ({ now, version: '1.0.0', update: null, today: { done: 0, costUsd: 0 }, remote: null })
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const find = (items: any[], re: RegExp): any => {
  for (const i of items) {
    if (re.test(i.label ?? '')) return i
    const inner = Array.isArray(i.submenu) ? find(i.submenu, re) : null
    if (inner) return inner
  }
  return null
}

test("메뉴바: '오늘 18:00까지' 항목 — 18시 전엔 눌러서 켜고, 지나면 비활성, 켜져 있으면 체크·누르면 끔", () => {
  const morning = buildTrayMenu(snap(), extra(at(10)), actions)
  const item = find(morning, /^오늘 18:00까지$/)
  assert.ok(item, '항목 있음')
  assert.equal(item.enabled, true)
  assert.equal(item.checked, false)
  calls.length = 0
  item.click()
  assert.deepEqual(calls, ['auto:{"mode":"today","until":"18:00"}'])

  const night = buildTrayMenu(snap(), extra(at(19)), actions)
  assert.equal(find(night, /^오늘 18:00까지$/).enabled, false, '18시가 지나면 고를 수 없음')

  const on = { config: { mode: 'hours' as const, until: at(18) }, isActive: true, endsAt: at(18), startsAt: null, counts: { edit: 0, command: 0, other: 0, answered: 0, waited: 0 } }
  const checked = find(buildTrayMenu(snap(on), extra(at(12)), actions), /^오늘 18:00까지$/)
  assert.equal(checked.checked, true)
  calls.length = 0
  checked.click()
  assert.deepEqual(calls, ['auto:{"mode":"off"}'])
})

test("메뉴바: '모든 결재 맡기기…'는 바로 켜지 않고 확인 단계(askAutoFull)만 부른다. 켜진 뒤엔 체크된 '모든 결재 맡기는 중'을 눌러 바로 끈다", () => {
  const items = buildTrayMenu(snap(), extra(at(10)), actions)
  const ask = find(items, /^모든 결재 맡기기…$/)
  assert.ok(ask)
  assert.equal(ask.type, undefined, '체크칸이 아니라 확인 창을 여는 항목')
  calls.length = 0
  ask.click()
  assert.deepEqual(calls, ['askFull'], 'setAutoFull(true)를 바로 부르지 않음')

  const full = { ...AUTO_APPROVE_OFF, config: { mode: 'off' as const, isFull: true } }
  const fullItems = buildTrayMenu(snap(full), extra(at(10)), actions)
  assert.equal(find(fullItems, /^모든 결재 맡기기…$/), null)
  const off = find(fullItems, /^모든 결재 맡기는 중/)
  assert.equal(off.checked, true)
  calls.length = 0
  off.click()
  assert.deepEqual(calls, ['full:false'])
})

// ── 매뉴얼 고친 시각

test('Manual.updatedAt: SKILL.md 파일을 마지막으로 고친 시각(ms)을 채운다', () => {
  const proj = fs.mkdtempSync(path.join(os.tmpdir(), 'manual-mtime-'))
  try {
    const saved = saveManual({ name: 'weekly-report', title: '주간 보고', description: '주간 보고 쓰기', kind: 'personal', scope: 'project', projectDir: proj, body: '본문', steps: [] })
    assert.equal(typeof saved.updatedAt, 'number')
    const when = new Date(2026, 11, 1, 9, 30)
    fs.utimesSync(saved.path, when, when)
    const listed = listManuals([proj]).find((m) => m.name === 'weekly-report')
    assert.equal(listed?.updatedAt, when.getTime())
  } finally {
    fs.rmSync(proj, { recursive: true, force: true })
  }
})
