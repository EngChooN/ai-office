// 20MB를 넘은 첨부가 조용히 빠지지 않게: 첨부 칸을 쓰는 화면은 모두 빠진 파일을 알린다
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const FEATURES = path.join(import.meta.dirname, '../src/renderer/features')
const users = fs.readdirSync(FEATURES, { recursive: true, encoding: 'utf8' })
  .filter((f) => f.endsWith('.tsx'))
  .map((f) => ({ f, src: fs.readFileSync(path.join(FEATURES, f), 'utf8') }))
  .filter(({ src }) => src.includes('useDraftAttachments('))

test('첨부 칸마다 빠진 파일 안내가 하나씩 있다', () => {
  assert.ok(users.length >= 8, `찾은 화면 ${users.length}곳`)
  for (const { f, src } of users) {
    const boxes = src.match(/useDraftAttachments\(/g)!.length
    const notes = src.match(/<TooBigNote |tooBigText\(files\.tooBig\)/g)?.length ?? 0
    assert.equal(notes, boxes, f)
  }
})
