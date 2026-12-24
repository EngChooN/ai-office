// 외부 서비스 연결 백엔드 — 카탈로그 불변식, 연결→상태→점검→끊기, 키 비노출, 4언어 키 — 가짜 저장소·가짜 점검으로 돈다
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createServiceConnect, faultOfStatus, probeHttp, type ProbeResult, type ServiceDeps } from '../src/main/serviceConnect.ts'
import type { CustomMcp } from '../src/shared/customMcp.ts'
import { DICT } from '../src/shared/i18n/dict/index.ts'
import { LANGS } from '../src/shared/i18n/index.ts'
import { SERVICE_CATALOG } from '../src/shared/serviceCatalog.ts'

function make(probeResult: ProbeResult = { kind: 'status', status: 200, rpc: 'ok' }) {
  const store = { list: [] as CustomMcp[], meta: null as string | null, probeResult }
  const deps: ServiceDeps = {
    loadList: () => structuredClone(store.list),
    saveList: (l) => void (store.list = structuredClone(l)),
    loadMeta: () => store.meta,
    saveMeta: (j) => void (store.meta = j),
    probe: async () => store.probeResult,
    now: () => 1000,
  }
  return { store, api: createServiceConnect(deps) }
}

test('카탈로그: 10곳 + MS365, 주소 https·id 중복 없음, MS365는 unsupported-yet', () => {
  const ids = SERVICE_CATALOG.map((s) => s.id)
  assert.equal(new Set(ids).size, ids.length)
  for (const want of ['gmail', 'google-drive', 'google-calendar', 'notion', 'slack', 'github', 'linear', 'canva', 'figma', 'atlassian']) assert.ok(ids.includes(want as never), want)
  for (const s of SERVICE_CATALOG) {
    if (s.id === 'ms365') {
      assert.equal(s.status, 'unsupported-yet')
      continue
    }
    assert.ok(s.url.startsWith('https://'), `${s.id} 주소`)
    assert.ok(!s.readOnlyUrl || s.readOnlyUrl.startsWith('https://'))
    assert.ok(!s.keyHelpUrl || s.keyHelpUrl.startsWith('https://'))
    assert.ok(s.capabilities.length > 0)
  }
  assert.ok(SERVICE_CATALOG.filter((s) => s.id.startsWith('google-') || s.id === 'gmail').every((s) => s.status === 'needs-setup' && s.requires?.includes('google-cloud-setup')))
  assert.equal(SERVICE_CATALOG.find((s) => s.id === 'slack')?.status, 'needs-admin')
})

test('4언어 키 누락 없음: 카탈로그가 가리키는 모든 문구 키', () => {
  const keys = SERVICE_CATALOG.flatMap((s) => [s.nameKey, s.easyKey, s.permKey, ...(s.setupKey ? [s.setupKey] : []), ...s.capabilities])
  for (const k of keys) {
    const e = (DICT as Record<string, Record<string, string>>)[k]
    assert.ok(e, `${k} 없음`)
    for (const l of LANGS) assert.ok(e[l]?.trim(), `${k}: ${l}`)
  }
  for (const s of SERVICE_CATALOG.filter((x) => x.requires?.includes('google-cloud-setup') || x.status !== 'ready')) assert.ok(s.setupKey, `${s.id} 필요한 설정 문구`)
})

test('토큰 서비스: 연결 → 상태 → 점검 → 끊기, 키는 목록 응답에 없다', async () => {
  const { store, api } = make()
  assert.equal(api.listServices().find((s) => s.def.id === 'github')?.state, 'disconnected')
  const r = await api.connectService({ id: 'github', token: 'ghp_SECRET123', scope: 'all', confirmBeforeWrite: true })
  assert.deepEqual(r, { ok: true, state: 'connected', gptExcludedStaff: [] })
  // 기존 연결 도구 목록에 들어가고 키는 그 안에 있다
  assert.equal(store.list[0].name, 'github')
  assert.equal((store.list[0].config as { headers?: Record<string, string> }).headers?.Authorization, 'Bearer ghp_SECRET123')
  const gh = api.listServices().find((s) => s.def.id === 'github')!
  assert.equal(gh.state, 'connected')
  assert.equal(gh.tokenSaved, true)
  assert.equal(gh.confirmBeforeWrite, true)
  assert.ok(!JSON.stringify(api.listServices()).includes('SECRET123'))
  assert.ok(!(store.meta ?? '').includes('SECRET123'))
  const c = await api.checkService('github')
  assert.deepEqual(c, { ok: true, checkedAt: 1000 })
  assert.equal(api.listServices().find((s) => s.def.id === 'github')?.lastCheckedAt, 1000)
  const after = api.disconnectService('github')
  assert.equal(after.find((s) => s.def.id === 'github')?.state, 'disconnected')
  assert.equal(store.list.length, 0)
  assert.ok(!(store.meta ?? '').includes('github'))
  api.disconnectService('github') // 되풀이해도 안전
})

