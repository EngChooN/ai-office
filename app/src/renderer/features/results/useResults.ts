// 보고·결과물 화면의 자료 — 결과 목록(galleryList)·불러오는 중/실패, 결과 열기 실패, 결과가 있는 기기
import { useEffect, useRef } from 'react'
import { create } from 'zustand'
import { useOffice } from '@/store'
import { shownViewNow, useOfficeWindow } from '@/features/officeWindow'
import { IS_REMOTE_SCREEN } from '@/shell'
import { useMobileUi } from '@/mobile/ui'
import { showToast } from '@/lib/toast'
import { currentWorkspace, useWorkspaces } from '@/features/workspace/useWorkspaces'
import type { GalleryEntry } from '@shared/gallery'
import { t } from '@shared/i18n'

export type ResultsStatus = 'loading' | 'ready' | 'error'
/** 결과 열기 실패: offline = 결과 파일이 있는 PC와 끊김 · gone = 파일이 이미 없음 · missing = 그 버전을 못 찾음 · other = 그 밖 */
export type OpenFailure = 'offline' | 'gone' | 'missing' | 'other'

/** 이 화면이 그리는 두 탭 (하루 기록은 따로 화면) */
export type ResultsTab = 'items' | 'reports'

interface ResultsState {
  /** 열린 탭 — 하루 기록 화면에서 돌아올 때도 고른 탭으로. 다른 메뉴로 나가면 처음(결과물)으로 */
  tab: ResultsTab
  status: ResultsStatus
  entries: GalleryEntry[]
  /** 결과 열기에 실패한 결과 id → 까닭 (다시 시도에 성공하면 지운다) */
  failures: Record<string, OpenFailure>
  /** 다른 화면에서 '결과 보기'로 들어올 때 고를 결과 */
  pickId: string | null
  setFailure(id: string, failure: OpenFailure | null): void
  pick(id: string | null): void
}

export const useResults = create<ResultsState>((set) => ({
  tab: 'items',
  status: 'loading',
  entries: [],
  failures: {},
  pickId: null,
  setFailure: (id, failure) =>
    set((s) => {
      const failures = { ...s.failures }
      if (failure) failures[id] = failure
      else delete failures[id]
      return { failures }
    }),
  pick: (pickId) => set({ pickId }),
}))

const resetTabAway = () => {
  // 본문이 먼저 바뀌고 창이 따라오는 사이에는 둘 중 하나만 결과물 화면이다
  const views = [useOffice.getState().view, shownViewNow()]
  if (!views.includes('gallery') && !views.includes('report')) useResults.setState({ tab: 'items' })
}
useOffice.subscribe((s, prev) => {
  if (s.view !== prev.view) resetTabAway()
})
useOfficeWindow.subscribe(resetTabAway)

/** 다른 화면(오늘의 업무·보드 등)에서 결과 하나를 골라 보고·결과물 화면의 '보고' 탭을 연다 (ResultsPage가 pickId를 받아 고른다) */
export function openResult(id: string) {
  useResults.getState().pick(id)
  useOffice.getState().setView('gallery')
}

let loadSeq = 0
/** 목록을 다시 받는다. 처음 받기에 실패하면 실패 상태, 이미 목록이 있으면 그대로 두고 false. isQuiet = 결과물 화면이 아니라 알리지 않는다 */
export async function loadResults(isQuiet = false): Promise<boolean> {
  const seq = ++loadSeq
  const hadEntries = useResults.getState().status === 'ready'
  if (!hadEntries) useResults.setState({ status: 'loading' })
  try {
    const entries = await window.office.galleryList()
    if (seq === loadSeq) useResults.setState({ entries, status: 'ready' })
    return true
  } catch {
    if (seq === loadSeq && !hadEntries) {
      useResults.setState({ status: 'error' })
      if (isQuiet) return false
      // 닫을 때까지 남는 알림 (시안 error 토스트)
      showToast({
        kind: 'err',
        title: t('v2results.loadFail.title'),
        desc: t('v2results.loadFail.desc'),
        actions: [{ label: t('v2results.retry'), onClick: () => void loadResults() }],
      })
    }
    return false
  }
}

/** 업무 끝남·결과물 바뀜·보고 글이 한꺼번에 와도 목록(최대 1,300건)은 한 번만 다시 받는다 */
const REFRESH_WAIT_MS = 300
let refreshTimer: ReturnType<typeof setTimeout> | undefined
function refreshSoon() {
  clearTimeout(refreshTimer)
  // 첫 목록은 화면을 열 때 받는다 — 여기서 실패해도 있던 목록이 남아 알릴 것이 없다
  refreshTimer = setTimeout(() => void loadResults(true), REFRESH_WAIT_MS)
}

/**
 * 화면이 열려 있는 동안 목록을 맞춘다: 열 때, 보드 카드가 검토·완료로 넘어갈 때, 직원이 결과물을 (다시) 올려 대화로 보고가 올 때.
 * (업무 카드가 지워진 결과도 새 버전으로)
 */
export function useResultsSync(isQuiet = false) {
  const reviewCount = useOffice((s) => s.tasks.filter((x) => x.status === 'review' || x.status === 'done').length)
  const isFirst = useRef(true)
  useEffect(() => {
    // 처음 열 때는 기다리지 않는다
    if (isFirst.current) void loadResults(isQuiet)
    else refreshSoon()
    isFirst.current = false
  }, [reviewCount, isQuiet])
  useEffect(() => window.office.onGalleryChanged(refreshSoon), [])
  useEffect(() => window.office.onChat((m) => m.attachments?.some((a) => a.artifact) && refreshSoon()), [])
  useEffect(() => () => clearTimeout(refreshTimer), [])
}

/** 결과 열기 실패 코드 → 까닭 (artifact-viewer와 같은 코드) */
export function failureOf(e: unknown): OpenFailure {
  const code = (e as { code?: string } | null)?.code
  if (code === 'file_not_found') return 'gone'
  if (code === 'unreachable' || code === 'workspace_not_ready') return 'offline'
  return 'other'
}

export interface ResultDevice {
  name: string
  isOn: boolean
}

/**
 * 결과가 있는 기기 = 지금 보고 있는 PC (갤러리는 PC마다 따로 있다 — dev-plan results '출처 기기' 1차안).
 * 휴대폰·원격 화면은 '연결된 PC'와 연결 상태, 이 PC 창에서 다른 PC를 보고 있으면 그 PC 이름과 상태
 */
export function useResultDevice(): ResultDevice {
  const workspaces = useWorkspaces()
  const connection = useMobileUi((s) => s.connection)
  if (IS_REMOTE_SCREEN) return { name: t('v2results.device.linked'), isOn: connection === 'open' }
  const ws = currentWorkspace(workspaces)
  if (ws)
    return {
      name: ws.name,
      isOn: ws.status === 'ready' || ws.status === 'connecting',
    }
  return { name: t('v2results.device.this'), isOn: true }
}
