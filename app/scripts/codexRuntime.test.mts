import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { approvalResponse, approvalSettings, approvalTool, commandText, endedBeforeFinal, isHelperThread, newCodexState, noteHelperUsage, totalUsage, pickModel, toolOfItem, translateNotification, tuningParams, modelDefaultEffort } from '../src/main/ai/codexEvents.ts'
import { codexCostUsd, lightCodexModel, priceFor } from '../src/main/ai/codexPricing.ts'
import { findCodexRollout, readCodexTail } from '../src/main/ai/codexSession.ts'

const usage = (o: Partial<{ inputTokens: number; cachedInputTokens: number; cacheWriteInputTokens: number; outputTokens: number }>) => ({ inputTokens: 0, cachedInputTokens: 0, cacheWriteInputTokens: 0, outputTokens: 0, ...o })

test('캐시 쓰기 토큰은 입력 토큰에 포함돼 있어 한 번만 세고 입력 단가의 1.25배다', () => {
  const luna = priceFor('gpt-6-luna')
  const cost = codexCostUsd('gpt-6-luna', usage({ inputTokens: 1_000_000, cachedInputTokens: 500_000, cacheWriteInputTokens: 200_000 }))
  assert.ok(Math.abs(cost - (300_000 * luna.input + 200_000 * luna.input * 1.25 + 500_000 * luna.cachedInput) / 1e6) < 1e-9)
})

test('단가표: 캐시분은 싼 단가, 모르는 모델은 중간 단가', () => {
  const luna = priceFor('gpt-6-luna')
  const cost = codexCostUsd('gpt-6-luna', usage({ inputTokens: 1_000_000, cachedInputTokens: 600_000, outputTokens: 100_000 }))
  assert.ok(Math.abs(cost - (400_000 * luna.input + 600_000 * luna.cachedInput + 100_000 * luna.output) / 1e6) < 1e-9)
  assert.deepEqual(priceFor('gpt-미래-모델'), priceFor(undefined))
  assert.ok(codexCostUsd('gpt-미래-모델', usage({ inputTokens: 1000 })) > 0)
  assert.equal(codexCostUsd('gpt-6-luna', usage({})), 0)
})

test('이벤트 변환: 답 글·토큰·턴 끝(result)', () => {
  const st = newCodexState('gpt-6-luna')
  assert.deepEqual(translateNotification('item/completed', { item: { type: 'agentMessage', text: '  ' } }, st), [])
  assert.deepEqual(translateNotification('item/completed', { item: { type: 'agentMessage', text: '안녕' } }, st), [{ type: 'text', text: '안녕' }])
  const ctx = translateNotification('thread/tokenUsage/updated', { tokenUsage: { total: { inputTokens: 29645, cachedInputTokens: 26496, outputTokens: 102 }, last: { inputTokens: 14874 } } }, st)
  assert.deepEqual(ctx, [{ type: 'context', tokens: 14874 }])
  const [r] = translateNotification('turn/completed', { turn: { status: 'completed', items: [{ type: 'agentMessage', phase: 'commentary', text: '하는 중' }, { type: 'agentMessage', phase: 'final_answer', text: '끝' }] } }, st)
  assert.equal(r.type, 'result')
  if (r.type !== 'result') return
  assert.equal(r.ok, true)
  assert.equal(r.subtype, 'success')
  assert.equal(r.text, '끝')
  assert.equal(r.tokensIn, 29645)
  assert.equal(r.tokensOut, 102)
  assert.equal(r.costUsd, codexCostUsd('gpt-6-luna', st.usage))
})

test('이벤트 변환: 답 글 조각(agentMessage/delta)은 textDelta, 빈 조각은 버린다', () => {
  const st = newCodexState('gpt-6-luna')
  assert.deepEqual(translateNotification('item/agentMessage/delta', { delta: '안녕' }, st), [{ type: 'textDelta', text: '안녕' }])
  assert.deepEqual(translateNotification('item/agentMessage/delta', { delta: ' ' }, st), [{ type: 'textDelta', text: ' ' }])
  assert.deepEqual(translateNotification('item/agentMessage/delta', { delta: '' }, st), [])
  assert.deepEqual(translateNotification('item/agentMessage/delta', {}, st), [])
})

