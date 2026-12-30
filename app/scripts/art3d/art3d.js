// 바탕화면 비서 그림과 앱 아이콘을 3D 사무실 모델로 찍는다 (브라우저에서 도는 모듈 — 실행은 render.mjs)
import * as T from 'three'
import { makeModels } from '/src/renderer/map/office3d/models.js'
import { SECRETARY_LOOK, slimDown } from '/src/renderer/map/office3d/secretary3d.ts'
import { ACTS, CLASP, GAZE } from './acts.js'

const K = makeModels({ today: '', inbox: '', memo: '', org: '', cost: '', settings: '', month: (m) => `${m}`, poster: ['', ''] })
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

export function pet(name, w = 200, h = 510, look = SECRETARY_LOOK) {
  const [mood, p, rise = 0] = PET[name], scene = new T.Scene(), g = K.person({ ...look, mood })
  if (look.doll) {
    slimDown(g)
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

/** 동작 그림 한 칸: 평소 그림의 0.65배(가장 크게 키운 비서를 두 배 화면에서 볼 때와 같은 크기). 팔을 벌리고 들 자리만큼 옆과 위가 넓다 */
export const CELL = { w: 224, h: 384, scale: 0.65, cols: 8 }
const FPS = 15, MOODS = ['smile', 'calm', 'focus', 'joy', 'open', 'sad']
/** 손에 든 것 (관절에 붙인다) */
function props(g) {
  const { foreL, foreR } = g.userData.part, mk = (at, fill, x, y, z, r) => { const m = K.exact(() => { const b = new K.Bits(); fill(b); return b.mesh() })(); m.position.set(x, y, z); m.rotation.set(...r, 'ZXY'); m.visible = false; at.add(m); return m }
  const { box, cyl, tor } = K.geo, line = (b, y, w) => b.add(box(w, 0.003, 0.012, 0.001), '#9fb0c6', -0.01, 0.0145, y)
  const pen = mk(foreR, (b) => b.add(cyl(0.007, 0.007, 0.12, 10), '#2f6fe0').add(cyl(0.007, 0.001, 0.02, 10), '#26324a', 0, -0.07, 0, { rx: Math.PI }), 0.01, -0.2, 0.05, [0.5, 0, 0.35])
  // 종이는 보는 사람 쪽(뒷면)에도 글줄을 그린다 — 작은 그림에서 서류로 읽히게
  const both = (b, y, w) => { line(b, y, w); b.add(box(w, 0.003, 0.014, 0.001), '#8fa3c2', 0, -0.0075, y) }
  const up = [0.55, 0, -0.42], flat = [1.5, 0, -0.6]
  return {
    mug: [mk(foreR, (b) => b.add(cyl(0.046, 0.039, 0.09, 24), '#ffffff').add(cyl(0.039, 0.039, 0.006, 24), '#7a5239', 0, 0.043, 0).add(tor(0.024, 0.007), '#ffffff', 0.05, 0, 0).add(box(0.05, 0.03, 0.004, 0.002), '#4c93f5', 0, 0, 0.044), -0.005, -0.215, 0.045, [1.5, 0, 0])],
    sheets: [mk(foreL, (b) => { b.add(box(0.2, 0.012, 0.25, 0.005), '#ffffff'); for (const y of [-0.06, -0.02, 0.02]) both(b, y, 0.13); both(b, 0.075, 0.07); b.add(box(0.06, 0.022, 0.022, 0.005), '#4c93f5', 0, 0, 0.122) }, 0.075, -0.2, 0.1, up)],
    pad: [mk(foreL, (b) => { b.add(box(0.15, 0.018, 0.19, 0.006), '#ffcf5c').add(box(0.135, 0.012, 0.17, 0.003), '#fffdf5', 0, 0.008, 0).add(box(0.152, 0.024, 0.026, 0.004), '#3a4a66', 0, 0, 0.09).add(box(0.07, 0.004, 0.03, 0.002), '#ffffff', 0, -0.009, 0.02); line(b, -0.04, 0.09); line(b, 0, 0.1) }, 0.07, -0.2, 0.08, up), pen],
    laptop: [mk(foreL, (b) => b.add(box(0.27, 0.014, 0.18, 0.006), '#cfd8e6').add(box(0.22, 0.006, 0.09, 0.002), '#7d8fab', 0, 0.008, -0.01).add(box(0.27, 0.17, 0.012, 0.006), '#eef2f8', 0, 0.085, 0.115, { rx: 0.3 }).add(cyl(0.02, 0.02, 0.004, 20), '#4c93f5', 0, 0.088, 0.123, { rx: Math.PI / 2 + 0.3 }), 0.1, -0.22, 0.045, flat)],
    watch: [mk(foreL, (b) => b.add(tor(0.043, 0.011), '#5aa2ff', 0, 0, 0, { rx: Math.PI / 2, s: [1, 1, 1.6] }).add(cyl(0.034, 0.034, 0.012, 22), '#e2b04a', 0, 0, 0.044, { rx: Math.PI / 2 }).add(cyl(0.027, 0.027, 0.006, 22), '#ffffff', 0, 0, 0.051, { rx: Math.PI / 2 }).add(box(0.005, 0.02, 0.004, 0.001), '#26324a', 0, 0.007, 0.055).add(box(0.014, 0.005, 0.004, 0.001), '#26324a', 0.005, 0, 0.055), 0, -0.1, 0, [0, -1.35, 0])],
  }
}
let stage = null
/** 표정마다 한 명씩 세워 두고 같은 자세로 움직이다가, 그때 표정인 한 명만 보인다 */
function actStage() {
  if (stage) return stage
  const scene = new T.Scene(), who = {}
  for (const mood of MOODS) {
    const g = K.person({ ...SECRETARY_LOOK, mood }), held = props(g)
    slimDown(g)
    g.traverse((o) => { if (o.isMesh) { o.material = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.52, metalness: 0 }); o.castShadow = o.receiveShadow = true } })
    g.rotation.y = 0.42; g.position.x = 0.03
    scene.add(g); who[mood] = { g, held }
  }
  lights(scene, { sky: 2.35, sun: 2.1, ground: '#dfe6f5', at: [1.6, 3.4, 4.6] })
  const per = (510 / 1.27) * CELL.scale, W = CELL.w / per, H = CELL.h / per, cam = new T.OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, 0.1, 20), mid = 0.612 - 1.27 / 2 + H / 2
  cam.position.set(0, mid + 0.9, 5); cam.lookAt(0, mid, 0)
  const r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
  r.setSize(CELL.w * 2, CELL.h * 2, false); r.setClearColor('#ffffff', 0); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap
  const move = (p, dt, rate) => { for (const m of MOODS) K.drive(who[m].g, dt, p, rate) }
  const show = (mood, prop) => { for (const m of MOODS) { who[m].g.visible = m === mood; for (const [k, list] of Object.entries(who[m].held)) for (const o of list) o.visible = k === prop } }
  const snap = () => { r.render(scene, cam); const c = Object.assign(document.createElement('canvas'), { width: CELL.w, height: CELL.h }), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(r.domElement, 0, 0, CELL.w, CELL.h); return c }
  return (stage = { who, move, show, snap })
}
const sheetOf = (cells, cols) => { const c = Object.assign(document.createElement('canvas'), { width: cols * CELL.w, height: Math.ceil(cells.length / cols) * CELL.h }), x = c.getContext('2d'); cells.forEach((q, i) => x.drawImage(q, (i % cols) * CELL.w, Math.floor(i / cols) * CELL.h)); return c }
/** 동작 하나: 그림 한 장(여러 칸)과 칸마다 보일 시간(ms). 움직임이 없는 동안은 한 칸을 오래 보여 장수를 줄인다 */
export function act(name) {
  const def = ACTS[name], { rows, from, to, start } = Array.isArray(def) ? { rows: def } : def, S = actStage(), dt = 1 / FPS
  for (let i = 0; i < 40; i++) S.move({ ...CLASP, ...start }, 0.1, 20)
  const cells = [], ms = []; let last = null, loop = null, spare = 0
  const play = (row, isDry) => {
    const [sec, p, mood, prop] = row
    spare += sec
    while (spare >= dt / 2) {
      spare -= dt; S.move({ ...CLASP, ...p }, dt, 11)
      if (isDry) continue
      const cur = { ...S.who.smile.g.userData.cur }, gap = last && last.mood === mood && last.prop === prop ? Math.max(...Object.keys(cur).map((k) => Math.abs(cur[k] - last.cur[k]))) : 1
      if (gap < 0.012) { ms[ms.length - 1] += 1000 * dt; continue }
      S.show(mood, prop); cells.push(S.snap()); ms.push(1000 * dt); last = { cur, mood, prop }
    }
  }
  if (from === undefined) rows.forEach((r) => play(r))
  else {
    rows.slice(0, from).forEach((r) => play(r))
    // 되풀이 부분은 한 바퀴 미리 돌려, 끝에서 처음으로 넘어갈 때 튀지 않게 한다
    rows.slice(from, to).forEach((r) => play(r, true)); spare = 0; last = null
    loop = [cells.length]; rows.slice(from, to).forEach((r) => play(r)); loop.push(cells.length); last = null
    rows.slice(to).forEach((r) => play(r))
  }
  return { sheet: sheetOf(cells, CELL.cols), ms: ms.map(Math.round), loop }
}
export function gaze() {
  const S = actStage(), cells = []
  for (const hx of GAZE.x) for (const hy of GAZE.y) { for (let i = 0; i < 40; i++) S.move({ ...CLASP, hx, hy }, 0.1, 20); S.show('smile'); cells.push(S.snap()) }
  return sheetOf(cells, CELL.cols)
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
