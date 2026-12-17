// 한 번 받은 것을 다시 쓰는 보관함 (결과물 미리보기 원문) — 같은 것은 동시에 한 번만 받고, 크기 합에 상한을 둔다. 시험: scripts/loadCache.test.mts

export interface LoadCache<T> {
  /** 보관했거나 지금 받는 중인 것 */
  get(key: string): Promise<T> | undefined
  put(key: string, value: T): void
  /** 있으면 그대로, 없으면 받아서 보관한다. 실패는 보관하지 않아 다음에 다시 받는다 */
  load(key: string, fetch: () => Promise<T>): Promise<T>
}

/** maxSize를 넘으면 가장 오래 안 쓴 것부터 버린다. 혼자 1/4을 넘는 것은 다른 것을 다 밀어내지 않게 보관하지 않는다 */
export function createLoadCache<T>(maxSize: number, sizeOf: (value: T) => number): LoadCache<T> {
  // Map은 넣은 차례를 지킨다 — 쓸 때마다 빼고 다시 넣어 맨 앞이 가장 오래 안 쓴 것
  const kept = new Map<string, { value: T; size: number }>()
  const pending = new Map<string, Promise<T>>()
  let total = 0

  const drop = (key: string) => {
    total -= kept.get(key)?.size ?? 0
    kept.delete(key)
  }
  const put = (key: string, value: T) => {
    drop(key)
    const size = sizeOf(value)
    if (size > maxSize / 4) return
    kept.set(key, { value, size })
    total += size
    for (const oldest of kept.keys()) {
      if (total <= maxSize) break
      drop(oldest)
    }
  }
  const get = (key: string) => {
    const hit = kept.get(key)
    if (!hit) return pending.get(key)
    kept.delete(key)
    kept.set(key, hit)
    return Promise.resolve(hit.value)
  }
  const load = (key: string, fetch: () => Promise<T>) => {
    const known = get(key)
    if (known) return known
    const request = fetch()
      .then((value) => {
        put(key, value)
        return value
      })
      .finally(() => pending.delete(key))
    pending.set(key, request)
    return request
  }
  return { get, put, load }
}
