// 돌려 보지 않은 코드 막기 · 확인하는 방법 붙이기 · 지난 지적 고르기 (다시 요청한 까닭 저장은 taskRequests.office.test.mts)
import assert from 'node:assert/strict'
import { register } from 'node:module'
import { test } from 'node:test'
import { withCheckerBrief } from '../src/shared/bigWork.ts'
import { t } from '../src/shared/i18n/index.ts'
import { knowledgeBrief, pastFeedback, type KnowledgeEntry } from '../src/shared/knowledge.ts'
import { isRunCommand, RUN_MIN_FILES, RUN_MIN_LINES, RunWatch } from '../src/shared/runWatch.ts'
import type { RuntimeEvent } from '../src/main/ai/types.ts'

const g = globalThis as unknown as { __electron: unknown }
g.__electron = { app: { getPath: () => '', getVersion: () => '0.0.0', getLocale: () => 'ko', getAppPath: () => process.cwd(), isPackaged: false, on() {} } }
register('./officeLoaderHooks.mjs', import.meta.url)
const { CodexRuntime } = await import('../src/main/ai/codex.ts')
const { toolOfItem } = await import('../src/main/ai/codexEvents.ts')

const code = (n: number) => Array.from({ length: n }, (_, i) => `const a${i} = ${i}`).join('\n')
const edit = (w: RunWatch, file = '/p/a.ts', n = RUN_MIN_LINES) => w.note('Edit', { file_path: file, old_string: 'x', new_string: code(n) })
const bash = (w: RunWatch, command: string) => w.note('Bash', { command })

test('돌린 명령과 보기만 한 명령을 가른다', () => {
  for (const c of ['npm test', 'pnpm run build', 'npx tsc --noEmit', 'node --test a.test.mjs', 'python3 app.py', './run.sh', 'cd app && node server.mjs', 'pytest -q', 'cargo test', 'curl -s localhost:3000', 'git add . && npm test', 'python3 -m unittest', 'NODE_ENV=test node a.mjs', 'node -e "import(\'./a.mjs\').then(m => console.log(m.f(1)))"']) assert.equal(isRunCommand(c), true, c)
  for (const c of ['ls -la', 'cat a.ts', 'git diff', 'git commit -m "npm test"', 'npm install', 'pnpm add x', 'cd app && grep -rn foo src', 'mkdir -p src', "sed -i '' 's/a/b/' a.ts", "cat > a.js <<'EOF'\nnode test.js\nEOF", "python3 - <<'EOF'\nopen('a.ts','w').write('x')\nEOF", '']) assert.equal(isRunCommand(c), false, c)
})

test('고치고 안 돌리면 한 번만 돌려보내고, 돌렸으면 그대로 끝낸다', () => {
  const w = new RunWatch()
  edit(w)
  bash(w, 'git diff')
  assert.equal(w.takeNudge(), true)
  assert.equal(w.takeNudge(), false, '한 턴에 한 번')
  w.reset()
  edit(w)
  bash(w, 'npm test')
  assert.equal(w.takeNudge(), false)
  edit(w)
  assert.equal(w.takeNudge(), true, '돌린 뒤 다시 고쳤으면 다시 본다')
})

test('명령으로 고친 것도 본다. 고치고 바로 돌리는 한 명령은 돌린 것', () => {
  const w = new RunWatch()
  bash(w, `cat > src/a.py <<'EOF'\n${code(12)}\nEOF`)
  assert.equal(w.takeNudge(), true)
  w.reset()
  bash(w, `cat > src/a.py <<'EOF'\n${code(12)}\nEOF\npython3 src/a.py`)
  assert.equal(w.takeNudge(), false)
  bash(w, `cat > /tmp/a.py <<'EOF'\n${code(12)}\nEOF`)
  assert.equal(w.takeNudge(), false, '임시 파일')
})

test('작은 수정·문서·꾸밈은 돌려보내지 않고, 꼼꼼하게면 작은 수정도 본다', () => {
  const w = new RunWatch()
  edit(w, '/p/a.ts', 2)
  for (const f of ['/p/README.md', '/p/a.css', '/p/data.json']) edit(w, f, 50)
  assert.equal(w.takeNudge(), false)
  assert.equal(w.takeNudge('careful'), true)
  w.reset()
  for (let i = 0; i < RUN_MIN_FILES; i++) edit(w, `/p/${i}.ts`, 1)
  assert.equal(w.takeNudge('fast'), true, '빠르게여도 스스로 한 번은 돌려 본다')
  for (const bad of [undefined, null, 'x', { file_path: 3 }]) w.note('Edit', bad)
})

test('화면을 봤으면 돌려 본 것이고, 누르기만 한 것은 아니다', () => {
  for (const [tool, want] of [['mcp__office-browser__browser_snapshot', false], ['mcp__office__capture_screen', false], ['mcp__office__report_image', true], ['Read', true]] as const) {
    const w = new RunWatch()
    edit(w, '/p/index.html')
    w.note(tool, {})
    assert.equal(w.takeNudge(), want, tool)
  }
})

