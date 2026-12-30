import { create } from 'zustand'
import { useOffice } from '@/store'

/** 3D 사무실로 보는지 — 기본이고, '예전 사무실로 보기'를 켠 기기만 '0'을 적어 둔다 */
const KEY = 'ai-office:office3d'

const read = () => {
  try {
    return localStorage.getItem(KEY) !== '0'
  } catch {
    return true
  }
}

export const useOffice3dMode = create<{ isOn: boolean; /** 이 기기에서 못 그려 예전 사무실로 돌아갔다 */ hasFailed: boolean }>(() => ({ isOn: read(), hasFailed: false }))

export function setOffice3d(isOn: boolean) {
  useOffice3dMode.setState({ isOn, hasFailed: false })
  try {
    localStorage.setItem(KEY, isOn ? '1' : '0')
  } catch {
    // 저장하지 못해도 앱을 켜 둔 동안은 쓸 수 있다
  }
}
/** 지금 3D로 그릴지. 3D를 모르는 예전 버전 PC에 이어 보는 중이면 그 PC가 저장할 수 있는 예전 사무실로 */
export function useIsOffice3d(): boolean {
  const isChosen = useOffice3dMode((s) => s.isOn && !s.hasFailed)
  const isKnown = useOffice((s) => s.office3d !== undefined)
  return isChosen && isKnown
}
export const failOffice3d = () => useOffice3dMode.setState({ hasFailed: true })
