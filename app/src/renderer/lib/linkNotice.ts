import { create } from 'zustand'

/** 글 속 링크를 열지 못한 이유 한 줄 (그리는 곳: components/link-notice — 앱 창·다른 PC 창·휴대폰·바탕화면 비서 창 모두) */
export interface LinkNotice {
  id: number
  text: string
  /** 있으면 함께 보여 주고 [복사]로 가져갈 주소·경로 */
  address?: string
}

export const useLinkNotice = create<{ notice: LinkNotice | null }>(() => ({ notice: null }))

export const showLinkNotice = (text: string, address?: string) => useLinkNotice.setState((s) => ({ notice: { id: (s.notice?.id ?? 0) + 1, text, address } }))
export const closeLinkNotice = () => useLinkNotice.setState({ notice: null })
