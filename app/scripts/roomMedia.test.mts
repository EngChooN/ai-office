// 대화방 사진·결과물 모음: 종류별로 따로 찾기(실제 sqlite)와 이어 붙이기·새 글 더하기 (src/main/db.ts roomMediaPage, shared/roomMedia.ts)
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { register } from 'node:module'
import { DatabaseSync } from 'node:sqlite'
import { after, test } from 'node:test'
import { isMediaOf, mediaView, prependMedia, type RoomMediaKind, type RoomMediaPage } from '../src/shared/roomMedia.ts'
import type { Attachment, ChatMessage } from '../src/shared/types.ts'

register('./dbLoaderHooks.mjs', import.meta.url)
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'room-media-'))
;(globalThis as unknown as { __testUserData: string }).__testUserData = dir
const db = await import('../src/main/db.ts')
db.openDb()
after(() => {
  db.closeDb()
  fs.rmSync(dir, { recursive: true, force: true })
})

const photo = (id: string): Attachment => ({ id, name: `${id}.png`, path: '', mime: 'image/png', size: 1 })
const pdf = (id: string): Attachment => ({ id, name: `${id}.pdf`, path: '', mime: 'application/pdf', size: 1 })
const result = (id: string): Attachment => ({ ...photo(id), mime: 'text/html', artifact: { id, title: id, kind: 'html', version: 1 } as Attachment['artifact'] })
const say = (text: string, files: Attachment[] | undefined, room: string) => db.insertChat('me', text, files, undefined, room)
const idsOf = (kind: RoomMediaKind, list: ChatMessage[]) => list.flatMap((m) => (m.attachments ?? []).filter((a) => isMediaOf(kind, a)).map((a) => a.id))

/** 끝까지 이어 부른다 */
function readAll(kind: RoomMediaKind, room: string, limit: number) {
  const first = db.roomMediaPage(room, kind, limit)
  let page: RoomMediaPage = { messages: first.messages, hasMore: first.hasMore, total: first.media!.total }
  let calls = 1
  while (page.hasMore) {
    page = prependMedia(page, db.roomMediaPage(room, kind, limit, page.messages[0].id))
    calls++
  }
  return { page, calls }
}

test('사진과 결과물은 종류별로 따로, 빠짐·겹침 없이 끝까지 나온다 (다른 방·그 밖의 파일·깨진 값은 빼고)', () => {
  const wantPhotos: string[] = []
  const wantResults: string[] = []
  for (let i = 0; i < 60; i++) {
    say(`말 ${i}`, undefined, 't1')
    if (i % 2) (say('사진', [photo(`p${i}a`), photo(`p${i}b`)], 't1'), wantPhotos.push(`p${i}a`, `p${i}b`))
    if (i % 7 === 0) (say('결과물', [result(`r${i}`)], 't1'), wantResults.push(`r${i}`))
    if (i % 10 === 0) say('파일', [pdf(`d${i}`)], 't1')
    say('다른 방', [photo(`x${i}`), result(`y${i}`)], i % 2 ? 't2' : '')
  }
  // 한 글에 둘 다
  say('둘 다', [photo('both-p'), result('both-r')], 't1')
  wantPhotos.push('both-p')
  wantResults.push('both-r')
  const raw = new DatabaseSync(path.join(dir, 'office.db'))
  raw.prepare("INSERT INTO chat (ts, sender, text, attachments, room) VALUES (1, 'me', '깨짐', '{깨진', 't1')").run()
  raw.close()

  for (const limit of [1, 7, 31, 500]) {
    const photos = readAll('photos', 't1', limit)
    const results = readAll('results', 't1', limit)
    assert.deepEqual(idsOf('photos', photos.page.messages), wantPhotos, `사진 ${limit}`)
    assert.deepEqual(idsOf('results', results.page.messages), wantResults, `결과물 ${limit}`)
    assert.equal(photos.page.total, wantPhotos.length)
    assert.equal(results.page.total, wantResults.length)
  }
  // 전체 방('')도 같은 규칙
  assert.equal(readAll('photos', '', 7).page.total, 30)
  assert.deepEqual(db.roomMediaPage('없는 방', 'photos', 10), { messages: [], hasMore: false, total: 0, media: { total: 0, lastId: 0 } })
})

test('새로 온 글만 더한다 — 대화를 위로 올려 앞선 글을 불러와도 개수·목록이 그대로다', () => {
  const msg = (id: number, files?: Attachment[]) => ({ id, ts: id, from: 'me', text: '', ...(files ? { attachments: files } : {}) }) as ChatMessage
  const page: RoomMediaPage = { messages: [msg(50, [photo('a')]), msg(60, [photo('b')])], hasMore: true, total: 9 }
  const before = mediaView('photos', page, [msg(60, [photo('b')]), msg(61)], 61)
  assert.equal(before.total, 9)
  // 뒤의 대화가 앞선 글(10·20)을 불러왔다
  const scrolled = mediaView('photos', page, [msg(10, [photo('old')]), msg(20, [result('r')]), msg(60, [photo('b')]), msg(61)], 61)
  assert.deepEqual(scrolled, before)
  // 새 사진은 바로, 새 결과물은 사진 쪽에 영향 없음
  const fresh = mediaView('photos', page, [msg(61), msg(62, [photo('c'), photo('d')]), msg(63, [result('r2')])], 61)
  assert.equal(fresh.total, 11)
  assert.deepEqual(idsOf('photos', fresh.messages), ['a', 'b', 'c', 'd'])
})

test('종류를 모르는 예전 PC: 받은 대화에서 골라 쓰고 개수는 불러온 만큼', () => {
  const msg = (id: number, files?: Attachment[]) => ({ id, ts: id, from: 'me', text: '', ...(files ? { attachments: files } : {}) }) as ChatMessage
  const page = prependMedia({ messages: [msg(5), msg(6, [photo('b')])], hasMore: true }, { messages: [msg(3, [photo('a')]), msg(4, [result('r')]), msg(5)], hasMore: false })
  assert.deepEqual(page.messages.map((m) => m.id), [3, 4, 5, 6])
  assert.equal(page.hasMore, false)
  assert.equal(mediaView('photos', page, [], 6).total, 2)
  assert.equal(mediaView('results', page, [], 6).total, 1)
})
