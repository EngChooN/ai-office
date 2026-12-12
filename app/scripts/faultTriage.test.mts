// 고장 도우미 분류·로그 가리기 — node --test --disable-warning=MODULE_TYPELESS_PACKAGE_JSON scripts/faultTriage.test.mts
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { classifyFault, redactLog, StderrRing, faultInfoOf } from '../src/shared/faultTriage.ts'
import { DICT } from '../src/shared/i18n/dict/index.ts'

const kind = (i: Parameters<typeof classifyFault>[0]) => classifyFault(i).kind

test('이슈 #22·#23 입력이 D·E·H로 나뉜다', () => {
  assert.equal(kind({ exitCode: 1073807364 }), 'D')
  assert.equal(kind({ exitCode: 15 }), 'D')
  assert.equal(kind({ exitCode: null, signal: 'SIGTERM' }), 'D')
  assert.equal(kind({ exitCode: 1, quickRepeat: 2 }), 'E')
  assert.equal(kind({ exitCode: 1, quickRepeat: 1 }), 'J')
  assert.equal(kind({ renderGone: true }), 'H')
  assert.equal(kind({ renderGone: true, exitCode: 15 }), 'H')
})

test('문구로 A·B·C·F·G·I·J', () => {
  assert.equal(kind({ spawnError: 'spawn codex ENOENT' }), 'F')
  assert.equal(kind({ stderrTail: 'You hit the usage limit' }), 'B')
  assert.equal(kind({ message: 'HTTP 429 Too Many Requests' }), 'B')
  assert.equal(kind({ message: '401 Unauthorized' }), 'A')
  assert.equal(kind({ stderrTail: 'Not logged in' }), 'A')
  for (const m of ['connect ECONNREFUSED 1.2.3.4:443', 'ETIMEDOUT', 'getaddrinfo ENOTFOUND api.x.com']) assert.equal(kind({ stderrTail: m }), 'C')
  assert.equal(kind({ message: '다른 직원이 공용 브라우저 로그인을 쓰는 중' }), 'G')
  assert.equal(kind({ message: 'Browser is already in use for /x/profile' }), 'G')
  assert.equal(kind({ message: '401', serviceId: 'notion' }), 'I')
  assert.equal(kind({ message: 'weird' }), 'J')
  assert.equal(kind({}), 'J')
})

test('결과에 코드 slug·버튼·값이 들어간다', () => {
  const r = classifyFault({ exitCode: 1073807364 })
  assert.equal(r.code, 'killed')
  assert.deepEqual(r.actions, ['restart', 'check', 'report'])
  assert.equal(r.params.exitCode, '1073807364')
  assert.equal(classifyFault({ message: 'usage limit' }).actions.includes('autoRetryAt'), true)
  // 사용 한도: 시각을 몰라 자동 다시 시작이 빠져도 [기다릴게요](later)는 남는다
  assert.deepEqual(classifyFault({ message: 'usage limit' }).actions, ['autoRetryAt', 'switchProvider', 'later'])
})

test('이메일·키·토큰·사용자 폴더명이 가려진다', () => {
  const raw = 'user a.b@corp.com key sk-ant-abcdef1234567890 ghp_abcdefghij1234567890 Authorization: Bearer abc.def-ghi123456 at /Users/joonyoung/app and C:\\Users\\홍길동\\AppData and /home/bob/x'
  const out = redactLog(raw)
  for (const s of ['corp.com', 'sk-ant', 'ghp_', 'abc.def-ghi', 'joonyoung', '홍길동', 'bob']) assert.equal(out.includes(s), false, s)
  assert.match(out, /\/Users\/\[user\]\/app/)
  assert.equal(redactLog('plain line 42'), 'plain line 42')
})

test('StderrRing은 마지막 N줄만 가려서 돌려준다', () => {
  const r = new StderrRing(3)
  r.push('a\nb\nc\n')
  r.push('d\ne@x.io\n')
  assert.equal(r.tail(), 'c\nd\n[email]')
  r.push('tail without newline')
  assert.equal(r.tail(2), '[email]\ntail without newline')
  assert.equal(faultInfoOf({ exitCode: 1, stderrTail: r.tail() }).lastLines.includes('x.io'), false)
})

test('분류별 화면 문구가 4개 언어로 있다', () => {
  for (const k of 'ABCDEFGHIJ') for (const f of ['title', 'body']) {
    const e = DICT[`fault.${k}.${f}` as keyof typeof DICT]
    for (const l of ['ko', 'en', 'ja', 'zh'] as const) assert.ok(e[l], `${k}.${f}.${l}`)
  }
})

// ── 이슈 #23·#24: Codex 종료 문구 ──
import { codexExitText } from '../src/shared/codexExit.ts'
import { retryTimeOf } from '../src/shared/faultTriage.ts'

test('Codex 종료: 사용량 한도는 다시 쓸 시각과 함께 쉬운 말로', () => {
  const tail = "ERROR: You've hit your usage limit. Upgrade to Pro or try again at 8:40 PM."
  assert.equal(retryTimeOf(tail), '8:40 PM')
  assert.equal(classifyFault({ exitCode: 1, stderrTail: tail }).params.retryAt, '8:40 PM')
  const ko = codexExitText({ exitCode: 1, stderrTail: tail }, 'ko')
  assert.match(ko, /사용량 한도/)
  assert.match(ko, /8:40 PM/)
  assert.doesNotMatch(ko, /종료됐습니다/)
  assert.match(codexExitText({ exitCode: 1, stderrTail: tail }, 'en'), /8:40 PM/)
  assert.match(codexExitText({ exitCode: 1, stderrTail: 'usage limit reached' }, 'ko'), /한도가 풀릴 때까지/)
})

test('Codex 종료: 로그인·윈도우 강제 종료·신호·알 수 없음', () => {
  assert.match(codexExitText({ exitCode: 1, stderrTail: 'Not logged in' }, 'ko'), /로그인/)
  const win = codexExitText({ exitCode: 1073807364 }, 'ko')
  assert.match(win, /윈도우/)
  assert.match(win, /1073807364/)
  assert.match(codexExitText({ exitCode: 1073807364 }, 'en'), /Windows/)
  assert.doesNotMatch(codexExitText({ exitCode: null, signal: 'SIGTERM' }, 'ko'), /윈도우/)
  assert.match(codexExitText({ exitCode: 1, stderrTail: 'error: unexpected argument --foo' }, 'ko'), /마지막 기록: error: unexpected argument --foo/)
  assert.match(codexExitText({ exitCode: 1 }, 'ko'), /자세히 보기/)
  assert.match(codexExitText({ exitCode: 1, quickRepeat: 3 }, 'ko'), /계속 꺼져요/)
})

test('Codex 종료 문구는 4개 언어 모두 있다', () => {
  for (const lang of ['ko', 'en', 'ja', 'zh'] as const) for (const inp of [{ exitCode: 1 }, { exitCode: 1073807364 }, { exitCode: 1, stderrTail: 'usage limit try again at 8:40 PM' }])
    assert.doesNotMatch(codexExitText(inp, lang), /fault\.exit\./)
})
