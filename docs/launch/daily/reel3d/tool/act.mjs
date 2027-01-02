// 공통: 창 비율, 손가락 표시, 누르기, 녹화
import { connect, D, ids } from './c.mjs'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from './join.mjs'
import { clock } from './clock.mjs'
export { D, ids }
export const p = await connect()
p.setDefaultTimeout(4000)
export const c = await p.context().newCDPSession(p)
export const FPS = 60
const gap = existsSync(`${D}/offset`) ? +readFileSync(`${D}/offset`, 'utf8') : 0 // REEL_NOW로 켰을 때 화면의 날짜도 같이 옮긴다
if (gap) await p.addInitScript((gap) => { const R = Date; if (R.isMoved) return; window.Date = class extends R { static isMoved = true; constructor(...a) { if (a.length) super(...a); else super(R.now() + gap) } static now() { return R.now() + gap } } }, gap)
await p.addInitScript(clock)
if (!await p.evaluate(() => !!window.__clock)) { await p.reload(); await p.waitForTimeout(5000) }
await p.addStyleTag({ content: '*{caret-animation:manual}' }) // 글 깜빡이는 막대는 실제 시간으로 깜빡여 떨리므로 켜 둔다
// 찍는 동안의 시간: 넘긴 장 수로 센다. wait도 그 시간으로 기다린다
let n = -1, waiters = []
export const filming = () => n >= 0
export const wait = (ms) => (n < 0 ? p.waitForTimeout(ms) : new Promise((go) => waiters.push([n + Math.max(1, Math.round((ms * FPS) / 1000)), go])))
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
export const events = {}
export const mark = (k) => { events[k] = n < 0 ? null : n / FPS }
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
/** name.mp4(60fps) + name.json(누른 시각)으로 녹화한다. w×h는 최종 픽셀. 화면 시간을 1/60초씩 넘기며 한 장씩 받는다 */
export const later = [] // 이어 찍는 동안은 영상 만들기를 미룬다
const sleep = (ms) => new Promise((go) => setTimeout(go, ms))
export const record = async (name, w, h, run, isLater = false) => {
  const dir = `${D}/rec/${name}`, T = Date.now()
  rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true })
  for (const k of Object.keys(events)) delete events[k]
  let isDone = false, failed = null
  // 화면 받기로 받되, 넘긴 뒤에 그려진 그림만 그 장면으로 친다. 안 오면(바뀐 것이 없을 때) 따로 한 장 찍는다
  let last = null, got = null, before = ''
  const on = (f) => { c.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); last = [f.metadata.timestamp, f.data]; got?.() }
  const scale = await p.evaluate(() => devicePixelRatio)
  const css = await p.evaluate(() => [innerWidth, innerHeight]), [vw, vh] = css.map((x) => x * scale)
  c.on('Page.screencastFrame', on); await c.send('Page.startScreencast', { format: 'jpeg', quality: 93, maxWidth: Math.ceil(vw), maxHeight: Math.ceil(vh) })
  if (Math.abs(css[0] / css[1] - w / h) > 0.01) throw new Error(`창(${css})과 영상(${w}×${h})의 비율이 다름`)
  n = 0; await p.evaluate(() => window.__clock.start()); let shots = 0
  const act = run().then(() => mark('end'), (e) => { failed = e }).finally(() => { isDone = true })
  while (!isDone) {
    // 때가 된 기다림을 풀어 주고, 다음 기다림에 닿을 때까지 잠깐 기회를 준다
    const due = waiters.filter((x) => x[0] <= n); waiters = waiters.filter((x) => x[0] > n); for (const x of due) x[1]()
    for (let i = 0; i < 60 && !waiters.length && !isDone; i++) await sleep(5)
    if (isDone) break
    // 앱 안에 연 게임 창(iframe)은 따로 그려져 한 박자 늦는다. 먼저 넘겨 다 그리게 한 뒤 앱을 넘긴다
    const step = (f, isInner) => f.evaluate(async ([dt, isInner]) => { const t = await (window.__clock?.step(dt) ?? 0); if (t && isInner) await window.__clock.drawn(); return t }, [1000 / FPS, isInner]).catch(() => 0)
    await Promise.all(p.frames().filter((f) => f !== p.mainFrame()).map((f) => step(f, true)))
    const at = await step(p.mainFrame(), false) - gap / 1000
    for (const t = Date.now(); !(last && last[0] >= at && last[1] !== before) && Date.now() - t < 140; ) await Promise.race([new Promise((go) => { got = go }), sleep(20)])
    let data = last?.[0] >= at && last[1] !== before ? last[1] : null // 앞 장과 똑같은 그림이면 아직 안 그려진 것일 수 있다
    before = last?.[1] ?? ''
    if (!data) { shots++; data = (await c.send('Page.captureScreenshot', { format: 'jpeg', quality: 93, optimizeForSpeed: true })).data }
    writeFileSync(`${dir}/${String(n).padStart(5, '0')}.jpg`, Buffer.from(data, 'base64')); n++
  }
  await c.send('Page.stopScreencast'); c.off('Page.screencastFrame', on)
  const count = n; n = -1; for (const x of waiters) x[1](); waiters = []
  await Promise.all(p.frames().map((f) => f.evaluate(() => window.__clock?.stop()).catch(() => {})))
  await act; if (failed) throw failed
  const ev = Object.fromEntries(Object.entries(events).filter(([, t]) => t !== null).map(([k, t]) => [k, +t.toFixed(4)]))
  writeFileSync(`${dir}.json`, JSON.stringify({ fps: FPS, frames: count, css, events: ev }, null, 1))
  console.log(name, count, '장', (count / FPS).toFixed(1), '초. 찍는 데', ((Date.now() - T) / 1000).toFixed(0), '초, 따로 찍은 장', shots, JSON.stringify(ev))
  if (isLater) later.push([dir, w, h]); else await join(dir, w, h)
}