test('turn/start 설정: 생각 깊이는 그대로(없으면 null), 빠른 모드는 serviceTier priority', () => {
  assert.deepEqual(tuningParams({ fast: false }), { effort: null, serviceTier: null })
  assert.deepEqual(tuningParams({ effort: 'high', fast: false }), { effort: 'high', serviceTier: null })
  assert.deepEqual(tuningParams({ effort: 'low', fast: true }), { effort: 'low', serviceTier: 'priority' })
  assert.deepEqual(tuningParams({ fast: true }), { effort: null, serviceTier: 'priority' })
  // 직원이 깊이를 안 정했으면 모델 기본 깊이, 정했으면 직원 값이 먼저
  assert.deepEqual(tuningParams({ fast: false }, 'medium'), { effort: 'medium', serviceTier: null })
  assert.deepEqual(tuningParams({ effort: 'xhigh', fast: true }, 'medium'), { effort: 'xhigh', serviceTier: 'priority' })
  assert.deepEqual(tuningParams({ fast: false }, undefined), { effort: null, serviceTier: null })
})

test('modelDefaultEffort: 고른 모델의 defaultReasoningEffort, 없거나 모르는 모델이면 undefined', () => {
  const list = [{ id: 'gpt-a', defaultReasoningEffort: 'medium' }, { id: 'gpt-b', defaultReasoningEffort: 'high' }, { id: 'gpt-c' }]
  assert.equal(modelDefaultEffort(list, 'gpt-a'), 'medium')
  assert.equal(modelDefaultEffort(list, 'gpt-b'), 'high')
  assert.equal(modelDefaultEffort(list, 'gpt-c'), undefined)
  assert.equal(modelDefaultEffort(list, 'gpt-z'), undefined)
  assert.equal(modelDefaultEffort(list, undefined), undefined)
  assert.equal(modelDefaultEffort([], 'gpt-a'), undefined)
})

test('이벤트 변환: 중단·실패는 result(ok=false), 재시도 오류는 건너뜀', () => {
  const st = newCodexState()
  const [a] = translateNotification('turn/completed', { turn: { status: 'interrupted', items: [] } }, st)
  assert.ok(a.type === 'result' && !a.ok && a.subtype === 'interrupted' && a.text === '')
  const [b] = translateNotification('turn/completed', { turn: { status: 'failed', items: [] } }, st)
  assert.ok(b.type === 'result' && !b.ok && b.subtype === 'error')
  assert.deepEqual(translateNotification('error', { error: { message: 'x' }, willRetry: true }, st), [])
  assert.deepEqual(translateNotification('error', { error: { message: '끊김' }, willRetry: false }, st), [{ type: 'error', error: '끊김' }])
})

test('이벤트 변환: 파일 변경은 완료됐을 때만 fileTouched', () => {
  const st = newCodexState()
  const item = { type: 'fileChange', id: 'f1', changes: [{ path: '/w/a.ts' }, { path: '/w/b.ts' }] }
  translateNotification('item/started', { item }, st)
  assert.deepEqual(st.fileChanges.get('f1'), ['/w/a.ts', '/w/b.ts'])
  assert.deepEqual(translateNotification('item/completed', { item: { ...item, status: 'declined' } }, st), [])
  translateNotification('item/started', { item }, st)
  assert.deepEqual(translateNotification('item/completed', { item: { ...item, status: 'completed' } }, st), [
    { type: 'fileTouched', path: '/w/a.ts' },
    { type: 'fileTouched', path: '/w/b.ts' },
  ])
  assert.equal(st.fileChanges.size, 0)
})

test('승인 매핑: 명령은 Bash, 파일 변경은 Edit, 모르는 요청은 null', () => {
  const st = newCodexState()
  const cmd = approvalTool('item/commandExecution/requestApproval', { command: '/bin/zsh -lc "printf hi > a.txt"', commandActions: [{ type: 'unknown', command: 'printf hi > a.txt' }] }, st)
  assert.deepEqual(cmd, { toolName: 'Bash', input: { command: 'printf hi > a.txt' } })
  assert.equal(commandText({ command: '/bin/zsh -lc "ls"' }), '/bin/zsh -lc "ls"')
  st.fileChanges.set('f1', ['/w/a.ts'])
  assert.deepEqual(approvalTool('item/fileChange/requestApproval', { itemId: 'f1' }, st), { toolName: 'Edit', input: { file_path: '/w/a.ts' } })
  assert.equal(approvalTool('item/permissions/requestApproval', {}, st), null)
  assert.deepEqual(toolOfItem({ type: 'mcpToolCall', server: 'office', tool: 'team', arguments: { a: 1 } }), { toolName: 'mcp__office__team', input: { a: 1 } })
  assert.equal(toolOfItem({ type: 'agentMessage' }), null)
})

