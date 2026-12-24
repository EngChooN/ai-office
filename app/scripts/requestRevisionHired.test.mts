import test from 'node:test'
import assert from 'node:assert/strict'
import { t } from '../src/shared/i18n/index.ts'

test('수정 요청 문구에 사유가 들어간다 (즉시 반려 문구와 다르다)', () => {
  const revise = t('staff.deny.revise', { reason: '제목을 더 짧게' })
  assert.match(revise, /제목을 더 짧게/)
  assert.notEqual(revise, t('staff.deny.rejected'))
})
