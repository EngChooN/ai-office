// 메시지 속 파일 경로 링크: 허용 폴더 안의 보는 형식만 열고, 나머지는 폴더에서 보여 주거나 거절한다 (src/main/messageFile.ts)
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { after, test } from 'node:test'
import { withCspMeta } from '../src/shared/artifact.ts'
import { isUnchanged, opensAsItself, pathCandidates, readUnchanged, resolveMessageFile, sandboxedHtml } from '../src/main/messageFile.ts'

const top = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'message-file-')))
after(() => fs.rmSync(top, { recursive: true, force: true }))
const put = (p: string) => {
  const full = path.join(top, p)
  fs.mkdirSync(path.dirname(full), { recursive: true })
  fs.writeFileSync(full, 'x')
  return full
}
const A = path.join(top, 'proj')
const B = path.join(top, 'proj2')
for (const f of ['proj/docs/보고 1.md', 'proj/a.ts', 'proj/run.sh', 'proj/x.command', 'proj/page.html', 'proj/pic.svg', 'proj/same.md', 'proj2/same.md', 'proj2/only.md', 'proj/.env', 'proj/key.pem', 'proj/credentials.json', 'proj/.claude/settings.json', 'proj/.ssh/note.md', 'proj/App.app/Contents/info.txt', 'proj/a.md:12', 'proj-evil/a.md', 'home/b.md', 'secret.md']) put(f)
fs.mkdirSync(path.join(A, 'fake.pdf'))
fs.symlinkSync(path.join(top, 'secret.md'), path.join(A, 'link.md'))
fs.symlinkSync(path.join(A, 'run.sh'), path.join(A, 'doc.md'))
const scope = { roots: [A, B], bases: [A, B], home: path.join(top, 'home') }
const at = (p: string, s = scope) => resolveMessageFile(p, s)
/** 어떻게 열지와 경로만 (신원 표는 파일마다 달라 뺀다) */
const plain = (p: string) => {
  const t = at(p)
  return t.how === 'none' ? t : { how: t.how, path: t.path }
}
const none = (why: string) => ({ how: 'none', why })

test('문서는 열고 코드·프로그램·폴더·묶음은 폴더에서 보여 주기만 한다', () => {
  assert.deepEqual(plain(`${A}/docs/보고 1.md`), { how: 'open', path: path.join(A, 'docs/보고 1.md') })
  for (const f of ['a.ts', 'run.sh', 'x.command', 'pic.svg', 'docs', 'App.app', 'fake.pdf']) assert.equal(at(path.join(A, f)).how, 'reveal', f)
  assert.equal(at(A).how, 'reveal', '프로젝트 폴더 자신')
  assert.equal(at(`${A}/page.html`).how, 'html')
  assert.deepEqual(at(`${A}/doc.md`), { how: 'reveal', path: path.join(A, 'run.sh') }, '이름만 문서인 바로가기는 실제 파일로 판단한다')
})

test('줄 번호·#제목은 떼고 찾되, 그 이름의 파일이 정말 있으면 그 파일', () => {
  for (const s of [':12', ':12:3', '#L12', '#L12-L20']) assert.deepEqual(at(`${A}/a.ts${s}`), { how: 'reveal', path: path.join(A, 'a.ts') }, s)
  assert.equal(at(`${A}/docs/보고 1.md#요약`).how, 'open')
  assert.deepEqual(at(`${A}/a.md:12`), { how: 'reveal', path: path.join(A, 'a.md:12') })
  assert.deepEqual(pathCandidates('a.ts:1'), ['a.ts:1', 'a.ts'])
})

test('범위 밖·숨김·비밀·없는 파일·네트워크 경로는 열지 않는다', () => {
  for (const f of [`${top}/secret.md`, `${top}/proj-evil/a.md`, `${A}/../secret.md`, `${A}/link.md`, `${A}/.env`, `${A}/key.pem`, `${A}/.ssh/note.md`, top]) assert.deepEqual(at(f), none('outside'), f)
  assert.deepEqual(at(`${A}/nope.md`), none('gone'))
  for (const f of ['//server/share/a.md', '\\\\server\\share\\a.md', '/\\server/a.md', `${A}/a.ts\0.md`]) assert.deepEqual(at(f), none('blocked'), f)
})

test('상대 경로: 정확히 한 곳에 있을 때만. 폴더 밖으로 나가는 것은 못 찾은 것으로', () => {
  assert.deepEqual(plain('only.md'), { how: 'open', path: path.join(B, 'only.md') })
  assert.equal(at('./docs/보고 1.md').how, 'open')
  assert.equal(at('a.ts:3').how, 'reveal')
  assert.deepEqual(at('same.md'), none('many'))
  assert.equal(at('same.md', { ...scope, bases: [A, `${A}/.`] }).how, 'open', '같은 폴더가 두 번 있어도 한 곳')
  for (const f of ['../secret.md', 'nope.md', '']) assert.deepEqual(at(f), none('gone'), f)
  assert.deepEqual(at('~/b.md'), none('outside'), '홈은 허용 폴더가 아니다')
  assert.equal(at('~/b.md', { ...scope, roots: [scope.home] }).how, 'open')
})

