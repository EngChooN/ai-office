import { test } from 'node:test'
import assert from 'node:assert/strict'
import { companyFieldMax, companyStateOf, isCompanyDirty } from '../src/shared/companyUi.ts'
import { COMPANY_TEXT_MAX, EMPTY_COMPANY } from '../src/shared/companyInfo.ts'

const daon = { name: '다온상점', work: '생활용품 판매', customers: '매장 방문 고객', tone: '휴무 안내는 짧고 정중하게' }

test('칸 최대 글자 = 상한 - 다른 칸 합계', () => {
  assert.equal(companyFieldMax(EMPTY_COMPANY, 'name'), COMPANY_TEXT_MAX)
  const others = daon.work.length + daon.customers.length + daon.tone.length
  assert.equal(companyFieldMax(daon, 'name'), COMPANY_TEXT_MAX - others)
  const full = { ...EMPTY_COMPANY, tone: 'a'.repeat(COMPANY_TEXT_MAX) }
  assert.equal(companyFieldMax(full, 'name'), 0)
})

test('앞뒤 빈칸만 다르면 고친 것이 아니다', () => {
  assert.equal(isCompanyDirty({ ...daon, name: ' 다온상점 ' }, daon), false)
  assert.equal(isCompanyDirty({ ...daon, name: '다온' }, daon), true)
})

test('저장 버튼·안내 줄', () => {
  assert.deepEqual(companyStateOf(EMPTY_COMPANY, EMPTY_COMPANY, null), { canSave: false, note: null })
  assert.deepEqual(companyStateOf(daon, EMPTY_COMPANY, null), { canSave: true, note: 'dirty' })
  assert.deepEqual(companyStateOf(daon, daon, 'saved'), { canSave: false, note: 'saved' })
  assert.deepEqual(companyStateOf(daon, EMPTY_COMPANY, 'fail'), { canSave: true, note: 'fail' })
  // 비우고 저장하는 것도 저장 (비우면 새 대화에 안 붙는다)
  assert.deepEqual(companyStateOf(EMPTY_COMPANY, daon, null), { canSave: true, note: 'dirty' })
})

test('회사 정보: 500자 경계에서 이모지가 반쪽으로 잘리지 않는다', async () => {
  const { sanitizeCompany: sc } = await import('../src/shared/companyInfo.ts')
  const out = sc({ name: 'a'.repeat(499) + '😀', work: '', customers: '', tone: '' })
  assert.equal(out.name, 'a'.repeat(499))
  assert.equal(sc({ name: 'a'.repeat(498) + '😀' }).name, 'a'.repeat(498) + '😀')
})
