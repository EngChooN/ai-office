// 3D 사무실 카메라를 부드럽게 움직인다. 자리는 { x, z, zoom, down } — down은 그림을 화면 아래로 내리는 칸 수
import { p, ids, wait, filming } from './act.mjs'
export const go = async (to, ms = 0) => {
  const isFilming = filming() // 찍는 중에는 움직임만 걸어 두고 장 수로 기다린다
  await move(to, ms, isFilming); if (isFilming) await wait(ms + 20)
}
const move = (to, ms, isQuick) => p.evaluate(([to, ms, isQuick]) => new Promise((done) => {
  const s = window.office3d
  s.goal = null; s.zoomTo = null
  const d = to.down ?? 0
  const end = { x: to.x - d * Math.sin(s.yaw), z: to.z - d * Math.cos(s.yaw), zoom: to.zoom }
  const from = { x: s.center.x, z: s.center.z, zoom: s.zoom }
  const t0 = performance.now()
  const step = () => {
    const k = ms ? Math.min(1, (performance.now() - t0) / ms) : 1
    const e = k * k * (3 - 2 * k)
    s.center.x = from.x + (end.x - from.x) * e
    s.center.z = from.z + (end.z - from.z) * e
    s.zoom = from.zoom * (end.zoom / from.zoom) ** e
    s.fastUntil = performance.now() + 1500
    if (k < 1) requestAnimationFrame(step); else done()
  }
  step(); if (isQuick) done()
}), [to, ms, isQuick])
export const at = (k) => p.evaluate((id) => { const o = window.office3d.people.objectOf(id).position; return { x: o.x, z: o.z } }, ids[k])
/** 한 번에 여러 자리를 이어서 (장면 안에서 끊기지 않게) */
export const whole = () => p.evaluate(() => { const w = window.office3d.whole(); return { x: w.at.x, z: w.at.z, zoom: w.zoom } })
