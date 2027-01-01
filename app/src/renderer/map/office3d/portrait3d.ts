// 직원 프로필·상점 물건 그림: 3D 사무실의 모형을 작은 그림으로 찍어 쓴다. 같은 것은 한 번만 찍는다
import * as T from 'three'
import { personLook } from './look3d'
import { modelRefOf } from './catalog3d'
import { gearChair, gearDesk } from './gear3d'
import { placeRef } from './furniture'
import { makeModels, type Models } from './models.js'
import type { SiteColor, SiteKind } from '@shared/office3dSites'
import { buildSite } from './sites3d'
import { shopModels } from './shopModels'
import { makeCanvas, makeTiles, wallPattern } from './surfaces'

/** 얼굴은 정사각, 전신은 세로로 긴 그림. mid·tall = 담을 높이의 가운데와 길이(모형 단위) */
const SHOT = {
  bust: { w: 192, h: 192, mid: 0.885, tall: 0.62 },
  full: { w: 240, h: 336, mid: 0.6, tall: 1.32 },
} as const
/** 비스듬히 선 각도 */
const TURN = -0.32

let studio: { K: Models; renderer: T.WebGLRenderer; scene: T.Scene; camera: T.OrthographicCamera } | null = null
function openStudio() {
  if (studio) return studio
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
  renderer.setClearColor('#ffffff', 0)
  const scene = new T.Scene()
  scene.add(new T.HemisphereLight('#ffffff', '#d9e1f0', 2.3))
  const sun = new T.DirectionalLight('#fff6ea', 1.5)
  sun.position.set(1.8, 3.6, 4.2)
  scene.add(sun)
  const camera = new T.OrthographicCamera()
  camera.near = 0.1
  camera.far = 20
  const K = makeModels({ today: '', inbox: '', memo: '', org: '', cost: '', settings: '', month: String, poster: ['', ''] })
  K.build = { ...shopModels(K), ...K.build }
  return (studio = { K, renderer, scene, camera })
}

const shots = new Map<string, string | null>()
/** 모형 하나를 세워 찍고 버린다 */
function shoot(o: T.Object3D, w: number, h: number, aim: (camera: T.OrthographicCamera) => void): string {
  const { renderer, scene, camera } = openStudio()
  scene.add(o)
  aim(camera)
  camera.updateProjectionMatrix()
  renderer.setSize(w, h, false)
  renderer.render(scene, camera)
  scene.remove(o)
  o.traverse((x) => x instanceof T.Mesh && x.geometry.dispose())
  return renderer.domElement.toDataURL('image/webp', 0.92)
}

export function portrait3d(avatar: number, isBust: boolean): string {
  const key = `${avatar}:${isBust}`
  const known = shots.get(key)
  if (known) return known
  const { w, h, mid, tall } = SHOT[isBust ? 'bust' : 'full']
  const person = openStudio().K.person({ ...personLook(avatar), fine: 1 })
  person.rotation.y = TURN
  const url = shoot(person, w, h, (camera) => {
    Object.assign(camera, { left: (-tall * w) / h / 2, right: (tall * w) / h / 2, top: tall / 2, bottom: -tall / 2 })
    camera.position.set(0, mid + 0.35, 5)
    camera.lookAt(0, mid, 0)
  })
  shots.set(key, url)
  return url
}

const THING_PX = 288
/** 벽지·바닥 견본에 무늬를 이만큼 보여 준다 (점) */
const SWATCH_PX = 224
const swatch = (tile: HTMLCanvasElement) =>
  makeCanvas(SWATCH_PX, SWATCH_PX, (g) => {
    g.fillStyle = g.createPattern(tile, 'repeat')!
    g.fillRect(0, 0, SWATCH_PX, SWATCH_PX)
  }).toDataURL('image/webp', 0.92)

let tiles: Record<string, HTMLCanvasElement> | null = null
function drawThing(itemId: string): string | null {
  if (itemId.startsWith('wall-')) return swatch(wallPattern(itemId))
  if (itemId.startsWith('floor-')) {
    tiles ??= makeTiles()
    const tile = tiles[itemId]
    if (tile) return swatch(tile)
  }
  const { K } = openStudio()
  const ref = modelRefOf(itemId)
  const o = gearDesk(K, itemId) ?? gearChair(K, itemId) ?? (ref ? placeRef(K, ref, { x: 0, z: 0, rot: 0 }) : null)
  if (!o) return null
  // 책상은 화면이 보이게 직원이 앉는 쪽에서 찍는다
  if (itemId.startsWith('desk-')) o.rotation.y = Math.PI
  const box = new T.Box3().setFromObject(o)
  const c = box.getCenter(new T.Vector3())
  const half = box.getSize(new T.Vector3()).length() / 2
  return shoot(o, THING_PX, THING_PX, (camera) => {
    Object.assign(camera, { left: -half, right: half, top: half, bottom: -half, far: 60 })
    camera.position.set(c.x + 12, c.y + 11, c.z + 16)
    camera.lookAt(c)
  })
}
/** 상점 물건 그림. 3D 모형이 없는 물건이면 null */
export function thing3d(itemId: string): string | null {
  let url = shots.get(itemId)
  if (url === undefined) shots.set(itemId, (url = drawThing(itemId)))
  return url
}

const SITE_PX = 320
/** 프로젝트 건물 한 채 */
export function site3d(kind: SiteKind, color: SiteColor, stage: number): string {
  const key = `site:${kind}:${color}:${stage}`
  const known = shots.get(key)
  if (known) return known
  const o = buildSite(openStudio().K, { id: 'shot', kind, color, deco: null, sign: null, stage, isRedo: false, topColor: null })
  const box = new T.Box3().setFromObject(o)
  const c = box.getCenter(new T.Vector3())
  const half = Math.max(2.6, box.getSize(new T.Vector3()).length() / 2.75)
  const url = shoot(o, SITE_PX, SITE_PX, (camera) => {
    Object.assign(camera, { left: -half, right: half, top: half, bottom: -half, far: 60 })
    camera.position.set(c.x + 14, c.y + 11, c.z + 18)
    camera.lookAt(c)
  })
  shots.set(key, url)
  return url
}
