// 시험용 화면을 임시 폴더에 빌드해 숨은 전자 창으로 열고 CDP로 조작한다. 시스템 클립보드와 사용자 앱 데이터는 건드리지 않는다.
import { spawn, type ChildProcess } from 'node:child_process'
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { JSONContent } from '@tiptap/core'
import type { MemoLine } from '../../src/shared/memo.ts'
import type { Poc } from './page.ts'

declare const window: { poc: Poc } & Record<string, any>

const HERE = import.meta.dirname
const ELECTRON = join(HERE, '../../node_modules/electron')
const SEND_TIMEOUT = 20_000
const MAC = process.platform === 'darwin'

/** 전자 실행 파일. 없으면(내려받지 않은 환경) null */
export function electronPath(): string | null {
  const name = join(ELECTRON, 'path.txt')
  if (!existsSync(name)) return null
  const file = join(ELECTRON, 'dist', readFileSync(name, 'utf8').trim())
  return existsSync(file) ? file : null
}

export interface Line { id: string; text: string; type: string; parent: string }
type Note = 'A' | 'B'
export const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

const VK: Record<string, number> = { Enter: 13, Backspace: 8, Tab: 9, Shift: 16, Control: 17, Meta: 91 }
const MOD: Record<string, number> = { Control: 2, Meta: 4, Shift: 8 }
/** 맥에서는 편집 동작 이름을 함께 보내야 실제 자판처럼 움직인다 */
const COMMANDS: Record<string, string[]> = { Backspace: ['deleteBackward'], Enter: ['insertNewline'] }

/** 다른 시험 화면으로 바꿔 띄울 때 (memoScreen/screen.mts). 안 주면 편집기 화면 */
export interface PageKind {
  build(dir: string): Promise<void>
  /** 화면 안에서 도는 함수 — 조작해도 되면 참 */
  isReady(): boolean
}

async function buildEditor(dir: string) {
  const { build: viteBuild } = await import('vite')
  await viteBuild({
    configFile: false, root: HERE, publicDir: false, logLevel: 'error',
    define: { 'process.env.NODE_ENV': '"production"' },
    build: { outDir: dir, emptyOutDir: false, minify: false, lib: { entry: join(HERE, 'page.ts'), formats: ['iife'], name: 'memoEditorPage', fileName: () => 'page.js' } },
  })
  copyFileSync(join(HERE, 'page.html'), join(dir, 'page.html'))
}

/** 전자 창을 띄우고 첫 화면의 CDP 주소를 돌려준다 */
async function start(child: ChildProcess): Promise<string> {
  let err = ''
  const base = await new Promise<string>((res, rej) => {
    const timer = setTimeout(() => rej(new Error(`전자 창이 30초 안에 안 떴어요\n${err}`)), 30_000)
    child.stderr!.on('data', (d) => {
      err += d
      const m = /DevTools listening on ws:\/\/([^/]+)\//.exec(err)
      if (m) { clearTimeout(timer); res(`http://${m[1]}`) }
    })
    child.once('error', (e) => { clearTimeout(timer); rej(e) })
    child.once('exit', (code) => { clearTimeout(timer); rej(new Error(`전자 창이 바로 끝났어요(${code})\n${err}`)) })
  })
  for (let i = 0; i < 200; i++) {
    const list = (await fetch(`${base}/json`).then((r) => r.json())) as { type: string; url: string; webSocketDebuggerUrl: string }[]
    const page = list.find((t) => t.type === 'page' && t.url.includes('page.html'))
    if (page) return page.webSocketDebuggerUrl
    await wait(50)
  }
  throw new Error('시험용 화면을 찾지 못했어요')
}

async function connect(url: string) {
  const ws = new WebSocket(url)
  await new Promise<void>((res, rej) => { ws.onopen = () => res(); ws.onerror = () => rej(new Error('CDP 연결 실패')) })
  let seq = 0
  const pending = new Map<number, { res: (v: any) => void; rej: (e: Error) => void; timer: NodeJS.Timeout }>()
  const listeners = new Map<string, Set<(params: any) => void>>()
  ws.onmessage = (e) => {
    const m = JSON.parse(String(e.data))
    if (!m.id) { listeners.get(m.method)?.forEach((f) => f(m.params)); return }
    const p = pending.get(m.id)
    if (!p) return
    pending.delete(m.id)
    clearTimeout(p.timer)
    if (m.error) p.rej(new Error(m.error.message))
    else p.res(m.result)
  }
  ws.onclose = () => { for (const p of pending.values()) { clearTimeout(p.timer); p.rej(new Error('전자 창과 연결이 끊겼어요')) } pending.clear() }
  return {
    ws,
    on: (method: string, f: (params: any) => void) => { const s = listeners.get(method) ?? new Set(); listeners.set(method, s.add(f)); return () => { s.delete(f) } },
    send: (method: string, params: object = {}) => new Promise<any>((res, rej) => {
      const id = ++seq
      const timer = setTimeout(() => { pending.delete(id); rej(new Error(`${method} 답이 없어요`)) }, SEND_TIMEOUT)
      pending.set(id, { res, rej, timer })
      ws.send(JSON.stringify({ id, method, params }))
    }),
  }
}

