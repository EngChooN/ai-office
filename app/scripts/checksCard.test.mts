// 확인 기록이 업무 카드에 남는다 — 보드에서 맡긴 일도, 대화로 시킨 일도 (엔진 없이 실제 Office·sqlite)
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { register } from 'node:module'
import { after, test } from 'node:test'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'checks-card-'))
process.env.HOME = path.join(root, 'home')
fs.mkdirSync(process.env.HOME)
const g = globalThis as unknown as { __electron: unknown }
g.__electron = {
  app: { getPath: () => root, getVersion: () => '0.0.0', getLocale: () => 'ko', getAppPath: () => process.cwd(), isPackaged: false, on() {} },
  net: { isOnline: () => false, fetch: () => assert.fail('시험에서는 AI 서버에 묻지 않는다') },
}
register('./officeLoaderHooks.mjs', import.meta.url)
const { Office } = await import('../src/main/office.ts')
const db = await import('../src/main/db.ts')

db.openDb()
const office = new Office({} as never)
office.start()
const inner = office as unknown as { origins: Map<string, unknown[]>; onChecks(id: string, r: object[]): void; tasks: Map<string, { checks?: object[] }> }
after(async () => {
  // 타이머를 끄고, 저장을 미뤄 둔 것까지 끝난 다음 닫는다
  office.stop()
  await new Promise((r) => setTimeout(r, 600))
  db.closeDb()
  fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 })
})

test('보드에서 맡긴 일과 대화로 시킨 일 모두 카드에 확인 기록이 남는다', () => {
  const team = office.createTeam('개발', '#888888')
  const { id } = office.hire({ name: '최개발', role: '개발', avatar: 0, provider: 'claude', model: 'sonnet', cwd: root, systemPrompt: '', approvalMode: 'acceptEdits', teamId: team.id } as never) as { id: string }
  const rounds = [{ startedAt: 1, endedAt: 2, issues: 3 }]
  for (const kind of ['task', 'chat']) {
    const card = office.createTask({ title: kind, detail: '', teamId: team.id } as never) as { id: string }
    inner.origins.set(id, [kind === 'task' ? { kind, taskId: card.id } : { kind, cardId: card.id }])
    inner.onChecks(id, rounds)
    assert.deepEqual(inner.tasks.get(card.id)?.checks, rounds, kind)
  }
  inner.origins.set(id, [{ kind: 'chat' }])
  assert.doesNotThrow(() => inner.onChecks(id, rounds), '카드 없는 대화')
})
