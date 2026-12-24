// 이 화면이 연 연결 코드를 떠날 때 꼭 닫는다. 코드를 '받은 뒤'가 아니라 만들어 달라고 '보낼 때' 내 것으로 친다 —
// 만드는 중에 창을 닫으면 화면에 없는 코드가 열린 채 남는다. main은 온 순서대로 처리하므로 뒤이어 보낸 닫기가 나중에 먹는다.
// electron·화면 없이 scripts/pairLease.test.mts로 시험한다
export function createPairLease<K, V>(api: { start: (kind: K) => Promise<V>; close: () => unknown }) {
  let isMine = false
  return {
    async open(kind: K): Promise<V> {
      const wasMine = isMine
      isMine = true
      try {
        return await api.start(kind)
      } catch (e) {
        // 만들지 못했으면 앞서 연 것이 있을 때만 내 것으로 남긴다 (설정에서 연 남의 코드를 닫지 않게)
        isMine = wasMine
        throw e
      }
    },
    /** 화면을 떠난다 — 내가 연(또는 여는 중인) 코드가 있을 때만 닫는다 */
    release() {
      if (!isMine) return
      isMine = false
      void api.close()
    },
  }
}
