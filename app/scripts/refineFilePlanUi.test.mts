// 시안 4번 '지시문으로 다듬기'·10번 '이 파일로 계획 만들기' 화면 판단 (shared/refineFilePlanUi)
// node --test --disable-warning=MODULE_TYPELESS_PACKAGE_JSON scripts/refineFilePlanUi.test.mts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { appendRequest, BIG_FILE_BYTES, filePlanButtonKind, filePlanFill, isBigFile, isRefineFresh, middleEllipsis, refineLockOf, toOneLine } from '../src/shared/refineFilePlanUi.ts'
import { REFINE_INPUT_MAX } from '../src/shared/refineInstruction.ts'
import { DICT } from '../src/shared/i18n/dict/index.ts'

test('다듬기 잠금: 빈칸·공백만·너무 긺·다듬는 중', () => {
  assert.equal(refineLockOf('', false), 'empty')
  assert.equal(refineLockOf('   \n ', false), 'empty')
  assert.equal(refineLockOf('금요일 휴무 공지', false), null)
  assert.equal(refineLockOf('가'.repeat(REFINE_INPUT_MAX), false), null)
  assert.equal(refineLockOf('가'.repeat(REFINE_INPUT_MAX + 1), false), 'tooLong')
  // 다듬는 중이면 글이 있어도 잠금 (중복 클릭 막기)
  assert.equal(refineLockOf('금요일 휴무 공지', true), 'busy')
})

test('결과는 그때 원문과 지금 글이 같을 때만 보인다 (원문을 고치면 초안 닫기)', () => {
  assert.equal(isRefineFresh('금요일 휴무 공지', '금요일 휴무 공지'), true)
  assert.equal(isRefineFresh('금요일 휴무 공지', '금요일 휴무 공지!'), false)
  assert.equal(isRefineFresh(null, ''), false)
})

test('한 줄 입력칸에 넣을 글: 줄바꿈은 띄어쓰기, 빈 줄은 뺀다', () => {
  assert.equal(toOneLine('첫 줄\n\n  둘째 줄 \r\n셋째'), '첫 줄 둘째 줄 셋째')
  assert.equal(toOneLine('한 줄'), '한 줄')
})

test('가운데 줄임: 앞쪽과 끝+확장자를 남기고, 짧으면 그대로', () => {
  assert.equal(middleEllipsis('휴무 안내 대상.xlsx', 20), '휴무 안내 대상.xlsx')
  const long = '금요일 휴무 안내 대상 고객 명단 정리본 최종.xlsx'
  const s = middleEllipsis(long, 20)
  assert.ok([...s].length <= 20, s)
  assert.ok(s.startsWith('금요일 휴무'), s)
  assert.ok(s.endsWith('최종.xlsx'), s)
  assert.ok(s.includes('…'), s)
  // 확장자가 없거나 아주 긴 꼬리면 그냥 글자로 자른다
  const noExt = middleEllipsis('가'.repeat(40), 12)
  assert.equal([...noExt].length, 12)
  assert.ok(noExt.includes('…'))
  // 이모지 같은 두 칸 글자를 반으로 자르지 않는다
  assert.ok(!middleEllipsis('😀'.repeat(30) + '.png', 10).includes('�'))
})

test('큰 파일 기준 10MB', () => {
  assert.equal(BIG_FILE_BYTES, 10 * 1024 * 1024)
  assert.equal(isBigFile(BIG_FILE_BYTES - 1), false)
  assert.equal(isBigFile(BIG_FILE_BYTES), true)
  assert.equal(isBigFile(undefined), false)
})

test('계획 버튼: 첨부 없으면 숨김, 1개·여러 개', () => {
  assert.equal(filePlanButtonKind(0), 'hidden')
  assert.equal(filePlanButtonKind(1), 'one')
  assert.equal(filePlanButtonKind(3), 'many')
})

test('계획 요청 채우기: 빈칸이면 채우고, 글이 있으면 묻고, 이미 있으면 그대로', () => {
  const req = '이 파일을 읽고 할 일을 계획으로 나눠 주세요'
  assert.deepEqual(filePlanFill('', req), { kind: 'fill', text: req })
  assert.deepEqual(filePlanFill('  ', req), { kind: 'fill', text: req })
  assert.deepEqual(filePlanFill('금요일 휴무 공지', req), { kind: 'ask' })
  assert.deepEqual(filePlanFill(`금요일 휴무 공지 ${req}`, req), { kind: 'already' })
  assert.equal(appendRequest('금요일 휴무 공지  ', req), `금요일 휴무 공지 ${req}`)
  assert.equal(appendRequest('', req), req)
})

test('글귀: refine.·filePlan. 네 언어 모두 있고 시안 문구 그대로', () => {
  const keys = Object.keys(DICT).filter((k) => k.startsWith('refine.') || k.startsWith('filePlan.'))
  assert.ok(keys.length >= 20)
  for (const k of keys) for (const l of ['ko', 'en', 'ja', 'zh'] as const) assert.ok((DICT as Record<string, Record<string, string>>)[k][l], `${k} ${l}`)
  const d = DICT as Record<string, { ko: string }>
  assert.equal(d['refine.costNote'].ko, '누를 때만 AI를 써요')
  assert.equal(d['refine.fail'].ko, '다듬지 못했어요. 원문은 그대로예요.')
  assert.equal(d['filePlan.fill.one'].ko, '이 파일을 읽고 할 일을 계획으로 나눠 주세요')
  assert.equal(d['filePlan.big'].ko, '큰 파일은 AI를 더 많이 써요')
})

test('다듬기 시간 제한: 넘으면 timeout, 안 넘으면 값', async () => {
  const { withRefineTimeout } = await import('../src/shared/refineFilePlanUi.ts')
  assert.equal(await withRefineTimeout(Promise.resolve('ok'), 50), 'ok')
  await assert.rejects(withRefineTimeout(new Promise(() => {}), 10), /timeout/)
  await assert.rejects(withRefineTimeout(Promise.reject(new Error('boom')), 50), /boom/)
})
