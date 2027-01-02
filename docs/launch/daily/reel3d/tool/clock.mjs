// 화면 시간을 우리가 넘긴다. 평소에는 실제 시간대로 흐르고, 찍을 때는 1/60초씩만 넘기며 한 장씩 받는다.
// 컴퓨터가 느려도 빠지거나 겹치는 장면이 없다. 페이지가 열릴 때 들어가야 하므로 act.mjs가 한 번 새로 고친다.
// 넘기는 것: requestAnimationFrame · performance.now · setTimeout/setInterval · CSS 움직임. (Date는 실제 시간 그대로: 앱 뒤쪽의 글 시각과 맞춘다)
export const clock = () => {
  if (window.__clock) return
  const raf = requestAnimationFrame.bind(window), real = performance.now.bind(performance), every = setInterval.bind(window)
  let on = false, held = 0, off = 0, id = 1e9
  const now = () => (on ? held : real() - off), frames = new Map(), timers = new Map(), moves = new Map()
  const safe = (f, a) => { try { typeof f === 'function' && f(...a) } catch (e) { reportError(e) } }
  const draw = () => { const q = [...frames.values()], t = now(); frames.clear(); for (const f of q) safe(f, [t]) }
  const ring = () => {
    for (const [k, x] of [...timers].sort((a, b) => a[1].due - b[1].due)) {
      if (x.due > now() || !timers.has(k)) continue
      if (x.gap === null) timers.delete(k); else x.due = Math.max(x.due + x.gap, now())
      safe(x.f, x.a)
    }
  }
  const add = (f, ms, a, loop) => { const d = Math.max(0, +ms || 0); timers.set(++id, { f, a, due: now() + d, gap: loop ? Math.max(4, d) : null }); return id }
  const clear = [clearTimeout.bind(window), clearInterval.bind(window)]
  window.requestAnimationFrame = (f) => { frames.set(++id, f); return id }
  window.cancelAnimationFrame = (k) => { frames.delete(k) }
  performance.now = now
  window.setTimeout = (f, ms, ...a) => add(f, ms, a, false)
  window.setInterval = (f, ms, ...a) => add(f, ms, a, true)
  window.clearTimeout = (k) => { timers.delete(k) || clear[0](k) }
  window.clearInterval = (k) => { timers.delete(k) || clear[1](k) }
  // 미끄러지는 스크롤은 브라우저가 실제 시간으로 움직이므로 찍는 동안은 바로 옮긴다
  for (const k of ['scrollIntoView', 'scrollTo', 'scrollBy']) { const was = Element.prototype[k]; Element.prototype[k] = function (...a) { if (on && a[0]?.behavior === 'smooth') a[0] = { ...a[0], behavior: 'instant' }; return was.apply(this, a) } }
  const loop = () => { raf(loop); if (!on) draw() }; raf(loop)
  every(() => { if (!on) ring() }, 4)
  const all = () => document.getAnimations().filter((a) => a.timeline === document.timeline) // 스크롤에 묶인 움직임은 시간으로 넘기지 않는다
  const hold = (a, t) => { a.pause(); a.currentTime = t; moves.set(a, t) }
  window.__clock = {
    start() { held = now(); on = true; moves.clear(); for (const a of all()) if (a.playState === 'running') hold(a, +(a.currentTime ?? 0)) },
    stop() { off = real() - held; on = false; for (const a of moves.keys()) if (a.playState === 'paused') a.play(); moves.clear() },
    /** 방금 그린 것이 화면으로 넘어갈 때까지 (세 번 그릴 만큼) */
    drawn: () => new Promise((go) => raf(() => raf(() => raf(go)))),
    /** dt밀리초 넘긴다. 그 모습이 그려지기 시작한 시각을 돌려준다 (이보다 나중에 나온 그림이 이 장면이다) */
    step(dt) {
      if (!on) this.start()
      held += dt; ring(); draw()
      if (window.office3d) window.office3d.fastUntil = held + 1000 // 사무실이 가만있어도 초당 30번이 아니라 매번 그리게
      const live = new Set(all())
      for (const a of moves.keys()) if (!live.has(a)) moves.delete(a)
      for (const a of live) {
        if (!moves.has(a)) { if (a.playState === 'running') hold(a, 0); continue } // 방금 시작한 움직임은 처음부터
        const t = moves.get(a) + dt * a.playbackRate, end = a.effect?.getComputedTiming().endTime ?? Infinity
        if (t >= end) { moves.delete(a); a.finish() } else hold(a, t)
      }
      return new Promise((go) => raf(() => go(Date.now() / 1000)))
    },
  }
}
