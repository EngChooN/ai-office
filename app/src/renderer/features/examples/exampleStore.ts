// 업무 예시 모음 창 상태 — 전체 보기(gallery)와 빈칸 채우기(fill). 어디서든 openExampleGallery·openExampleFill로 연다 (빈 화면·새 업무 창·고용 직후)
import { create } from 'zustand'

export interface GalleryOpen {
  /** 고용 직후 '{이름}에게 첫 일을 시켜 보세요' — 이 직원 직무의 카드만 보여 준다 */
  staff?: { id: string; name: string; role: string }
  nonce: number
}
export interface FillOpen {
  exampleId: string
  /** 미리 고른 담당 (새 업무 창에서 고른 직원, 고용 직후의 그 직원) */
  staffId?: string
  /** '직원 뽑고 맡기기'로 고용 창에 다녀오는 중 — 고용 창이 열린 동안 숨기고, 닫히면 새 직원을 담당으로 돌아온다 */
  isHiring?: boolean
  nonce: number
}

interface ExampleUi {
  gallery: GalleryOpen | null
  fill: FillOpen | null
}

export const useExampleUi = create<ExampleUi>(() => ({ gallery: null, fill: null }))
const set = useExampleUi.setState
const next = () => {
  const s = useExampleUi.getState()
  return Math.max(s.gallery?.nonce ?? 0, s.fill?.nonce ?? 0) + 1
}

export const openExampleGallery = (staff?: GalleryOpen['staff']) => set({ gallery: { staff, nonce: next() } })
export const closeExampleGallery = () => set({ gallery: null })
/** 카드를 고르면 전체 보기는 닫고 빈칸 채우기를 연다 */
export const openExampleFill = (exampleId: string, staffId?: string) => set({ gallery: null, fill: { exampleId, staffId, nonce: next() } })
export const closeExampleFill = () => set({ fill: null })
export const setFillHiring = (isHiring: boolean) => set((s) => (s.fill ? { fill: { ...s.fill, isHiring } } : s))
