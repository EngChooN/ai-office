// 바탕화면 비서 그림과 앱 아이콘을 3D 사무실 모델로 찍는다 (브라우저에서 도는 모듈 — 실행은 render.mjs)
import * as T from 'three'
import { makeModels } from '/src/renderer/map/office3d/models.js'

const K = makeModels({ today: '', inbox: '', memo: '', org: '', cost: '', settings: '', month: (m) => `${m}`, poster: ['', ''] })
/** 비서 후보 (예전 도트 비서와 같은 금발 단발·남색 정장이 0번) */
const MISS = { fine: 1, doll: 1, skin: '#ffd9c2', bot: 'pencil', shoes: 'dress', shoeC: '#1f2a44' }
export const LOOKS = [
  { ...MISS, style: 'missbob', hair: '#f2c65a', fit: 'suit', topC: '#1b3f8f', botC: '#1b3f8f', tie: '#4c93f5' },
  { ...MISS, style: 'missup', hair: '#f2c65a', fit: 'suit', topC: '#1b3f8f', botC: '#1b3f8f', tie: '#4c93f5' },
  { ...MISS, style: 'misslong', hair: '#8a5230', iris: '#8a5a34', fit: 'suit', topC: '#1f6fe5', botC: '#20386e', tie: '#9cc4ff' },
  { ...MISS, style: 'missup', tail: 1, hair: '#4a2c20', iris: '#7a4a2c', fit: 'suit', topC: '#1b3f8f', botC: '#1b3f8f', tie: '#4c93f5' },
  { ...MISS, style: 'missbob', hair: '#2b2430', iris: '#5a4a78', fit: 'cardigan', topC: '#6fa8f7', bot: 'pleats', botC: '#24407c', face: 'round', glasses: '#3a4766' },
  { ...MISS, style: 'misslong', hair: '#f2c65a', fit: 'cardigan', topC: '#1f6fe5', bot: 'pleats', botC: '#f1f4fa' },
]
const pose = (g, p) => { for (let i = 0; i < 60; i++) K.drive(g, 0.1, p, 20) }

function shoot(scene, cam, w, h, bg) {
  const r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
  const S = 2 // 두 배로 찍어 줄인다
  r.setSize(w * S, h * S, false)
  r.setClearColor(bg ?? '#ffffff', bg ? 1 : 0)
  r.shadowMap.enabled = true
  r.shadowMap.type = T.PCFSoftShadowMap
  r.render(scene, cam)
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), x = c.getContext('2d')
  x.imageSmoothingQuality = 'high'
  x.drawImage(r.domElement, 0, 0, w, h)
  r.dispose()
  r.forceContextLoss()
  return c
}
function lights(scene, { sun = 1.7, sky = 2, at = [2.2, 4.5, 4], size = 1.4, ground = '#d3dcec' } = {}) {
  scene.add(new T.HemisphereLight('#ffffff', ground, sky))
  const s = new T.DirectionalLight('#fff6ea', sun)
  s.position.set(...at)
  s.castShadow = true
  s.shadow.mapSize.set(2048, 2048)
  Object.assign(s.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 0.1, far: 20 })
  s.shadow.radius = 5
  s.shadow.normalBias = 0.012
  scene.add(s)
}

const CLASP = { aLx: -0.5, aLz: 0.16, eLx: -0.72, eLz: 0.72, aRx: -0.5, aRz: -0.16, eRx: -0.72, eRz: -0.72 }
/** 표정마다 얼굴과 자세 (감은 눈은 같은 자세에서 눈만) */
export const PET = {
  'body-idle': ['smile', CLASP],
  'body-blink': ['calm', CLASP],
  'face-surprised': ['open', { aLx: -0.7, aLz: -0.25, eLx: -1.75, eLz: 0.2, aRx: -0.7, aRz: 0.25, eRx: -1.75, eRz: -0.2, hx: -0.06 }],
  'face-thinking': ['focus', { ...CLASP, aRx: -0.72, aRz: 0.02, eRx: -1.95, eRz: -0.42, hz: 0.1, hx: -0.05 }],
  'face-thinking-blink': ['calm', { ...CLASP, aRx: -0.72, aRz: 0.02, eRx: -1.95, eRz: -0.42, hz: 0.1, hx: -0.05 }],
  'face-happy': ['joy', { aLx: -0.75, aLz: 0.12, eLx: -1.6, eLz: 0.5, aRx: -0.75, aRz: -0.12, eRx: -1.6, eRz: -0.5, hz: -0.07 }],
  'face-worried': ['sad', { ...CLASP, hx: 0.12 }],
  'face-worried-blink': ['calm', { ...CLASP, hx: 0.12 }],
  'face-sleepy': ['calm', { ...CLASP, hx: 0.2, hz: 0.1 }],
  'face-sleepy-blink': ['calm', { ...CLASP, hx: 0.25, hz: 0.12 }],
  'face-focused': ['focus', { ...CLASP, hx: 0.08 }],
  'face-focused-blink': ['calm', { ...CLASP, hx: 0.08 }],
}
// 평소 숨쉬기 idle-1~7 (0은 body-idle): 가슴이 천천히 올라갔다 내려오고 3·4에서 눈을 감는다
const RISE = [0, 0.5, 0.85, 1, 1, 0.85, 0.5, 0.2]
for (let i = 1; i < 8; i++) PET[`idle-${i}`] = [i === 3 || i === 4 ? 'calm' : 'smile', CLASP, RISE[i]]