test('승인 매핑: MCP 도구 호출 elicitation은 mcp__서버__도구, 응답은 action', () => {
  const st = newCodexState()
  const params = { serverName: 'office', message: 'Allow the office MCP server to run tool "delegate"?', _meta: { codex_approval_kind: 'mcp_tool_call', tool_params: { member: 'a' } } }
  assert.deepEqual(approvalTool('mcpServer/elicitation/request', params, st), { toolName: 'mcp__office__delegate', input: { member: 'a' } })
  assert.equal(approvalTool('mcpServer/elicitation/request', { ...params, _meta: {} }, st), null)
  assert.deepEqual(approvalResponse({ behavior: 'allow' }, 'mcpServer/elicitation/request'), { action: 'accept', content: null })
  assert.deepEqual(approvalResponse({ behavior: 'deny', message: 'x', interrupt: true }, 'mcpServer/elicitation/request'), { action: 'cancel', content: null })
})

test('승인 응답: 허용=accept, 거절=decline, 거절+중단=cancel', () => {
  assert.deepEqual(approvalResponse({ behavior: 'allow' }), { decision: 'accept' })
  assert.deepEqual(approvalResponse({ behavior: 'deny', message: 'x' }), { decision: 'decline' })
  assert.deepEqual(approvalResponse({ behavior: 'deny', message: 'x', interrupt: true }), { decision: 'cancel' })
  assert.deepEqual(approvalSettings('ask'), { approvalPolicy: 'untrusted', sandbox: 'workspace-write' })
  assert.deepEqual(approvalSettings('acceptEdits'), { approvalPolicy: 'untrusted', sandbox: 'workspace-write' })
})

test('모델 고르기: 요청값 > 기본 > 첫 번째, 숨김 제외', () => {
  const list = [{ id: 'a', hidden: true, isDefault: true }, { id: 'b' }, { id: 'c', isDefault: true }]
  assert.equal(pickModel(list, 'b'), 'b')
  assert.equal(pickModel(list, 'opus'), 'c')
  assert.equal(pickModel([{ id: 'x' }, { id: 'y' }], undefined), 'x')
  assert.equal(pickModel([{ id: 'h', hidden: true, isDefault: true }], undefined), 'h')
  assert.equal(pickModel([], 'a'), undefined)
  // 골라 둔 GPT 모델이 새 목록에서 빠졌을 때: 같은 계열의 지금 세대, 계열을 모르면 Terra — 비싼 기본(Astra)으로 말없이 넘어가지 않는다
  const now = ['gpt-6.3-astra', 'gpt-6.2-sol', 'gpt-6.1-terra', 'gpt-6.1-sol', 'gpt-6-luna'].map((id, i) => ({ id, isDefault: i === 0 }))
  assert.equal(pickModel(now, 'gpt-5.6-terra'), 'gpt-6.1-terra')
  assert.equal(pickModel(now, 'gpt-5.6-sol'), 'gpt-6.2-sol')
  assert.equal(pickModel(now, 'gpt-5.5'), 'gpt-6.1-terra')
  assert.equal(pickModel(now, 'gpt-6.1-sol'), 'gpt-6.1-sol')
  assert.equal(pickModel(now, undefined), 'gpt-6.3-astra')
})

test('세션 기록: 롤아웃 파일 찾기 + 끝에서 문맥 크기·마지막 답 읽기', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'codex-sess-'))
  const day = path.join(dir, '2026', '10', '27')
  fs.mkdirSync(day, { recursive: true })
  const file = path.join(day, 'rollout-2026-10-27T18-33-33-abc-123.jsonl')
  const line = (payload: object) => JSON.stringify({ type: 'event_msg', payload })
  fs.writeFileSync(
    file,
    [
      '{"잘린 줄',
      line({ type: 'token_count', info: { last_token_usage: { input_tokens: 111 } } }),
      line({ type: 'task_complete', last_agent_message: '첫 보고' }),
      line({ type: 'token_count', info: { last_token_usage: { input_tokens: 222 } } }),
      line({ type: 'token_count', info: null }),
      line({ type: 'task_complete', last_agent_message: ' 마지막 보고 ' }),
    ].join('\n'),
  )
  assert.equal(findCodexRollout(dir, 'abc-123'), file)
  assert.equal(findCodexRollout(dir, 'zzz'), null)
  assert.deepEqual(readCodexTail(file), { contextTokens: 222, lastText: '마지막 보고' })
  assert.deepEqual(readCodexTail(path.join(dir, '없음.jsonl')), { contextTokens: 0, lastText: '' })
})

