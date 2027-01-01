// 3D 비서 — 1층 로비 안내 데스크 뒤에 선다. 바탕화면 비서 그림(scripts/art3d/art3d.js)과 생김새를 함께 쓴다.
// 비서가 답을 쓰는 동안에는 서류를 보고, 쉴 때는 손을 모으고 서서 가끔 인사한다
import type * as T from 'three'
import type { Spot } from './furniture'
import type { Models, Pose } from './models'
import { newBody, type Body } from './steer3d'

/** 대표가 고른 모습 (12-30 후보 4번): 갈색 포니테일·남색 정장 */
export const SECRETARY_LOOK = { fine: 1, doll: 1, skin: '#ffd9c2', style: 'missup', tail: 1, hair: '#4a2c20', iris: '#7a4a2c', fit: 'suit', topC: '#1b3f8f', bot: 'pencil', botC: '#1b3f8f', tie: '#4c93f5', shoes: 'dress', shoeC: '#1f2a44' }

/** 머리는 크게, 어깨와 몸통은 가늘게 */
export function slimDown(g: T.Group) {
  const { torso, head } = g.userData.part as Record<'torso' | 'head', T.Object3D>
  const slim = 0.84
  torso.scale.set(slim, 1, 0.92)
  head.scale.set(0.93 / slim, 0.97, 0.93 / 0.92)
  head.position.y -= 0.004
}

const SCALE = 1.14
const CLASP: Pose = { aLx: -0.5, aLz: 0.16, eLx: -0.72, eLz: 0.72, aRx: -0.5, aRz: -0.16, eRx: -0.72, eRz: -0.72 }
const READ: Pose = { aLx: -0.62, aLz: 0.05, eLx: -1.05, eLz: 0.3, aRx: -0.62, aRz: -0.05, eRx: -1.05, eRz: -0.3 }
const GREET_EVERY = 11
const GREET_SECONDS = 1.5

export class Secretary3d {
  readonly g: T.Group
  readonly body: Body
  private isReading = false

  constructor(
    private readonly K: Models,
    at: Spot,
    private readonly motion: { readonly isCalm: boolean },
  ) {
    this.g = K.person({ ...SECRETARY_LOOK, big: 1, mood: 'smile' })
    this.body = newBody(this.g)
    slimDown(this.g)
    this.g.position.set(at.x, 0, at.z)
    this.g.rotation.y = at.ry
    this.g.scale.setScalar(SCALE)
    this.g.userData.live = 1
    for (let i = 0; i < 20; i++) K.drive(this.g, 0.1, CLASP, 20)
  }

  step(t: number, dt: number, isBusy: boolean) {
    if (isBusy !== this.isReading) {
      this.isReading = isBusy
      this.K.hand(this.g, isBusy ? 'paper' : null)
    }
    this.K.drive(this.g, dt, this.poseAt(t), 8)
  }
  private poseAt(t: number): Pose {
    if (this.motion.isCalm) return this.isReading ? { ...READ, hx: 0.2 } : CLASP
    if (this.isReading) return { ...READ, hx: 0.24, hy: Math.floor(t / 1.6) % 2 ? 0.16 : -0.16 }
    const c = t % GREET_EVERY
    if (c < GREET_SECONDS) return { ...CLASP, tx: 0.24, hx: 0.2 }
    return { ...CLASP, hy: c < 5 ? 0 : c < 6.6 ? 0.36 : c < 8.4 ? -0.3 : 0 }
  }
}
