import { create } from 'zustand'
import { IS_TOUCH } from '@/shell'

/** 3D 사무실로 보는지 — 기본이고, '예전 사무실로 보기'를 켠 기기만 '0'을 적어 둔다. 손가락으로 쓰는 화면은 아직 없어 늘 예전 사무실 */
const KEY = 'ai-office:office3d'
export const HAS_OFFICE_3D = !IS_TOUCH

const read = () => {
  try {
    return localStorage.getItem(KEY) !== '0'
  } catch {
    return true
  }
}

export const useOffice3dMode = create<{ isOn: boolean; /** 이 기기에서 못 그려 예전 사무실로 돌아갔다 */ hasFailed: boolean }>(() => ({ isOn: HAS_OFFICE_3D && read(), hasFailed: false }))

export function setOffice3d(isOn: boolean) {
  useOffice3dMode.setState({ isOn: HAS_OFFICE_3D && isOn, hasFailed: false })
  try {
    localStorage.setItem(KEY, isOn ? '1' : '0')
  } catch {
    // 저장하지 못해도 앱을 켜 둔 동안은 쓸 수 있다
  }
}
export const failOffice3d = () => useOffice3dMode.setState({ hasFailed: true })
