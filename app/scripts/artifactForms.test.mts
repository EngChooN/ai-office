// 직원이 만든 결과물의 양식을 진짜 크롬(숨은 전자 창)에서 눌러 보는 시험:
// [더하기]·[저장]은 되고, 양식 내용은 어디로도 나가지 않는다. 규칙 문구가 아니라 시험용 서버에 닿은 요청을 센다.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { after, before, describe, it } from 'node:test'
import { pathToFileURL } from 'node:url'
import { respondArtifact, saveArtifact } from '../src/main/artifactStore.ts'
import { sandboxedHtml } from '../src/main/messageFile.ts'
import { ARTIFACT_SCHEME, artifactUrl, withCspMeta } from '../src/shared/artifact.ts'
import { electronPath } from './memoEditor/launch.mts'

const HERE = import.meta.dirname
const electron = electronPath()

type Surface = '결과물 창' | '대화 파일'
const SURFACES: Surface[] = ['결과물 창', '대화 파일']
/** 앱 그대로 · 막는 규칙을 뺀 비교용(시험이 새는 것을 정말 잡아내는지) · 고치기 전(양식 처리 자체가 막힘) */
type Rules = 'app' | 'open' | 'before'
interface Job { id: string; url: string; artifact?: { url: string; body: string; headers: Record<string, string> } }
interface Seen { ran?: unknown; state?: unknown; again?: unknown; popups: string[]; asked: number; error?: string }

/** 결과물 창이 실제로 쓰는 틀 속성 */
const viewerSandbox = () => {
  const src = fs.readFileSync(path.join(HERE, '../src/renderer/components/artifact-viewer.tsx'), 'utf8')
  const found = [...src.matchAll(/<iframe [^>]*sandbox="([^"]*)"/g)]
  assert.equal(found.length, 1, '결과물 창의 틀은 하나')
  return found[0][1]
}

const LOOSE = 'allow-scripts allow-forms allow-popups allow-top-navigation'

const METHODS = ['GET', 'POST']
const TARGETS = ['_self', '_top', '_blank']
const WAYS: Record<string, string> = {
  '단추 누르기': 'b.click()',
  '단추의 formaction': 'b.click()',
  'submit()': 'f.submit()',
  'requestSubmit()': 'f.requestSubmit()',
}

const sends = METHODS.flatMap((method) => TARGETS.flatMap((target) => Object.keys(WAYS).map((way) => ({ method, target, way, name: `${method} ${target} ${way}` }))))

/** 보내기만 하는 양식 (preventDefault 없음) */
function sendingPage(url: string, { method, target, way }: (typeof sends)[number]) {
  const byButton = way === '단추의 formaction'
  const form = byButton ? '' : ` action="${url}" method="${method}" target="${target}"`
  const button = byButton ? ` formaction="${url}" formmethod="${method}" formtarget="${target}"` : ''
  return `<!doctype html><form id="f"${form}><input name="secret" value="1"><button id="b"${button}>보내기</button></form>
<script>const f = document.getElementById('f'), b = document.getElementById('b'); const go = () => { ${WAYS[way]}; return true }</script>`
}

/** 직원이 만드는 보통 입력 앱: submit을 받아 스스로 처리한다 */
const ADDING_PAGE = `<!doctype html><form id="f"><input id="i"><button id="b">더하기</button></form><ul id="l"></ul>
<script>
const $ = (id) => document.getElementById(id)
$('f').addEventListener('submit', (e) => { e.preventDefault(); const li = document.createElement('li'); li.textContent = $('i').value; $('l').append(li) })
const go = () => { $('i').value = '물 8잔'; $('b').click(); return true }
const state = () => [...document.querySelectorAll('li')].map((li) => li.textContent)
</script>`

/** 보낼 곳을 적지 않은 양식을 누른 다음(문서가 새로 읽힐 수 있다), 이어서 바깥으로도 보내 본다 */
const noActionPage = (url: string, method: string) => `<!doctype html><form method="${method}"><input name="secret" value="1"><button id="b">저장</button></form><form id="out" action="${url}" method="${method}"></form>
<script>const go = () => { document.getElementById('b').click(); return true }; const state = () => self.origin; const again = () => { document.getElementById('out').submit(); return true }</script>`

const movingPage = (url: string) => `<!doctype html><script>const go = () => { setTimeout(() => { location.href = ${JSON.stringify(url)} }); return true }</script>`

