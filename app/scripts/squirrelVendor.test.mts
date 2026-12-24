import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { prepareSquirrelVendor, removeSplashDelay } from './squirrel-vendor.mts'

const ldcR8 = (n: number) => {
  const b = Buffer.alloc(9)
  b[0] = 0x23
  b.writeDoubleLE(n, 1)
  return b
}
const exe = (...parts: Buffer[]) => Buffer.concat([Buffer.from('MZ head'), ...parts, Buffer.from('tail')])

test('4초 대기 숫자 한 곳을 0으로 바꾼다', () => {
  const out = removeSplashDelay(exe(ldcR8(4)))
  assert.deepEqual(out, exe(ldcR8(0)))
  assert.equal(out.length, exe(ldcR8(4)).length)
})

test('숫자가 없거나 여러 곳이면 멈춘다', () => {
  assert.throws(() => removeSplashDelay(exe(ldcR8(3))), /없음/)
  assert.throws(() => removeSplashDelay(exe(ldcR8(4), ldcR8(4))), /여러 곳/)
  // 이미 고친 파일을 다시 고치려 해도 멈춘다
  assert.throws(() => removeSplashDelay(exe(ldcR8(0))), /없음/)
})

test('vendor 복사본만 고치고 원본은 그대로 둔다', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'squirrel-vendor-'))
  const from = path.join(tmp, 'vendor')
  const to = path.join(tmp, 'out', 'vendor')
  fs.mkdirSync(from)
  fs.writeFileSync(path.join(from, 'Squirrel.exe'), exe(ldcR8(4)))
  fs.writeFileSync(path.join(from, '7z.exe'), 'zip')
  fs.mkdirSync(to, { recursive: true })
  fs.writeFileSync(path.join(to, 'old.txt'), 'x')
  prepareSquirrelVendor(from, to)
  assert.deepEqual(fs.readFileSync(path.join(from, 'Squirrel.exe')), exe(ldcR8(4)))
  assert.deepEqual(fs.readFileSync(path.join(to, 'Squirrel.exe')), exe(ldcR8(0)))
  assert.equal(fs.readFileSync(path.join(to, '7z.exe'), 'utf8'), 'zip')
  assert.equal(fs.existsSync(path.join(to, 'old.txt')), false)
  // 두 번 만들어도 원본에서 다시 복사하므로 멈추지 않는다
  prepareSquirrelVendor(from, to)
  fs.rmSync(tmp, { recursive: true, force: true })
})
