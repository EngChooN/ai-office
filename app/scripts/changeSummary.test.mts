// 바뀐 파일 쉬운 요약: 종류·바뀐 모양·한 줄·맨 위 문장 (규칙만, AI 없음) — npm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { changeAction, cleanPath, conflictPaths, easyFile, fileKind, summarizeChanges } from '../src/shared/changeSummary.ts'
import { LANGS, t, type TKey } from '../src/shared/i18n/index.ts'
import CS from '../src/shared/i18n/dict/changeSummary.ts'
import type { ChangeFile } from '../src/shared/types.ts'

const f = (path: string, status = 'M', additions = 0, deletions = 0): ChangeFile => ({ path, status, additions, deletions })

test('확장자·이름으로 종류를 정한다', () => {
  assert.equal(fileKind('docs/회의록.md'), 'doc')
  assert.equal(fileKind('a/B.PNG'), 'image')
  assert.equal(fileKind('src/app.tsx'), 'code')
  assert.equal(fileKind('package.json'), 'config')
  assert.equal(fileKind('.gitignore'), 'config')
  assert.equal(fileKind('.env.local'), 'config')
  assert.equal(fileKind('.prettierrc.cjs'), 'code')
  assert.equal(fileKind('Dockerfile'), 'config')
  assert.equal(fileKind('매출.xlsx'), 'sheet')
  assert.equal(fileKind('report.pdf'), 'pdf')
  assert.equal(fileKind('index.html'), 'web')
  assert.equal(fileKind('newdir/'), 'folder')
  assert.equal(fileKind('README'), 'other')
  assert.equal(fileKind('"공백 이름.md"'), 'doc')
  assert.equal(fileKind('old.txt -> new.png'), 'image')
})

test('git 상태 → 바뀐 모양', () => {
  assert.equal(changeAction('??'), 'added')
  assert.equal(changeAction('A'), 'added')
  assert.equal(changeAction('AM'), 'added')
  assert.equal(changeAction('D'), 'deleted')
  assert.equal(changeAction('M'), 'modified')
  assert.equal(changeAction('MM'), 'modified')
  assert.equal(changeAction('R', 'a -> b'), 'renamed')
  assert.equal(changeAction('?', 'x'), 'modified')
  assert.equal(cleanPath('a/old.md -> a/new.md'), 'a/new.md')
})

test('파일마다 쉬운 이름·한 줄 (한국어)', () => {
  const e = easyFile(f('docs/회의록.md', 'M', 3, 1), 'changes', 'ko')
  assert.equal(e.easyName, '문서 · 회의록.md')
  assert.equal(e.folder, 'docs')
  assert.equal(e.line, '3줄 고쳤어요')
  assert.equal(easyFile(f('a.ts', 'M', 5, 0), 'changes', 'ko').line, '5줄 더했어요')
  assert.equal(easyFile(f('a.ts', 'M', 0, 2), 'changes', 'ko').line, '2줄 지웠어요')
  assert.equal(easyFile(f('logo.png', 'M'), 'changes', 'ko').line, '내용을 바꿨어요')
  assert.equal(easyFile(f('new.txt', '??', 10, 0), 'changes', 'ko').line, '새로 만들었어요')
  assert.equal(easyFile(f('old.txt', 'D'), 'changes', 'ko').line, '지웠어요')
  assert.equal(easyFile(f('a.md -> b.md', 'R'), 'changes', 'ko').line, '이름을 바꿨어요')
  const dir = easyFile(f('assets/new/', '??'), 'changes', 'ko')
  assert.equal(dir.easyName, '폴더 · new')
  assert.equal(dir.line, '새 폴더를 만들었어요')
})