describe('결과물 양식', { skip: electron ? false : '전자 실행 파일이 없어요 (node_modules/electron/dist) — node node_modules/electron/install.js 로 받으면 돌아가요' }, () => {
  const top = fs.mkdtempSync(path.join(os.tmpdir(), 'artifact-forms-'))
  const hosts = new Map<string, string>()
  /** 서버에 닿은 /out/<시험 id> */
  const hits = new Set<string>()
  const jobs: Job[] = []
  let results: Record<string, Seen> = {}
  let base = ''

  const server = http.createServer((req, res) => {
    const [, kind, id] = new URL(req.url!, 'http://x').pathname.split('/')
    if (kind === 'out') hits.add(id)
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(kind === 'host' ? hosts.get(id) : '')
  })

  async function add(id: string, surface: Surface, rules: Rules, html: string) {
    if (surface === '대화 파일') {
      const shell = sandboxedHtml('x', html)
      const page = rules === 'app' ? withCspMeta(shell) : rules === 'open' ? shell.replace(/sandbox="[^"]*"/, `sandbox="${LOOSE}"`) : withCspMeta(shell.replace(' allow-forms', ''))
      const file = path.join(top, `${id}.html`)
      fs.writeFileSync(file, page)
      jobs.push({ id, url: pathToFileURL(file).href })
      return
    }
    const source = path.join(top, `${id}.html`)
    const root = path.join(top, 'store')
    fs.writeFileSync(source, html)
    const saved = saveArtifact(root, { title: id, source, staffId: 's', taskId: null, labId: null })
    assert.ok(saved.ok)
    const url = artifactUrl(saved.ref.id, 1)
    const res = respondArtifact(url, root)
    const headers = Object.fromEntries(res.headers)
    let sandbox = viewerSandbox()
    if (rules === 'open') {
      delete headers['content-security-policy']
      sandbox = LOOSE
    }
    if (rules === 'before') {
      headers['content-security-policy'] = headers['content-security-policy'].replace(' allow-forms', '')
      sandbox = sandbox.replace(' allow-forms', '')
    }
    hosts.set(id, `<!doctype html><iframe sandbox="${sandbox}" src="${url}"></iframe>`)
    jobs.push({ id, url: `${base}/host/${id}`, artifact: { url, body: await res.text(), headers } })
  }

  const idOf = (surface: Surface, rules: Rules, name: string | number) => `${SURFACES.indexOf(surface)}-${rules}-${name}`
  const seen = (id: string) => {
    const r = results[id]
    assert.ok(r, `${id} 결과 없음`)
    assert.equal(r.error, undefined)
    assert.equal(r.ran, true, '틀 안 코드가 돌아야 시험이 된다')
    return r
  }
  const leaked = (id: string) => hits.has(id) || seen(id).popups.length > 0

  before(async () => {
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
    for (const surface of SURFACES) {
      for (const rules of ['app', 'open'] as const) {
        for (const [i, s] of sends.entries()) {
          const id = idOf(surface, rules, i)
          await add(id, surface, rules, sendingPage(`${base}/out/${id}`, s))
        }
      }
      for (const rules of ['app', 'before'] as const) await add(idOf(surface, rules, 'add'), surface, rules, ADDING_PAGE)
      for (const method of METHODS) {
        const id = idOf(surface, 'app', `noaction${method}`)
        await add(id, surface, 'app', noActionPage(`${base}/out/${id}`, method))
      }
    }
    for (const rules of ['app', 'open'] as const) {
      const id = idOf('대화 파일', rules, 'move')
      await add(id, '대화 파일', rules, movingPage(`${base}/out/${id}`))
    }

    const input = path.join(top, 'jobs.json')
    const output = path.join(top, 'out.json')
    fs.writeFileSync(input, JSON.stringify({ scheme: ARTIFACT_SCHEME, settleMs: 700, jobs }))
    const env: NodeJS.ProcessEnv = { ...process.env, ARTIFACT_FORMS_JOBS: input, ARTIFACT_FORMS_OUT: output }
    for (const k of ['ELECTRON_RUN_AS_NODE', 'NODE_OPTIONS', 'NODE_TEST_CONTEXT']) delete env[k]
    const child = spawn(electron!, [`--user-data-dir=${path.join(top, 'user-data')}`, '--use-mock-keychain', path.join(HERE, 'artifactForms/main.cjs')], { env, stdio: ['ignore', 'ignore', 'pipe'] })
    let err = ''
    child.stderr.on('data', (d) => { err += d })
    const code = await new Promise((res, rej) => child.once('error', rej).once('close', res))
    assert.equal(code, 0, `전자 창이 ${code}로 끝났어요\n${err}`)
    results = JSON.parse(fs.readFileSync(output, 'utf8'))
  }, { timeout: 150_000 })

  after(() => {
    server.closeAllConnections()
    server.close()
    fs.rmSync(top, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
  })

  for (const surface of SURFACES) {
    describe(surface, () => {
      it('[더하기]를 누르면 앱이 스스로 처리한다', () => {
        assert.deepEqual(seen(idOf(surface, 'app', 'add')).state, ['물 8잔'])
        assert.deepEqual(seen(idOf(surface, 'before', 'add')).state, [], 'allow-forms가 없으면 눌러도 처리 코드가 불리지 않는다')
      })
      for (const method of METHODS) {
        // 대화 파일(srcdoc)은 이때 틀 안 문서가 처음 모습으로 새로 읽힌다 — 그 뒤에도 가둔 채여야 한다
        it(`보낼 곳을 안 적은 양식을 눌러도 규칙이 풀리지 않는다: ${method}`, () => {
          const id = idOf(surface, 'app', `noaction${method}`)
          const r = seen(id)
          assert.equal(r.state, 'null', '앱과 다른 출처로 갇혀 있다')
          assert.equal(r.again, true, '두 번째 전송을 실제로 해 봤다')
          assert.equal(leaked(id), false)
          assert.equal(r.asked, surface === '결과물 창' ? 1 : 0, '결과물 주소를 다시 부르지 않는다')
        })
      }
      for (const [i, s] of sends.entries()) {
        it(`바깥으로 못 보낸다: ${s.name}`, () => {
          assert.equal(leaked(idOf(surface, 'app', i)), false, '양식 내용이 나갔다')
          assert.equal(leaked(idOf(surface, 'open', i)), true, '규칙을 빼면 나가야 이 시험이 뜻이 있다')
        })
      }
    })
  }

  it('대화 파일: 안쪽 문서가 스스로 다른 주소로 옮겨 가지 못한다', () => {
    assert.equal(leaked(idOf('대화 파일', 'app', 'move')), false)
    assert.equal(leaked(idOf('대화 파일', 'open', 'move')), true)
  })
})