test('내장 앱 도구의 웹 검색(codex_apps web_run)은 WebSearch로 본다', () => {
  assert.equal(toolOfItem({ type: 'mcpToolCall', server: 'codex_apps', tool: 'search_service.web_run', arguments: {} })?.toolName, 'WebSearch')
  assert.equal(toolOfItem({ type: 'mcpToolCall', server: 'figma', tool: 'get', arguments: {} })?.toolName, 'mcp__figma__get')
})

test('비서: 예고(commentary)만 하고 턴이 끝나면 최종 답 없이 끝난 것으로 본다 (GPT가 "확인해 볼게요"만 하던 버그)', () => {
  const done = { turn: { status: 'completed', items: [] } }
  const msg = (phase: string, text: string) => ({ item: { type: 'agentMessage', phase, text } })
  // 예고 → 도구 → 턴 끝: 도구 뒤 최종 답이 없다
  const a = newCodexState()
  translateNotification('item/completed', msg('commentary', '구성원과 현재 모델을 확인해 볼게요.'), a)
  translateNotification('item/started', { item: { type: 'mcpToolCall', server: 'secretary', tool: 'overview' } }, a)
  assert.equal(endedBeforeFinal('turn/completed', done, a), true)
  // 예고만 하고 도구 없이 끝나도 마찬가지
  const b = newCodexState()
  translateNotification('item/completed', msg('commentary', '확인해 볼게요.'), b)
  assert.equal(endedBeforeFinal('turn/completed', done, b), true)
  // 도구 뒤 최종 답이 마지막 메시지면 정상 종료
  translateNotification('item/completed', msg('final_answer', '바꿀 모델은 없어요.'), a)
  assert.equal(endedBeforeFinal('turn/completed', done, a), false)
  // 실패·중단된 턴은 이어 쓰지 않는다
  const c = newCodexState()
  translateNotification('item/completed', msg('commentary', '확인해 볼게요.'), c)
  assert.equal(endedBeforeFinal('turn/completed', { turn: { status: 'interrupted' } }, c), false)
})

test('Codex 기본 명령: /compact·/review·/goal을 app-server 메서드로 바꾼다', async () => {
  const { codexSlash } = await import('../src/main/ai/codexAssets.ts')
  assert.deepEqual(codexSlash('/compact'), { method: 'thread/compact/start', params: {}, arg: '' })
  assert.equal(codexSlash('/compact 핵심만 남겨')?.method, 'thread/compact/start')
  assert.deepEqual(codexSlash('/review')?.params, { target: { type: 'uncommittedChanges' } })
  assert.deepEqual(codexSlash('/review  보안 위주로 ')?.params, { target: { type: 'custom', instructions: '보안 위주로' } })
  assert.deepEqual(codexSlash('/goal 테스트 다 통과'), { method: 'thread/goal/set', params: { objective: '테스트 다 통과', status: 'active', origin: 'user' }, arg: '테스트 다 통과' })
  assert.equal(codexSlash('/goal clear')?.method, 'thread/goal/clear')
  assert.equal(codexSlash('/goal CLEAR')?.method, 'thread/goal/clear')
  // pause·resume은 목표 글이 아니라 상태만 바꾼다
  assert.deepEqual(codexSlash('/goal pause'), { method: 'thread/goal/set', params: { status: 'paused', origin: 'user' }, arg: 'pause' })
  assert.deepEqual(codexSlash('/goal Resume'), { method: 'thread/goal/set', params: { status: 'active', origin: 'user' }, arg: 'resume' })
  // 조건 없는 /goal, 다른 명령, 비슷한 이름, 일반 글은 그대로 글로 보낸다
  for (const t of ['/goal', '/reviewer', '/compactx', '/model', '안녕 /compact']) assert.equal(codexSlash(t), null)
})

