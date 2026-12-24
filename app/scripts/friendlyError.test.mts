// 오류 원문 쉬운 말 갈래: 앱이 만든 한·중·일 문장은 그대로, 프로그램 원문은 쉬운 문장 + [자세히] — npm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { friendlyError, friendlyToastText, isPlainSentence } from '../src/shared/ipcError.ts'

const ipc = (m: string) => new Error(`Error invoking remote method 'x:y': ${m}`)

test('앱이 직접 만든 문장은 그대로 보인다', () => {
  assert.deepEqual(friendlyError(ipc('Error: 같은 이름의 매뉴얼이 이미 있어요. 다른 이름을 골라 주세요.'), '못 했어요'), { text: '같은 이름의 매뉴얼이 이미 있어요. 다른 이름을 골라 주세요.', raw: '' })
  assert.deepEqual(friendlyError(ipc('InvalidArgsError: 원격을 켜 주세요'), '못 했어요'), { text: '원격을 켜 주세요', raw: '' })
  assert.ok(isPlainSentence('同じ名前のチームがあります'))
})

test('프로그램 원문은 쉬운 문장 + 원문 따로', () => {
  assert.deepEqual(friendlyError(ipc('Error: spawn codex ENOENT'), '못 했어요'), { text: '못 했어요', raw: 'spawn codex ENOENT' })
  assert.deepEqual(friendlyError(new Error('SQLITE_BUSY: database is locked'), 'x'), { text: 'x', raw: 'SQLITE_BUSY: database is locked' })
  assert.deepEqual(friendlyError('Request failed with status code 529', 'x'), { text: 'x', raw: 'Request failed with status code 529' })
  // 한글 경로가 섞여도 기술 표시가 있으면 원문
  assert.equal(friendlyError(ipc("Error: ENOENT: no such file, open '/Users/조/문서.txt'"), 'x').text, 'x')
  assert.equal(friendlyError(ipc("TypeError: Cannot read properties of undefined (reading '팀')"), 'x').text, 'x')
})

test('main이 번역해 보낸 앱 문장은 영어 화면에서도 그대로 (known)', () => {
  const known = ['It is already past 18:00 today. Turn it on with "From now" or "Daily".']
  assert.deepEqual(friendlyError(ipc(`InvalidArgsError: ${known[0]}`), 'x', known), { text: known[0], raw: '' })
  // 목록에 없는 영어는 원문으로 접는다
  assert.deepEqual(friendlyError(ipc('Error: database is locked'), 'x', known), { text: 'x', raw: 'database is locked' })
})

test('글자로 넘긴 오류도 IPC 포장을 뗀다 (결재 상세의 지워진 결과물)', () => {
  const wrapped = (m: string) => ipc(`FileGoneError: ${m}`).message
  const ko = '이 버전을 찾지 못했어요. 파일이 지워졌을 수 있어요.'
  const en = 'Could not find this version. The file may have been deleted.'
  assert.deepEqual(friendlyError(wrapped(ko), '열지 못했어요', [ko]), { text: ko, raw: '' })
  assert.deepEqual(friendlyError(wrapped(en), 'Could not open it', [en]), { text: en, raw: '' })
  assert.deepEqual(friendlyError(ipc('Error: spawn open ENOENT').message, '열지 못했어요', [ko]), { text: '열지 못했어요', raw: 'spawn open ENOENT' })
})

test('빈 오류·오류 아닌 값은 쉬운 문장만', () => {
  assert.deepEqual(friendlyError(undefined, 'x'), { text: 'x', raw: '' })
  assert.deepEqual(friendlyError(new Error(''), 'x'), { text: 'x', raw: '' })
})

test('알림용은 쉬운 문장만 돌려주고 원문은 기록에', () => {
  const logged: unknown[] = []
  const warn = console.warn
  console.warn = (...a: unknown[]) => void logged.push(a)
  try {
    assert.equal(friendlyToastText(ipc('Error: EACCES: permission denied'), '못 했어요', 'test'), '못 했어요')
    assert.equal(friendlyToastText(ipc('Error: 이미 처리됐어요'), '못 했어요'), '이미 처리됐어요')
  } finally {
    console.warn = warn
  }
  assert.equal(logged.length, 1)
})
