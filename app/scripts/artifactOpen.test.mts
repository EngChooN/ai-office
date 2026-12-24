// 결과물 열기: 기록·파일이 없으면 조용히 끝내지 않고 알린다 (src/main/artifacts.ts) — 화면은 IPC를 지난 오류로도 알아본다
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { register } from 'node:module'
import { after, beforeEach, test } from 'node:test'

const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'artifact-open-'))
const opened: string[] = []
const g = globalThis as unknown as { __electron: unknown }
g.__electron = {
  app: { getPath: () => userData, getLocale: () => 'ko', on() {} },
  shell: { openPath: async (p: string) => (opened.push(p), ''), showItemInFolder: (p: string) => void opened.push(p) },
}
register('./officeLoaderHooks.mjs', import.meta.url)
const { artifactOpenExternal, artifactReveal, saveArtifactFile } = await import('../src/main/artifacts.ts')
const { isFileGone } = await import('../src/shared/errors.ts')

beforeEach(() => void opened.splice(0))
after(() => {
  for (const p of opened) if (p.startsWith(os.tmpdir())) fs.rmSync(p, { force: true })
  fs.rmSync(userData, { recursive: true, force: true })
})

const make = () => {
  const src = path.join(userData, 'report.md')
  fs.writeFileSync(src, '# 보고')
  const r = saveArtifactFile({ title: '보고', source: src, staffId: 's1', staffName: '김' })
  assert.ok(r.ok)
  return r
}

test('있는 결과물은 사본을 열고, 폴더에서도 보여 준다', async () => {
  const { ref, file } = make()
  await artifactOpenExternal(ref.id, ref.version)
  assert.equal(opened.length, 1)
  assert.ok(fs.existsSync(opened[0]))
  artifactReveal(ref.id)
  assert.equal(fs.realpathSync(opened[1]), fs.realpathSync(file))
  fs.rmSync(opened[0], { force: true })
})

test('파일이 지워졌거나 기록이 없으면 오류로 알리고 아무것도 열지 않는다', async () => {
  const { ref, file } = make()
  fs.rmSync(file)
  await assert.rejects(artifactOpenExternal(ref.id, ref.version), (e: Error) => {
    assert.ok(isFileGone(e))
    // 앱 창에는 이 모양의 글만 온다
    assert.ok(isFileGone(new Error(`Error invoking remote method 'office:artifactOpenExternal': ${e}`)))
    assert.match(e.message, /찾지 못했어요/)
    return true
  })
  await assert.rejects(artifactOpenExternal(crypto.randomUUID()), isFileGone)
  assert.throws(() => artifactReveal(ref.id), isFileGone)
  assert.equal(isFileGone(new Error('다른 오류')), false)
  assert.deepEqual(opened, [])
})
