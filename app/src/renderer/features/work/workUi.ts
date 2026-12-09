// 업무 창 열기 (시안 dlg-work): 보드·오늘의 업무·결재함 어디서든 부르면 App에 붙은 WorkDialogs가 그린다
import { create } from 'zustand'
import type { ArtifactInfo, ArtifactRef } from '@shared/types'
import { showToast } from '@/lib/toast'
import { t } from '@shared/i18n'

export type CardTab = 'desc' | 'sub' | 'report' | 'plan'
export type StopKind = 'task' | 'plan' | 'drop'

/** 결과물 상세 창에 줄 것 — 목록(ArtifactInfo)에서 오면 올린 직원·업무를 안다 */
export type ArtifactTarget = ArtifactRef & Partial<Pick<ArtifactInfo, 'staffId' | 'staffName' | 'taskId' | 'updatedAt' | 'versionCount'>>

interface WorkUi {
  /** 업무 카드 상세 (탭 4개) */
  card: { taskId: string; tab?: CardTab; nonce: number } | null
  /** 지우기 확인 */
  deleteId: string | null
  /** 멈추기 확인 — task: 이 업무 멈추기 / plan: 기획 전체 멈추기 / drop: 기획 확인 대기 카드 '이 일 그만두기' */
  stop: { taskId: string; kind: StopKind } | null
  /** 검토 카드 '다시 요청' */
  reworkId: string | null
  /** 담당 없는 카드 '담당 고르기' */
  assignId: string | null
  /** 대표 응답을 기다리는 일 */
  isWaitListOpen: boolean
  /** 매뉴얼 단계 확인 */
  runId: string | null
  /** 결과물 상세 → 결과 보기 */
  artifact: ArtifactTarget | null
  viewer: ArtifactTarget | null
}

export const useWorkUi = create<WorkUi>(() => ({ card: null, deleteId: null, stop: null, reworkId: null, assignId: null, isWaitListOpen: false, runId: null, artifact: null, viewer: null }))

const set = (patch: Partial<WorkUi>) => useWorkUi.setState(patch)
export const openWorkCard = (taskId: string, tab?: CardTab) => set({ card: { taskId, tab, nonce: (useWorkUi.getState().card?.nonce ?? 0) + 1 } })
export const closeWorkCard = () => set({ card: null })
export const openDeleteTask = (taskId: string) => set({ deleteId: taskId })
export const openStopTask = (taskId: string, kind: StopKind) => set({ stop: { taskId, kind } })
export const openRework = (taskId: string) => set({ reworkId: taskId })
export const openAssign = (taskId: string) => set({ assignId: taskId })
export const openWaitList = () => set({ isWaitListOpen: true })
export const openManualStep = (runId: string) => set({ runId })
export const openArtifactDetail = (artifact: ArtifactTarget) => set({ artifact })
export const openArtifactViewer = (artifact: ArtifactTarget) => set({ viewer: artifact })

/**
 * 메인 호출 한 번 — 실패하면 닫을 때까지 남는 알림(무엇이 안 됐는지 제목에).
 * 화면만 새 코드로 바뀌고 메인은 옛 코드로 도는 개발 창(메인 자동 재시작 없음)에서는 새 기능 통로가 없다 → 인터넷 대신 앱 다시 켜기 안내
 */
export async function runWork<T>(title: string, act: () => Promise<T>): Promise<T | undefined> {
  try {
    return await act()
  } catch (e) {
    const isStaleMain = /No handler registered/.test(String(e))
    showToast({ kind: 'err', title: t('wk.toast.actionFail'), desc: t(isStaleMain ? 'wk.toast.actionFailRestart' : 'wk.toast.actionFailDesc', { title }) })
    return undefined
  }
}
