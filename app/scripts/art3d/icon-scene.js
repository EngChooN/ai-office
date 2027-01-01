// 앱 아이콘 장면: 한 칸 사무실에서 일을 끝낸 직원 + 앱 이름표 '✓ AI Office'. icon-render.mjs가 묶어서 화면 없는 크롬에서 돌린다
// 'office3d/…' 는 src/renderer/map/office3d (icon-render.mjs의 alias)
import * as T from 'three'
import { makeModels } from 'office3d/models.js'
import { shopModels } from 'office3d/shopModels.ts'

const K = makeModels({ today: '', inbox: '', memo: '', org: '', cost: '', settings: '', month: (m) => String(m), poster: ['', ''] })
K.build = { ...shopModels(K), ...K.build }
const { box, slab } = K.geo
const S = 1024, BODY = 824, SS = 2 // 규격은 1024 캔버스, 몸통 100~924. 두 배로 찍어 줄인다
const TILT = 0.64, YAW = Math.PI / 4 // 앱 3D 사무실과 같은 눈높이
const OK = '#1B7A34' // 앱 밝은 화면의 --ok
const SKY = ['#7db0ff', '#3f7ff0']
const FONT = '600 11px -apple-system, "SF Pro", system-ui, "Apple SD Gothic Neo", sans-serif'
const LOOK = { style: 'twoblock', hair: '#4a3f3b', skin: '#f6cfae', fit: 'hoodie', bot: 'chino', shoes: 'sneaker', top: '#4f86ea', topC: '#4f86ea', big: 1, mood: 'joy', fine: 1 }
const JOY = { ...K.motionAt('cheer', 0.2), hx: -0.2, hy: 0.5 } // 앱의 환호 동작 두 번째 장, 고개만 카메라 쪽으로

const r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
r.shadowMap.enabled = true
r.shadowMap.type = T.PCFSoftShadowMap
r.setPixelRatio(1)
r.setSize(S * SS, S * SS)

const put = (g, o, x, y, z, s) => { o.position.set(x, y, z); o.scale.multiplyScalar(s); g.add(o); return o }
const bits = (g, f) => { const b = new K.Bits(); K.exact(() => f(b))(); g.add(b.mesh()) }
function worker(scale, skip) {
  const g = new T.Group(), p = K.person({ ...LOOK })
  g.add(K.build.desk('#f7f3ea', 0, 0, '#5B9BEF', false, skip))
  K.sit(p)
  p.position.y = -0.03
  for (let i = 0; i < 60; i++) K.drive(p, 0.1, JOY, 14)
  g.add(p)
  g.scale.setScalar(scale)
  g.userData.p = p
  return g
}
function pane(b, w, h, x, y, z) {
  b.add(box(w, h, 0.03, 0.01), '#bfe0ff', x, y, z).add(box(w * 0.3, h * 0.62, 0.01, 0.004), '#9ccbfb', x - w * 0.2, y - h * 0.19, z + 0.018).add(box(w * 0.24, h * 0.4, 0.01, 0.004), '#dceeff', x + w * 0.16, y - h * 0.3, z + 0.018)
  for (const q of [-1, 1]) b.add(box(0.06, h + 0.06, 0.08, 0.02), '#ffffff', x + (q * w) / 2, y, z + 0.02).add(box(w + 0.06, 0.06, 0.08, 0.02), '#ffffff', x, y + (q * h) / 2, z + 0.02)
  b.add(box(0.04, h, 0.06, 0.01), '#ffffff', x, y, z + 0.02)
}
function office() {
  const g = new T.Group(), w = 1.95, d = 1.9, h = 1.6, t = 0.12
  bits(g, (b) => {
    b.add(box(w + t, 0.14, d + t, 0.05), '#ffffff', -t / 2, -0.07, -t / 2).add(slab(w - 0.06, d - 0.06, 0.02, 0.05), '#cfe0fb', 0, 0.012, 0)
    b.add(box(w + t, h, t, 0.04), '#f7f9fd', -t / 2, h / 2, -d / 2 - t / 2).add(box(t, h, d + t, 0.04), '#eaf1fb', -w / 2 - t / 2, h / 2, -t / 2)
    pane(b, 0.6, 0.6, 0.54, 0.9, -0.935)
    b.add(box(0.22, 0.035, 0.72, 0.012), '#ffffff', -0.86, 0.86, 0.2)
    ;['#5b94ee', '#f2c14c', '#8dc09a', '#f0a08c', '#b7a9e6', '#5b94ee'].forEach((c, i) => b.add(box(0.15, 0.2 + (i % 3) * 0.03, 0.075, 0.01), c, -0.86, 0.99 + (i % 3) * 0.015, -0.08 + i * 0.1))
  })
  put(g, worker(1.24), 0.06, 0.02, -0.2, 1)
  put(g, K.build.pot(5), -0.72, 0.02, -0.7, 0.8)
  return g
}
// half = 몸통 824px의 반이 장면에서 차지하는 길이
const SCENES = {
  big: () => ({ g: office(), c: [-0.06, 0.7, -0.03], half: 1.72, tag: (x) => tag(x, { cx: 556, bottom: 346, k: 4.3, name: 'AI Office' }) }),
  small: () => ({ g: worker(1.3, 'desk'), c: [-0.127, 1.22, -0.073], half: 0.5, tag: (x) => tag(x, { cx: 512, bottom: 462, k: 15.5, ring: 1.1, icon: 20, line: 3.6 }) }),
}

