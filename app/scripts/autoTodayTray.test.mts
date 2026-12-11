// 메뉴바 '완전 자율 켜기…' 확인 단계·옛 기간 메뉴 없음·매뉴얼 고친 시각 — electron 없이
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { buildTrayMenu, type TrayMenuActions } from '../src/main/trayMenu.ts'
import { listManuals, saveManual } from '../src/main/manuals.ts'
import { V2_FIELDS } from '../src/main/remote/v2.ts'
import { OFFICE_METHODS } from '../src/shared/officeApiShape.ts'
import { AUTO_APPROVE_OFF, type OfficeSnapshot } from '../src/shared/types.ts'

const at = (h: number, m = 0) => new Date(2026, 11, 4, h, m).getTime()

// ── 메뉴바

const calls: string[] = []
const actions: TrayMenuActions = {
  open: () => calls.push('open'),
  openView: () => calls.push('view'),
  installUpdate: () => calls.push('update'),
  decide: () => calls.push('decide'),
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

test('옛 기간 고르기는 없다: 메뉴에 N시간·오늘 18시까지·매일 항목이 없고, 휴대폰·API에도 setAutoApprove가 없다', () => {
  const all = JSON.stringify(buildTrayMenu(snap(), extra(at(10)), actions))
  for (const gone of ['1시간만', '오늘 18:00까지', '매일 근무시간 밖', '자동 승인']) assert.ok(!all.includes(gone), gone)
  assert.equal(V2_FIELDS.setAutoApprove, undefined)
  assert.ok(!(OFFICE_METHODS as readonly string[]).includes('setAutoApprove'))
  assert.ok((OFFICE_METHODS as readonly string[]).includes('setAutoFull'))
})

test("메뉴바: '완전 자율 켜기…'는 바로 켜지 않고 확인 단계(askAutoFull)만 부른다. 켜진 뒤엔 체크된 '완전 자율 켜짐'을 눌러 바로 끈다", () => {
  const items = buildTrayMenu(snap(), extra(at(10)), actions)
  const ask = find(items, /^완전 자율 켜기…$/)
  assert.ok(ask)
  assert.equal(ask.type, undefined, '체크칸이 아니라 확인 창을 여는 항목')
  calls.length = 0
  ask.click()
  assert.deepEqual(calls, ['askFull'], 'setAutoFull(true)를 바로 부르지 않음')

  const full = { ...AUTO_APPROVE_OFF, config: { mode: 'full' as const }, isActive: true }
  const fullItems = buildTrayMenu(snap(full), extra(at(10)), actions)
  assert.equal(find(fullItems, /^완전 자율 켜기…$/), null)
  const off = find(fullItems, /^완전 자율 켜짐/)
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
