// 훅을 ||·&&·??·? 뒤에서 부르지 않는지 — 배치가 바뀔 때 훅 개수가 달라지면 앱 화면이 통째로 사라진다.
// 조건식 바로 뒤만 본다 (if 안·일찍 return한 뒤의 훅은 못 잡는다). pnpm test
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

const ROOT = join(import.meta.dirname, '../src/renderer')

/** 앞의 값에 따라 건너뛸 수 있는 자리에서 바로 부른 훅 (주석은 뺀다. 줄이 바뀌어도 찾는다) */
function conditionalHooks(code: string): string[] {
  const bare = code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '')
  return [...bare.matchAll(/(?:\|\||&&|\?|\?[^?:;]*:)[\s(!]*((?:React\.)?use[A-Z]\w*)\s*(?:<[^>()]*>)?\(/g)].map((m) => m[1])
}

test('조건 뒤에서 부른 훅을 찾아낸다', () => {
  assert.deepEqual(conditionalHooks("const a = (useIsSlim() || useIsSplit()) && view === 'chat'"), ['useIsSplit'])
  assert.deepEqual(conditionalHooks('const a = ok &&\n  useA()'), ['useA'])
  assert.deepEqual(conditionalHooks('const a = b ?? React.useRef<number>(0)'), ['React.useRef'])
  assert.deepEqual(conditionalHooks('const a = ok ? useA() : b; const c = ok\n  ? b\n  : useC()'), ['useA', 'useC'])
  assert.deepEqual(conditionalHooks('const a = useA() || b\nconst c = { d: useB(b ?? 1) } // x || useC()'), [])
})

test('화면 코드 어디에서도 훅을 조건식 바로 뒤에서 부르지 않는다', () => {
  const files = readdirSync(ROOT, { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f))
  assert.ok(files.length > 100, '화면 코드 폴더를 못 찾음')
  assert.deepEqual(files.flatMap((f) => conditionalHooks(readFileSync(join(ROOT, f), 'utf8')).map((hook) => `${f}: ${hook}`)), [])
})
