// 휴대폰 안내의 연결 코드: 화면을 떠나면 만드는 중이던 코드까지 닫힌다 (renderer/features/connect/pairLease.ts)
import test from 'node:test'
import assert from 'node:assert/strict'
import { createPairLease } from '../src/renderer/features/connect/pairLease.ts'

function setup() {
  const log: string[] = []
  const waits: { ok(): void; fail(): void }[] = []
  const lease = createPairLease({
    start: (kind: string) => {
      log.push(`start ${kind}`)
      return new Promise<string>((resolve, reject) => waits.push({ ok: () => resolve('code'), fail: () => reject(new Error('off')) }))
    },
    close: () => log.push('close'),
  })
  return { lease, log, waits }
}

test('코드를 만드는 중에 떠나도 닫기를 보낸다', async () => {
  const s = setup()
  const opening = s.lease.open('phone')
  s.lease.release()
  s.waits[0].ok()
  await opening
  assert.deepEqual(s.log, ['start phone', 'close'])
})

test('받은 뒤 떠나면 한 번만 닫고, 열지 않았으면 닫지 않는다', async () => {
  const s = setup()
  s.lease.release()
  assert.deepEqual(s.log, [])
  const opening = s.lease.open('phone')
  s.waits[0].ok()
  await opening
  s.lease.release()
  s.lease.release()
  assert.deepEqual(s.log, ['start phone', 'close'])
})

test('만들지 못했으면 남의 코드를 닫지 않는다 — 앞서 연 내 코드가 있으면 닫는다', async () => {
  const s = setup()
  const first = s.lease.open('phone')
  s.waits[0].fail()
  await assert.rejects(first)
  s.lease.release()
  assert.deepEqual(s.log, ['start phone'])

  const mine = s.lease.open('phone')
  s.waits[1].ok()
  await mine
  const again = s.lease.open('phone')
  s.waits[2].fail()
  await assert.rejects(again)
  s.lease.release()
  assert.equal(s.log.at(-1), 'close')
})
