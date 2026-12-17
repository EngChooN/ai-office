// 받아 온 것 보관함: 동시에 한 번만 받기·실패는 보관 안 함·오래 안 쓴 것부터 버리기 — pnpm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createLoadCache } from '../src/renderer/lib/loadCache.ts'

const tick = () => new Promise((r) => setTimeout(r, 0))
const cacheOf = (maxSize: number) => createLoadCache<string>(maxSize, (v) => v.length)
const text = (n: number, c = 'x') => c.repeat(n)

test('보관함: 같은 것을 동시에 불러도 한 번만 받고, 받은 뒤에는 다시 받지 않는다', async () => {
  const cache = cacheOf(100)
  let fetches = 0
  let finish = (_: string) => {}
  const fetch = () => {
    fetches++
    return new Promise<string>((r) => (finish = r))
  }
  assert.equal(cache.get('a'), undefined)
  const both = [cache.load('a', fetch), cache.load('a', fetch)]
  const waiting = cache.get('a')
  assert.ok(waiting, '받는 중인 것도 get으로 준다')
  await tick()
  finish('본문')
  assert.deepEqual(await Promise.all([...both, waiting]), ['본문', '본문', '본문'])
  assert.equal(await cache.load('a', fetch), '본문')
  assert.equal(await cache.get('a'), '본문')
  assert.equal(fetches, 1)
})

test('보관함: 실패는 보관하지 않아 다음에 다시 받는다 (동시에 기다린 쪽은 모두 실패)', async () => {
  const cache = cacheOf(100)
  let fetches = 0
  const fetch = async () => {
    if (++fetches === 1) throw new Error('끊김')
    return '본문'
  }
  const results = await Promise.allSettled([cache.load('a', fetch), cache.load('a', fetch)])
  assert.deepEqual(results.map((r) => r.status), ['rejected', 'rejected'])
  assert.equal(fetches, 1)
  await tick()
  assert.equal(cache.get('a'), undefined)
  assert.equal(await cache.load('a', fetch), '본문')
  assert.equal(fetches, 2)
})

test('보관함: 크기 합이 넘치면 가장 오래 안 쓴 것부터 버린다 — get·load로 쓴 것은 남는다', async () => {
  const cache = cacheOf(100)
  for (const k of ['a', 'b', 'c', 'd']) cache.put(k, text(25, k))
  assert.equal(await cache.get('a'), text(25, 'a'), '합이 딱 맞으면 버리지 않는다')
  await cache.load('b', async () => assert.fail('보관한 것은 다시 받지 않는다'))
  await cache.load('e', async () => text(25, 'e'))
  await tick()
  assert.equal(cache.get('c'), undefined, '가장 오래 안 쓴 c만 버린다')
  for (const k of ['a', 'b', 'd', 'e']) assert.equal(await cache.get(k), text(25, k))
})

test('보관함: 같은 것을 다시 넣으면 새 값으로 바뀌고 크기를 두 번 세지 않는다', async () => {
  const cache = cacheOf(100)
  for (const k of ['a', 'b', 'c']) cache.put(k, text(25, k))
  for (let i = 0; i < 5; i++) cache.put('c', text(25, String(i)))
  assert.equal(await cache.get('a'), text(25, 'a'))
  assert.equal(await cache.get('b'), text(25, 'b'))
  assert.equal(await cache.get('c'), text(25, '4'))
})

test('보관함: 한 개가 전체의 1/4을 넘으면 보관하지 않지만 받은 값은 그대로 준다', async () => {
  const cache = cacheOf(100)
  cache.put('small', text(25))
  let fetches = 0
  const big = async () => (fetches++, text(26))
  assert.equal((await cache.load('big', big)).length, 26)
  await tick()
  assert.equal(cache.get('big'), undefined)
  assert.equal((await cache.load('big', big)).length, 26)
  assert.equal(fetches, 2)
  cache.put('big2', text(26))
  assert.equal(cache.get('big2'), undefined)
  assert.equal(await cache.get('small'), text(25), '큰 것 때문에 다른 것을 버리지 않는다')
})
