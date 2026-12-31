// 공통: 창 비율, 손가락 표시, 누르기, 녹화
import { connect, D, ids } from './c.mjs'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from './join.mjs'
export { D, ids }
export const p = await connect()
p.setDefaultTimeout(4000)
export const c = await p.context().newCDPSession(p)
export const wait = (ms) => p.waitForTimeout(ms)
export const size = async (width, height, scale = 2) => {
  await c.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: false })
  await wait(700)
}
/** 사무실 그림만 남긴다 (단추·이름표 숨김) */
export const clean = (on, tags = true) => p.evaluate(([on, tags]) => {
  document.getElementById('reel-clean')?.remove()
  if (!on) return
  const s = document.createElement('style')
  s.id = 'reel-clean'
  s.textContent = `[data-hud],[data-tour="office-dock"],[data-tour="nav-more"],.app-top,[role=group][aria-label="지도 크기"]${tags ? ',[data-tag]' : ''}{visibility:hidden!important}`
  document.head.append(s)
}, [on, tags])
const finger = (x, y, k, o) => p.evaluate(([x, y, k, o]) => {
  let e = document.getElementById('finger')
  if (!e) {
    e = document.createElement('div')
    e.id = 'finger'
    e.style.cssText = `position:fixed;left:0;top:0;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;background:rgba(20,24,32,.34);border:2.5px solid #fff;box-shadow:0 3px 12px rgba(0,0,0,.35);z-index:2147483647;pointer-events:none;opacity:0;transition:transform .45s cubic-bezier(.4,0,.2,1),opacity .2s;transform:translate(${innerWidth / 2}px,${innerHeight * 0.6}px)`
    document.documentElement.append(e)
    e.getBoundingClientRect()
  }
  e.style.opacity = o
  e.style.transform = `translate(${x}px,${y}px) scale(${k})`
}, [x, y, k, o])
let t0 = 0
export const events = {}
export const mark = (k) => { events[k] = Date.now() / 1000 }
export const tapAt = async (x, y, k, click) => {
  await finger(x, y, 1, 1); await wait(620)
  await finger(x, y, 0.75, 1); mark(k); await wait(120)
  await (click ? click() : p.mouse.click(x, y))
  await finger(x, y, 1, 0)
}
export const tap = async (l, k) => {
  const b = await l.boundingBox()
  await tapAt(b.x + b.width / 2, b.y + b.height / 2, k)
}
/** name.mp4 + name.json(누른 시각) 으로 녹화한다. w×h는 최종 픽셀 */
export const record = async (name, w, h, run) => {
  const dir = `${D}/rec/${name}`, fr = []
  rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true })
  const on = (f) => {
    const n = `${dir}/${String(fr.length).padStart(5, '0')}.jpg`
    writeFileSync(n, Buffer.from(f.data, 'base64')); fr.push([n, f.metadata.timestamp])
    c.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {})
  }
  c.on('Page.screencastFrame', on)
  await c.send('Page.startScreencast', { format: 'jpeg', quality: 93, maxWidth: w, maxHeight: h })
  try { await run() } finally { mark('end'); await c.send('Page.stopScreencast'); c.off('Page.screencastFrame', on) }
  t0 = fr[0][1]
  writeFileSync(`${dir}.txt`, fr.map(([n, t], i) => `file '${n}'\nduration ${Math.max(0.001, (fr[i + 1]?.[1] ?? t + 0.05) - t).toFixed(4)}`).join('\n'))
  await join(dir, w, h)
  const ev = Object.fromEntries(Object.entries(events).map(([k, t]) => [k, +(t - t0).toFixed(2)]))
  writeFileSync(`${dir}.json`, JSON.stringify({ events: ev }, null, 1))
  const gaps = fr.slice(1).map((f, i) => f[1] - fr[i][1]).sort((a, b) => a - b)
  console.log(name, '장면', fr.length, '길이', (fr.at(-1)[1] - t0).toFixed(1), '가장 긴 틈', gaps.at(-1)?.toFixed(3), JSON.stringify(ev))
}