const canvas = () => { const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; return [c, x] }
/** 앱 직원 이름표(Office3dView TAG) 비율: 높이 20 · 여백 8 · 간격 4 · 11px 600 · 아이콘 12. 체크는 lucide Check 선 */
const CHECK = new Path2D('M20 6 9 17l-5-5')
function tag(x, { cx, bottom, k, name, ring = 0, icon = 12, line = 3, bg = OK, ink = '#fff' }) {
  x.save()
  x.letterSpacing = '-0.2px'
  x.font = FONT
  const w = 28 + (name ? 4 + x.measureText(name).width : 0), h = 20
  x.translate(cx - (w * k) / 2, bottom - h * k)
  x.scale(k, k)
  const pill = (e) => { x.beginPath(); x.roundRect(-e, -e, w + 2 * e, h + 2 * e, h / 2 + e); x.fill() }
  if (!ring) for (const [dy, blur, e] of [[10, 15, -3], [4, 6, -4]]) { x.save(); x.shadowColor = 'rgba(0,0,0,.1)'; x.shadowBlur = blur * k; x.shadowOffsetY = dy * k; x.shadowOffsetX = 5000; x.translate(-5000 / k, 0); x.fillStyle = '#000'; pill(e); x.restore() }
  if (ring) { x.fillStyle = '#fff'; pill(ring) }
  x.fillStyle = bg
  pill(0)
  x.save(); x.translate(14 - icon / 2, 10 - icon / 2); x.scale(icon / 24, icon / 24); x.strokeStyle = ink; x.lineWidth = line; x.lineCap = x.lineJoin = 'round'; x.stroke(CHECK); x.restore()
  if (name) { x.fillStyle = ink; const m = x.measureText(name); x.fillText(name, 24, 2 + (16 - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent) }
  x.restore()
}
function shot(s, only) {
  const sc = new T.Scene(), c = new T.Vector3(...s.c), h = (s.half * S) / BODY, cam = new T.OrthographicCamera(-h, h, h, -h, 0.1, 200)
  sc.add(s.g)
  s.g.traverse((m) => { if (m.isMesh) { m.castShadow = !m.material.transparent; m.receiveShadow = true } })
  sc.add(new T.HemisphereLight('#ffffff', '#e4e9f2', 1.95))
  const sun = new T.DirectionalLight('#ffffff', 1.75)
  sun.position.set(6, 13.6, 9.6)
  sun.castShadow = true
  sun.shadow.mapSize.set(4096, 4096)
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 40 })
  Object.assign(sun.shadow, { bias: -0.0004, normalBias: 0.012, radius: 4 })
  sc.add(sun)
  cam.position.set(Math.sin(YAW) * Math.cos(TILT), Math.sin(TILT), Math.cos(YAW) * Math.cos(TILT)).multiplyScalar(60).add(c)
  cam.lookAt(c)
  if (only) sc.overrideMaterial = new T.MeshBasicMaterial({ color: '#ffffff' })
  r.setClearColor('#fff', 0)
  r.render(sc, cam)
  const [cv, x] = canvas()
  x.drawImage(r.domElement, 0, 0, S, S)
  return cv
}
function room() {
  const [cv, x] = canvas(), g = x.createLinearGradient(0, 100, 0, 924)
  SKY.forEach((c, i) => g.addColorStop(i, c))
  x.fillStyle = g
  x.fillRect(0, 0, S, S)
  return cv
}
function art(size) { const s = SCENES[size](), cv = shot(s); s.tag(cv.getContext('2d')); return cv }
function all(size) { const cv = room(); cv.getContext('2d').drawImage(art(size), 0, 0); return cv }
/** 단색: 몸 → 머리 둘레를 비움 → 머리 → 눈을 비움 → 알약(체크는 빈칸). 투명 바탕의 흰 그림 */
function mono() {
  const GAP = 15, FLOOR = 893
  const part = (pick) => { const s = { ...SCENES.small(), c: [-0.127, 1.12, -0.073], half: 0.62 }, p = s.g.userData.p, q = p.userData.part, show = new Set(); pick(p, q).traverse((m) => show.add(m)); const hide = new Set(); if (pick === body) q.head.traverse((m) => hide.add(m)); s.g.traverse((m) => { if (m.isMesh && (!show.has(m) || hide.has(m))) m.layers.disableAll() }); return shot(s, true) }
  const body = (p) => p, head = (p, q) => q.head, eyes = (p, q) => q.eyes
  const [cv, x] = canvas(), fat = (img, e) => { for (let a = 0; a < 48; a++) x.drawImage(img, Math.cos((a / 24) * Math.PI) * e, Math.sin((a / 24) * Math.PI) * e) }
  const H = part(head)
  x.drawImage(part(body), 0, 0)
  x.clearRect(0, FLOOR, S, S)
  x.globalCompositeOperation = 'destination-out'
  fat(H, GAP)
  x.globalCompositeOperation = 'source-over'
  x.drawImage(H, 0, 0)
  x.globalCompositeOperation = 'destination-out'
  fat(part(eyes), 5)
  x.globalCompositeOperation = 'source-over'
  const [pc, p] = canvas()
  tag(p, { cx: 548, bottom: 422, k: 13.5, ring: 0.001, icon: 20, line: 3.6, bg: '#fff', ink: '#000' })
  // 검은 체크를 빈칸으로
  const d = p.getImageData(0, 0, S, S)
  for (let i = 0; i < d.data.length; i += 4) { d.data[i + 3] = (d.data[i] * d.data[i + 3]) / 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = 255 }
  p.putImageData(d, 0, 0)
  x.drawImage(pc, 0, 0)
  return cv
}
window.LAYERS = { room, art: () => art('big'), all: () => all('big'), mono, 'small-room': room, 'small-art': () => art('small'), 'small-all': () => all('small') }
