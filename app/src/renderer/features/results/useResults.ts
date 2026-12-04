// 보고·결과물 화면의 자료 — 결과 목록(galleryList)·불러오는 중/실패, 결과 열기 실패, 결과가 있는 기기
import { useCallback, useEffect } from 'react'
import { create } from 'zustand'
import { useOffice } from '@/store'
import { IS_REMOTE_SCREEN } from '@/shell'
import { useMobileUi } from '@/mobile/ui'
import { showToast } from '@/lib/toast'
import { currentWorkspace, useWorkspaces } from '@/features/workspace/useWorkspaces'
import type { GalleryEntry } from '@shared/gallery'
import { t } from '@shared/i18n'

export type ResultsStatus = 'loading' | 'ready' | 'error'
/** 결과 열기 실패: offline = 결과 파일이 있는 PC와 끊김 · gone = 파일이 이미 없음 · missing = 그 버전을 못 찾음 · other = 그 밖 */
export type OpenFailure = 'offline' | 'gone' | 'missing' | 'other'

interface ResultsState {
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

/** 다른 화면(오늘의 업무·보드 등)에서 결과 하나를 골라 보고·결과물 화면을 연다 */
export function openResult(id: string) {
  useResults.getState().pick(id)
  useOffice.getState().setView('gallery')
}

let loadSeq = 0
/** 목록을 다시 받는다. 처음 받기에 실패하면 실패 상태, 이미 목록이 있으면 그대로 두고 false */
export async function loadResults(): Promise<boolean> {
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

/**
 * 화면이 열려 있는 동안 목록을 맞춘다: 열 때, 보드 카드가 검토·완료로 넘어갈 때, 직원이 결과물을 (다시) 올려 대화로 보고가 올 때.
 * (업무 카드가 지워진 결과도 새 버전으로)
 */
export function useResultsSync() {
  const reviewCount = useOffice((s) => s.tasks.filter((x) => x.status === 'review' || x.status === 'done').length)
  const refresh = useCallback(() => void loadResults(), [])
  useEffect(refresh, [refresh, reviewCount])
  useEffect(() => window.office.onGalleryChanged(refresh), [refresh])
  useEffect(() => window.office.onChat((m) => m.attachments?.some((a) => a.artifact) && refresh()), [refresh])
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
