// 빠르게 그리기 — 장면의 물건을 재질별 한 덩어리로 합쳐 그리는 횟수를 줄인다.
// · 멈춘 물건: 묶음(안·밖·동네)마다 합친다. 원본은 1번 층으로 옮겨 그리지 않고 두고, 위치·보임·모양이 바뀐 묶음만 원본으로 돌아갔다가 잠잠해지면 다시 합친다
// · 움직이는 사람·차: 부품 하나를 뼈 하나로 삼아 모두 한 덩어리로 그린다
// 그래서 가구·움직임 코드는 이 일을 몰라도 된다. 장면의 matrixWorldAutoUpdate는 꺼 두고 여기서 한 번만 계산한다
import * as T from 'three'

const DRAWN = 0
const HIDDEN = 1
/** 바뀐 묶음을 다시 합치기까지 기다리는 초 */
const SETTLE = 0.3

interface Source {
  o: T.Mesh
  isShown: boolean
  geometry: T.BufferGeometry
  material: T.Material
  at: T.Matrix4
}
interface Pack {
  of: () => T.Object3D[]
  src: Source[]
  out: T.Mesh[]
  wait: number
}

/** 함께 움직이는 무리 하나. 무리마다 따로 모아, 손에 든 것이 바뀌어도 의자까지 다시 모으지 않는다 */
interface Crew {
  of: () => T.Object3D[]
  /** 이 무리에서 빼는 것 (다른 무리가 그린다) — 손에 든 물건 */
  without: () => T.Object3D[]
  src: { o: T.Mesh; geometry: T.BufferGeometry; material: T.Mesh['material'] }[]
  out: T.SkinnedMesh[]
}

const isMergeable = (o: T.Object3D): o is T.Mesh => {
  const m = o as T.Mesh
  return m.isMesh && !(o as T.InstancedMesh).isInstancedMesh && !o.userData.live && !!m.geometry.index && !Array.isArray(m.material) && !(m.material as T.MeshLambertMaterial).map
}
const drawKey = (o: T.Mesh) => [(o.material as T.Material).uuid, o.castShadow, o.receiveShadow, o.renderOrder].join()

function groupByKey(list: T.Mesh[]): T.Mesh[][] {
  const by = new Map<string, T.Mesh[]>()
  for (const o of list) {
    const key = drawKey(o)
    const same = by.get(key)
    if (same) same.push(o)
    else by.set(key, [o])
  }
  return [...by.values()]
}

const sizeOf = (list: T.Mesh[]) => list.reduce((a, o) => ({ v: a.v + o.geometry.attributes.position.count, i: a.i + o.geometry.index!.count }), { v: 0, i: 0 })

function copyLook(to: T.Mesh, from: T.Mesh) {
  to.castShadow = from.castShadow
  to.receiveShadow = from.receiveShadow
  to.renderOrder = from.renderOrder
  to.userData.live = 1
}

/** 자리를 굳혀 하나로 합친다 */
function mergeStill(list: T.Mesh[]): T.Mesh {
  const size = sizeOf(list)
  const position = new Float32Array(size.v * 3)
  const normal = new Int8Array(size.v * 4)
  const color = new Uint16Array(size.v * 4).fill(65535)
  const index = new Uint32Array(size.i)
  const v = new T.Vector3()
  const nm = new T.Matrix3()
  let a = 0
  let b = 0
  for (const o of list) {
    const { position: p, normal: n, color: c } = o.geometry.attributes
    const x = o.geometry.index!.array
    const e = o.matrixWorld
    nm.getNormalMatrix(e)
    const isFlipped = e.determinant() < 0
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(e).toArray(position, (a + i) * 3)
      v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize().multiplyScalar(127)
      normal.set([v.x, v.y, v.z], (a + i) * 4)
    }
    if (c) color.set(c.array, a * 4)
    for (let i = 0; i < x.length; i += 3) {
      index[b + i] = a + x[i]
      index[b + i + 1] = a + x[i + (isFlipped ? 2 : 1)]
      index[b + i + 2] = a + x[i + (isFlipped ? 1 : 2)]
    }
    a += p.count
    b += x.length
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(position, 3))
  g.setAttribute('normal', new T.BufferAttribute(normal, 4, true))
  g.setAttribute('color', new T.BufferAttribute(color, 4, true))
  g.setIndex(new T.BufferAttribute(index, 1))
  const m = new T.Mesh(g, list[0].material)
  copyLook(m, list[0])
  m.matrixAutoUpdate = false
  return m
}