export function pet(name, w = 200, h = 510, look = LOOKS[0]) {
  const [mood, p, rise = 0] = PET[name], scene = new T.Scene(), g = K.person({ ...look, mood })
  if (look.doll) {
    // 머리는 크게, 어깨와 몸통은 가늘게
    const { torso, head } = g.userData.part, slim = 0.84
    torso.scale.set(slim, 1, 0.92)
    head.scale.set(0.93 / slim, 0.97, 0.93 / 0.92)
    head.position.y -= 0.004
    // 머릿결과 옷감에 은은한 윤기
    g.traverse((o) => o.isMesh && (o.material = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.52, metalness: 0 })))
  }
  pose(g, p)
  g.traverse((o) => (o.castShadow = o.receiveShadow = true))
  g.scale.set(1 - rise * 0.004, 1 + rise * 0.011, 1)
  g.rotation.y = 0.42
  if (look.tail) g.position.x = 0.03
  scene.add(g)
  lights(scene, look.doll ? { sky: 2.35, sun: 2.1, ground: '#dfe6f5', at: [1.6, 3.4, 4.6] } : {})
  const H = look.doll ? 1.27 : 1.2, W = (H * w) / h, cam = new T.OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, 0.1, 20)
  const mid = look.doll ? 0.612 : 0.578
  cam.position.set(0, mid + 0.9, 5)
  cam.lookAt(0, mid, 0)
  return shoot(scene, cam, w, h)
}

