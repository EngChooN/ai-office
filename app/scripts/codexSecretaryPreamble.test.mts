// GPT 비서: 도구를 부르기 전의 예고 한 줄("~살펴볼게요")은 답에 남기지 않고, 답 본문은 그대로 둔다.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { register } from 'node:module'
import { after, test } from 'node:test'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'codex-preamble-'))
after(() => fs.rmSync(root, { recursive: true, force: true }))
process.env.HOME = path.join(root, 'home')
fs.mkdirSync(process.env.HOME)

// 가짜 Codex 프로그램: turn/start를 받으면 FAKE_ITEMS의 답 글들을 차례로 알리고 턴을 끝낸다
const codexDir = path.join(root, 'codex')
fs.mkdirSync(path.join(codexDir, 'bin'), { recursive: true })
const fakeBin = path.join(codexDir, 'bin', process.platform === 'win32' ? 'codex-app-server.exe' : 'codex-app-server')
fs.writeFileSync(fakeBin, `#!${process.execPath}
const out = (m) => process.stdout.write(JSON.stringify(m) + '\\n')
let buf = ''
process.stdin.on('data', (c) => {
  buf += c
  let i
  while ((i = buf.indexOf('\\n')) >= 0) {
    const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1)
    if (m.id === undefined) continue
    out({ id: m.id, result: m.method === 'thread/start' ? { thread: { id: 'thr' } } : {} })
    if (m.method !== 'turn/start') continue
    const items = JSON.parse(process.env.FAKE_ITEMS)
    for (const item of items) out({ method: 'item/completed', params: { threadId: 'thr', item: { type: 'agentMessage', ...item } } })
    out({ method: 'turn/completed', params: { threadId: 'thr', turn: { status: 'completed', items: [] } } })
  }
})
`)
fs.chmodSync(fakeBin, 0o755)
process.env.AI_OFFICE_CODEX_DIR = codexDir

const g = globalThis as unknown as { __electron: unknown }
g.__electron = {
  app: { getPath: () => root, getVersion: () => '0.0.0', getLocale: () => 'ko', getAppPath: () => process.cwd(), isPackaged: false, on() {} },
  safeStorage: { isEncryptionAvailable: () => false },
  net: { isOnline: () => true, fetch: () => assert.fail('시험에서는 AI 서버에 묻지 않는다') },
}
register('./officeLoaderHooks.mjs', import.meta.url)
const { CodexBackend } = await import('../src/main/ai/codexBackend.ts')

const say = async (items: { text: string; phase?: string }[]) => {
  process.env.FAKE_ITEMS = JSON.stringify(items)
  const run = new CodexBackend().secretary({ prompt: '질문', system: '', cwd: root, tier: 'standard', maxTurns: 5, maxBudgetUsd: 1, toolsName: 's', tools: { command: 'x' }, webSearch: true })
  const texts: string[] = []
  for await (const e of run.events) if (e.type === 'text') texts.push(e.text)
  return texts
}
const commentary = (text: string) => ({ phase: 'commentary', text })
const final = (text: string) => ({ phase: 'final_answer', text })

test('예고 한 줄은 버리고 답 본문과 출처 링크는 그대로 둔다', { skip: process.platform === 'win32' }, async () => {
  const answer = '예금은 A가 나아요.\n\n- 금리가 높아요 [출처: 은행](https://example.com)'
  assert.deepEqual(await say([commentary('최신 금리를 살펴볼게요.'), commentary('한 번 더 확인할게요.'), final(answer)]), [answer])
})

test('중간 말이라도 여러 줄·링크·긴 글은 답일 수 있어 남긴다', { skip: process.platform === 'win32' }, async () => {
  for (const text of ['첫 줄\n둘째 줄', '[결재함 열기](#view=inbox)에서 볼 수 있어요.', '가'.repeat(201)]) assert.deepEqual(await say([commentary(text), final('끝')]), [text, '끝'])
})

test('답이 따로 없으면 중간 말을 지우지 않는다', { skip: process.platform === 'win32' }, async () => {
  assert.deepEqual([...new Set(await say([commentary('살펴볼게요.')]))], ['살펴볼게요.'])
})

test('phase가 없는 답은 그대로 둔다', { skip: process.platform === 'win32' }, async () => {
  assert.deepEqual(await say([{ text: '네, 돼요.' }]), ['네, 돼요.'])
})