export type MemoPage = Awaited<ReturnType<typeof open>>

const EDITOR: PageKind = { build: buildEditor, isReady: () => document.readyState === 'complete' && Boolean(window.poc?.A.editor && window.poc.B.editor) }

export async function open(electron: string, kind: PageKind = EDITOR) {
  const dir = mkdtempSync(join(tmpdir(), 'memo-editor-test-'))
  let child: ChildProcess | undefined
  const clean = () => { child?.kill('SIGKILL'); rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }) }
  const bySignal = () => { clean(); process.exit(1) }
  process.once('exit', clean).once('SIGINT', bySignal).once('SIGTERM', bySignal)
  const close = async () => {
    if (child && child.exitCode === null && child.signalCode === null) {
      const gone = new Promise((r) => child!.once('exit', r))
      child.kill()
      await Promise.race([gone, wait(3_000)])
      if (child.exitCode === null && child.signalCode === null) { child.kill('SIGKILL'); await gone }
    }
    clean()
    process.off('exit', clean).off('SIGINT', bySignal).off('SIGTERM', bySignal)
  }
  try {
    await kind.build(dir)
    const env: NodeJS.ProcessEnv = { ...process.env, MEMO_EDITOR_PAGE: join(dir, 'page.html'), MEMO_EDITOR_OWNER: String(process.pid) }
    for (const k of ['ELECTRON_RUN_AS_NODE', 'NODE_OPTIONS', 'NODE_TEST_CONTEXT']) delete env[k]
    child = spawn(electron, [`--user-data-dir=${join(dir, 'user-data')}`, '--remote-debugging-port=0', '--use-mock-keychain', join(HERE, 'main.cjs')], { env, stdio: ['ignore', 'ignore', 'pipe'] })
    return { ...(await control(await connect(await start(child)), kind)), close }
  } catch (e) {
    await close()
    throw e
  }
}