test('Codex 명령 목록: 기본 명령 3개가 앞에 오고 같은 이름의 스킬은 빠진다', async () => {
  const { skillsAsCommands } = await import('../src/main/ai/codexAssets.ts')
  const sk = (name: string, enabled = true) => ({ name, description: `${name} 설명`, enabled }) as never
  const list = skillsAsCommands([sk('review'), sk('pdf'), sk('off', false)])
  assert.deepEqual(list.map((c) => c.name), ['model', 'compact', 'review', 'goal', 'pdf'])
  assert.ok(list.slice(0, 3).every((c) => c.builtin === true))
})

test('도우미(하위 에이전트) 대화: 직원 대화가 아닌 알림을 가려내고, 토큰은 직원 대화와 합쳐 result에 싣는다', () => {
  assert.equal(isHelperThread({ threadId: 'child' }, 'main'), true)
  assert.equal(isHelperThread({ threadId: 'main' }, 'main'), false)
  assert.equal(isHelperThread({}, 'main'), false, '계정 알림처럼 대화 번호가 없으면 직원 것')
  assert.equal(isHelperThread({ threadId: 'x' }, null), false, '대화를 열기 전에는 가리지 않는다')
  const st = newCodexState('gpt-5.5')
  translateNotification('thread/tokenUsage/updated', { tokenUsage: { total: { inputTokens: 100, cachedInputTokens: 0, outputTokens: 10 }, last: { inputTokens: 100 } } }, st)
  noteHelperUsage('thread/tokenUsage/updated', { threadId: 'c1', tokenUsage: { total: { inputTokens: 40, cachedInputTokens: 0, outputTokens: 4 } } }, st)
  noteHelperUsage('thread/tokenUsage/updated', { threadId: 'c1', tokenUsage: { total: { inputTokens: 50, cachedInputTokens: 0, outputTokens: 5 } } }, st)
  noteHelperUsage('thread/tokenUsage/updated', { threadId: 'c2', tokenUsage: { total: { inputTokens: 30, cachedInputTokens: 0, outputTokens: 3 } } }, st)
  noteHelperUsage('item/completed', { threadId: 'c3', item: { type: 'agentMessage', text: 'APPLE' } }, st)
  assert.equal(st.usage.inputTokens, 100, '직원 대화 토큰은 도우미 것으로 덮이지 않는다')
  assert.deepEqual([totalUsage(st).inputTokens, totalUsage(st).outputTokens], [180, 18], '도우미 대화는 누적값이라 대화별 마지막 값만 더한다')
  const [r] = translateNotification('turn/completed', { turn: { status: 'completed', items: [] } }, st)
  assert.equal(r.type === 'result' && r.tokensIn, 180)
})

test('2026-12-16 공식 단가: gpt-6.1-terra·gpt-6.2-sol·gpt-6.3-astra가 표에 있고, 표에 없는 모델은 중간 단가', () => {
  assert.deepEqual(priceFor('gpt-6.1-terra'), { input: 1, cachedInput: 0.05, output: 5 })
  assert.deepEqual(priceFor('gpt-6.2-sol'), { input: 2, cachedInput: 0.1, output: 10 })
  assert.deepEqual(priceFor('gpt-6.3-astra'), { input: 8, cachedInput: 0.4, output: 40 })
  assert.deepEqual(priceFor('gpt-9-unknown'), priceFor(undefined))
})

test('쉬운 일의 가벼운 GPT 모델: 목록 중 단가표로 가장 싼 모델, 지금 모델보다 쌀 때만 (단가 모르는 모델은 안 고름)', () => {
  const list = ['gpt-6.1-terra', 'gpt-6.1-sol', 'gpt-6-luna', 'gpt-5.6-luna']
  assert.equal(lightCodexModel(list, 'gpt-6.1-sol'), 'gpt-6-luna', '표에 없는 지금 모델은 중간 단가로 비교')
  assert.equal(lightCodexModel(list, undefined), 'gpt-6-luna')
  assert.equal(lightCodexModel(list, 'gpt-6-luna'), null, '이미 가장 싼 모델')
  assert.equal(lightCodexModel(['gpt-6.1-terra', 'gpt-5.6-luna'], 'gpt-6-luna'), null, '지금 모델보다 비싸면 안 바꾼다')
  assert.equal(lightCodexModel(['gpt-6.1-terra', 'gpt-6.1-sol'], 'gpt-6.1-terra'), null, '단가를 아는 모델이 없으면 안 바꾼다')
})
