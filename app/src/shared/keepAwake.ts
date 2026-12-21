// PC 잠들지 않게 하기 — 설정 스위치와 폰 연결 상태로 '지금 막고 있어야 하는가'를 정한다 (화면·main이 같은 판정을 쓴다)

/** 폰 연결이 실제로 켜져 있어 휴대폰이 붙을 수 있는 상태 */
export interface RemoteAwakeState {
  isEnabled: boolean
  isListening: boolean
}

/** 스위치가 켜져 있고 폰 연결이 켜져 있을 때만 true. 폰 연결이 꺼지면 스위치가 켜져 있어도 false(자동 해제) */
export function isKeepAwakeActive(isOn: boolean, remote: RemoteAwakeState | null | undefined): boolean {
  return isOn === true && Boolean(remote?.isEnabled) && Boolean(remote?.isListening)
}