async function control({ send, on }: Awaited<ReturnType<typeof connect>>, kind: PageKind) {
  const errors: string[] = []
  on('Runtime.exceptionThrown', ({ exceptionDetails: d }) => errors.push(d.exception?.description ?? d.text))
  await Promise.all([send('Page.enable'), send('Runtime.enable'), send('Emulation.setFocusEmulationEnabled', { enabled: true })])

  /** 화면 안에서 함수를 돌린다. 바깥 변수는 못 쓰고 인자로만 넘긴다 */
  const evaluate = async <A extends unknown[], R>(fn: (...args: A) => R, ...args: A): Promise<Awaited<R>> => {
    const r = await send('Runtime.evaluate', { expression: `(${fn})(...${JSON.stringify(args)})`, returnByValue: true, awaitPromise: true })
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)
    return r.result.value
  }
  const ready = () => evaluate(kind.isReady)
  // 주소가 잡힌 뒤에도 첫 화면은 아직 읽는 중일 수 있다
  for (let i = 0; !(await ready()); i++) { if (i > 200) throw new Error(`시험용 화면이 준비되지 않았어요\n${errors.join('\n')}`); await wait(50) }
  const reload = async () => {
    const loaded = new Promise<void>((res, rej) => {
      const timer = setTimeout(() => rej(new Error('화면을 다시 열지 못했어요')), SEND_TIMEOUT)
      const off = on('Page.loadEventFired', () => { clearTimeout(timer); off(); res() })
    })
    await Promise.all([send('Page.reload'), loaded])
    if (!(await ready())) throw new Error('시험용 화면이 준비되지 않았어요')
  }
  /** 'Enter', 'Mod+z', 'Mod+Shift+z' … (Mod = 맥 ⌘, 그 밖 Ctrl) */
  const press = async (combo: string) => {
    const keys = combo.split('+').map((k) => (k === 'Mod' ? (MAC ? 'Meta' : 'Control') : k))
    const k = keys.pop()!
    if (keys.some((m) => m !== 'Shift') && /^[cxv]$/i.test(k)) throw new Error('시스템 클립보드를 건드려요. clip()을 쓰세요')
    if (k.length === 1 && !/[a-z\d]/i.test(k)) throw new Error(`기호 자판은 다루지 않아요: ${k}`)
    let modifiers = 0
    for (const m of keys) { modifiers |= MOD[m]; await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: m, code: `${m}Left`, windowsVirtualKeyCode: VK[m], modifiers }) }
    const text = keys.some((m) => m !== 'Shift') ? undefined : k === 'Enter' ? '\r' : k.length === 1 ? k : undefined
    const base = { key: keys.includes('Shift') && k.length === 1 ? k.toUpperCase() : k, code: k.length > 1 ? k : /\d/.test(k) ? `Digit${k}` : `Key${k.toUpperCase()}`, windowsVirtualKeyCode: VK[k] ?? k.toUpperCase().charCodeAt(0), modifiers }
    await send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', ...base, text, commands: COMMANDS[k] ?? [] })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', ...base })
    for (const m of keys.reverse()) { modifiers &= ~MOD[m]; await send('Input.dispatchKeyEvent', { type: 'keyUp', key: m, code: `${m}Left`, windowsVirtualKeyCode: VK[m], modifiers }) }
  }

  // 복사·잘라내기에서 나온 것을 시험 쪽이 들고 있다가 붙일 때 넣어 준다
  let held: Record<string, string> = {}
  return {
    send, errors, evaluate, reload, press,
    async typeKeys(s: string) { for (const c of s) await press(c) },
    /** 복사·잘라내기·붙이기 흉내. 시스템 클립보드 대신 새 DataTransfer를 담은 이벤트를 편집칸에 보낸다 */
    async clip(kind: 'copy' | 'cut' | 'paste', note: Note = 'A') {
      const r = await evaluate((kind, note, held) => {
        const { view } = window.poc[note].editor
        if (!view.hasFocus()) throw new Error('편집칸에 초점이 없음')
        const clipboardData = new DataTransfer()
        if (kind === 'paste') for (const [type, v] of Object.entries(held)) clipboardData.setData(type, v)
        const e = new ClipboardEvent(kind, { clipboardData, bubbles: true, cancelable: true })
        view.dom.dispatchEvent(e)
        return { handled: e.defaultPrevented, data: Object.fromEntries([...clipboardData.types].map((x) => [x, clipboardData.getData(x)])) }
      }, kind, note, held)
      if (!r.handled) throw new Error(`편집기가 ${kind}를 처리하지 않음`)
      if (kind !== 'paste') held = r.data
    },
    async click(selector: string) {
      const at = await evaluate((s) => {
        const r = (document.querySelector(s) as HTMLElement | null)?.getBoundingClientRect()
        return r?.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null
      }, selector)
      if (!at) throw new Error(`누를 것이 없음: ${selector}`)
      for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased'])
        await send('Input.dispatchMouseEvent', { type, ...at, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: type === 'mouseMoved' ? 0 : 1 })
    },
    /** 노트 글을 통째로 바꾼다. 번호는 그 뒤에 새로 붙는다 */
    set: (html: string, note: Note = 'A') => evaluate((h, n) => { window.poc[n].editor.commands.setContent(h) }, html, note),
    /** 글이 든 줄들 */
    lines: (note: Note = 'A'): Promise<Line[]> => evaluate((n) => {
      const out: Line[] = []
      window.poc[n].editor.state.doc.descendants((x, _p, parent) => {
        if (['paragraph', 'heading'].includes(x.type.name)) out.push({ id: x.attrs.lineId, text: x.textContent, type: x.type.name + (x.attrs.level ?? ''), parent: parent!.type.name })
      })
      return out
    }, note),
    html: (note: Note = 'A') => evaluate((n) => window.poc[n].editor.getHTML().replace(/ data-line-id="[^"]*"/g, ''), note),
    /** i번째 줄의 offset(글자)에 커서를 두고 초점을 준다. end를 주면 j번째 줄 end까지 고른다 */
    caret: (i: number, off = 0, j = i, end = off, note: Note = 'A') => evaluate((i, off, j, end, n) => {
      const ed = window.poc[n].editor, at: number[][] = []
      ed.state.doc.descendants((x, p) => { if (x.isTextblock) at.push([p + 1, x.content.size]) })
      const pos = (k: number, o: number) => at[k][0] + (o < 0 ? at[k][1] : o)
      ed.view.focus()
      ed.commands.setTextSelection({ from: pos(i, off), to: pos(j, end) })
    }, i, off, j, end, note),
    /** 저장된 줄 목록을 편집기에 넣고 다시 줄 목록으로 읽는다 */
    roundTrip: (lines: MemoLine[]): Promise<{ now: MemoLine[]; reopened: MemoLine[]; json: JSONContent }> => evaluate((lines) => {
      const { A, fromLines, toLines, reopen } = window.poc
      A.editor.commands.setContent(fromLines(lines))
      A.editor.state.doc.check()
      return { now: toLines(A.editor.state.doc), reopened: reopen(lines), json: A.editor.getJSON() }
    }, lines),
  }
}
