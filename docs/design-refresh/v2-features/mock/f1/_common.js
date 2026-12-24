// 시안 공통 도구 (f1·f4 inject 앞에 붙여 씀). 앱 화면 위에 DOM을 덧붙여 그린다.
const MK = (() => {
  const W = innerWidth, PH = W < 600, DARK = document.documentElement.dataset.mode === 'dark'
  // 허락 알림 알약·가짜 신호등(폰) 숨김
  // 위쪽 섬(허락 알림)은 시안과 관계없어 숨김
  { const h = document.createElement('style'); h.textContent = '.island{visibility:hidden!important}'; document.head.appendChild(h) }
  if (PH) document.querySelectorAll('body > div').forEach((d) => { if (d.style.left === '16px' && d.style.top === '15px') d.style.display = 'none' })
  // 직원 얼굴 그림 모으기
  const faces = []
  document.querySelectorAll('img').forEach((im) => { if (im.src && im.naturalWidth >= 16 && !faces.includes(im.src)) faces.push(im.src) })
  const css = `
  .mk, .mk * { box-sizing: border-box; word-break: keep-all; overflow-wrap: anywhere; text-wrap: pretty; }
  .mk { font-family: inherit; color: var(--text); -webkit-font-smoothing: antialiased; }
  .mk-dim { position: fixed; inset: 0; z-index: 9000; background: rgba(0,0,0,${DARK ? .5 : .28}); }
  .mk-win { position: fixed; z-index: 9001; background: var(--glass-bg-strong); backdrop-filter: blur(28px) saturate(1.6); -webkit-backdrop-filter: blur(28px) saturate(1.6); box-shadow: var(--glass-edge), var(--shadow-win); border-radius: 32px; display: flex; flex-direction: column; overflow: hidden; }
  html[data-mode=dark] .mk-win { background: rgba(32,35,43,.94); box-shadow: inset 0 0 0 1px rgba(255,255,255,.1), var(--shadow-win); }
  .mk-sheet { position: fixed; z-index: 9001; left: 0; right: 0; bottom: 0; border-radius: 34px 34px 0 0; background: var(--glass-bg-strong); backdrop-filter: blur(28px) saturate(1.6); -webkit-backdrop-filter: blur(28px) saturate(1.6); box-shadow: var(--glass-edge), 0 -8px 40px rgba(0,0,0,.18); display: flex; flex-direction: column; overflow: hidden; }
  html[data-mode=dark] .mk-sheet { background: rgba(32,35,43,.95); box-shadow: inset 0 1px 0 rgba(255,255,255,.12), 0 -8px 40px rgba(0,0,0,.5); }
  .mk-grab { width: 38px; height: 5px; border-radius: 3px; background: var(--grabber); margin: 8px auto 2px; flex: none; }
  html[data-mode=dark] .mk-grab { background: #5A5E69; }
  .mk-h { font-size: 22px; font-weight: 700; letter-spacing: -.3px; margin: 0; }
  .mk-sub { font-size: 14px; color: var(--text-2); margin: 4px 0 0; line-height: 1.45; }
  .mk-x { width: 36px; height: 36px; border-radius: 50%; display: grid; place-items: center; background: var(--fill); color: var(--text-2); flex: none; }
  .mk-pill { display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 40px; padding: 0 18px; border-radius: 999px; font-size: 15px; font-weight: 600; background: var(--fill); color: var(--text); white-space: nowrap; flex: none; }
  .mk-pill.sm { height: 34px; padding: 0 14px; font-size: 14px; }
  .mk-pill.on { background: var(--text); color: var(--page); }
  html[data-mode=dark] .mk-pill.on { background: #F2F3F7; color: #111216; }
  .mk-pill.pri { background: var(--glass-primary-bg); color: #fff; }
  html[data-mode=dark] .mk-pill.pri { background: var(--primary-fill); }
  .mk-pill.ghost { background: transparent; color: var(--primary); }
  .mk-pill.link { background: var(--fill); color: var(--primary); }
  .mk-card { background: var(--surface); border-radius: 22px; box-shadow: 0 0 0 .5px rgba(0,0,0,.08), 0 1px 3px rgba(0,0,0,.05); }
  html[data-mode=dark] .mk-card { background: #2A2D36; box-shadow: inset 0 0 0 1px rgba(255,255,255,.07); }
  .mk-ic { width: 40px; height: 40px; border-radius: 12px; display: grid; place-items: center; flex: none; color: #fff; }
  .mk-ic svg { width: 22px; height: 22px; }
  .mk-tag { display: inline-flex; align-items: center; height: 22px; padding: 0 8px; border-radius: 999px; font-size: 12px; font-weight: 600; background: var(--fill); color: var(--text-2); white-space: nowrap; }
  .mk-lab { font-size: 14px; font-weight: 700; margin: 0 0 7px; }
  .mk-lab em { font-style: normal; color: var(--err); margin-left: 3px; }
  .mk-lab span { font-weight: 500; color: var(--text-3); }
  .mk-in { min-height: 46px; border-radius: 16px; background: var(--fill); padding: 12px 16px; font-size: 15px; line-height: 1.4; color: var(--text); }
  .mk-in.ph { color: var(--text-3); }
  .mk-in.err { box-shadow: inset 0 0 0 1.5px var(--err); }
  .mk-errt { font-size: 13px; color: var(--err); margin-top: 6px; font-weight: 600; }
  .mk-sep { height: 1px; background: var(--line); opacity: .7; }
  .mk-av { width: 28px; height: 28px; border-radius: 50%; background: var(--fill); overflow: hidden; flex: none; display: grid; place-items: center; }
  .mk-av img { width: 100%; height: 100%; object-fit: cover; image-rendering: pixelated; }
  .mk-note { font-size: 13px; color: var(--text-2); line-height: 1.45; }
  .mk-scroll-x { display: flex; gap: 8px; overflow: hidden; }
  `
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st)
  const ICON = {
    table: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M9 4v16"/>',
    bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/>',
    cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    doc: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
    scale: '<path d="M12 3v18M5 7h14M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z"/>',
    pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13 7 4 4"/>',
    mega: '<path d="M3 11v3l12 5V6L3 11zM15 9h2a3 3 0 0 1 0 6h-2M6 15l1 5h3l-1-4"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17.5v.01"/>',
    alert: '<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17v.01"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>',
    brief: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 12h18"/>',
    receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
    lang: '<path d="M4 5h9M8.5 3v2c0 4-2 7-5 9M6 9c1 2.5 3 4 6 5"/><path d="m13 21 4-10 4 10M14.5 17h5"/>',
    check: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="m8 12 3 3 5-6"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    chev: '<path d="m9 6 6 6-6 6"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    open: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    dl: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    play: '<path d="M7 4.5v15l12-7.5z"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/>',
    clip: '<path d="m21 11-8.5 8.5a5 5 0 0 1-7-7L14 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L15 7"/>',
    filter: '<path d="M3 5h18l-7 8v6l-4 2v-8z"/>',
    share: '<path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>',
    redo: '<path d="M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5"/>',
  }
  const svg = (n, s = 20, w = 2) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${ICON[n] || ''}</svg>`
  const av = (i) => `<span class="mk-av">${faces[i % Math.max(1, faces.length)] ? `<img src="${faces[i % faces.length]}">` : ''}</span>`
  const add = (html) => { const d = document.createElement('div'); d.className = 'mk'; d.innerHTML = html; document.body.appendChild(d); return d }
  // 문서 종류 아이콘 (워드 파랑·엑셀 초록·PPT 주황)
  const KIND = { docx: ['#2B62C8', 'W', '워드'], xlsx: ['#1E7B46', 'X', '엑셀'], pptx: ['#C9502A', 'P', 'PPT'] }
  const fileIc = (k, s = 44) => `<span style="width:${s}px;height:${Math.round(s * 1.18)}px;border-radius:${Math.round(s / 5)}px;background:${KIND[k][0]};color:#fff;display:grid;place-items:center;font-weight:800;font-size:${Math.round(s * .42)}px;flex:none;position:relative;box-shadow:inset 0 0 0 1px rgba(255,255,255,.18)"><span>${KIND[k][1]}</span><span style="position:absolute;right:0;top:0;width:${Math.round(s * .32)}px;height:${Math.round(s * .32)}px;background:linear-gradient(225deg,var(--page) 50%,rgba(255,255,255,.45) 50%);border-radius:0 ${Math.round(s / 5)}px 0 3px"></span></span>`
  return { W, PH, DARK, svg, av, add, faces, KIND, fileIc }
})()