test('확인을 맡기는 부탁에만 방법을 붙이고, 두 번 붙이지 않는다', () => {
  const input = { prompt: '요청 원문…\n[CHECK_RESULT]', model: 'opus' }
  const out = withCheckerBrief('Agent', input)!
  assert.equal(out.model, 'opus')
  assert.ok(String(out.prompt).startsWith(input.prompt) && String(out.prompt).endsWith(t('staff.checkerBrief')))
  assert.equal(withCheckerBrief('Agent', out), null)
  assert.equal(withCheckerBrief('Agent', { prompt: '자료 찾아 줘' }), null)
  assert.equal(withCheckerBrief('Bash', input), null)
  for (const lang of ['ko', 'en', 'ja', 'zh'] as const) {
    assert.match(t('staff.checkerBrief', {}, lang), /\[CHECK_RESULT[:：]/)
    assert.ok(t('staff.runNudge', {}, lang).length > 80)
  }
})

test('대화로 시킨 일: 비슷한 일의 지난 지적만 붙는다', () => {
  const e = (id: string, kind: KnowledgeEntry['kind'], title: string, body: string): KnowledgeEntry => ({ id, kind, title, body, tags: [], staffId: null, staffName: '', docPath: null, createdAt: 1, updatedAt: 1 })
  const all = [e('1', 'feedback', '주간 매출 보고서 만들기', '표에 전주 대비를 꼭 넣어 줘'), e('2', 'decision', '주간 매출 보고서 형식', 'PDF'), e('3', 'feedback', '로그인 화면 색', '파란색으로')]
  const text = pastFeedback(all, '이번 주간 매출 보고서도 만들어 줘')
  assert.ok(text.includes('전주 대비') && !text.includes('PDF') && !text.includes('파란색'))
  assert.equal(pastFeedback(all, '고마워'), '')
  assert.equal(pastFeedback(all, '점심 뭐 먹지'), '')
  assert.ok(knowledgeBrief(all).startsWith(t('knowledge.brief.header')))
})

// ── GPT(Codex) ──
test('Codex 파일 변경의 줄 수: 고친 파일은 +·- 줄, 새 파일은 모든 줄', () => {
  const lines = (diff: string) => toolOfItem({ type: 'fileChange', changes: [{ path: '/p/a.ts', diff }] })!.input.changed_lines
  assert.equal(lines('@@ -1,3 +1,3 @@\n a\n-b\n+c\n d'), 2)
  assert.equal(lines('a\nb\nc\n'), 3)
  assert.equal(toolOfItem({ type: 'fileChange', changes: [{ path: '/p/a.ts' }] })!.input.changed_lines, undefined)
})

function codex(answers: (string | null)[], startError = false) {
  const events: RuntimeEvent[] = []
  const sent: { method: string; params: { input: { text: string }[] } }[] = []
  const rt = new CodexRuntime((e) => events.push(e))
  const self = rt as unknown as Record<string, unknown> & { onMessage(m: unknown, gen: number): void; generation: number; inbox: unknown[]; turnActive: boolean }
  self.threadId = 'T'
  self.turnActive = true
  self.opts = { onTurnEnding: () => answers.shift() ?? null }
  self.call = async (method: string, params: never) => (sent.push({ method, params }), startError ? { error: { message: 'x' } } : { result: {} })
  const done = (status = 'completed') => self.onMessage({ method: 'turn/completed', params: { threadId: 'T', turn: { id: '1', status, items: [{ type: 'agentMessage', text: '끝', phase: 'final_answer' }] } } }, self.generation)
  const results = () => events.filter((e) => e.type === 'result').length
  return { self, sent, done, results }
}

test('Codex: 돌려보내면 끝난 것으로 알리지 않고 이어 하고, 한 지시에 한 번만', () => {
  const c = codex(['돌려 보세요', '또'])
  c.done()
  assert.equal(c.results(), 0)
  assert.equal(c.self.turnActive, true)
  assert.equal(c.sent.length, 1)
  assert.match(c.sent[0].params.input[0].text, /돌려 보세요/)
  c.done()
  assert.equal(c.results(), 1)
  assert.equal(c.self.turnActive, false)
})

test('Codex: 할 말이 없거나, 중단됐거나, 새 지시가 기다리면 그대로 끝낸다', () => {
  const none = codex([null])
  none.done()
  assert.equal(none.results(), 1)
  const cut = codex(['x'])
  cut.done('interrupted')
  assert.equal(cut.results(), 1)
  const busy = codex(['x'])
  busy.self.inbox.push({ id: '2', text: '새 지시', attachments: [] })
  busy.done()
  assert.equal(busy.results(), 1)
})

test('Codex: 이어 하기를 시작하지 못하면 원래대로 끝난 것으로 알린다', async () => {
  const c = codex(['x'], true)
  c.done()
  await new Promise((r) => setTimeout(r, 5))
  assert.equal(c.results(), 1)
  assert.equal(c.self.turnActive, false)
})
