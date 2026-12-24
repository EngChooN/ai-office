// 연결 도구 추천 카드(D2): 카드 2개(github·linear)·https 주소·영문 이름, 이름 자동(deriveMcpName), 접속 키→헤더 — pnpm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MCP_NAME_MAX, MCP_PRESETS, buildAuthHeaders, deriveMcpName, presetOfUrl } from '../src/shared/mcpPresets.ts'
import { checkName, parseCustomMcp } from '../src/shared/customMcp.ts'

test('추천 카드는 정확히 github·linear 두 개 (Notion은 카드에 없다)', () => {
  assert.deepEqual(MCP_PRESETS.map((p) => p.id), ['github', 'linear'])
  assert.deepEqual(MCP_PRESETS.map((p) => p.name), ['github', 'linear'])
  assert.ok(!MCP_PRESETS.some((p) => /notion/i.test(p.id) || /notion/i.test(p.name) || /notion/i.test(p.url)))
})

test('카드 주소는 모두 https이고, 이름은 앱 이름 규칙을 통과하며 저장 검사도 통과한다', () => {
  for (const p of MCP_PRESETS) {
    assert.equal(new URL(p.url).protocol, 'https:', p.id)
    assert.equal(checkName(p.name), p.name)
    assert.match(p.name, /^[a-z0-9-]{1,64}$/)
    const [saved] = parseCustomMcp({ kind: 'url', name: p.name, url: p.url, headers: buildAuthHeaders('test-key', p.authStyle) }, 0)
    assert.deepEqual(saved.config, { type: 'http', url: p.url, headers: { Authorization: 'Bearer test-key' } })
  }
  // 강백엔 목록에서 공식 문서로 확인된 주소 그대로
  assert.equal(presetOfUrl('https://api.githubcopilot.com/mcp/')?.id, 'github')
  assert.equal(presetOfUrl('https://mcp.linear.app/mcp')?.id, 'linear')
})

test('키 발급 링크는 확인된 카드만 — Linear는 발급 화면 주소가 "확인 필요"라 링크 없음', () => {
  const byId = Object.fromEntries(MCP_PRESETS.map((p) => [p.id, p]))
  assert.equal(byId.github.keyUrl, 'https://github.com/settings/personal-access-tokens/new')
  assert.equal(byId.linear.keyUrl, undefined)
  for (const p of MCP_PRESETS) if (p.keyUrl) assert.equal(new URL(p.keyUrl).protocol, 'https:')
})

test('deriveMcpName: 주소 → 대표 도메인 한 칸 (하위 도메인·경로 제거)', () => {
  assert.equal(deriveMcpName('https://mcp.linear.app/mcp'), 'linear')
  assert.equal(deriveMcpName('https://api.githubcopilot.com/mcp/'), 'githubcopilot')
  assert.equal(deriveMcpName('https://mcp.example.co.kr/v1/sse'), 'example')
  assert.equal(deriveMcpName('http://localhost:3845/mcp'), 'localhost')
  assert.equal(deriveMcpName('http://127.0.0.1:3845/mcp'), '127-0-0-1')
  assert.equal(deriveMcpName('github'), 'github')
  assert.equal(deriveMcpName('My Tool_Server!'), 'my-tool-server')
  assert.equal(deriveMcpName('한글이름'), 'mcp')
  assert.equal(deriveMcpName(''), 'mcp')
  for (const s of ['https://mcp.linear.app/mcp', 'My Tool', '한글', 'office']) assert.equal(checkName(deriveMcpName(s)), deriveMcpName(s))
})

test('deriveMcpName: 겹치면 -2, -3… 접미사, 예약어는 피한다', () => {
  assert.equal(deriveMcpName('github', ['github']), 'github-2')
  assert.equal(deriveMcpName('github', ['github', 'github-2']), 'github-3')
  assert.equal(deriveMcpName('https://mcp.linear.app/mcp', new Set(['linear'])), 'linear-2')
  assert.equal(deriveMcpName('office'), 'office-2')
  assert.equal(deriveMcpName('office-browser'), 'office-browser-2')
})

test('deriveMcpName: 64자 제한 (접미사를 붙여도 64자 이하)', () => {
  const long = 'a'.repeat(100)
  assert.equal(deriveMcpName(long).length, MCP_NAME_MAX)
  const first = deriveMcpName(long)
  const second = deriveMcpName(long, [first])
  assert.equal(second.length, MCP_NAME_MAX)
  assert.ok(second.endsWith('-2'))
  assert.equal(checkName(second), second)
  assert.equal(deriveMcpName(`https://${'b'.repeat(70)}.com/mcp`).length, MCP_NAME_MAX)
})

test('buildAuthHeaders: 접속 키 → Authorization: Bearer 키', () => {
  assert.deepEqual(buildAuthHeaders('abc'), { Authorization: 'Bearer abc' })
  assert.deepEqual(buildAuthHeaders('  abc  ', 'bearer'), { Authorization: 'Bearer abc' })
  assert.deepEqual(buildAuthHeaders('Bearer abc'), { Authorization: 'Bearer abc' }, '이미 붙어 있으면 한 번만')
  assert.equal(buildAuthHeaders(''), undefined)
  assert.equal(buildAuthHeaders('   '), undefined)
})