export class Batcher {
  private readonly packs: Pack[]
  private readonly crews: Crew[]
  /** 숨은 부품은 크기 0으로 */
  private readonly gone = new T.Matrix4().makeScale(0, 0, 0)

  constructor(
    private readonly scene: T.Scene,
    groups: (() => T.Object3D[])[],
    movers: { of: () => T.Object3D[]; without?: () => T.Object3D[] }[],
  ) {
    scene.matrixWorldAutoUpdate = false
    this.crews = movers.map(({ of, without = () => [] }) => ({ of, without, src: [], out: [] }))
    this.packs = groups.map((of) => ({ of, src: [], out: [], wait: 0 }))
  }

  /** 그리기 직전에 매번 부른다 */
  update(dt: number) {
    this.scene.updateMatrixWorld()
    for (const k of this.packs) {
      if (k.src.length) {
        if (!this.isStale(k)) continue
        this.unpack(k)
        k.wait = SETTLE
      } else if ((k.wait -= dt) <= 0) {
        this.pack(k)
        // 합칠 것이 없으면 1초 뒤에 다시 본다
        if (!k.src.length) k.wait = 1
      }
    }
    for (const c of this.crews) {
      const parts = this.partsOf(c)
      if (parts.length !== c.src.length || parts.some((o, i) => c.src[i].o !== o || c.src[i].geometry !== o.geometry || c.src[i].material !== o.material)) this.gather(c, parts)
    }
  }

  /** 방을 새로 지은 직후 부른다: 원본을 한 번도 그리지 않고 다음 장에서 바로 합친다 */
  reset() {
    for (const k of this.packs) {
      this.unpack(k)
      k.wait = 0
    }
  }

  /** 합친 덩어리를 모두 버리고 원본으로 돌아간다 */
  dispose() {
    for (const k of this.packs) this.unpack(k)
    for (const c of this.crews) this.dropCrew(c)
  }

  private isShown(o: T.Object3D): boolean {
    for (let p: T.Object3D | null = o; p !== this.scene; p = p.parent) if (!p || !p.visible) return false
    return true
  }

  private isStale(k: Pack) {
    return k.src.some((e) => {
      const a = e.o.matrixWorld.elements
      const b = e.at.elements
      return e.o.geometry !== e.geometry || e.o.material !== e.material || a[12] !== b[12] || a[13] !== b[13] || a[14] !== b[14] || a[0] !== b[0] || a[2] !== b[2] || a[5] !== b[5] || this.isShown(e.o) !== e.isShown
    })
  }

  private unpack(k: Pack) {
    for (const e of k.src) e.o.layers.set(DRAWN)
    for (const m of k.out) {
      this.scene.remove(m)
      m.geometry.dispose()
    }
    k.src = []
    k.out = []
  }

  private pack(k: Pack) {
    this.unpack(k)
    const moving = new Set(this.crews.flatMap((c) => c.of()))
    const shown: T.Mesh[] = []
    const walk = (o: T.Object3D) => {
      if (moving.has(o)) return
      if (isMergeable(o)) {
        const isShown = this.isShown(o)
        k.src.push({ o, isShown, geometry: o.geometry, material: o.material as T.Material, at: o.matrixWorld.clone() })
        if (isShown) shown.push(o)
      }
      o.children.forEach(walk)
    }
    k.of().forEach(walk)
    for (const list of groupByKey(shown)) {
      const m = mergeStill(list)
      k.out.push(m)
      this.scene.add(m)
    }
    for (const e of k.src) {
      e.o.layers.set(HIDDEN)
      // 합치기 전에 그린 적이 있으면 그래픽 장치에 올라간 원본을 내린다 (다시 필요하면 저절로 올라간다)
      e.geometry.dispose()
    }
  }

