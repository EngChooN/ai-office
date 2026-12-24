import { create } from 'zustand'
import type { ConnectionState } from '../mobile/bridge'

// 원격 창(다른 PC 화면)에만 있는 화면 상태: 연결 상태. 데스크톱 store(store.ts)에는 원격 사정을 넣지 않는다
// 한 줄 안내(PC 전용 동작 등)는 앱 알림(lib/toast showToast) — 아일랜드에 연결 칸과 함께 뜬다

interface RemoteUiState {
  connection: ConnectionState
  /** 연결된 PC가 예전 버전이라 칸 배치를 못 함 */
  isPcOutdated: boolean
}

export const useRemoteUi = create<RemoteUiState>(() => ({
  connection: 'connecting',
  isPcOutdated: false,
}))
