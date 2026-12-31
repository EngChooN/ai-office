// 이름으로 3D 모형을 만들고, 바닥에서 차지하는 크기를 잰다
import * as T from 'three'
import type { ModelRef } from './catalog3d'
import { fxOf } from './fx3d'
import type { Models } from './models'
import { boundsOf } from './motion3d'

/** 이름으로 가구나 나무를 만든다. 물줄기·김 같은 효과도 함께 단다 */
export const make = (K: Models, name: string, ...args: unknown[]): T.Object3D => {
  const o: T.Object3D | undefined = K.build[name] ? K.build[name](...args) : K.plant[name]?.(...args).mesh()
  if (!o) throw new Error(`3D 모형이 없습니다: ${name}`)
  const fx = fxOf(K, name)
  if (fx) o.add(fx)
  return o
}

export interface Foot {
  size: readonly [w: number, d: number]
  /** 모형 원점에서 본 한가운데 */
  middle: readonly [x: number, z: number]
  height: number
}
/** 나무는 가지 끝이 아니라 줄기 둘레만 자리로 본다 */
const TREE_MAX = 0.9
const MIN = 0.3
const known = new WeakMap<Models, Map<string, Foot>>()

export function footOf(K: Models, ref: ModelRef): Foot {
  let map = known.get(K)
  if (!map) known.set(K, (map = new Map()))
  const key = ref.join()
  const old = map.get(key)
  if (old) return old
  const o = make(K, ...ref)
  const b = boundsOf(o)
  o.traverse((q) => (q as T.Mesh).isMesh && (q as T.Mesh).geometry.dispose())
  const isPlant = !K.build[ref[0]]
  const fit = (n: number) => Math.max(MIN, isPlant ? Math.min(TREE_MAX, n) : n)
  const foot: Foot = { size: [fit(b.max.x - b.min.x), fit(b.max.z - b.min.z)], middle: isPlant ? [0, 0] : [(b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2], height: b.max.y }
  map.set(key, foot)
  return foot
}
