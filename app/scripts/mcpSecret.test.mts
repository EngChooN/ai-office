// 연결 도구 접속 키 암호화 저장 — 가짜 보관함으로 암호화·복호화·옮기기·보관함 없음을 확인한다
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ENC_PREFIX, migrateMcpRaw, openMcpRaw, rawToBackUp, sealMcpRaw, type SecretBox } from '../src/main/mcpSecret.ts'
import { loadCustomMcp } from '../src/shared/customMcp.ts'

/** 글자를 뒤집고 'X'를 붙이는 가짜 보관함 */
const fakeBox = (available = true): SecretBox => ({
  available: () => available,
  encrypt: (t) => Buffer.from('X' + [...t].reverse().join('')),
  decrypt: (d) => {
    const s = d.toString()
    if (!s.startsWith('X')) throw new Error('bad data')
    return [...s.slice(1)].reverse().join('')
  },
})
const logs: string[] = []
const log = (m: string) => logs.push(m)

const plain = JSON.stringify([{ name: 'github', config: { type: 'http', url: 'https://x.test/mcp', headers: { Authorization: 'Bearer SECRET-TOKEN' } }, addedAt: 5 }])

test('암호화해 저장하면 키가 겉으로 안 보이고 읽으면 그대로 돌아온다', () => {
  const sealed = sealMcpRaw(plain, fakeBox(), log)
  assert.ok(sealed.startsWith(ENC_PREFIX))
  assert.ok(!sealed.includes('SECRET-TOKEN'))
  assert.equal(openMcpRaw(sealed, fakeBox(), log), plain)
  assert.equal(loadCustomMcp(openMcpRaw(sealed, fakeBox(), log))[0].config.type, 'http')
})

test('예전 평문은 그대로 읽힌다', () => {
  assert.equal(openMcpRaw(plain, fakeBox(), log), plain)
  assert.equal(openMcpRaw(null, fakeBox(), log), null)
})

test('옮기기: 평문은 암호화로 바뀌고, 되풀이하면 아무것도 안 한다', () => {
  const sealed = migrateMcpRaw(plain, fakeBox(), log)
  assert.ok(sealed && sealed.startsWith(ENC_PREFIX) && !sealed.includes('SECRET-TOKEN'))
  assert.equal(openMcpRaw(sealed, fakeBox(), log), plain)
  assert.equal(migrateMcpRaw(sealed, fakeBox(), log), null)
  assert.equal(migrateMcpRaw(null, fakeBox(), log), null)
})

test('보관함이 없으면 평문 그대로 저장·유지하고 기록을 남긴다', () => {
  logs.length = 0
  assert.equal(sealMcpRaw(plain, fakeBox(false), log), plain)
  assert.equal(migrateMcpRaw(plain, fakeBox(false), log), null)
  assert.ok(logs.length >= 1)
})

test('암호화된 목록을 못 풀면 null과 기록 (저장소를 덮어쓰지 않도록 옮기기는 건드리지 않는다)', () => {
  logs.length = 0
  const sealed = sealMcpRaw(plain, fakeBox(), log)
  assert.equal(openMcpRaw(sealed, fakeBox(false), log), null)
  assert.equal(openMcpRaw(ENC_PREFIX + Buffer.from('garbage').toString('base64'), fakeBox(), log), null)
  assert.equal(migrateMcpRaw(sealed, fakeBox(), log), null)
  assert.ok(logs.length >= 2)
})

test('암호화 중 오류가 나도 키를 잃지 않고 평문으로 둔다', () => {
  const broken: SecretBox = { ...fakeBox(), encrypt: () => { throw new Error('boom') } }
  assert.equal(sealMcpRaw(plain, broken, log), plain)
  assert.equal(migrateMcpRaw(plain, broken, log), null)
})

test('풀 수 없는 암호문은 덮어쓰기 전에 백업 대상이 되고, 풀 수 있거나 평문이면 아니다', () => {
  // 다른 PC의 보관함으로 암호화된 것을 흉내: 이쪽 보관함은 못 푼다
  const foreign = ENC_PREFIX + Buffer.from('garbage').toString('base64')
  assert.equal(rawToBackUp(foreign, fakeBox(), log), foreign)
  assert.equal(rawToBackUp(sealMcpRaw(plain, fakeBox(), log), fakeBox(), log), null)
  assert.equal(rawToBackUp(plain, fakeBox(), log), null)
  assert.equal(rawToBackUp(null, fakeBox(), log), null)
  // 보관함이 없어 못 푸는 경우도 백업
  const sealed = sealMcpRaw(plain, fakeBox(), log)
  assert.equal(rawToBackUp(sealed, fakeBox(false), log), sealed)
})

test('복호화 실패 → 저장 → 원래 암호문이 백업에 남고, 두 번째 저장은 백업을 덮지 않는다', () => {
  // db의 setting 두 칸을 흉내 내는 저장소로 equipment의 저장 흐름을 그대로 따라 한다
  const store: { main: string | null; backup: string | null } = { main: ENC_PREFIX + Buffer.from('garbage').toString('base64'), backup: null }
  const original = store.main
  const save = (list: unknown[]) => {
    const lost = rawToBackUp(store.main, fakeBox(), log)
    if (lost && store.backup === null) store.backup = lost // db의 ON CONFLICT DO NOTHING
    store.main = sealMcpRaw(JSON.stringify(list), fakeBox(), log)
  }
  assert.equal(openMcpRaw(store.main, fakeBox(), log), null)
  save([])
  assert.equal(store.backup, original)
  save([{ name: 'a' }]) // 이제 풀 수 있는 목록이라 백업 대상 아님
  assert.equal(store.backup, original)
})
