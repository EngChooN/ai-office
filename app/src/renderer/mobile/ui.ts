import type { QuietHours } from '@shared/phoneSync'
import { useEffect, useLayoutEffect, useRef } from 'react'
import { create } from 'zustand'
import type { View } from '@/store'
import type { ConnectionState } from './bridge'
import { useBackSearch } from './backStack'

// 모바일 빌드에만 있는 화면 상태: 경로 입력 시트·한 줄 안내·연결 상태·더보기·탭 기록·키보드
// 데스크톱 store(store.ts)에는 원격 사정을 넣지 않는다

export type PathKind = 'folder' | 'files'

interface MobileUiState {
  /** 경로 입력 시트 (pickFolder·pickFiles 대신) — 고르면 resolve */
  pathRequest: { kind: PathKind; resolve: (value: string | string[] | null) => void } | null
  /** 화면 아래 한 줄 안내 */
  notice: { text: string; at: number } | null
  connection: ConnectionState
  /** 한 번이라도 연결됐는지 (처음 연결 중에는 배너를 띄우지 않는다) */
  wasOpen: boolean
  /** 끊겼다가 다시 연결된 시각 ("다시 연결됐어요" 잠깐) */
  reconnectedAt: number | null
  /** 끊기기 전 마지막으로 받은 시각 */
  lastEventAt: number | null
  /** 마지막으로 PC 소식을 받은 때 (이벤트·연결·새로고침). 첫 화면 '마지막 확인' 줄 (시안 6번 폰) */
  lastSyncAt: number | null
  /** 새로고침이 실패했는가 (다음 성공에서 풀림) */
  isSyncFailed: boolean
  /** 폰 앱의 알림 받지 않는 시간 (셸 quiet 메시지) — 없으면 꺼짐 */
  quiet: QuietHours | null
  isMoreOpen: boolean
  /** 뒤로 가기용 지난 화면 */
  history: View[]
  isKeyboardOpen: boolean
  /** 연결된 PC가 예전 버전이라 칸 배치를 못 함 (hello 404·능력 없음) — 꾸미기 서랍이 "PC를 업데이트" 안내로 바뀐다 */
  isPcOutdated: boolean
  /** 폰 위 막대 찾기 버튼으로 펼친 화면 안 찾기 칸 (오늘의 업무·결재함·업무 보드 — 시안처럼 찾기는 머리 버튼 하나, 누르면 칸이 펼쳐진다) */
  isPageSearchOpen: boolean
  setPageSearchOpen(v: boolean): void
  /** 도움말 서랍 (폰 틀이 그린다) — 위 막대 ?·더보기·비서 ⋯ 메뉴에서 연다 */
  isHelpOpen: boolean
  setHelpOpen(v: boolean): void
  /** 폰 위 막대 ＋(새로 만들기)를 누른 횟수 — 매뉴얼실·일정·팀 구성 화면이 바뀌면 각자 새로 만들기를 연다 (시안 org.js phoneActions: 본문 위 '새 ○○' 버튼 대신 머리 ＋) */
  pageNewSeq: number
  askPageNew(): void
  requestPath(kind: PathKind): Promise<string | string[] | null>
  finishPath(value: string | string[] | null): void
  showNotice(text: string): void
  setMoreOpen(v: boolean): void
}

export const useMobileUi = create<MobileUiState>((set, get) => ({
  pathRequest: null,
  notice: null,
  connection: 'connecting',
  wasOpen: false,
  reconnectedAt: null,
  lastEventAt: null,
  lastSyncAt: null,
  isSyncFailed: false,
  quiet: null,
  isMoreOpen: false,
  history: [],
  isKeyboardOpen: false,
  isPcOutdated: false,
  isPageSearchOpen: false,
  setPageSearchOpen: (isPageSearchOpen) => set({ isPageSearchOpen }),
  isHelpOpen: false,
  setHelpOpen: (isHelpOpen) => set({ isHelpOpen }),
  pageNewSeq: 0,
  askPageNew: () => set((s) => ({ pageNewSeq: s.pageNewSeq + 1 })),
  requestPath: (kind) =>
    new Promise((resolve) => {
      get().pathRequest?.resolve(null)
      set({ pathRequest: { kind, resolve } })
    }),
  finishPath: (value) => {
    get().pathRequest?.resolve(value)
    set({ pathRequest: null })
  },
  showNotice: (text) => set({ notice: { text, at: Date.now() } }),
  setMoreOpen: (isMoreOpen) => set({ isMoreOpen }),
}))

/**
 * 폰 화면 안 찾기 칸: 위 막대 찾기 버튼으로 펼쳤거나 찾는 말이 남아 있을 때만 보인다(시안: 본문 위 찾기 줄 없음).
 * 펼치면 칸에 바로 커서를 둔다. 휴대폰 뒤로 가기는 찾는 말을 지우고 접는다(clear). PC는 늘 보이므로 isShown은 phone: 클래스에만 쓴다
 */
export function usePageSearch(query: string, clear: () => void) {
  const isOpen = useMobileUi((s) => s.isPageSearchOpen)
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (isOpen) ref.current?.focus()
  }, [isOpen])
  const isShown = isOpen || query.trim() !== ''
  useBackSearch(isShown, () => ref.current, () => (clear(), useMobileUi.getState().setPageSearchOpen(false)))
  return { isShown, ref }
}

/** 폰 위 막대 ＋를 누르면 onNew를 부른다 (화면이 열릴 때의 값은 건너뛴다 — 다른 화면에서 누른 횟수로 열리지 않게) */
export function usePageNew(onNew: () => void) {
  const seq = useMobileUi((s) => s.pageNewSeq)
  const first = useRef(seq)
  const latest = useRef(onNew)
  useLayoutEffect(() => {
    latest.current = onNew
  })
  useEffect(() => {
    if (seq !== first.current) latest.current()
  }, [seq])
}
