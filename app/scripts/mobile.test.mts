// 휴대폰 앱 화면 묶음 (모바일 빌드): 원격 어댑터·셸 메시지 통로·폰 배치 경계·XSS·CSP·빌드 결과
// 어댑터·통로는 DOM 없이 가짜 셸로 돌린다. 계약은 docs/specs/android-bridge.md

import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { OFFICE_EVENTS, OFFICE_METHODS } from '../src/shared/officeApiShape.ts'
import { createBridge, parseShellMessage, type Bridge, type BridgeRequest, type ShellMessage } from '../src/renderer/mobile/bridge.ts'
import { createRemoteOffice, fillOldSnapshot, normalizeArgs, PC_ONLY_TEXT, pcUpdateFeatureText, pcUpdateText, RemoteCallError, SCREEN_CAPABILITIES, type RemoteHandlers } from '../src/renderer/mobile/remoteOffice.ts'
import { folderName, recentFolderEntries, recentFolders } from '../src/renderer/mobile/recentFolders.ts'
import { t } from '../src/shared/i18n/index.ts'
import { ARTIFACT_CDNS } from '../src/shared/artifact.ts'
import { pinchStep } from '../src/renderer/map/gestures.ts'
import { createLayoutTracker, decideLayout, getLayoutState, isTightHeight, setLayoutState, subscribeLayout } from '../src/renderer/layout/layoutState.ts'

const APP = path.resolve(import.meta.dirname, '..')
const read = (p: string) => fs.readFileSync(path.join(APP, p), 'utf8')

// ── 가짜 셸 ───────────────────────────────────────────

/** 셸 대신: 요청을 기록하고 reply가 정한 값으로 답한다 */
function fakeBridge(reply: (msg: BridgeRequest) => unknown = () => null) {
  const sent: BridgeRequest[] = []
  const handlers = new Set<(m: ShellMessage) => void>()
  const bridge: Bridge = {
    request: async (msg) => {
      sent.push(msg)
      return reply(msg)
    },
    notify: () => {},
    on: (h) => {
      handlers.add(h)
      return () => void handlers.delete(h)
    },
  }
  return { bridge, sent, emit: (m: ShellMessage) => handlers.forEach((h) => h(m)) }
}

function handlers(over: Partial<RemoteHandlers> = {}) {
  const notices: string[] = []
  const confirms: string[] = []
  const paths: string[] = []
  const h: RemoteHandlers = {
    enterPath: async (kind) => {
      paths.push(kind)
      return kind === 'folder' ? '  ~/projects/app  ' : ['~/a.md', '~/b.md']
    },
    notice: (t) => void notices.push(t),
    confirm: (m) => (confirms.push(m), true),
    ...over,
  }
  return { h, notices, confirms, paths }
}

const OVERRIDDEN = ['saveAttachments', 'openAttachment', 'pickFolder', 'pickFiles', 'resumeInTerminal', 'openClaudeLogin', 'openCodexLogin', 'remoteQr', 'artifactOpen', 'artifactOpenExternal', 'artifactReveal']

// ── 어댑터 ────────────────────────────────────────────

test('어댑터: OfficeApi 메서드·이벤트가 빠짐없이 있고 platform은 android', () => {
  const { office } = createRemoteOffice(fakeBridge().bridge, handlers().h)
  for (const m of [...OFFICE_METHODS, ...OFFICE_EVENTS]) assert.equal(typeof (office as unknown as Record<string, unknown>)[m], 'function', m)
  assert.equal(office.platform, 'android')
})

test('어댑터: 서버가 결과를 비워(null) 돌려준 결재 처리는 성공(true) — 화면이 실패로 되돌리지 않게', async () => {
  const { office } = createRemoteOffice(fakeBridge(() => null).bridge, handlers().h)
  assert.equal(await office.decide('ap1', true), true)
  const old = createRemoteOffice(fakeBridge(() => false).bridge, handlers().h)
  assert.equal(await old.office.decide('ap1', true), false)
})

test('어댑터: PC 전용·올리기를 뺀 모든 메서드는 그 이름 그대로 /v2/call로 간다 (자동 연결)', async () => {
  const f = fakeBridge()
  const { office } = createRemoteOffice(f.bridge, handlers().h)
  const api = office as unknown as Record<string, (...a: unknown[]) => Promise<unknown>>
  const plain = OFFICE_METHODS.filter((m) => !OVERRIDDEN.includes(m))
  for (const m of plain) await api[m]('a', 1)
  assert.deepEqual(
    f.sent.map((s) => (s.type === 'call' ? s.method : s.type)),
    plain,
  )
  assert.ok(f.sent.every((s) => s.type === 'call' && JSON.stringify(s.args) === '["a",1]' && !('confirm' in s)))
})

test('어댑터: 끝에 붙은 undefined는 빼고 중간 undefined는 null (PC가 남는 인자를 거절하므로)', async () => {
  assert.deepEqual(normalizeArgs(['s1', 'hi', undefined]), ['s1', 'hi'])
  assert.deepEqual(normalizeArgs(['a', undefined, 'b']), ['a', null, 'b'])
  const f = fakeBridge()
  const { office } = createRemoteOffice(f.bridge, handlers().h)
  await office.setRemoteEnabled(true)
  await office.instruct('s1', '지시')
  assert.deepEqual(
    f.sent.map((s) => (s as { args: unknown[] }).args),
    [[true], ['s1', '지시']],
  )
})

test('어댑터: confirm_required면 확인창을 한 번 띄우고 동의하면 confirm:true로 다시, 취소면 다시 보내지 않는다', async () => {
  const reply = (m: BridgeRequest) => {
    if (m.type === 'call' && !m.confirm) throw { status: 400, code: 'confirm_required', message: '이 휴대폰의 연결이 끊어져요' }
    return { isEnabled: true }
  }
  const yes = fakeBridge(reply)
  const y = handlers()
  const { office } = createRemoteOffice(yes.bridge, y.h)
  assert.deepEqual(await office.regenerateRemoteQr(), { isEnabled: true })
  assert.equal(y.confirms.length, 1)
  assert.match(y.confirms[0], /새 QR을 만들면/)
  assert.deepEqual(
    yes.sent.map((s) => (s as { confirm?: boolean }).confirm ?? false),
    [false, true],
  )

  const no = fakeBridge(reply)
  const n = handlers({ confirm: () => false })
  const cancelled = createRemoteOffice(no.bridge, n.h).office.setRemoteEnabled(false)
  await assert.rejects(cancelled, (e: RemoteCallError) => e.code === 'confirm_cancelled')
  assert.equal(no.sent.length, 1)
})

test('어댑터: 실패는 RemoteCallError(status·code·method 보존)로 reject, pc_only면 "PC에서 열어 주세요" 안내', async () => {
  const f = fakeBridge((m) => {
    // 서버가 pc_only로 답하는 경우 (화면 쪽 대체가 없는 메서드로 확인)
    if (m.type === 'call' && m.method === 'hooksStatus') throw { status: 422, code: 'pc_only', message: 'PC에서', alternative: 'open_on_pc' }
    throw { status: 409, code: 'already_decided', message: '이미 처리됐어요' }
  })
  const x = handlers()
  const { office } = createRemoteOffice(f.bridge, x.h)
  await assert.rejects(office.decide('a1', true), (e: RemoteCallError) => e instanceof Error && e.status === 409 && e.code === 'already_decided' && e.method === 'decide' && e.message === '이미 처리됐어요')
  assert.deepEqual(x.notices, [])
  await assert.rejects(office.hooksStatus(), (e: RemoteCallError) => e.code === 'pc_only' && e.alternative === 'open_on_pc')
  assert.deepEqual(x.notices, [t(PC_ONLY_TEXT.generic)])
})

// ── 아이소 사무실 능력 (office-iso-tech.md 4-3절) ─────────

const tick = () => new Promise((r) => setTimeout(r, 0))

test('어댑터: 예전 PC(remote-autonomy 모름)면 자율 진행 켜기는 보내지 않고 "PC 업데이트" 안내', async () => {
  const f = fakeBridge((m) => (m.type === 'call' && m.method === 'hello' ? { capabilities: ['iso-office'] } : { ok: true }))
  const { h, notices } = handlers()
  const s = createRemoteOffice(f.bridge, h)
  f.emit({ type: 'connection', state: 'open' })
  await tick()
  const before = f.sent.length
  await assert.rejects(s.office.instruct('kim', 'hi', [], { isAutonomous: true }), (e: { code?: string }) => e.code === 'pc_update_required')
  await assert.rejects(s.office.createTask({ title: 'a', detail: '', teamId: null, isAutonomous: true } as never), (e: { code?: string }) => e.code === 'pc_update_required')
  await assert.rejects(s.office.updateTask('t1', { isAutonomous: true } as never), (e: { code?: string }) => e.code === 'pc_update_required')
  assert.equal(f.sent.length, before, '서버에 보내지 않는다')
  assert.equal(notices.length, 3)
  // 평소 지시·끄기는 그대로 보낸다
  await s.office.instruct('kim', 'hi')
  await s.office.setAutoFull(false)
  await s.office.updateTask('t1', { isAutonomous: false } as never)
  assert.equal(f.sent.length, before + 3)
  assert.equal(f.sent.at(-1)?.method, 'updateTask')
})

