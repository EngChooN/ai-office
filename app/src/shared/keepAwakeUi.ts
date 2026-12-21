// 설정 '연결 중 PC 잠들지 않게 하기' 줄이 보일 모습 (시안 2번) — 스위치 값과 실제로 막고 있는지를 나눠 보인다

import type { RemoteAwakeState } from './keepAwake.ts'

export interface KeepAwakeView {
  /** 스위치를 못 누르게 흐리게 (폰 연결이 꺼져 있고 스위치도 꺼져 있을 때) */
  isLocked: boolean
  descKey: 'keepAwake.desc' | 'keepAwake.needPhone'
  /** 줄 아래 한 줄: 켜져서 막는 중이면 배터리 주의, 켜 뒀는데 폰 연결이 안 열려 있으면 '지금은 막지 않아요' */
  noteKey: 'keepAwake.battery' | 'keepAwake.paused' | null
}

/**
 * isOn = 설정 스위치, active = 실제로 막고 있는지(isKeepAwakeActive).
 * 켜 둔 채 폰 연결이 꺼지면 스위치는 켜진 그대로 두되 잠그지 않는다(끄고 싶을 수 있으니) — '폰 연결이 꺼져 있어 지금은 막지 않아요'
 */
export function keepAwakeView(isOn: boolean, remote: RemoteAwakeState | null | undefined, active: boolean): KeepAwakeView {
  const isPhoneOn = Boolean(remote?.isEnabled)
  if (!isOn) return { isLocked: !isPhoneOn, descKey: isPhoneOn ? 'keepAwake.desc' : 'keepAwake.needPhone', noteKey: null }
  if (active) return { isLocked: false, descKey: 'keepAwake.desc', noteKey: 'keepAwake.battery' }
  return { isLocked: false, descKey: 'keepAwake.desc', noteKey: 'keepAwake.paused' }
}
