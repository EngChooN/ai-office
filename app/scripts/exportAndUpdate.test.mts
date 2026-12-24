// 직원 파일 내보내기 저장 위치(대화상자 없이 폴더·파일 경로) · 업데이트 내려받기 진행(바이트·간격)·취소 상태 — pnpm test
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { PACK_FOLDER_KEYS, resolvePackTarget, safePackName, writePackFileAt } from '../src/main/staffPackFile.ts'
import { DOWNLOAD_PROGRESS_INTERVAL_MS, IDLE_INSTALL, progressPct, shouldReportProgress } from '../src/shared/updateCheck.ts'
import { DICT } from '../src/shared/i18n/dict/index.ts'

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'pack-target-'))

test('resolvePackTarget: 폴더면 이름.json, 있으면 이름 (2).json · (3)…, 파일 경로도 번호, 상대·없는 폴더·json 아닌 파일은 거절', () => {
  const dir = tmp()
  assert.deepEqual(resolvePackTarget(dir, '민수'), { ok: true, file: path.join(dir, '민수.json') })
  fs.writeFileSync(path.join(dir, '민수.json'), '{}')
  assert.deepEqual(resolvePackTarget(dir, '민수'), { ok: true, file: path.join(dir, '민수 (2).json') })
  fs.writeFileSync(path.join(dir, '민수 (2).json'), '{}')
  assert.deepEqual(resolvePackTarget(dir, '민수'), { ok: true, file: path.join(dir, '민수 (3).json') })
  // 파일 경로를 주면 그 이름으로, 있으면 번호
  assert.deepEqual(resolvePackTarget(path.join(dir, 'team.json'), '무시'), { ok: true, file: path.join(dir, 'team.json') })
  assert.deepEqual(resolvePackTarget(path.join(dir, '민수.JSON'), '무시'), { ok: true, file: path.join(dir, '민수 (3).json') })
  // 못 쓰는 글자는 _로
  assert.deepEqual(resolvePackTarget(dir, 'a/b:c'), { ok: true, file: path.join(dir, 'a_b_c.json') })
  for (const bad of ['relative/dir', '', path.join(dir, 'nope', 'x.json'), path.join(dir, 'nope'), path.join(dir, 'x.txt')]) {
    const r = resolvePackTarget(bad, '민수')
    assert.equal(r.ok, false, bad)
    assert.equal(!r.ok && r.reason.key, 'pack.err.target', bad)
  }
  assert.equal(safePackName('  '), 'staff')
  assert.deepEqual([...PACK_FOLDER_KEYS], ['desktop', 'documents', 'downloads'])
})

test('writePackFileAt: 덮어쓰지 않고 새 파일로 쓰며, 실제로 쓴 경로를 돌려준다', () => {
  const dir = tmp()
  const a = writePackFileAt(dir, 'staff', 'A')
  const b = writePackFileAt(dir, 'staff', 'B')
  assert.ok(a.ok && b.ok)
  assert.equal(a.ok && path.basename(a.file), 'staff.json')
  assert.equal(b.ok && path.basename(b.file), 'staff (2).json')
  assert.equal(fs.readFileSync(path.join(dir, 'staff.json'), 'utf8'), 'A', '처음 파일은 그대로')
  assert.equal(fs.readFileSync(path.join(dir, 'staff (2).json'), 'utf8'), 'B')
  const bad = writePackFileAt(path.join(dir, 'missing'), 'staff', 'C')
  assert.equal(!bad.ok && bad.reason.key, 'pack.err.target')
})

test('내보내기 문구(저장 폴더 고르기·폴더 없음)는 4개 언어', () => {
  for (const k of ['pack.dialog.pickFolder', 'pack.err.target']) {
    const e = (DICT as Record<string, Record<string, string>>)[k]
    assert.ok(e && e.ko && e.en && e.ja && e.zh, k)
  }
})

test('내려받기 진행: 처음·끝은 바로, 그 사이는 250ms 간격으로만 알린다', () => {
  assert.equal(DOWNLOAD_PROGRESS_INTERVAL_MS, 250)
  assert.equal(shouldReportProgress(null, 0, 10, 100), true, '처음')
  assert.equal(shouldReportProgress(1000, 1100, 50, 100), false, '간격 안')
  assert.equal(shouldReportProgress(1000, 1250, 50, 100), true, '간격 지남')
  assert.equal(shouldReportProgress(1000, 1001, 100, 100), true, '다 받음')
  assert.equal(shouldReportProgress(1000, 1001, 100, null), false, '크기 모르면 간격만')
})

test('progressPct: 0~100으로 자르고, 크기를 모르면 null', () => {
  assert.equal(progressPct(48, 77), 62)
  assert.equal(progressPct(200, 100), 100)
  assert.equal(progressPct(5, null), null)
  assert.equal(progressPct(5, 0), null)
})

test('IDLE_INSTALL: 받은 바이트·전체 크기는 null, 취소 표시는 false (취소 뒤 상태는 idle + isCanceled true로 실패와 구분)', () => {
  assert.deepEqual(IDLE_INSTALL, { phase: 'idle', progress: null, receivedBytes: null, totalBytes: null, installError: null, isCanceled: false })
  const canceled = { ...IDLE_INSTALL, isCanceled: true }
  assert.equal(canceled.installError, null)
  assert.equal(canceled.phase, 'idle')
})
