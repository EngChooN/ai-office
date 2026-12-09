// D7 자동결재 시간 버튼 확인 창 문구 · C5 설정 '간단히'에서 빠진 칸 이름 줄 (12-09) — pnpm test
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { planConfirmText } from '../src/shared/autoConfirm.ts'
import { setLang, t } from '../src/shared/i18n/index.ts'
import { FOLD_SECTIONS, SECTION_ID, SIMPLE_HIDDEN_ROWS, SIMPLE_SECTIONS, simpleHiddenRows } from '../src/renderer/features/settingsSections.ts'

const src = (p: string) => fs.readFileSync(path.join(import.meta.dirname, '..', p), 'utf8')

test('planConfirmText: N시간 — 제목은 질문, 버튼은 "N시간만 맡기기"', () => {
  setLang('ko')
  for (const n of [1, 4, 8, 12]) {
    const x = planConfirmText({ mode: 'hours', hours: n })
    assert.equal(x.title, `${n}시간 동안 알아서 결재할까요?`)
    assert.equal(x.confirmLabel, `${n}시간만 맡기기`)
    // 알아서 하는 일 2줄 + 안 하는 일 1줄
    assert.equal(x.does.length, 2)
    assert.equal(x.doesnt.length, 1)
    assert.ok(x.desc)
  }
})

test('planConfirmText: 오늘까지 · 매일 시간대', () => {
  setLang('ko')
  const today = planConfirmText({ mode: 'today', until: '18:00' })
  assert.equal(today.title, '오늘 18:00까지 알아서 결재할까요?')
  assert.equal(today.confirmLabel, '18:00까지 맡기기')
  assert.equal(planConfirmText({ mode: 'today' }).title, today.title, '시각이 없으면 18:00')
  const daily = planConfirmText({ mode: 'daily', start: '23:00', end: '08:00' })
  assert.equal(daily.title, '매일 23:00–08:00에 알아서 결재할까요?')
  assert.equal(daily.confirmLabel, '매일 이 시간에 맡기기')
})

test('planConfirmText: 완전 자율도 같은 틀 (제목은 메뉴바와 같은 dialog.autoFullAsk), 완전 자율 단계면 기간 창도 완전 자율 예시', () => {
  setLang('ko')
  const full = planConfirmText({ mode: 'full' })
  assert.equal(full.title, t('dialog.autoFullAsk'))
  assert.equal(full.confirmLabel, '완전 자율로 맡기기')
  assert.equal(full.does.length, 2)
  assert.equal(full.doesnt.length, 1)
  const hoursFull = planConfirmText({ mode: 'hours', hours: 4 }, true)
  assert.deepEqual(hoursFull.does, full.does)
  assert.notDeepEqual(planConfirmText({ mode: 'hours', hours: 4 }).does, full.does)
})

test('planConfirmText: 4개 언어 모두 키 이름이 아닌 문장', () => {
  for (const lang of ['ko', 'en', 'ja', 'zh'] as const) {
    setLang(lang)
    for (const plan of [{ mode: 'hours', hours: 4 }, { mode: 'today' }, { mode: 'daily', start: '23:00', end: '08:00' }, { mode: 'full' }] as const) {
      const x = planConfirmText(plan)
      for (const s of [x.title, x.confirmLabel, x.desc, ...x.does, ...x.doesnt]) assert.ok(s && !s.startsWith('uxd.') && !s.includes('{'), `${lang} ${plan.mode}: ${s}`)
    }
  }
  setLang('ko')
})

test('확인 창은 기존 askConfirm 재사용, 시간 버튼 3곳 모두 확인 뒤 켠다 (끄기는 바로). 시험이 원문을 요구하는 scope 키는 그대로', () => {
  const auto = src('src/renderer/features/AutoApprove.tsx')
  assert.match(auto, /function confirmAuto\([\s\S]{0,200}askConfirm\(/)
  for (const plan of ["askPlan({ mode: 'hours', hours: h })", "askPlan({ mode: 'today', until: AUTO_TODAY_UNTIL })", "askPlan({ mode: 'daily', start, end })"]) assert.ok(auto.includes(plan), plan)
  assert.ok(!/setPlan\(\{ mode: '(hours|today|daily)'/.test(auto), '시간 버튼이 확인 없이 setPlan을 부르지 않는다')
  assert.ok(auto.includes("setPlan({ mode: 'off' })"))
  assert.ok(auto.includes("confirmAuto({ mode: 'full' }, true)"))
  assert.ok(!src('src/shared/autoConfirm.ts').includes("t('autoApprove.scope"))
})

test("C5: '간단히'에서 빠진 칸은 SIMPLE_SECTIONS에 없어서 requestSettingsSection이 '모두 보기'로 바꿔 연다", () => {
  assert.deepEqual(SIMPLE_HIDDEN_ROWS.map((r) => r.id), [SECTION_ID.approvalRules, SECTION_ID.capture, SECTION_ID.quickApproval])
  for (const r of SIMPLE_HIDDEN_ROWS) assert.ok(!SIMPLE_SECTIONS.has(r.id), r.id)
  assert.ok(FOLD_SECTIONS.has(SECTION_ID.approvalRules), '규칙 접는 줄은 열면서 펼친다')
  const page = src('src/renderer/features/SettingsPage.tsx')
  assert.match(page, /if \(!SIMPLE_SECTIONS\.has\(id\)\) setView\('all'\)/)
  // 줄을 누르면 그 칸 id로 바로가기
  assert.match(page, /onClick=\{\(\) => requestSettingsSection\(r\.id\)\}/)
  // 간단히 목록에 이름 줄, 모두 보기의 실제 칸에 id
  const simple = page.slice(page.indexOf('function SimpleList('), page.indexOf('function AllList('))
  assert.ok(simple.includes('<HiddenSettingsRows />'))
  assert.ok(page.includes('<FoldRow id={SECTION_ID.approvalRules}'))
  assert.equal(page.split('id={SECTION_ID.capture}').length - 1, 2, 'PC·원격 두 갈래 모두')
  assert.ok(page.includes('<SetRow id={SECTION_ID.quickApproval}'))
})

test('C5: 원격 화면에선 PC에서만 바꿀 수 있는 줄(화면 찍기·빠른 대화)을 숨긴다', () => {
  assert.deepEqual(simpleHiddenRows(false).map((r) => r.id), [SECTION_ID.approvalRules, SECTION_ID.capture, SECTION_ID.quickApproval])
  assert.deepEqual(simpleHiddenRows(true).map((r) => r.id), [SECTION_ID.approvalRules])
})