test('맨 위 요약: 파일 수·종류별 수 (많은 것부터)', () => {
  const s = summarizeChanges([f('a.ts', 'M', 1, 1), f('b.ts', '??', 4, 0), f('c.md', 'M', 2, 0)], 'changes', 'ko')
  assert.equal(s.count, 3)
  assert.equal(s.headline, '파일 3개를 바꿨어요: 코드 2개, 문서 1개')
  assert.equal(s.detail, '고친 파일 2개, 새로 만든 파일 1개')
  assert.deepEqual(s.actions, { added: 1, deleted: 0, modified: 2, renamed: 0 })
  assert.deepEqual(s.kinds.map((k) => [k.kind, k.count]), [['code', 2], ['doc', 1]])
  assert.equal(summarizeChanges([f('a.md')], 'changes', 'ko').headline, '파일 1개를 바꿨어요: 문서 1개')
  assert.equal(summarizeChanges([f('a.md')], 'changes', 'en').headline, 'Changed 1 file: Document ×1')
  const none = summarizeChanges([], 'changes', 'ko')
  assert.equal(none.headline, '바뀐 파일이 없어요')
  assert.equal(none.detail, '')
})

test('종류가 많으면 셋까지만 이름, 나머지는 그 밖 n개', () => {
  const s = summarizeChanges([f('a.ts'), f('b.ts'), f('c.md'), f('d.png'), f('e.zip'), f('f.ttf')], 'changes', 'ko')
  assert.equal(s.headline, '파일 6개를 바꿨어요: 코드 2개, 문서 1개, 사진 1개, 그 밖 2개')
  const ja = summarizeChanges([f('a.ts'), f('c.md')], 'changes', 'ja')
  assert.equal(ja.headline, 'ファイル2件を変更しました: 文書 1件、コード 1件')
})

test('되돌리기 창: 되돌리면 어떻게 되는지', () => {
  const s = summarizeChanges([f('a.md', 'M', 1, 0), f('b.md', 'M'), f('n.png', 'A')], 'revert', 'ko')
  assert.equal(s.headline, '파일 3개를 일을 시작하기 전으로 돌려요: 문서 2개, 사진 1개')
  assert.equal(s.detail, '고친 파일 2개는 원래 내용으로, 새로 만든 파일 1개는 지워져요')
  assert.deepEqual(s.files.map((x) => x.line), ['고친 파일 → 원래대로', '고친 파일 → 원래대로', '새 파일 → 지움'])
  assert.equal(easyFile(f('x.md', 'D'), 'revert', 'ko').line, '지운 파일 → 다시 살림')
  assert.equal(summarizeChanges([], 'revert', 'ko').headline, '되돌릴 파일이 없어요')
})

test("'이대로 두기' 실패의 겹친 파일: 충돌 표시 · 겹침 원문에 따로 적힌 경로만", () => {
  const files = [f('app/pay/Checkout.tsx'), f('app/pay/api.ts'), f('docs/a.md', 'UU'), f('old.txt -> new.txt', 'R')]
  const merge = 'error: Your local changes to the following files would be overwritten by merge:\n\tapp/pay/Checkout.tsx\n\tnew.txt\nPlease commit your changes or stash them before you merge.'
  assert.deepEqual(conflictPaths(files, merge), ['app/pay/Checkout.tsx', 'docs/a.md', 'new.txt'])
  // 겹침이 아닌 실패(검사 도구 오류)는 경로가 적혀도 충돌 표시 파일만
  assert.deepEqual(conflictPaths(files, 'app/pay/api.ts:3:1 error  no-unused-vars\nhusky - pre-commit hook exited with code 1'), ['docs/a.md'])
  // 경로 일부만 겹치는 이름은 아니다
  assert.deepEqual(conflictPaths([f('pay/api.ts')], 'CONFLICT (content): Merge conflict in app/pay/api.ts.bak'), [])
  assert.deepEqual(conflictPaths([f('a.ts')]), [])
})

test('사전: 모든 키가 4개 언어, 자리표시가 같다', () => {
  for (const [key, e] of Object.entries(CS)) {
    const holes = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',')
    for (const lang of LANGS) {
      assert.ok(e[lang], `${key} ${lang}`)
      assert.equal(holes(e[lang]), holes(e.ko), `${key} ${lang} 자리표시`)
    }
    assert.notEqual(t(key as TKey, undefined, 'ko'), key)
  }
})