test('어댑터: 새 PC(remote-autonomy 앎)면 자율 진행 켜기를 그대로 보낸다', async () => {
  const f = fakeBridge((m) => (m.type === 'call' && m.method === 'hello' ? { capabilities: ['iso-office', 'remote-autonomy'] } : { ok: true }))
  const s = createRemoteOffice(f.bridge, handlers().h)
  f.emit({ type: 'connection', state: 'open' })
  await tick()
  await s.office.instruct('kim', 'hi', [], { isAutonomous: true })
  assert.equal(f.sent.at(-1)?.method, 'instruct')
})

test('어댑터: 연결될 때마다(처음·재연결·resync) hello로 PC 능력을 확인한다 — 새 PC면 칸 배치를 그대로 보낸다', async () => {
  const f = fakeBridge((m) => (m.type === 'call' && m.method === 'hello' ? { capabilities: ['iso-office'] } : { uid: 'g1' }))
  const checked: boolean[] = []
  const s = createRemoteOffice(f.bridge, handlers({ pcChecked: (v) => void checked.push(v) }).h)
  assert.equal(s.isoOffice(), null)
  f.emit({ type: 'connection', state: 'open' })
  await tick()
  assert.equal(s.isoOffice(), true)
  assert.deepEqual(checked, [true])
  assert.deepEqual(f.sent[0], { type: 'call', method: 'hello', args: [{ capabilities: ['iso-office', 'remote-autonomy'] }] })
  assert.deepEqual(await s.office.placeGridItem('plant', 1, 2, 3, 1), { uid: 'g1' })
  f.emit({ type: 'connection', state: 'reconnecting' })
  f.emit({ type: 'connection', state: 'open' })
  f.emit({ type: 'resync' })
  await tick()
  assert.equal(f.sent.filter((m) => m.type === 'call' && m.method === 'hello').length, 3)
  // 겹친 hello는 마지막 응답만 판정에 쓴다 (재연결·resync가 연달아 와도 스냅샷을 한 번만 다시 읽음)
  assert.deepEqual(checked, [true, true])
})

test('어댑터: 예전 PC(hello 404)면 칸 배치를 보내지 않고 "PC를 업데이트" 안내, 다른 메서드는 그대로', async () => {
  const f = fakeBridge((m) => {
    if (m.type === 'call' && m.method === 'hello') throw { status: 404, code: 'unknown_method', message: '알 수 없는 메서드' }
    return null
  })
  const checked: boolean[] = []
  const x = handlers({ pcChecked: (v) => void checked.push(v) })
  const s = createRemoteOffice(f.bridge, x.h)
  f.emit({ type: 'connection', state: 'open' })
  await tick()
  assert.equal(s.isoOffice(), false)
  assert.deepEqual(checked, [false])
  await assert.rejects(s.office.moveGridItem('u1', 1, 0, 0, 0), (e: RemoteCallError) => e.code === 'pc_update_required' && e.method === 'moveGridItem')
  assert.deepEqual(x.notices, [pcUpdateText()])
  assert.ok(!f.sent.some((m) => m.type === 'call' && m.method === 'moveGridItem'))
  await s.office.storeItem('u1')
  assert.ok(f.sent.some((m) => m.type === 'call' && m.method === 'storeItem'))
  // 연결 실패 같은 다른 오류는 예전 PC로 단정하지 않는다
  const g = fakeBridge(() => {
    throw { status: 0, code: 'unreachable', message: 'PC에 닿지 않아요' }
  })
  const t = createRemoteOffice(g.bridge, handlers().h)
  g.emit({ type: 'connection', state: 'open' })
  await tick()
  assert.equal(t.isoOffice(), null)
})

test('어댑터: 확인 전에 보낸 칸 배치가 unknown_method면 그때 예전 PC로 보고 안내, 막힌 이유(reason)는 그대로 전한다', async () => {
  const f = fakeBridge((m) => {
    if (m.type === 'call' && m.method === 'placeGridItem') throw { status: 404, code: 'unknown_method', message: '알 수 없는 메서드' }
    if (m.type === 'call' && m.method === 'moveGridItem') throw { status: 422, code: 'blocked', message: '길을 막아요', reason: 'blocks_path' }
    return null
  })
  const x = handlers()
  const s = createRemoteOffice(f.bridge, x.h)
  await assert.rejects(s.office.moveGridItem('u1', 1, 0, 0, 0), (e: RemoteCallError) => e.code === 'blocked' && e.reason === 'blocks_path' && e.status === 422)
  assert.equal(s.isoOffice(), null)
  await assert.rejects(s.office.placeGridItem('plant', 1, 0, 0, 0), (e: RemoteCallError) => e.code === 'pc_update_required')
  assert.equal(s.isoOffice(), false)
  assert.deepEqual(x.notices, [pcUpdateText()])
})

test('어댑터: 마켓 채용은 /v2/call로 가고, 예전 PC(unknown_method)면 같은 모양의 실패 결과로 "PC를 업데이트" 안내', async () => {
  const ok = { ok: true, message: '채용했어요', staffIds: ['s1'] }
  const f = fakeBridge((m) => (m.type === 'call' && m.method === 'hireMarket' ? ok : null))
  const s = createRemoteOffice(f.bridge, handlers().h)
  assert.deepEqual(await s.office.hireMarket('planner', 'codex'), ok)
  assert.deepEqual(f.sent.at(-1), { type: 'call', method: 'hireMarket', args: ['planner', 'codex'] })
  await s.office.hireMarket('planner')
  assert.deepEqual(f.sent.at(-1), { type: 'call', method: 'hireMarket', args: ['planner'] })
  const old = fakeBridge((m) => {
    if (m.type === 'call' && m.method === 'hireMarket') throw { status: 404, code: 'unknown_method', message: '알 수 없는 메서드' }
    return null
  })
  assert.deepEqual(await createRemoteOffice(old.bridge, handlers().h).office.hireMarket('planner'), { ok: false, message: pcUpdateFeatureText(), staffIds: [] })
  // 가구 전용 문구("가구를 놓을 수 있어요")가 아니라 범용 문구 — 엔진 바꾸기 실패도 같은 문구
  assert.notEqual(pcUpdateFeatureText(), pcUpdateText())
  assert.match(read('src/renderer/features/staffPanel/InfoCards.tsx'), /setNote\(t\('shell\.pcUpdateFeature'\)\)/)
})

