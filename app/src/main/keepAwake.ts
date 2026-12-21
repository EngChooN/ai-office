// powerSaveBlocker로 PC가 잠들지 않게 막는다 — 막는 동안만 쥐고, 조건이 깨지면 바로 놓는다 (시험에서는 가짜 power를 끼운다)

import { isKeepAwakeActive, type RemoteAwakeState } from '../shared/keepAwake.ts'

export interface PowerBlocker {
  start(type: 'prevent-app-suspension'): number
  stop(id: number): void
  isStarted(id: number): boolean
}

export class KeepAwake {
  private id: number | null = null

  private power: PowerBlocker

  constructor(power: PowerBlocker) {
    this.power = power
  }

  /** 지금 막고 있는가 */
  get isActive() {
    return this.id !== null && this.power.isStarted(this.id)
  }

  /** 설정 스위치·폰 연결 상태가 바뀔 때마다(앱 시작 때 포함) 부른다. 이미 맞는 상태면 아무 것도 안 한다. 지금 막고 있으면 true */
  sync(isOn: boolean, remote: RemoteAwakeState | null | undefined): boolean {
    const want = isKeepAwakeActive(isOn, remote)
    if (want && !this.isActive) this.id = this.power.start('prevent-app-suspension')
    else if (!want && this.id !== null) {
      if (this.power.isStarted(this.id)) this.power.stop(this.id)
      this.id = null
    }
    return this.isActive
  }

  /** 앱을 끝낼 때 */
  dispose() {
    this.sync(false, null)
  }
}
