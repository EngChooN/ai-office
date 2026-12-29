import { create } from 'zustand'
import { IS_TOUCH } from '@/shell'

/** 3D 사무실을 켰는지 — 이 기기에만 저장한다 (기본 꺼짐, 손가락으로 쓰는 화면은 아직 없음) */
const KEY = 'ai-office:office3d'
export const HAS_OFFICE_3D = !IS_TOUCH

const read = () => {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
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
