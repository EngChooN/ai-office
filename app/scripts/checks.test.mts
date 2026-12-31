// 확인 과정 기록: 실제 신호로만 회차를 세고, 모르면 모른다고 둔다 · 빠르게/꼼꼼하게 · 직원의 실제 기록
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BigWorkWatch } from '../src/shared/bigWork.ts'
import { CHECK_MARK, checkOutcome, checkStage, CheckWatch, isEditCommand, issuesIn, parseChecks, skillOf } from '../src/shared/checks.ts'
import { DICT } from '../src/shared/i18n/dict/index.ts'
import { t } from '../src/shared/i18n/index.ts'

const ask = { prompt: `확인해 줘. 맨 마지막 줄에는 [${CHECK_MARK}: 찾은 문제 수]만` }

test('도우미의 마지막 숫자를 읽는다', () => {
  assert.equal(issuesIn('1) 겹침\n2) 시간\n[CHECK_RESULT: 2]'), 2)
  assert.equal(issuesIn('**CHECK_RESULT: 0**'), 0)
  assert.equal(issuesIn('CHECK_RESULT: 찾은 문제 수'), null)
  assert.equal(issuesIn('문제 3개'), null)
})

test('찾고 → 고치고 → 다시 통과', () => {
  const w = new CheckWatch()
  assert.equal(w.tool('Agent', { prompt: '자료 찾아 줘' }, 1), null)
  assert.equal(checkStage(w.tool('Agent', ask, 10)!), 'checking')
  assert.equal(w.helpers(true, 11), null)
  assert.equal(checkStage(w.helperSaid('CHECK_RESULT: 2', 20)!), 'found')
  assert.equal(w.helpers(false, 21), null)
  assert.deepEqual(checkOutcome(w.rounds), { kind: 'found', n: 2 })
  assert.equal(w.tool('Read', {}, 22), null)
  w.tool('Edit', {}, 23)
  assert.deepEqual(checkOutcome(w.rounds), { kind: 'fixed', n: 2 })
  w.tool('Agent', ask, 30)
  assert.equal(checkOutcome(w.rounds), null, '확인하는 중에는 결과를 말하지 않는다')
  w.helpers(true, 31)
  w.helperSaid('CHECK_RESULT: 0', 40)
  assert.deepEqual(checkOutcome(w.rounds), { kind: 'recheck', n: 2 })
  assert.deepEqual(parseChecks(JSON.parse(JSON.stringify(w.rounds))), w.rounds)
})

test('명령으로 고쳐도 고친 것이고, 시험만 돌린 명령은 아니다', () => {
  for (const c of ["sed -i '' 's/a/b/' src/app.ts", "python3 - <<'EOF'\nfrom pathlib import Path\nPath('a.ts').write_text('x')\nEOF", "cat > server.js <<'EOF'\nx\nEOF", 'node -e "require(\'fs\').writeFileSync(\'a.js\', \'x\')"', 'git apply fix.diff']) assert.equal(isEditCommand(c), true, c)
  for (const c of ['npm test', 'npm test > /tmp/log.txt 2>&1', 'node -e "fetch(\'http://localhost:3000\').then(r => console.log(r.status))"', 'grep -n x src/app.ts', "python3 - <<'EOF'\nimport sys\nsys.stdout.write('ok')\nEOF", "sed -n 1,20p a.ts"]) assert.equal(isEditCommand(c), false, c)
  const w = new CheckWatch()
  w.tool('Agent', ask, 1)
  w.helperSaid('CHECK_RESULT: 3', 2)
  assert.equal(w.tool('Bash', { command: 'npm test' }, 3), null)
  w.tool('Bash', { command: "sed -i '' 's/a/b/' src/app.ts" }, 4)
  assert.deepEqual(checkOutcome(w.rounds), { kind: 'fixed', n: 3 })
})

test('결과를 못 읽으면 모른다 · 시작도 못 했으면 없던 일', () => {
  const w = new CheckWatch()
  w.tool('Agent', ask, 1)
  w.helpers(true, 2)
  assert.equal(checkStage(w.helpers(false, 3)!), 'unknown')
  assert.equal(checkOutcome(w.rounds), null)
  const x = new CheckWatch()
  x.tool('Agent', ask, 1)
  assert.equal(x.helpers(false, 2), null, '아직 돌지 않은 확인을 다른 도우미의 끝으로 닫지 않는다')
  assert.deepEqual(x.settle(3), [])
  assert.equal(x.reset(), false)
})

test('지침이 네 언어 모두 표시를 적게 한다', () => {
  for (const lang of ['ko', 'en', 'ja', 'zh'] as const) assert.ok(t('staff.checkerBrief', {}, lang).includes(CHECK_MARK) && t('staff.checkerMark', {}, lang).includes(CHECK_MARK), lang)
  for (const [key, e] of Object.entries(DICT)) if (/^(check|away|skill|simple|wk\.pace|d3\.check)\./.test(key)) for (const lang of ['ko', 'en', 'ja', 'zh'] as const) assert.ok(e[lang], `${key} ${lang}`)
})

test('빠르게는 돌려보내지 않고, 꼼꼼하게는 작은 코드도 한 번 돌려보낸다', () => {
  const small = () => {
    const w = new BigWorkWatch()
    w.note('Write', { file_path: '/p/a.ts', content: 'a' })
    return w
  }
  const big = new BigWorkWatch()
  big.note('Write', { file_path: '/p/a.ts', content: 'a\n'.repeat(900) })
  assert.equal(big.takeNudge('fast'), false)
  assert.equal(small().takeNudge(), false)
  const w = small()
  assert.equal(w.takeNudge('careful'), true)
  assert.equal(w.takeNudge('careful'), false)
  assert.equal(new BigWorkWatch().takeNudge('careful'), false, '코드를 쓰지 않은 답은 그대로')
})

test('직원 기록은 실제 카드에서만 센다', () => {
  const h = (ms: number) => [{ state: 'working' as const, at: 0 }, { state: 'review' as const, at: ms }]
  const card = (x: object) => ({ assigneeId: 'a', status: 'done' as const, ...x })
  const s = skillOf('a', [
    card({ history: h(60_000), checks: [{ startedAt: 1, endedAt: 2, issues: 0 }] }),
    card({ history: h(180_000), checks: [{ startedAt: 1, endedAt: 2, issues: 2, isFixed: true }, { startedAt: 3, endedAt: 4, issues: 0 }] }),
    card({ history: h(300_000), checks: [{ startedAt: 1, endedAt: 2, issues: null }], reworkAt: 5 }),
    card({ isPractice: true }),
    { assigneeId: 'b', status: 'done' },
    { assigneeId: 'a', status: 'doing' },
  ])
  assert.deepEqual(s, { done: 3, accepted: 2, checked: 2, firstPass: 1, minutesMs: 180_000 })
  assert.equal(skillOf('z', []).minutesMs, null)
})