/** 앱 아이콘 자세(대표가 고름 12-30): 왼손은 노트북, 오른손은 흔들기 */
const WAVE = { aLx: -0.8, aLz: -0.75, eLx: -0.8, eLz: 0.95, aRx: 0, aRz: 2.05, eRx: -0.1, eRz: 0.75, hz: -0.06 }
/** 앱 아이콘: 파란 벽 사무실 책상에서 일하는 직원과 완료 말풍선. part = all | room(배경만) | art(직원·책상·말풍선만) | mono(단색 윤곽) */
export function icon(part = 'all', px = 1024) {
  const scene = new T.Scene(), room = new T.Group(), art = new T.Group()
  const solid = (geo, color, x, y, z, o = {}) => { const m = new T.Mesh(geo, new (o.lit ? T.MeshBasicMaterial : T.MeshLambertMaterial)({ color })); m.position.set(x, y, z); if (o.r) m.rotation.set(...o.r); if (o.s) m.scale.set(...o.s); m.castShadow = !o.lit; m.receiveShadow = !o.lit; return m }
  // 방: 하늘빛 벽, 큰 창
  room.add(solid(new T.PlaneGeometry(14, 10), '#5f9cf8', 0, 2, -1.5), solid(new T.PlaneGeometry(14, 10), '#eef3fb', 0, 0, 0, { r: [-Math.PI / 2, 0, 0] }))
  const win = new T.Group(); win.position.set(-0.78, 1.5, -1.46)
  win.add(solid(K.geo.box(1.5, 1.35, 0.08, 0.05), '#ffffff', 0, 0, 0), solid(new T.PlaneGeometry(1.32, 1.17), '#cfe6ff', 0, 0, 0.045, { lit: 1 }), solid(new T.PlaneGeometry(1.32, 0.42), '#e4f1ff', 0, -0.375, 0.046, { lit: 1 }))
  for (const [x, h, c] of [[-0.5, 0.42, '#a9cffb'], [-0.24, 0.62, '#94c1f8'], [0.06, 0.36, '#b4d6fc'], [0.34, 0.54, '#9ec8fa']]) win.add(solid(new T.PlaneGeometry(0.24, h), c, x, -0.585 + h / 2, 0.048, { lit: 1 }))
  win.add(solid(K.geo.box(0.045, 1.2, 0.05, 0.01), '#ffffff', 0, 0, 0.05), solid(K.geo.box(1.36, 0.045, 0.05, 0.01), '#ffffff', 0, 0.12, 0.05)); room.add(win)
  // 직원: 파란 후드티, 책상 앞에 앉아 노트북을 본다
  const p = K.person({ fine: 1, style: 'texture', hair: '#331a10', skin: '#f6cba8', fit: 'hoodie', topC: '#1f6fe5', bot: 'jeans', shoes: 'sneaker', mood: 'grin' })
  K.sit(p); pose(p, { ...K.SEAT, ...WAVE }); p.position.set(0, 0.17, 0); art.add(p)
  const chair = K.build.chair ? K.exact(() => solid(K.geo.box(0.56, 0.6, 0.12, 0.09), '#f7f9fd', 0, 0.62, -0.26))() : null; if (chair) art.add(chair)
  const D = 0.56
  art.add(solid(K.geo.box(4, 0.06, 0.62, 0.03), '#ffffff', 0, D, 0.52), solid(K.geo.box(3.9, 0.6, 0.04, 0.02), '#a8c8fa', 0, D - 0.33, 0.78))
  const lap = new T.Group(); lap.position.set(0, D + 0.03, 0.5); lap.scale.setScalar(0.92);
  lap.add(solid(K.geo.box(0.44, 0.02, 0.28, 0.01), '#dfe6f1', 0, 0.012, 0), solid(K.geo.box(0.36, 0.008, 0.13, 0.004), '#9fb0c8', 0, 0.024, 0.03), solid(K.geo.box(0.46, 0.3, 0.02, 0.012), '#f8fafd', 0, 0.15, 0.17, { r: [0.22, 0, 0] }), solid(new T.CircleGeometry(0.032, 32), '#3f86f0', 0, 0.155, 0.183, { r: [0.22, 0, 0], lit: 1 })); art.add(lap)
  const cup = new T.Group(); cup.position.set(0.37, D + 0.03, 0.56); cup.add(solid(K.geo.cyl(0.055, 0.045, 0.11, 28), '#ffb648', 0, 0.055, 0), solid(K.geo.tor(0.034, 0.01), '#ffb648', 0.062, 0.058, 0)); art.add(cup)
  // 완료 말풍선
  const sh = new T.Shape(), a = 0.27, r = 0.12
  sh.moveTo(-a + r, -a); sh.lineTo(-0.16, -a); sh.lineTo(-0.2, -a - 0.12); sh.lineTo(0, -a); sh.lineTo(a - r, -a); sh.quadraticCurveTo(a, -a, a, -a + r); sh.lineTo(a, a - r); sh.quadraticCurveTo(a, a, a - r, a); sh.lineTo(-a + r, a); sh.quadraticCurveTo(-a, a, -a, a - r); sh.lineTo(-a, -a + r); sh.quadraticCurveTo(-a, -a, -a + r, -a)
  const say = new T.Group(); say.scale.setScalar(0.58); say.position.set(0.31, 1.345, 0.3); say.rotation.set(0, -0.2, 0.05)
  say.add(solid(new T.ExtrudeGeometry(sh, { depth: 0.07, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 6, curveSegments: 20 }), '#ffffff', 0, 0, 0), solid(new T.ShapeGeometry(sh, 20), '#ffffff', 0, 0, 0.1015, { lit: 1 }))
  const c = new T.CatmullRomCurve3([[-0.14, 0.0, 0], [-0.045, -0.1, 0], [0.15, 0.12, 0]].map((v) => new T.Vector3(...v)), false, 'catmullrom', 0.02)
  say.add(solid(new T.TubeGeometry(c, 60, 0.036, 16), '#22b469', 0, 0, 0.125), solid(K.geo.sph(16, 12), '#22b469', -0.14, 0, 0.125, { s: [0.036, 0.036, 0.036] }), solid(K.geo.sph(16, 12), '#22b469', 0.15, 0.12, 0.125, { s: [0.036, 0.036, 0.036] })); art.add(say)
  art.traverse((o) => { if (o.isMesh && !o.material.isMeshBasicMaterial) o.castShadow = o.receiveShadow = true })
  say.traverse((o) => (o.castShadow = false))
  if (part === 'mono') {
    // 안드로이드 단색 아이콘: 직원·노트북·말풍선만 흰색, 체크는 검정(빈칸이 된다). 얼굴은 뺀다
    const flat = (o, color) => o.traverse((m) => m.isMesh && (m.material = new T.MeshBasicMaterial({ color })))
    for (const o of [...art.children]) if (![p, lap, say].includes(o)) flat(o, '#000000')
    flat(p, '#ffffff'); flat(lap, '#ffffff'); flat(say, '#ffffff'); say.children.slice(2).forEach((o) => flat(o, '#000000'))
    lap.children.at(-1).material.color.set('#000000')
    lap.position.x -= 0.03
  }
  if (part === 'all' || part === 'room') scene.add(room)
  if (part !== 'room') scene.add(art)
  lights(scene, { sun: 1.9, sky: 1.9, at: [2.4, 4.2, 4.4], size: 2.4, ground: '#c9d8f2' })
  const cam = new T.PerspectiveCamera(17.5, 1, 0.1, 50)
  cam.position.set(0.75, 1.75, 4.6); cam.lookAt(-0.01, 0.98, 0.1)
  return shoot(scene, cam, px, px)
}