test('설치: 새 PC로 확인되면 스냅샷을 다시 읽고(hello 전에 Lv.10으로 줄어 왔을 수 있음), 예전 PC면 꾸미기 서랍이 "PC를 업데이트" 안내', () => {
  const install = read('src/renderer/mobile/install.ts')
  assert.match(install, /pcChecked: \(isoOffice\) => \{\s*useMobileUi\.setState\(\{ isPcOutdated: !isoOffice \}\)\s*if \(isoOffice\) void window\.office\.snapshot\(\)\.then\(useOffice\.getState\(\)\.setSnapshot\)/)
  const drawer = read('src/renderer/map/DecorDrawer.tsx')
  assert.match(drawer, /if \(isPcOutdated\)[\s\S]*?<Bar tone="warn" text=\{pcUpdateText\(\)\} \/>/)
})

test('레벨업 축하: 칭호는 PC가 보낸 company.title — 표를 레벨 숫자로 바로 읽지 않는다 (표보다 큰 레벨에서 빈 화면)', () => {
  const src = read('src/renderer/features/LevelUp.tsx')
  assert.doesNotMatch(src, /COMPANY_LEVELS\[level - 1\]/)
  assert.match(src, /useOffice\(\(s\) => s\.company\.title\)/)
})

test('개편 안내: 예전 레벨보다 낮을 때만 "낮아 보여도", 올랐으면 새 레벨 보상을 안내한다', () => {
  const src = read('src/renderer/features/LevelUp.tsx')
  assert.match(src, /legacyLevelOfXp\(xp\)/)
  assert.match(src, /level < revampFrom \?[\s\S]*?levelUp\.revamp\.lowerBold[\s\S]*?level > revampFrom \?[\s\S]*?levelUp\.revamp\.higherAfter/)
  assert.match(src, /levelUp\.reward\.newLevels/)
})

test('설치: ready에 iso-office를 알린다 — 셸이 /v2/call·/v2/events 헤더로 PC에 싣는다 (없으면 PC가 Lv.10으로 줄여 보냄)', () => {
  assert.deepEqual([...SCREEN_CAPABILITIES], ['iso-office'])
  assert.match(read('src/renderer/mobile/install.ts'), /notify\(\{ type: 'ready', features: \['ime', 'pc-chip', \.\.\.SCREEN_CAPABILITIES\] \}\)/)
  assert.match(read('src/renderer/mobile/install.ts'), /type: 'chip', show/)
})

test('PC 전용: 폴더·파일 고르기는 경로 입력 시트, 터미널·로그인·QR은 안내 — 서버에 보내지 않는다', async () => {
  const f = fakeBridge()
  const x = handlers()
  const { office } = createRemoteOffice(f.bridge, x.h)
  assert.equal(await office.pickFolder(), '~/projects/app')
  assert.deepEqual(await office.pickFiles(), ['~/a.md', '~/b.md'])
  assert.equal(await office.resumeInTerminal('s1'), t(PC_ONLY_TEXT.resumeInTerminal))
  assert.equal(await office.remoteQr(), null)
  await office.openClaudeLogin()
  assert.deepEqual(x.paths, ['folder', 'files'])
  assert.deepEqual(x.notices, [t(PC_ONLY_TEXT.remoteQr), t(PC_ONLY_TEXT.openClaudeLogin)])
  assert.equal(f.sent.length, 0)
  // 취소·빈 입력은 PC처럼 null / []
  const empty = createRemoteOffice(f.bridge, handlers({ enterPath: async () => null }).h).office
  assert.equal(await empty.pickFolder(), null)
  assert.deepEqual(await empty.pickFiles(), [])
})

test('다른 PC 창: 내려받기 안내가 휴대폰이 아니라 PC 말로 나온다 (휴대폰은 그대로)', async () => {
  const install = read('src/renderer/remote/install.ts')
  const saved = /pcOnlyText: \{ saved: '([\w.]+)', generic: '([\w.]+)' \}/.exec(install)
  assert.ok(saved, '다른 PC 창이 안내를 바꿔 준다')
  const pcOnlyText = { saved: saved[1], generic: saved[2] } as RemoteHandlers['pcOnlyText']
  const said = async (over: Partial<RemoteHandlers>) => {
    const x = handlers(over)
    const { office } = createRemoteOffice(fakeBridge(() => 'r.pdf').bridge, x.h)
    await office.openAttachment('11111111-2222-4333-8444-555555555555')
    await office.artifactReveal('11111111-2222-4333-8444-555555555555')
    return x.notices
  }
  assert.deepEqual(await said({ pcOnlyText }), Array(2).fill(t('workspace.remote.saved')))
  assert.doesNotMatch(t('workspace.remote.saved') + t('remote.pcOnly.generic'), /휴대폰/)
  assert.deepEqual(await said({}), Array(2).fill(t('mobile.pcOnly.saved')))
})

test('첨부: 파일마다 upload(base64) 한 번 → Attachment[] (PC 경로는 비움), 열기는 휴대폰에 저장', async () => {
  let n = 0
  const f = fakeBridge((m) => (m.type === 'upload' ? { id: `id-${++n}`, name: m.name, mime: m.mime, size: 3 } : 'a.png'))
  const x = handlers()
  const { office } = createRemoteOffice(f.bridge, x.h)
  const bytes = new TextEncoder().encode('abc').buffer as ArrayBuffer
  const saved = await office.saveAttachments([
    { name: 'a.txt', mime: 'text/plain', data: bytes },
    { name: 'b.png', mime: 'image/png', data: bytes },
  ])
  assert.deepEqual(saved, [
    { id: 'id-1', name: 'a.txt', mime: 'text/plain', size: 3, path: '' },
    { id: 'id-2', name: 'b.png', mime: 'image/png', size: 3, path: '' },
  ])
  assert.deepEqual(f.sent[0], { type: 'upload', name: 'a.txt', mime: 'text/plain', base64: 'YWJj' })
  await office.openAttachment('11111111-2222-4333-8444-555555555555')
  assert.deepEqual(f.sent[2], { type: 'download', fileId: '11111111-2222-4333-8444-555555555555', name: '' })
  assert.deepEqual(x.notices, [t(PC_ONLY_TEXT.saved)])
})

test('어댑터: 원격 화면(휴대폰·다른 PC 창)은 결과물을 받아 미리 보여 주고, 밖에서 열기·폴더 보기는 내려받기로', async () => {
  const id = '11111111-2222-4333-8444-555555555555'
  const info = [{ id, title: '보고서', kind: 'html', version: 2, name: 'r.html', size: 9, staffId: 's', createdAt: 1 }]
  const versions = [{ version: 1, name: 'r.html', size: 5, createdAt: 1 }, { version: 2, name: 'r.html', size: 9, createdAt: 2 }]
  const f = fakeBridge((m) => {
    if (m.type === 'call' && m.method === 'artifactList') return info
    if (m.type === 'call' && m.method === 'artifactVersions') return versions
    if (m.type === 'read') return { name: 'r.html', text: '<h1>안녕</h1>' }
    if (m.type === 'view') return { url: 'https://appassets.androidplatform.net/artifact-view/t' }
    return 'r.html'
  })
  const x = handlers()
  const { office } = createRemoteOffice(f.bridge, x.h)
  const view = await office.artifactOpen(id)
  assert.equal(view?.version, 2, '버전을 안 주면 최신')
  assert.equal(view?.source, '<h1>안녕</h1>')
  // srcDoc은 화면 CSP를 물려받아 결과물 스크립트가 막힌다 — 셸에 맡겨 받은 전용 주소(결과물 CSP 머리글)로 연다
  assert.equal(view?.url, 'https://appassets.androidplatform.net/artifact-view/t')
  const staged = f.sent.find((m) => m.type === 'view') as { html: string } | undefined
  assert.match(staged?.html ?? '', /Content-Security-Policy[\s\S]*<h1>안녕<\/h1>/, '맡기는 문서에도 CSP를 넣는다')
  assert.deepEqual(f.sent.find((m) => m.type === 'read'), { type: 'read', fileId: id, version: 2 })
  assert.equal((await office.artifactOpen(id, 1))?.version, 1)
  assert.equal(await office.artifactOpen('99999999-2222-4333-8444-555555555555'), null, '목록에 없으면 null')
  await office.artifactOpenExternal(id, 1)
  await office.artifactReveal(id)
  assert.deepEqual(f.sent.filter((m) => m.type === 'download'), [
    { type: 'download', fileId: id, name: '', kind: 'artifact', version: 1 },
    { type: 'download', fileId: id, name: '', kind: 'artifact' },
  ])
  assert.deepEqual(x.notices, [t(PC_ONLY_TEXT.saved), t(PC_ONLY_TEXT.saved)])
  // 5MB를 넘으면 미리보기·내려받기 모두 안내
  const big = fakeBridge((m) => {
    if (m.type === 'call') return m.method === 'artifactList' ? info : versions
    throw { status: 413, code: 'payload_too_large', message: '' }
  })
  const y = handlers()
  const o2 = createRemoteOffice(big.bridge, y.h).office
  await assert.rejects(o2.artifactOpen(id), { code: 'payload_too_large' })
  await assert.rejects(o2.artifactOpenExternal(id), { code: 'payload_too_large' })
  assert.equal(y.notices.length, 1)
  assert.match(y.notices[0], /5MB/)
  // 예전 PC(1.4.5 전)는 결과물 주소를 몰라 not_found — "파일 없음" 대신 PC 업데이트 안내 (없는 결과물인 file_not_found와 나눈다)
  const old = fakeBridge((m) => {
    if (m.type === 'call') return m.method === 'artifactList' ? info : versions
    throw { status: 404, code: 'not_found', message: '' }
  })
  const z = handlers()
  const o3 = createRemoteOffice(old.bridge, z.h).office
  await assert.rejects(o3.artifactOpen(id), { code: 'pc_update_required' })
  await assert.rejects(o3.artifactOpenExternal(id), { code: 'pc_update_required' })
  assert.deepEqual(z.notices, [pcUpdateFeatureText(), pcUpdateFeatureText()])
  const gone = fakeBridge((m) => {
    if (m.type === 'call') return m.method === 'artifactList' ? info : versions
    throw { status: 404, code: 'file_not_found', message: '' }
  })
  const w = handlers()
  await assert.rejects(createRemoteOffice(gone.bridge, w.h).office.artifactOpenExternal(id), { code: 'file_not_found' })
  assert.deepEqual(w.notices, [t('artifact.downloadFailed')])
})

// ── 결과물 카드 미리보기 (previewArtifact) ────────────────

const docRef = (n: number, version = 1) => ({ id: `11111111-2222-4333-8444-${String(n).padStart(12, '0')}`, title: `문서 ${n}`, kind: 'md' as const, version, name: `${n}.md`, size: 9 })

/** 결과물 PC: read가 정한 대로 답하고, view는 부를 때마다 새 주소를 준다 */
function previewPc(onRead: (m: Extract<BridgeRequest, { type: 'read' }>) => unknown = (m) => ({ name: 'a.md', text: `본문 ${m.fileId} v${m.version}` })) {
  let views = 0
  const f = fakeBridge((m) => {
    if (m.type === 'read') return onRead(m)
    if (m.type === 'view') return { url: `https://appassets.androidplatform.net/artifact-view/${++views}` }
    if (m.type === 'call' && m.method === 'artifactList') return [{ ...docRef(1), staffId: 's', createdAt: 1 }]
    if (m.type === 'call' && m.method === 'artifactVersions') return [{ version: 1, name: '1.md', size: 9, createdAt: 1 }]
    if (m.type === 'call' && m.method === 'hello') return { capabilities: [] }
    return null
  })
  const x = handlers()
  const count = (type: BridgeRequest['type']) => f.sent.filter((m) => m.type === type).length
  return { ...f, ...createRemoteOffice(f.bridge, x.h), notices: x.notices, count }
}
const fail = (code: string, status = 404) => {
  throw { status, code, message: '' }
}

test('카드 미리보기: 문서 100개를 세 번 훑어도 read는 100번, 목록·버전은 한 번도 부르지 않고 주소는 매번 새것', async () => {
  const p = previewPc()
  const urls = new Set<string | undefined>()
  for (let round = 0; round < 3; round++) for (let n = 0; n < 100; n++) urls.add((await p.previewArtifact(docRef(n)))?.url)
  assert.equal(p.count('read'), 100)
  assert.equal(p.count('call'), 0)
  assert.equal(p.count('view'), 300)
  assert.equal(urls.size, 300)
  assert.deepEqual(p.sent[0], { type: 'read', fileId: docRef(0).id, version: 1 })
  const staged = p.sent.find((m) => m.type === 'view') as { html: string } | undefined
  assert.match(staged?.html ?? '', /Content-Security-Policy[\s\S]*본문/, '맡기는 문서에도 CSP를 넣는다')
  assert.deepEqual(p.notices, [])
})

test('카드 미리보기: 같은 문서를 동시에 불러도 read는 한 번, 버전이 오르면 새로 받는다', async () => {
  const p = previewPc()
  const both = await Promise.all([p.previewArtifact(docRef(1)), p.previewArtifact(docRef(1))])
  assert.equal(p.count('read'), 1)
  assert.equal(p.count('view'), 2)
  assert.notEqual(both[0]?.url, both[1]?.url)
  await p.previewArtifact(docRef(1, 2))
  assert.deepEqual(
    p.sent.filter((m) => m.type === 'read'),
    [1, 2].map((version) => ({ type: 'read', fileId: docRef(1).id, version })),
  )
  const last = p.sent.filter((m) => m.type === 'view').at(-1) as { html: string }
  assert.match(last.html, /v2/)
})

test('카드 미리보기: 없는 파일·너무 큰 파일은 null이고 다시 묻지 않는다, 안내도 없다', async () => {
  for (const code of ['file_not_found', 'payload_too_large']) {
    const p = previewPc(() => fail(code))
    assert.equal(await p.previewArtifact(docRef(1)), null)
    assert.equal(await p.previewArtifact(docRef(1)), null)
    assert.equal(p.count('read'), 1, code)
    assert.equal(await p.previewArtifact(docRef(2)), null)
    assert.equal(p.count('read'), 2, `${code}: 다른 문서는 물어본다`)
    assert.equal(p.count('view'), 0)
    assert.deepEqual(p.notices, [])
  }
})

test('카드 미리보기: 연결 실패는 reject되고 다음에 다시 묻는다', async () => {
  let isDown = true
  const p = previewPc(() => (isDown ? fail('unreachable', 0) : { name: '1.md', text: '본문' }))
  await assert.rejects(p.previewArtifact(docRef(1)), { code: 'unreachable' })
  isDown = false
  assert.ok((await p.previewArtifact(docRef(1)))?.url)
  assert.equal(p.count('read'), 2)
  assert.deepEqual(p.notices, [])
})

test('카드 미리보기: 예전 PC면 안내 없이 null, 한 번 안 뒤로는 묻지 않다가 다시 연결되면 물어본다', async () => {
  let isOld = true
  const p = previewPc(() => (isOld ? fail('not_found') : { name: '1.md', text: '본문' }))
  for (const n of [1, 2, 3, 1]) assert.equal(await p.previewArtifact(docRef(n)), null)
  assert.equal(p.count('read'), 1)
  assert.deepEqual(p.notices, [])
  // 사용자가 직접 열면 지금처럼 한 번 안내
  await assert.rejects(p.office.artifactOpen(docRef(1).id), { code: 'pc_update_required' })
  assert.deepEqual(p.notices, [pcUpdateFeatureText()])
  // 그사이 PC를 업데이트했을 수 있다
  isOld = false
  p.emit({ type: 'connection', state: 'open' })
  await tick()
  assert.ok((await p.previewArtifact(docRef(1)))?.url, '예전에 null이던 문서도 다시 받는다')
  assert.ok((await p.previewArtifact(docRef(2)))?.url)
  assert.equal(p.notices.length, 1)
})

test('카드 미리보기: 요청 중 새 PC로 다시 연결된 뒤 이전 not_found가 와도 새 PC를 예전 PC로 보지 않는다', async () => {
  let isNew = false
  let release: (() => void) | undefined
  const gate = new Promise<void>((r) => (release = r))
  const p = previewPc(async (m) => {
    if (!isNew && m.fileId === docRef(1).id) {
      await gate
      return fail('not_found')
    }
    return { name: '1.md', text: `본문 ${m.fileId}` }
  })
  const waiting = p.previewArtifact(docRef(1))
  await tick()
  isNew = true
  p.emit({ type: 'connection', state: 'open' })
  await tick()
  release?.()
  await tick()
  assert.ok((await p.previewArtifact(docRef(2)))?.url, '다른 문서도 새 PC에 요청한다')
  assert.ok((await waiting)?.url, '기다리던 문서도 새 연결에서 다시 받는다')
  assert.deepEqual(p.notices, [])
})

test('카드 미리보기: 이미 받은 원문은 크게 열 때 다시 받지 않는다', async () => {
  const p = previewPc()
  const card = await p.previewArtifact(docRef(1))
  const view = await p.office.artifactOpen(docRef(1).id)
  assert.equal(view?.source, `본문 ${docRef(1).id} v1`)
  assert.notEqual(view?.url, card?.url)
  assert.equal(p.count('read'), 1)
})

test('어댑터: 예전 PC 스냅샷(shop.grid 없음)은 grid를 빈 배열로 채운다 — 꾸미기·상점이 grid를 읽다가 빈 화면이 되지 않게', async () => {
  const old = { company: { level: 10 }, shop: { owned: { plant: 1 }, placed: [], gear: {} } }
  const f = fakeBridge((m) => (m.type === 'call' && m.method === 'snapshot' ? old : null))
  const s = createRemoteOffice(f.bridge, handlers().h)
  const snap = (await s.office.snapshot()) as unknown as typeof old & { shop: { grid: unknown[] } }
  assert.deepEqual(snap.shop.grid, [])
  assert.deepEqual(snap.shop.owned, { plant: 1 })
  assert.ok(f.sent.some((m) => m.type === 'call' && m.method === 'snapshot'))
  const got: unknown[] = []
  s.office.onSnapshot((v) => void got.push(v))
  f.emit({ type: 'event', name: 'snapshot', data: old })
  assert.deepEqual((got[0] as { shop: { grid: unknown[] } }).shop.grid, [])
  // 새 PC가 보낸 grid는 그대로
  const grid = [{ uid: 'g1', itemId: 'plant', floor: 1, gx: 1, gy: 1, rot: 0 }]
  f.emit({ type: 'event', name: 'snapshot', data: { ...old, shop: { ...old.shop, grid } } })
  assert.equal((got[1] as { shop: { grid: unknown[] } }).shop.grid, grid)
  assert.equal(fillOldSnapshot(null), null)
})

test('이벤트: 5종 구독·해제, 폰 배치에서는 focus를 넘기지 않고, resync는 구독자에게', () => {
  const f = fakeBridge()
  let isPhone = true
  const session = createRemoteOffice(f.bridge, handlers({ shouldDeliverFocus: () => !isPhone }).h)
  const got: string[] = []
  const off = session.office.onSnapshot(() => got.push('snapshot'))
  session.office.onLog(() => got.push('log'))
  session.office.onChat(() => got.push('chat'))
  session.office.onRemoteStatus(() => got.push('remoteStatus'))
  session.office.onFocus((id) => got.push(`focus:${id}`))
  let resyncs = 0
  session.onResync(() => resyncs++)
  for (const name of ['snapshot', 'log', 'chat', 'remoteStatus', 'focus', 'unknown']) f.emit({ type: 'event', name, data: 's1' })
  isPhone = false
  f.emit({ type: 'event', name: 'focus', data: 's2' })
  off()
  f.emit({ type: 'event', name: 'snapshot', data: {} })
  f.emit({ type: 'resync' })
  assert.deepEqual(got, ['snapshot', 'log', 'chat', 'remoteStatus', 'focus:s2'])
  assert.equal(resyncs, 1)
})

// ── 셸 메시지 통로 ────────────────────────────────────

function fakePort() {
  const out: Record<string, unknown>[] = []
  const port = { onmessage: null as ((e: { data: string }) => void) | null, postMessage: (t: string) => void out.push(JSON.parse(t)) }
  const send = (m: unknown) => port.onmessage?.({ data: typeof m === 'string' ? m : JSON.stringify(m) })
  return { port, out, send }
}

test('통로: 요청마다 새 id, 결과는 그 id에만, 실패는 셸이 준 오류 그대로', async () => {
  const p = fakePort()
  const bridge = createBridge(p.port)
  const a = bridge.request({ type: 'call', method: 'snapshot', args: [] })
  const b = bridge.request({ type: 'call', method: 'decide', args: ['x', true] })
  const [idA, idB] = p.out.map((m) => m.id as string)
  assert.notEqual(idA, idB)
  assert.match(idA, /^[A-Za-z0-9_.:-]{1,64}$/)
  p.send({ type: 'result', id: idB, ok: false, error: { status: 422, code: 'pc_only', message: 'PC에서', alternative: 'open_on_pc' } })
  p.send({ type: 'result', id: idA, ok: true, result: { staff: [] } })
  p.send({ type: 'result', id: 'nobody', ok: true, result: 1 })
  assert.deepEqual(await a, { staff: [] })
  await assert.rejects(b, { status: 422, code: 'pc_only', message: 'PC에서', alternative: 'open_on_pc' })
  bridge.notify({ type: 'ready' })
  assert.deepEqual(p.out.at(-1), { type: 'ready' })
})

test('통로: 모양이 틀리거나 모르는 메시지는 버리고, 답이 없으면 시간이 지나 reject', async () => {
  assert.equal(parseShellMessage('{'), null)
  assert.equal(parseShellMessage('{"type":"hack"}'), null)
  assert.equal(parseShellMessage('{"type":"result","ok":true}'), null)
  assert.equal(parseShellMessage('{"type":"event"}'), null)
  assert.equal(parseShellMessage(42), null)
  assert.deepEqual(parseShellMessage('{"type":"back"}'), { type: 'back' })
  const p = fakePort()
  const bridge = createBridge(p.port, { timeoutMs: 20 })
  const seen: string[] = []
  bridge.on((m) => seen.push(m.type))
  p.send('not json')
  p.send({ type: 'hack' })
  p.send({ type: 'connection', state: 'open' })
  assert.deepEqual(seen, ['connection'])
  await assert.rejects(bridge.request({ type: 'call', method: 'snapshot', args: [] }), { code: 'bridge_timeout' })
})

// ── 화면 도우미 ───────────────────────────────────────

test('최근 폴더: 직원 작업 폴더(최근 순) → 랩 폴더, 중복 없이, 홈 폴더만 쓰는 직원은 뺀다', () => {
  const staff = [
    { cwd: '/w/a', cwdSource: 'own' as const, statusSince: 1 },
    { cwd: '/home', cwdSource: 'none' as const, statusSince: 9 },
    { cwd: '/w/b', cwdSource: 'own' as const, statusSince: 5 },
    { cwd: '/w/a', cwdSource: 'own' as const, statusSince: 3 },
  ]
  assert.deepEqual(recentFolders(staff, [{ cwd: '/lab' }, { cwd: null }, { cwd: '/w/b' }]), ['/w/b', '/w/a', '/lab'])
})

test('폴더 고르기 목록: 폴더 이름 + 가장 최근에 쓴 직원·시각, 랩 폴더만이면 직원 없음', () => {
  const staff = [
    { name: '백서버', cwd: '/w/homepage', cwdSource: 'own' as const, statusSince: 3 },
    { name: '채컬러', cwd: '/w/homepage/', cwdSource: 'own' as const, statusSince: 1 },
    { name: '표테스트', cwd: '/w/homepage', cwdSource: 'own' as const, statusSince: 7 },
  ]
  assert.deepEqual(recentFolderEntries(staff, [{ cwd: 'C:\\work\\site' }]), [
    { path: '/w/homepage', name: 'homepage', by: '표테스트', at: 7 },
    { path: '/w/homepage/', name: 'homepage', by: '채컬러', at: 1 },
    { path: 'C:\\work\\site', name: 'site', by: undefined, at: undefined },
  ])
  assert.equal(folderName('/'), '/')
})

test('두 손가락 확대: 손가락 사이가 2배가 되면 2배, 기준점은 두 손가락의 가운데', () => {
  const r = pinchStep(
    [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
    ],
    [
      { x: 0, y: 0 },
      { x: 20, y: 0 },
    ],
  )
  assert.deepEqual(r, { factor: 2, center: { x: 10, y: 0 } })
  assert.equal(pinchStep([{ x: 1, y: 1 }, { x: 1, y: 1 }], [{ x: 0, y: 0 }, { x: 5, y: 5 }]).factor, 1)
})

// ── 경계·보안 ─────────────────────────────────────────

const walk = (dir: string): string[] =>
  fs.readdirSync(path.join(APP, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : /\.(tsx?|mts)$/.test(e.name) ? [path.join(dir, e.name).split(path.sep).join('/')] : []))

test('폰 배치 분기는 틀·UI 부품·phone: 변형에서만 — feature·지도·부품 화면은 useLayout을 쓰지 않는다', () => {
  const offenders = ['src/renderer/features', 'src/renderer/map', 'src/renderer/components'].flatMap(walk).filter((f) => /layout\/useLayout/.test(read(f)))
  assert.deepEqual(offenders, [])
})

test('말풍선 길게 누르기: 폰 배치가 아니라 휴대폰 앱 표시(data-shell)로 켜져 태블릿에서도 시트가 열리고, 키보드·마우스·PC는 그대로', () => {
  const kit = read('src/renderer/features/talkKit.tsx')
  assert.match(kit, /isTouchShellNow = \(\) => [^\n]*matches\('\[data-shell=mobile\]'\)/)
  // 마우스는 빼고, 태블릿(PC 배치)도 받는다
  assert.match(kit, /e\.pointerType === 'mouse' \|\| !isTouchShellNow\(\)\) return/)
  // 손가락으로 열면 늘 시트, 키보드로 열면 폰만 시트 (태블릿·PC는 마우스 올림 버튼에 초점)
  assert.match(kit, /if \(by === 'press' \|\| isPhoneNow\(\) \|\| !onDesktop\) setOpenedBy\(by\)\n\s*else onDesktop\(\)/)
  // 화면이 바빠 안드로이드 길게 누름(contextmenu)이 타이머보다 먼저 와도 글 고르기 대신 시트
  assert.match(kit, /if \(start\.current\) fire\(\)/)
  // 처음 한 번 안내도 태블릿까지
  assert.match(kit, /if \(!hasActions \|\| !isTouchShellNow\(\)\) return/)
  assert.match(kit, /PRESS_SURFACE_CLASS = 'mobile:\[-webkit-touch-callout:none\]'/)
  // 시트: 넓은 화면은 가운데 480px, 폰은 화면 폭 그대로
  assert.match(kit, /mo-hold-sheet [^"]*mx-auto[^"]*w-full max-w-\[480px\][^"]*phone:max-w-none/)
})

test('데스크톱은 그대로: 데스크톱 진입·설정에는 모바일 상수가 없고, phone: 변형은 모바일 빌드 표시(data-shell)가 있어야만 적용', () => {
  assert.match(read('index.html'), /src="\/src\/renderer\/main\.tsx"/)
  assert.doesNotMatch(read('vite.renderer.config.mts'), /__OFFICE_SHELL__|__OFFICE_FILE_BASE__/)
  // phone:·short:는 모바일 판정이 붙인 <html data-layout>만 본다 (화면 높이 미디어 쿼리 X — 키보드로 WebView가 줄어도 안 바뀐다)
  const css = read('src/renderer/index.css')
  assert.match(css, /@custom-variant phone \(&:where\(\[data-layout=phone\] \*\)\);/)
  assert.match(css, /@custom-variant short \(&:where\(\[data-layout=phone\]\[data-short\] \*\)\);/)
  assert.doesNotMatch(css, /@media \([^)]*height/)
  const layoutSetters = walk('src/renderer').filter((f) => /dataset\.layout\s*=/.test(read(f)))
  assert.deepEqual(layoutSetters.sort(), ['src/renderer/mobile/install.ts', 'src/renderer/pocket/install.ts'])
  // data-shell은 모바일 설치(install.ts)만 붙인다
  const setters = walk('src/renderer').filter((f) => /dataset\.shell\s*=/.test(read(f)))
  assert.deepEqual(setters, ['src/renderer/mobile/install.ts'])
})

test('XSS: 화면 어디에도 HTML 문자열을 그대로 넣는 곳이 없고, 마크다운은 HTML을 글자로 둔다', () => {
  const risky = walk('src/renderer').filter((f) => /dangerouslySetInnerHTML|\.innerHTML\s*=|outerHTML\s*=|insertAdjacentHTML|rehype-raw|new Function\(|\beval\(/.test(read(f)))
  assert.deepEqual(risky, [])
  const md = read('src/renderer/components/markdown.tsx')
  // react-markdown 기본값: 원문 HTML은 글자로, javascript: 같은 주소는 비운다 — 이 기본값을 끄지 않는다
  assert.doesNotMatch(md, /rehypePlugins|skipHtml=\{false\}|allowDangerousHtml/)
  // 링크 주소는 기본 거르기를 거친 뒤 못 여는 까닭만 남긴다 (shared/messageLink linkHref — 동작은 messageLink.test.mts가 본다). 그림 등은 기본 그대로
  assert.deepEqual(md.match(/const urlTransform.*/g), ["const urlTransform: UrlTransform = (url, key) => (key === 'href' ? linkHref(url, defaultUrlTransform) : defaultUrlTransform(url))"])
  assert.deepEqual(md.match(/urlTransform=\S+/g), ['urlTransform={urlTransform}'])
})

test('CSP: mobile.html의 CSP가 안드로이드 셸 머리글과 같고, 인라인 스크립트·외부 연결을 막는다', () => {
  const meta = read('mobile.html').match(/http-equiv="Content-Security-Policy"\s+content="([^"]+)"/)?.[1]
  assert.ok(meta)
  const kotlin = fs.readFileSync(path.join(APP, '../android/app/src/main/java/com/claudeoffice/remote/web/WebShell.kt'), 'utf8')
  const shell = [...kotlin.matchAll(/internal const val CSP = ([\s\S]*?)\n\n/g)][0]?.[1]
  const shellCsp = [...(shell ?? '').matchAll(/"([^"]*)"/g)].map((m) => m[1]).join('')
  assert.equal(meta, shellCsp)
  const script = meta!.match(/script-src ([^;]+)/)![1]
  assert.equal(script.trim(), "'self'")
  assert.match(meta!, /connect-src 'self'/)
  assert.match(meta!, /object-src 'none'/)
  assert.match(meta!, /base-uri 'none'/)
  // 틀(iframe)은 셸의 결과물 미리보기 주소만 — 셸은 그 주소에 결과물 CSP를 붙인다
  assert.match(meta!, /frame-src https:\/\/appassets\.androidplatform\.net\/artifact-view\/;/)
  const proto = fs.readFileSync(path.join(APP, '../android/app/src/main/java/com/claudeoffice/remote/web/BridgeProtocol.kt'), 'utf8')
  const hosts = proto.match(/ARTIFACT_CDN_HOSTS = setOf\(([^)]*)\)/)?.[1].match(/"([^"]+)"/g)?.map((h) => `https://${h.slice(1, -1)}`)
  assert.deepEqual(hosts, ARTIFACT_CDNS, '셸이 열어 주는 CDN이 결과물 CSP와 같다')
})

test('빌드 결과(dist-mobile): 상대 경로·인라인 스크립트 없음·미리보기 가짜 셸 없음', { skip: !fs.existsSync(path.join(APP, 'dist-mobile/mobile.html')) && 'pnpm build:mobile 뒤에 확인' }, () => {
  const html = read('dist-mobile/mobile.html')
  assert.match(html, /src="\.\/assets\/[^"]+\.js"/)
  assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)[^>]*>/)
  const js = fs.readdirSync(path.join(APP, 'dist-mobile/assets')).filter((f) => f.endsWith('.js'))
  for (const f of js) assert.doesNotMatch(read(`dist-mobile/assets/${f}`), /1\.1\.0-preview|ipcRenderer/)
  // 조각이 여러 개로 나뉘므로 파일 주소는 어느 한 조각에만 있으면 된다
  assert.ok(js.some((f) => /appassets\.androidplatform\.net\/office-file\//.test(read(`dist-mobile/assets/${f}`))))
  assert.ok(!fs.readdirSync(path.join(APP, 'dist-mobile')).some((f) => f.endsWith('.map')))
})

// ── 배치 판정과 키보드 (폴드 펼친 화면에서 입력칸 포커스가 풀리던 버그) ──

test('배치: 폭 840 미만 = 폰, 키보드를 뺀 높이 500 미만 = 가로 폰, 그 밖 = 태블릿(PC 배치)', () => {
  assert.deepEqual(createLayoutTracker({ width: 390, height: 844 }).get(), { isPhone: true, isShort: false, isSplit: false, isSlim: true, isKeyboardOpen: false })
  assert.deepEqual(createLayoutTracker({ width: 844, height: 390 }).get(), { isPhone: true, isShort: true, isSplit: false, isSlim: false, isKeyboardOpen: false })
  assert.deepEqual(createLayoutTracker({ width: 1600, height: 1000 }).get(), { isPhone: false, isShort: false, isSplit: false, isSlim: false, isKeyboardOpen: false })
})

test('배치: 태블릿(1600×1000)에서 입력칸을 눌러 키보드가 WebView를 450으로 줄여도 PC 배치 그대로, 키보드는 열림', () => {
  const t = createLayoutTracker({ width: 1600, height: 1000 })
  // 포커스 → 셸이 WebView를 줄임(adjustResize) → resize
  assert.equal(t.update({ width: 1600, height: 1000, ime: 0, isTyping: true }).isPhone, false)
  assert.deepEqual(t.update({ width: 1600, height: 450, ime: 0, isTyping: true }), { isPhone: false, isShort: false, isSplit: false, isSlim: false, isKeyboardOpen: true })
  // 셸이 WebView를 줄이지 않고 ime로 알려 줘도 같다
  const u = createLayoutTracker({ width: 1600, height: 1000 })
  assert.deepEqual(u.update({ width: 1600, height: 1000, ime: 550, isTyping: true }), { isPhone: false, isShort: false, isSplit: false, isSlim: false, isKeyboardOpen: true })
  // 입력이 끝나 키보드가 내려가면 다시 원래 판정
  assert.deepEqual(t.update({ width: 1600, height: 1000, ime: 0, isTyping: false }), { isPhone: false, isShort: false, isSplit: false, isSlim: false, isKeyboardOpen: false })
})

test('배치: 입력 중이 아니면 높이 변화를 따르고(창 크기 바꾸기), 입력 중이라도 폭이 바뀌면(회전·폴드 접기) 새로 판정', () => {
  const t = createLayoutTracker({ width: 1600, height: 1000 })
  assert.equal(t.update({ width: 1600, height: 450, ime: 0, isTyping: false }).isShort, true)
  const f = createLayoutTracker({ width: 1600, height: 1000 })
  f.update({ width: 1600, height: 1000, ime: 0, isTyping: true })
  assert.deepEqual(f.update({ width: 700, height: 1500, ime: 0, isTyping: true }), { isPhone: true, isShort: false, isSplit: true, isSlim: false, isKeyboardOpen: false })
  // 세로 폰에서도 키보드로 높이가 줄면 가로 폰(헤더 접기)으로 바뀌지 않는다
  const p = createLayoutTracker({ width: 390, height: 844 })
  assert.deepEqual(p.update({ width: 390, height: 420, ime: 0, isTyping: true }), { isPhone: true, isShort: false, isSplit: false, isSlim: true, isKeyboardOpen: true })
})

test('통로: insets는 ime(0 이상 숫자)만 있으면 받는다 — 셸 1.1.0 형식 {type, ime}', () => {
  assert.deepEqual(parseShellMessage('{"type":"insets","ime":259}'), { type: 'insets', ime: 259 })
  assert.deepEqual(parseShellMessage('{"type":"insets","ime":0}'), { type: 'insets', ime: 0 })
  assert.equal(parseShellMessage('{"type":"insets"}'), null)
  assert.equal(parseShellMessage('{"type":"insets","ime":-1}'), null)
  assert.equal(parseShellMessage('{"type":"insets","ime":"259"}'), null)
})

test('키보드 ime 방식: ready에 features:["ime"]를 보내고, WebView 높이가 그대로여도 ime > 0이면 키보드 열림 · 배치는 그대로', () => {
  assert.match(read('src/renderer/mobile/install.ts'), /bridge\.notify\(\{ type: 'ready', features: \['ime'(, [^\]]*)?\] \}\)/)
  const tablet = createLayoutTracker({ width: 1600, height: 1000 })
  assert.deepEqual(tablet.update({ width: 1600, height: 1000, ime: 259, isTyping: true }), { isPhone: false, isShort: false, isSplit: false, isSlim: false, isKeyboardOpen: true })
  assert.deepEqual(tablet.update({ width: 1600, height: 1000, ime: 0, isTyping: true }), { isPhone: false, isShort: false, isSplit: false, isSlim: false, isKeyboardOpen: false })
  // 가로 폰도 키보드 높이를 더해 "가로 폰 아님"으로 바뀌지 않는다
  const land = createLayoutTracker({ width: 844, height: 390 })
  assert.deepEqual(land.update({ width: 844, height: 390, ime: 259, isTyping: false }), { isPhone: true, isShort: true, isSplit: false, isSlim: false, isKeyboardOpen: true })
  // 화면은 --ime만큼 비킨다 (본문 아래 여백·시트·직원 패널)
  assert.match(read('src/renderer/index.css'), /\[data-shell='mobile'\] #root \{[^}]*padding-bottom: var\(--ime, 0px\)/)
  assert.match(read('src/renderer/components/ui/dialog.tsx'), /phone:bottom-\[var\(--ime,0px\)\]/)
  assert.match(read('src/renderer/features/StaffPanel.tsx'), /phone:bottom-\[var\(--ime,0px\)\]/)
})

// ── 세로 폰 축소형 (폭 600 미만 세로 폰: 머리·입력창 한 줄) ──

test('축소형(slim): 폭 600 미만 세로 폰만 — 폴드 분할·태블릿·가로 폰·데스크톱은 아님', () => {
  const slim = (w: number, h: number) => decideLayout(w, h).isSlim
  assert.equal(slim(360, 780), true)
  assert.equal(slim(390, 844), true)
  assert.equal(slim(599, 900), true)
  assert.equal(slim(600, 900), false)
  assert.equal(slim(624, 986), false)
  assert.equal(slim(839, 900), false)
  assert.equal(slim(840, 900), false)
  assert.equal(slim(844, 390), false)
  assert.equal(slim(1600, 1000), false)
  // 키보드가 열려도(입력 중 높이가 줄어도) 축소형은 그대로
  const t = createLayoutTracker({ width: 390, height: 844 })
  assert.equal(t.update({ width: 390, height: 844, ime: 0, isTyping: true }).isSlim, true)
  assert.equal(t.update({ width: 390, height: 420, ime: 0, isTyping: true }).isSlim, true)
})

test('낮은 세로 폰(12-22): 키보드가 열려 남는 높이가 500 미만이면 tight — 빠른 비서 버튼 줄이 글 칸을 덮지 않게 푼다', () => {
  const at = (width: number, height: number, ime: number) => isTightHeight(createLayoutTracker({ width, height }).update({ width, height, ime, isTyping: true }), height, ime)
  assert.equal(at(320, 568, 260), true)
  assert.equal(at(320, 640, 300), true)
  assert.equal(at(320, 640, 0), false) // 키보드가 없으면 그대로
  assert.equal(at(360, 780, 300), true) // 비서가 답하는 중이면 글 칸이 두 줄이라 480에서도 '끝나면 보내기'가 가렸다
  assert.equal(at(390, 844, 336), false)
  assert.equal(at(740, 360, 200), false) // 가로로 돌린 폰
  assert.equal(at(1100, 700, 300), false) // 태블릿(PC 배치)
  // 예전 셸: ime 대신 WebView 높이가 준다
  const old = createLayoutTracker({ width: 320, height: 568 })
  assert.equal(isTightHeight(old.update({ width: 320, height: 308, ime: 0, isTyping: true }), 308, 0), true)
  assert.match(read('src/renderer/index.css'), /@custom-variant tight \(&:where\(\[data-layout=phone\]\[data-tight\] \*\)\)/)
  const quick = read('src/renderer/features/secretary/QuickSecretary.tsx')
  assert.match(quick, /<DialogFooter className="tight:relative tight:bottom-0 /)
  assert.match(quick, /className="tight:flex-none /)
  assert.match(read('src/renderer/mobile/install.ts'), /'tight' in root\.dataset[^\n]*selectionEnd === el\.value\.length\) el\.scrollTop = el\.scrollHeight/) // 칸이 낮아져도 마지막 줄이 보인다
  // 긴 글: 버튼 줄이 있을 때만 남는 높이에 맞춰 줄인다 (비서·단체방·직원 패널 공통 규칙 하나)
  const css = read('src/renderer/index.css')
  const rule = css.slice(css.indexOf('.lgx-field:has(.send-mode) {'))
  assert.match(rule.slice(0, rule.indexOf('\n}')), /& textarea \{ max-height: min\(8rem, calc\(100dvh - var\(--ime, 0px\)/)
})

test('비서 휴대폰 화면(12-22): 단체방처럼 위 막대·아래 탭 없이 뒤로 버튼, 휴대폰 뒤로 가기도 같은 길(RoomBackButton) — 지난 화면, 없으면 홈', () => {
  const css = read('src/renderer/index.css')
  assert.match(css, /\.phone-shell:has\(\[data-phone-full\]\) :is\(\.phone-tabbar, \.phone-room-hide\) \{ display: none; \}/)
  const page = read('src/renderer/features/secretary/SecretaryPage.tsx')
  assert.match(page, /<span data-phone-full hidden \/>/)
  assert.match(page, /<RoomBackButton onClick=\{goPrevView\} \/>/)
  // 뒤로 버튼은 단체방·빠른 대화와 같은 부품
  for (const f of ['ChatPage', 'QuickChatPage']) assert.match(read(`src/renderer/features/${f}.tsx`), /<RoomBackButton /)
  const back = read('src/renderer/mobile/viewHistory.ts')
  assert.match(back, /moveBack\(history\.at\(-1\) \?\? HOME\)/)
  assert.match(back, /if \(isGoingBack\) return/) // 되돌아간 것은 기록하지 않는다 (두 화면을 맴돌지 않게)
})

test('대화 입력칸 모양은 composer-field 한 곳: 비서·단체방·빠른 대화·직원 패널이 같은 부품을 쓴다 (12-22)', () => {
  for (const f of ['secretary/SecretaryChat', 'ChatPage', 'QuickChatPage', 'StaffPanel']) {
    const src = read(`src/renderer/features/${f}.tsx`)
    for (const part of [/<ComposerField/, /<ComposerSend/, /<ComposerPlusMark/, /COMPOSER_PLUS\}/, /className=\{(cn\()?COMPOSER_TEXT/]) assert.match(src, part, f)
    assert.doesNotMatch(src, /lgx-field|glass-send/, f) // 화면마다 따로 그리지 않는다
  }
  // 켜진 보내기 색도 폰에선 모두 비서와 같은 진한 파랑 (기본·올림 두 규칙)
  assert.equal((read('src/renderer/index.css').match(/\[data-layout='phone'\]:not\(\[data-solid\]\) \.lgx-field \.glass-send\):not\(:disabled\)/g) ?? []).length, 2)
  // 입력줄 아래 여백도 같은 값
  for (const f of ['secretary/SecretaryPage', 'ChatPage', 'StaffPanel']) assert.match(read(`src/renderer/features/${f}.tsx`), /cn\(COMPOSER_FOOT, /, f)
})

test('축소형: isSlim만 바뀌어도 구독한 화면이 다시 그려진다', () => {
  let calls = 0
  const off = subscribeLayout(() => calls++)
  const base = getLayoutState()
  setLayoutState({ ...base, isPhone: true, isSlim: false })
  const before = calls
  setLayoutState({ ...getLayoutState(), isSlim: true })
  assert.equal(calls, before + 1)
  setLayoutState(base)
  off()
})

test('축소형: slim: 변형은 data-slim(install.ts)일 때만 — 폴드(data-split)·데스크톱에선 걸리지 않는다', () => {
  const css = read('src/renderer/index.css')
  assert.match(css, /@custom-variant slim \(&:where\(\[data-layout=phone\]\[data-slim\] \*\)\);/)
  assert.match(read('src/renderer/mobile/install.ts'), /if \(next\.isSlim\) root\.dataset\.slim = ''/)
})

test('축소형: 대화방·직원 패널은 한 벌 마크업 — 입력칸은 두 벌 만들지 않는다 (2.0 대화방은 폭 768 미만에서 방 막대만 바꾼다)', () => {
  const chat = read('src/renderer/features/ChatPage.tsx')
  // 채팅방 상단 A안(90절): 떠 있는 머리 안에서 폰 줄(뒤로 · 제목 알약 · ⋯)과 768+ 줄(제목 알약 · 사진·검색·⋯)이 md:hidden / max-md:hidden으로 갈린다
  assert.match(chat, /flex min-w-0 items-center gap-2 md:hidden/)
  assert.match(chat, /@container\/head flex min-w-0 items-center gap-2 max-md:hidden/)
  assert.equal((chat.match(/<MentionTextarea/g) ?? []).length, 1)
  const panel = read('src/renderer/features/StaffPanel.tsx')
  assert.match(panel, /<ApprovalBand /)
  assert.equal((panel.match(/<Textarea\n\s+ref=\{bindComposer\}/g) ?? []).length, 1)
  // 2.0 틀: 아래 탭은 세로 폰·축소형 모두 같은 떠 있는 유리 알약(54)이라 slim: 높이가 따로 없다
  // 12-06 7단계: 탭바는 B안 유리(glass-lg)
  assert.match(read('src/renderer/layout/PhoneShell.tsx'), /glass glass-lg short:h-\[48px\] grid h-\[54px\]/)
})

// ── 좌우 분할 (폴드 와이드 커버 624×986 등: 폰 배치 중 폭 600 이상, 가로 폰 아님) ──

test('분할: 폭 600~839의 세로 폰 배치만 — 599·840(태블릿)·가로 폰은 아님', () => {
  const split = (w: number, h: number) => decideLayout(w, h).isSplit
  assert.equal(split(599, 986), false)
  assert.equal(split(600, 986), true)
  assert.equal(split(624, 986), true)
  assert.equal(split(839, 986), true)
  assert.equal(split(840, 986), false)
  assert.equal(decideLayout(840, 986).isPhone, false)
  assert.equal(split(700, 499), false)
  assert.equal(decideLayout(700, 499).isShort, true)
  assert.equal(split(390, 844), false)
})

test('분할: 키보드가 열려도 분할은 그대로(왼쪽 칸만 숨김), 폴드를 펼치면(폭 바뀜) 새로 판정', () => {
  const t = createLayoutTracker({ width: 624, height: 986 })
  assert.deepEqual(t.get(), { isPhone: true, isShort: false, isSplit: true, isSlim: false, isKeyboardOpen: false })
  assert.deepEqual(t.update({ width: 624, height: 986, ime: 300, isTyping: true }), { isPhone: true, isShort: false, isSplit: true, isSlim: false, isKeyboardOpen: true })
  // 예전 셸: 키보드가 WebView를 줄여 높이 450이 되어도 가로 폰으로 바뀌지 않는다
  const old = createLayoutTracker({ width: 624, height: 986 })
  old.update({ width: 624, height: 986, ime: 0, isTyping: true })
  assert.deepEqual(old.update({ width: 624, height: 450, ime: 0, isTyping: true }), { isPhone: true, isShort: false, isSplit: true, isSlim: false, isKeyboardOpen: true })
  // 펼침 (태블릿 배치)
  assert.deepEqual(t.update({ width: 1100, height: 986, ime: 0, isTyping: true }), { isPhone: false, isShort: false, isSplit: false, isSlim: false, isKeyboardOpen: false })
})

test('분할: isSplit만 바뀌어도 구독한 화면이 다시 그려진다', () => {
  let calls = 0
  const off = subscribeLayout(() => calls++)
  const base = getLayoutState()
  setLayoutState({ ...base, isPhone: true, isSplit: false })
  const before = calls
  setLayoutState({ ...getLayoutState(), isSplit: true })
  assert.equal(calls, before + 1)
  setLayoutState(base)
  off()
})

test('분할: <html data-split>은 install.ts만 붙이고, split:·side: 변형은 폰 배치일 때만 (기존 phone·short·typing 정의는 그대로)', () => {
  const css = read('src/renderer/index.css')
  assert.match(css, /@custom-variant split \(&:where\(\[data-layout=phone\]\[data-split\] \*\)\);/)
  assert.match(css, /@custom-variant side \(&:where\(\[data-layout=phone\]\[data-split\]:not\(\[data-keyboard\]\) \*\)\);/)
  assert.match(css, /@custom-variant typing \(&:where\(\[data-layout=phone\]\[data-short\]\[data-keyboard\] \*\)\);/)
  // side:가 split: 뒤에 등록돼야 split:hidden side:flex에서 side가 이긴다
  assert.ok(css.indexOf('@custom-variant side') > css.indexOf('@custom-variant split'))
  const splitSetters = walk('src/renderer').filter((f) => /dataset\.split\s*=/.test(read(f)))
  assert.deepEqual(splitSetters, ['src/renderer/mobile/install.ts'])
  assert.match(read('src/renderer/mobile/install.ts'), /if \(next\.isSplit\) root\.dataset\.split = ''/)
})

test('분할: 대화방은 768 미만이면 방 목록 화면과 방 화면 중 하나만(뒤로 = 목록), 직원 패널은 한 벌의 화면을 두 칸으로 나눈다', () => {
  const chat = read('src/renderer/features/ChatPage.tsx')
  // 768+는 펼친 목록(사람이 접으면 띠), 768 미만은 목록 화면과 방 화면 중 하나
  const side = read('src/renderer/features/ChatRoomSide.tsx')
  assert.match(side, /className=\{cn\(isFolded \? 'md:hidden' : 'md:flex md:w-60 md:shrink-0 split:md:w-\[296px\]', listClassName\)\}/)
  assert.match(side, /\{isFolded && \(\s*<div className="flex max-md:hidden">\s*<ChatRoomRail/)
  assert.match(chat, /<ChatRoomSide\s+current=\{room\?\.room\}\s+isFolded=\{isListFolded\}\s+listClassName=\{cn\(isPhoneList \? 'flex w-full[^']*' : 'max-md:hidden'(, [^)]*)?\)\}/)
  assert.match(chat, /isPhoneList && 'max-md:hidden'/)
  assert.match(chat, /onClick=\{\(\) => setPhoneList\(true\)\}/)
  const panel = read('src/renderer/features/StaffPanel.tsx')
  // 직원 패널은 분할에서도 한 줄 쌓기 — 창 변형은 옆 칸/겹침 둘뿐, 안쪽 배치는 같다 (ux10 10번)
  assert.doesNotMatch(panel, /split:|side:/)
  // 2.0 머리: 미니 뷰 대신 얼굴 하나 (분할용으로 머리를 따로 만들지 않는다)
  assert.doesNotMatch(panel, /<LiveMiniView |<HeaderPortrait /)
  assert.equal(panel.match(/<header /g)?.length, 1)
})

test('폰 대화 탭(12-11): 아래 탭·단체방 칸은 폰 한 칸이면 목록부터, 밖에서 연 방은 같은 방이어도 방으로, 방 안에선 위 막대 숨김', () => {
  const view = read('src/renderer/features/chatView.ts')
  assert.match(view, /export const isPhoneOneColumn = isOneColumnNow/)
  assert.match(read('src/renderer/layout/pane.ts'), /isOneColumnNow = \(\) => isPane \|\| \(getLayoutState\(\)\.isPhone && isSmallWindow\(\)\)/)
  assert.match(view, /useChatView\.setState\(\{ tab: 'rooms', isPhoneList: isPhoneOneColumn\(\) \}\)/)
  assert.match(view, /if \(s\.chatRoom === prev\.chatRoom && s\.chatOpenSeq === prev\.chatOpenSeq\) return/)
  assert.match(read('src/renderer/store.ts'), /openChatRoom: \(chatRoom\) => set\(\(s\) => \(\{ chatRoom, chatOpenSeq: s\.chatOpenSeq \+ 1,/)
  const shell = read('src/renderer/layout/PhoneShell.tsx')
  assert.match(shell, /onClick=\{\(\) => \(setView\(v\), v === 'chat' && isPhoneOneColumn\(\) && openRoomsTab\(\), v === 'memo' && isPhoneOneColumn\(\) && askMemoList\(\)\)\}/)
  assert.match(shell, /<div className="phone-room-hide contents">\n\s+\{!isOfficeFull && <PhoneTopBar/)
  const css = read('src/renderer/index.css')
  assert.match(css, /\.phone-shell:has\(\[data-phone-room\]\) \.phone-room-hide \{ display: none; \}/)
  assert.match(css, /\.phone-main:has\(\[data-phone-list\]\) \{ padding-bottom: 0; \}/)
  // 3D 사무실도 탭 밑까지 깔린다 (12-30)
  assert.match(css, /\.phone-main:has\(\[data-office3d\]\) \{ padding-bottom: 0; \}/)
  assert.match(css, /\.talk-tabs > \.mo-thumb \{ background: var\(--glass-sel\); box-shadow: var\(--glass-sel-edge\); \}/)
  assert.match(read('src/renderer/features/ChatPage.tsx'), /\{isPhoneList \? <span data-phone-list hidden \/> : <span data-phone-room hidden \/>\}/)
  // 폰 목록은 고른 줄을 칠하지 않는다 (PC는 그대로)
  const list = read('src/renderer/features/ChatRoomList.tsx')
  assert.equal((list.match(/'md:bg-sel max-md:hover:bg-fill'/g) ?? []).length, 2)
  assert.match(read('src/renderer/features/QuickChatPage.tsx'), /isSel \? 'md:bg-sel max-md:hover:bg-fill'/)
})