test('쓰기 서비스는 확인 기본값 true, 읽기 전용(피그마)은 false', async () => {
  const { api } = make()
  await api.connectService({ id: 'notion', scope: ['a', 'b'], confirmBeforeWrite: undefined as never })
  const n = api.listServices().find((s) => s.def.id === 'notion')!
  assert.equal(n.confirmBeforeWrite, true)
  assert.deepEqual(n.scope, ['a', 'b'])
  await api.connectService({ id: 'figma', token: 'k', scope: 'all', confirmBeforeWrite: true })
  assert.equal(api.listServices().find((s) => s.def.id === 'figma')?.confirmBeforeWrite, false)
})

test('OAuth 서비스는 로그인이 남았다고 정직하게 알리고, 점검 401이면 needs-login', async () => {
  const { api } = make({ kind: 'status', status: 401 })
  const r = await api.connectService({ id: 'notion', scope: 'all', confirmBeforeWrite: true })
  assert.deepEqual(r, { ok: true, state: 'needs-login', needsBrowserLogin: true, url: 'https://mcp.notion.com/mcp', gptExcludedStaff: [] })
  const c = await api.checkService('notion')
  assert.equal(c.ok, false)
  assert.equal(api.listServices().find((s) => s.def.id === 'notion')?.state, 'needs-login')
})

test('설정·승인이 필요한 곳은 연결하지 않고 이유를 넘긴다', async () => {
  const { api, store } = make()
  assert.deepEqual(await api.connectService({ id: 'gmail', scope: 'all', confirmBeforeWrite: true }), { ok: false, reason: 'needs-setup', requires: ['google-cloud-setup'] })
  assert.deepEqual(await api.connectService({ id: 'slack', scope: 'all', confirmBeforeWrite: true }), { ok: false, reason: 'needs-admin', requires: ['slack-app', 'admin-approval'] })
  assert.deepEqual(await api.connectService({ id: 'ms365', token: 'x', scope: 'all', confirmBeforeWrite: true }), { ok: false, reason: 'unsupported-yet', requires: ['admin-approval'] })
  assert.equal(store.list.length, 0)
  await assert.rejects(api.connectService({ id: 'nope', scope: 'all', confirmBeforeWrite: true }))
})

test('점검 실패 이유 분류와 읽기 전용 주소', async () => {
  assert.equal(faultOfStatus(401), 'login-expired')
  assert.equal(faultOfStatus(403), 'permission')
  assert.equal(faultOfStatus(503), 'server')
  assert.equal(faultOfStatus(200), null)
  assert.equal(faultOfStatus(400), 'bad-method')
  const { api, store } = make({ kind: 'network' })
  await api.connectService({ id: 'linear', token: 'k', scope: 'all', confirmBeforeWrite: true, readOnly: true })
  assert.equal((store.list[0].config as { url: string }).url, 'https://mcp.linear.app/mcp/readonly')
  const c = await api.checkService('linear')
  assert.deepEqual(c, { ok: false, fault: 'network', checkedAt: 1000 })
  assert.equal(api.listServices().find((s) => s.def.id === 'linear')?.state, 'error')
  store.probeResult = { kind: 'status', status: 403 }
  assert.equal((await api.checkService('linear') as { fault: string }).fault, 'permission')
})

test('다시 연결하면 키를 안 넘겨도 저장된 키가 남는다', async () => {
  const { api, store } = make()
  await api.connectService({ id: 'github', token: 'tok1', scope: 'all', confirmBeforeWrite: true })
  await api.connectService({ id: 'github', scope: ['x'], confirmBeforeWrite: false })
  assert.equal(store.list.length, 1)
  assert.equal((store.list[0].config as { headers?: Record<string, string> }).headers?.Authorization, 'Bearer tok1')
  assert.deepEqual(api.listServices().find((s) => s.def.id === 'github')?.scope, ['x'])
})

test('probeHttp: 응답 코드와 네트워크 오류', async () => {
  const cfg = { type: 'http', url: 'https://x.test/mcp' } as const
  assert.deepEqual(await probeHttp(cfg, (async () => new Response('', { status: 401 })) as typeof fetch), { kind: 'status', status: 401 })
  assert.deepEqual(await probeHttp(cfg, (async () => { throw new Error('down') }) as typeof fetch), { kind: 'network' })
})