  private partsOf(c: Crew) {
    const list: T.Mesh[] = []
    const out = new Set(c.without())
    const walk = (o: T.Object3D) => {
      if (out.has(o)) return
      if (isMergeable(o)) list.push(o)
      for (const q of o.children) walk(q)
    }
    c.of().forEach(walk)
    // 의자의 움직이는 부품은 의자로도, 부품으로도 들어온다
    return [...new Set(list)]
  }

  private dropCrew(c: Crew) {
    for (const e of c.src) e.o.layers.set(DRAWN)
    for (const m of c.out) {
      this.scene.remove(m)
      m.skeleton.dispose()
      m.geometry.dispose()
    }
    c.src = []
    c.out = []
  }

  private gather(crew: Crew, parts: T.Mesh[]) {
    this.dropCrew(crew)
    crew.src = parts.map((o) => ({ o, geometry: o.geometry, material: o.material }))
    for (const list of groupByKey(parts)) {
      const size = sizeOf(list)
      const position = new Float32Array(size.v * 3)
      const normal = new Int8Array(size.v * 4)
      const color = new Uint16Array(size.v * 4).fill(65535)
      const bone = new Uint16Array(size.v * 4)
      const weight = new Uint8Array(size.v * 4)
      const index = new Uint32Array(size.i)
      let a = 0
      let b = 0
      list.forEach((o, j) => {
        const { position: p, normal: n, color: c } = o.geometry.attributes
        const x = o.geometry.index!.array
        position.set(p.array, a * 3)
        for (let i = 0; i < p.count; i++) {
          // 법선은 모형에 따라 3칸(소수)이거나 4칸(정수)이다
          if (n.itemSize === 4) normal.set((n.array as Int8Array).subarray(i * 4, i * 4 + 3), (a + i) * 4)
          else normal.set([n.getX(i) * 127, n.getY(i) * 127, n.getZ(i) * 127], (a + i) * 4)
          bone[(a + i) * 4] = j
          weight[(a + i) * 4] = 255
        }
        if (c) color.set(c.array, a * 4)
        for (let i = 0; i < x.length; i++) index[b + i] = a + x[i]
        a += p.count
        b += x.length
      })
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.BufferAttribute(position, 3))
      g.setAttribute('normal', new T.BufferAttribute(normal, 4, true))
      g.setAttribute('color', new T.BufferAttribute(color, 4, true))
      g.setAttribute('skinIndex', new T.BufferAttribute(bone, 4))
      g.setAttribute('skinWeight', new T.BufferAttribute(weight, 4, true))
      g.setIndex(new T.BufferAttribute(index, 1))
      const m = new T.SkinnedMesh(g, list[0].material)
      const self = this
      // 뼈 대신 부품의 자리를 그대로 읽는다 — Skeleton은 matrixWorld만 본다
      const bones = list.map((o) => ({ get matrixWorld() { return self.isShown(o) ? o.matrixWorld : self.gone } })) as unknown as T.Bone[]
      m.bindMode = T.DetachedBindMode
      m.bind(new T.Skeleton(bones, list.map(() => new T.Matrix4())), new T.Matrix4())
      m.frustumCulled = false
      // 비워 두면 three가 점마다 뼈를 곱해 크기를 잰다 (느린 폰에서 0.3초 멈춤). 늘 그리므로 쓸 일이 없다
      m.boundingSphere = new T.Sphere()
      copyLook(m, list[0])
      crew.out.push(m)
      this.scene.add(m)
    }
    for (const o of parts) o.layers.set(HIDDEN)
  }
}

/** 치운 물건의 도형과, 그 물건만 쓰던 그림(isOwn)을 그래픽 장치에서 내린다 */
export function freeObject(root: T.Object3D) {
  root.traverse((o) => {
    if ((o as T.InstancedMesh).isInstancedMesh) (o as T.InstancedMesh).dispose()
    const m = o as T.Mesh<T.BufferGeometry, T.MeshLambertMaterial>
    if (!m.isMesh) return
    m.geometry.dispose()
    if (!Array.isArray(m.material) && m.material.userData.isOwn) {
      m.material.map?.dispose()
      m.material.dispose()
    }
  })
}
