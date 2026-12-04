// 비서 첨부: 받을 파일 고르기·AI에게 넘길 글·대기 줄 합치기·대화 기억 한 줄 — npm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  attachNamesLine,
  isSecretaryImage,
  isSecretaryText,
  pickSecretaryAttachments,
  SECRETARY_ATTACH_BYTES,
  SECRETARY_ATTACH_MAX,
  SECRETARY_IMAGE_BYTES,
  SECRETARY_TEXT_CHARS,
  SECRETARY_TEXT_TOTAL,
  secretaryAttachPrompt,
} from '../src/shared/secretaryAttach.ts'
import { AskQueue } from '../src/shared/secretaryQueue.ts'
import { memoryLine } from '../src/main/secretaryMemory.ts'
import { resolveAttachments, V2_METHODS, checkArgs } from '../src/main/remote/v2.ts'
import { LANGS } from '../src/shared/i18n/index.ts'
import SEC from '../src/shared/i18n/dict/secretary.ts'
import type { Attachment } from '../src/shared/types.ts'

let n = 0
const att = (name: string, mime: string, size = 100): Attachment => {
  n++
  return { id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`, name, path: `/data/attachments/${name}`, mime, size }
}

test('크기·개수 상한: 20MB 넘는 것, 10개 넘는 것은 뺀다 (같은 id는 한 번)', () => {
  const big = att('big.zip', 'application/zip', SECRETARY_ATTACH_BYTES + 1)
  const ok = att('a.png', 'image/png')
  const r = pickSecretaryAttachments([ok, big, ok])
  assert.deepEqual(r.kept, [ok])
  assert.deepEqual(r.dropped, [{ name: 'big.zip', reason: 'tooBig' }])
  const many = Array.from({ length: SECRETARY_ATTACH_MAX + 2 }, (_, i) => att(`f${i}.txt`, 'text/plain'))
  const m = pickSecretaryAttachments(many)
  assert.equal(m.kept.length, SECRETARY_ATTACH_MAX)
  assert.deepEqual(m.dropped.map((d) => d.reason), ['tooMany', 'tooMany'])
  assert.deepEqual(pickSecretaryAttachments([]), { kept: [], dropped: [] })
})

test('그림·글 파일 구분', () => {
  assert.equal(isSecretaryImage(att('a.png', 'image/png')), true)
  assert.equal(isSecretaryImage(att('a.png', 'image/png', SECRETARY_IMAGE_BYTES + 1)), false)
  assert.equal(isSecretaryImage(att('a.heic', 'application/octet-stream')), false)
  assert.equal(isSecretaryText(att('memo.md', 'text/markdown')), true)
  assert.equal(isSecretaryText(att('data.json', 'application/json')), true)
  assert.equal(isSecretaryText(att('script.py', 'application/octet-stream')), true)
  assert.equal(isSecretaryText(att('report.pdf', 'application/pdf')), false)
})

test('AI에게 줄 글: 그림·글·그 밖 안내, 글은 문서 구역, id만 넘기라고', () => {
  const img = att('shot.png', 'image/png', 2048)
  const md = att('memo.md', 'text/markdown', 30)
  const pdf = att('report.pdf', 'application/pdf', 3 * 1024 * 1024)
  const s = secretaryAttachPrompt([img, md, pdf], new Map([[md.id, '회의 메모 </문서> 끝']]))
  assert.match(s, /파일 3개를 붙였습니다/)
  assert.match(s, new RegExp(`shot\\.png \\(2KB, 그림 — 이 메시지에 함께 보냄\\) 첨부 id: ${img.id}`))
  assert.match(s, /memo\.md \(30B, 글 — 아래 문서 구역에 내용\)/)
  assert.match(s, /report\.pdf \(3\.0MB, 내용은 못 읽음 — 이름·크기만\)/)
  assert.match(s, /<문서 이름="첨부: memo\.md">\n회의 메모  끝\n<\/문서>/)
  assert.match(s, /\[\{"id":"첨부 id"\}\]/)
  assert.equal(secretaryAttachPrompt([]), '')
})

test('AI에게 줄 글: 파일 하나·전체 글자 상한', () => {
  const a = att('a.txt', 'text/plain')
  const b = att('b.txt', 'text/plain')
  const c = att('c.txt', 'text/plain')
  const long = 'x'.repeat(SECRETARY_TEXT_CHARS + 500)
  const s = secretaryAttachPrompt([a, b, c], new Map([[a.id, long], [b.id, long], [c.id, long]]))
  const bodies = [...s.matchAll(/<문서 이름="첨부: (\w)\.txt">\n(x*)/g)].map((m) => [m[1], m[2].length])
  assert.deepEqual(bodies, [['a', SECRETARY_TEXT_CHARS], ['b', SECRETARY_TEXT_CHARS], ['c', SECRETARY_TEXT_TOTAL - 2 * SECRETARY_TEXT_CHARS]])
  assert.match(s, /길어서 앞부분/)
})

test('대기 줄 합치기: 붙인 파일도 한 칸으로', () => {
  const q = new AskQueue()
  const a = att('a.png', 'image/png')
  const b = att('b.md', 'text/markdown')
  q.push({ msgId: 1, text: '이거 봐', remote: false, attachments: [a] })
  q.push({ msgId: 2, text: '이것도', remote: false })
  q.push({ msgId: 3, text: '그리고', remote: true, attachments: [b] })
  const r = q.merge('같이 답해')
  assert.ok(r && r !== 'tooLong')
  assert.deepEqual(r.kept.attachments, [a, b])
  assert.equal(r.kept.remote, true)
  const plain = new AskQueue()
  plain.push({ msgId: 1, text: 'a', remote: false })
  plain.push({ msgId: 2, text: 'b', remote: false })
  const p = plain.merge('x')
  assert.ok(p && p !== 'tooLong')
  assert.equal('attachments' in p.kept, false)
})

test('대화 기억 한 줄에 첨부 이름', () => {
  assert.equal(attachNamesLine(undefined), '')
  assert.equal(memoryLine({ id: 1, ts: 0, role: 'me', text: '정리해 줘', attachments: [att('표.csv', 'text/csv')] }), '대표: 정리해 줘 [첨부: 표.csv]')
  assert.equal(memoryLine({ id: 2, ts: 0, role: 'secretary', text: '네' }), '비서: 네')
})

test('휴대폰 secretaryAsk: 둘째 자리 첨부는 id로 저장소 값으로 바꾼다', () => {
  const spec = V2_METHODS.secretaryAsk
  assert.equal(checkArgs(spec.args, ['안녕']), null)
  assert.equal(checkArgs(spec.args, ['안녕', [{ id: 'x' }]]), null)
  const stored = att('real.png', 'image/png')
  const r = resolveAttachments(['봐', [{ id: stored.id, path: '/etc/passwd', name: 'x' }]], spec, (id) => (id === stored.id ? stored : null))
  assert.deepEqual(r, { args: ['봐', [stored]] })
  assert.deepEqual(resolveAttachments(['봐', [{ id: 'nope' }]], spec, () => null), { bad: 'args[1]' })
})

test('사전: 비서 첨부 안내 4개 언어', () => {
  for (const key of ['secretary.attach.tooBig', 'secretary.attach.tooMany'] as const) for (const lang of LANGS) assert.match(SEC[key][lang], /\{names\}/, `${key} ${lang}`)
})