test('숨김 폴더 속 파일은 열지 않고 보여 주기만, 비슷한 글자로 비밀 이름을 비켜 가지 못한다', () => {
  assert.equal(at(`${A}/.claude/settings.json`).how, 'reveal')
  // 맥 디스크는 ſ를 s와 같게 본다 — 다른 디스크에서는 없는 파일이 된다
  for (const f of ['.\u017fsh/note.md', 'credential\u017f.json']) assert.equal(at(`${A}/${f}`).how, 'none', f)
})

test('허용 폴더가 겹쳐도 등록 순서와 관계없이, 하나라도 숨김 폴더 아래면 열지 않는다', () => {
  const file = put('proj/.claude/worktrees/w1/note.md')
  const page = put('proj/.claude/worktrees/w1/page.html')
  const inner = path.dirname(file)
  for (const roots of [[A, inner], [inner, A], [inner, B, A]]) {
    for (const f of [file, page]) assert.deepEqual(at(f, { ...scope, roots }), { how: 'reveal', path: f })
    assert.deepEqual(at('note.md', { ...scope, roots, bases: [inner] }), { how: 'reveal', path: file }, '상대 경로')
  }
  assert.equal(at(file, { ...scope, roots: [inner] }).how, 'open', '품은 허용 폴더 어디서도 숨김이 아니면 연다')
  put('proj/sub/a.md')
  for (const roots of [[A, `${A}/sub`], [`${A}/sub`, A]]) assert.equal(at(`${A}/sub/a.md`, { ...scope, roots }).how, 'open', '숨김이 없으면 겹쳐도 연다')
})

test('검사한 뒤 바뀐 파일은 열지도 읽지도 않는다', () => {
  const swaps: [string, (f: string, dir: string) => void][] = [
    ['다른 파일로 바꿈', (f) => (fs.writeFileSync(`${f}.new`, 'y'), fs.renameSync(`${f}.new`, f))],
    ['범위 밖을 가리키는 바로가기로 바꿈', (f) => (fs.rmSync(f), fs.symlinkSync(path.join(top, 'secret.md'), f))],
    ['같은 파일을 가리키는 바로가기로 바꿈', (f) => (fs.renameSync(f, `${f}.old`), fs.symlinkSync(`${f}.old`, f))],
    ['내용을 고침', (f) => fs.writeFileSync(f, 'xyz')],
    ['지움', (f) => fs.rmSync(f)],
    ['폴더로 바꿈', (f) => (fs.rmSync(f), fs.mkdirSync(f))],
    ['담긴 폴더를 바로가기로 바꿈', (f, dir) => (put('outside/doc.md'), put('outside/doc.html'), fs.renameSync(dir, `${dir}-old`), fs.symlinkSync(path.join(top, 'outside'), dir))],
  ]
  if (process.platform !== 'win32') swaps.push(['파이프로 바꿈', (f) => (fs.rmSync(f), execFileSync('mkfifo', [f]))])
  swaps.forEach(([name, swap], i) => {
    for (const ext of ['md', 'html']) {
      const f = put(`proj/swap${i}-${ext}/doc.${ext}`)
      const t = at(f)
      assert.ok(t.how === (ext === 'md' ? 'open' : 'html'), name)
      assert.equal(isUnchanged(t.path, t.id), true, `${name} 전`)
      assert.equal(readUnchanged(t.path, t.id), 'x', `${name} 전`)
      swap(f, path.dirname(f))
      assert.equal(isUnchanged(t.path, t.id), false, name)
      assert.equal(readUnchanged(t.path, t.id), null, name)
    }
  })
})

test('맥: 가상본·다음으로 열기가 붙은 문서는 열지 않는다', { skip: process.platform !== 'darwin' }, async () => {
  const f = put('proj/plain.txt')
  assert.equal(await opensAsItself(f), true)
  const flags = (hex: string) => execFileSync('/usr/bin/xattr', ['-wx', 'com.apple.FinderInfo', `${'00'.repeat(8)}${hex}${'00'.repeat(22)}`, f])
  flags('0400')
  assert.equal(await opensAsItself(f), true, '색 이름표 같은 다른 표시는 괜찮다')
  flags('8000')
  assert.equal(await opensAsItself(f), false)
  execFileSync('/usr/bin/xattr', ['-c', f])
  execFileSync('/usr/bin/xattr', ['-w', 'com.apple.LaunchServices.OpenWith', 'x', f])
  assert.equal(await opensAsItself(f), false)
  assert.equal(await opensAsItself(path.join(A, 'nope.txt')), false, '확인하지 못하면 열지 않는다')
})

test('웹 문서는 가둔 틀 안에만 들어가고, 글자가 틀 밖으로 새지 않는다', () => {
  const out = withCspMeta(sandboxedHtml('a"<b>', '"></iframe><script>location.href="file:///x"</script>&amp;'))
  assert.equal(out.match(/<script/g), null)
  assert.equal(out.match(/<\/iframe>/g)?.length, 1)
  assert.match(out, /<iframe sandbox="allow-scripts allow-forms" srcdoc="/)
  assert.ok(out.indexOf('Content-Security-Policy') < out.indexOf('<iframe'))
})
