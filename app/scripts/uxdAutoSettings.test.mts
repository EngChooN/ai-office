// D7 완전 자율 켜기 확인 창 문구 · C5 설정 '간단히'에서 빠진 칸 이름 줄 (12-09) — pnpm test
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { fullConfirmText } from '../src/shared/autoConfirm.ts'
import { setLang, t } from '../src/shared/i18n/index.ts'
import { FOLD_SECTIONS, SECTION_ID, SIMPLE_HIDDEN_ROWS, SIMPLE_SECTIONS, simpleHiddenRows } from '../src/renderer/features/settingsSections.ts'

const src = (p: string) => fs.readFileSync(path.join(import.meta.dirname, '..', p), 'utf8')

test('fullConfirmText: 제목은 메뉴바와 같은 dialog.autoFullAsk, "위험한 작업도 모두 승인됩니다"를 알린다 (알아서 하는 일 2줄 + 주의 1줄)', () => {
  setLang('ko')
  const full = fullConfirmText()
  assert.equal(full.title, t('dialog.autoFullAsk'))
  assert.equal(full.confirmLabel, '위험해도 모두 승인하기')
  assert.equal(full.does.length, 2)
  assert.equal(full.doesnt.length, 1)
  assert.match(full.desc, /위험한 작업도 모두 승인됩니다/)
  assert.match(t('dialog.autoFullWarn'), /위험한 작업도 모두 승인됩니다/, '메뉴바 확인 창도 같은 안내')
})

test('fullConfirmText: 4개 언어 모두 키 이름이 아닌 문장', () => {
  for (const lang of ['ko', 'en', 'ja', 'zh'] as const) {
    setLang(lang)
    const x = fullConfirmText()
    for (const s of [x.title, x.confirmLabel, x.desc, ...x.does, ...x.doesnt, t('dialog.autoFullWarn')]) assert.ok(s && !s.startsWith('uxd.') && !s.startsWith('dialog.') && !s.includes('{'), `${lang}: ${s}`)
  }
  setLang('ko')
})

test('확인 창은 기존 askConfirm 재사용: 켤 때만 확인하고 끄기는 바로. 기간 고르기 흔적은 없다', () => {
  const auto = src('src/renderer/features/AutoApprove.tsx')
  assert.match(auto, /function confirmFull\([\s\S]{0,200}askConfirm\(/)
  assert.ok(auto.includes('if (next && !(await confirmFull())) return'), '켤 때만 확인')
  for (const gone of ['askPlan', 'AUTO_HOURS', 'AUTO_TODAY_UNTIL', 'AUTO_DAILY_DEFAULT', "mode: 'hours'", "mode: 'daily'", "mode: 'today'"]) assert.ok(!auto.includes(gone), gone)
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
