import { useOffice } from '@/store'
import { useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useLayout } from './useLayout'

/**
 * 폰에서 화면 전체·아래를 덮는 고정 층(상세 새 화면·꾸미기 판)을 화면 맨 바깥(body)으로 뺀다 (12-10).
 * 공통 틀(ui/page)의 스크롤 칸은 @container라, 옛 안드로이드 웹뷰(113)에선 그 안의 position:fixed가 화면이 아니라 스크롤 칸에 붙어
 * 스크롤을 따라가고 위 막대·아래 탭(z-20) 밑에 깔렸다. isOn이 아니거나 폰이 아니면(PC 배치) 제자리에 그대로 그린다
 */
export function PhoneLayer({ isOn, children }: { isOn: boolean; children: ReactNode }) {
  const isPhone = useLayout() === 'phone'
  return isOn && isPhone ? createPortal(children, document.body) : children
}

/** 이 층을 연 뒤에 직원 대화(StaffPanel, z-40)를 열었는지 — body로 뺀 층은 같은 z에서 늘 위에 그려져 대화를 가리므로, 그때는 층을 아래(z-30)로 내린다 */
export function useIsUnderChat(isOn: boolean) {
  const selectedId = useOffice((s) => s.selectedId)
  const [at, setAt] = useState({ isOn, id: selectedId })
  if (at.isOn !== isOn) setAt({ isOn, id: selectedId })
  return isOn && selectedId !== null && selectedId !== at.id
}
