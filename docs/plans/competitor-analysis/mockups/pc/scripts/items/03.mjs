export const slug = 'office-bubble-answer';
const go = async (p, ctx, w) => { await ctx.view(p, 'map'); await p.waitForTimeout(1500);
  await ctx.store(p, `(S)=>S.getState().setInside?.(true)`); await p.waitForTimeout(6000);
  const r = await p.evaluate(async (w) => {
    const m = await import('/src/renderer/map/officeStage.ts');
    const g = m.officeStage.game; const sc = g.scene.getScene('office'); const cam = sc.cameras.main;
    const step = async (n = 4) => { for (let i = 0; i < n; i++) { g.step(performance.now(), 16); await new Promise(r => setTimeout(r, 40)); } };
    const a = [...sc.actors.values()].find(a => a.staff.name === '김기획');
    const cv = document.querySelector('canvas').getBoundingClientRect();
    const pos = () => { const r = cv.width / cam.width; return { sx: cv.x + (a.container.x - cam.worldView.x) * cam.zoom * r, sy: cv.y + (a.container.y - cam.worldView.y) * cam.zoom * r, r }; };
    await step(); const fit = cam.zoom;
    await new Promise(r => setTimeout(r, 1500)); await step(); const fit2 = sc.fitZoom ? sc.fitZoom() : fit; const Z = w > 1100 ? 2.6 : 3.2; cam.setZoom(fit2 * Z); sc.isUserCamera = true; sc.userZoomRel = Z; cam.centerOn(a.container.x, a.container.y); await step(); await new Promise(r => setTimeout(r, 800)); cam.setZoom(fit2 * Z); sc.isUserCamera = true; sc.userZoomRel = Z; await step();
    cam.centerOn(a.container.x + cam.width * 0.22 / cam.zoom, a.container.y - cam.height * 0.08 / cam.zoom); await step(30);
    window.__kim = { ...pos(), cv: [cv.x, cv.y, cv.width, cv.height] };
    return window.__kim;
  }, w);
  for (let t = 0; t < 8; t++) {
    const box = await p.evaluate(() => { const c = document.querySelector('canvas').getBoundingClientRect(); return { x: c.x, y: c.y, width: c.width, height: c.height }; });
    const buf = await p.screenshot({ clip: box });
    const ok = await p.evaluate(async (b64) => { const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode(); const c = document.createElement('canvas'); c.width = 40; c.height = 40; const x = c.getContext('2d'); x.drawImage(im, 0, 0, 40, 40); const d = x.getImageData(0, 0, 40, 40).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i+1] + d[i+2]; const avg = s / (d.length / 4) / 3; if (avg > 25) { window.__snap = im.src; } return avg; }, buf.toString('base64'));
    if (ok > 25) break; await p.mouse.move(5 + t, 300); await p.waitForTimeout(1200);
  }
  // 촬영 중 잠깐 생긴 작업 줄(시안 작업 이름)은 직원 목록에서 가림
  await p.evaluate(() => document.querySelectorAll('li, [role=listitem], button, a').forEach(e => { if (/PC 시안/.test(e.textContent) && e.getBoundingClientRect().height < 60) e.style.display = 'none'; }));
  return r;
};
const FREEZE = (dx) => { const c = document.querySelector('canvas'); const r = c.getBoundingClientRect(); const im = document.createElement('img'); im.src = window.__snap;
  im.style.cssText = `position:fixed;z-index:55;left:${r.x}px;top:${r.y}px;width:${r.width}px;height:${r.height}px;object-fit:cover;object-position:0 0;clip-path:inset(0 round 24px);transform:none`;
  if (dx) { const w2 = document.createElement('div'); w2.style.cssText = `position:fixed;z-index:55;left:${r.x}px;top:${r.y}px;width:${r.width}px;height:${r.height}px;overflow:hidden;border-radius:24px;background:#1d1d2b`; im.style.cssText = `position:absolute;left:${dx}px;top:0;width:${r.width}px;height:${r.height}px`; w2.append(im);
    [...document.querySelectorAll('button')].filter(b => { const q = b.getBoundingClientRect(); return q.x > r.x + r.width - 80 && q.y > r.y && q.y < r.y + r.height; }).forEach(b => { b.style.position = 'relative'; b.style.zIndex = 56; });
    document.body.append(w2); return; }
  document.body.append(im); };
const PANEL = ([mode, w, zoomed]) => {
  const { cv } = window.__kim;
  const W = w > 1100 ? 440 : 360;
  const glass = 'background:rgba(255,255,255,.82);backdrop-filter:blur(24px) saturate(1.6);-webkit-backdrop-filter:blur(24px) saturate(1.6);border:1px solid rgba(255,255,255,.7);box-shadow:0 18px 40px -12px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.8)';
  const d = document.createElement('div'); d.dataset.mockPanel = '1';
  const left = w > 1100 ? cv[0] + 16 : innerWidth - W - 16;
  // 판 최대 높이 화면 80%. 넘치면 질문 칸만 움직인다 (확대처럼 화면이 아주 낮으면 판 전체가 한 번에 움직인다)
  d.style.cssText = `position:fixed;z-index:60;left:${left}px;top:${cv[1] + 16}px;width:${W}px;max-height:${Math.round(Math.min(innerHeight * .8, innerHeight - cv[1] - 32))}px;display:flex;flex-direction:column;overflow:${zoomed ? 'auto' : 'hidden'};border-radius:24px;${glass};font-size:15px;color:#1c1c1e`;
  if (zoomed) { d.style.top = '8px'; d.style.maxHeight = (innerHeight - 16) + 'px'; d.style.left = Math.max(8, innerWidth - W - 8) + 'px'; d.style.width = Math.min(W, innerWidth - 16) + 'px'; }
  const head = (t) => `<div style="flex:0 0 auto;display:flex;align-items:center;gap:10px;min-height:56px;padding:12px 12px 8px 20px"><b style="font-size:17px;flex:1">${t}</b><button aria-label="닫기" style="width:40px;height:40px;border-radius:999px;background:rgba(120,120,128,.14);font-size:18px">✕</button></div>`;
  const btn = (t, primary, dis) => `<button ${dis ? 'disabled aria-disabled="true"' : ''} style="min-height:44px;padding:0 18px;border-radius:999px;font-weight:600;font-size:15px;${primary ? 'background:#2f6fe0;color:#fff;box-shadow:inset 0 1px 0 rgba(255,255,255,.35)' : 'background:rgba(120,120,128,.14)'}${dis ? ';opacity:.4' : ''}">${t}</button>`;
  const label = (t, mb = 6) => `<div style="font-size:14px;line-height:20px;color:#5f5f66;font-weight:600;margin-bottom:${mb}px">${t}</div>`;
  // 답변 줄(나중에 · 답변 보내기) 최소 64
  const row = (inner) => `<div data-mock-row style="flex:0 0 auto;display:flex;align-items:center;justify-content:flex-end;gap:8px;min-height:64px;padding:0 20px">${inner}</div>`;
  const Q1 = '다시 여는 날이 언제인가요?';
  const Q6 = '휴무 안내문 마지막 문단에 다시 여는 날을 적으려고 해요. 문의는 월요일 오전 9시부터 답한다고 적었는데, 매장 문도 같은 시각에 여는지 알려 주세요. 매장 여는 시각이 다르면 두 시각을 나눠 적을게요. 전화 상담을 다시 받는 시각도 같다면 한 줄로 합치겠습니다.';
  const ask = (q, isLong) => `<div data-mock-q style="flex:0 1 auto;min-height:${isLong ? 156 : 0}px;overflow-y:auto;padding:0 20px">
      ${label('휴무 안내문', 0)}
      <div style="font-size:18px;line-height:26px;font-weight:700;margin:4px 0 14px">${q}</div>
      ${isLong ? '' : `<div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px">${btn('월요일 오전 9시')}${btn('월요일 오후 1시')}</div>`}</div>`;
  const answer = (txt, caret) => `<div style="flex:0 0 auto;padding:4px 20px 0">${label('답변')}
      <div style="min-height:72px;border-radius:14px;background:#fff;border:2px solid ${caret ? '#2f6fe0' : 'rgba(0,0,0,.14)'};padding:10px 12px;line-height:24px;font-size:16px">${txt}${caret ? '<span style="border-left:2px solid #2f6fe0;margin-left:1px"></span>' : ''}</div></div>`;
  const note = `<div style="flex:0 0 auto;padding:0 20px 16px;font-size:14px;line-height:20px;color:#5f5f66">사무실을 떠나지 않고 답해요. 결재라면 같은 자리에 결재 내용이 나와요.</div>`;
  if (mode === 'one' || mode === 'long') {
    d.innerHTML = head('김기획 · 답변 대기') + ask(mode === 'long' ? Q6 : Q1, mode === 'long') + answer(mode === 'long' ? '' : '월요일 오전 9시입니다.', true)
      + row(btn('나중에') + btn('답변 보내기', true, mode === 'long')) + note;
  } else if (mode === 'fail') {
    d.innerHTML = head('김기획 · 답변 대기') + ask(Q1) + answer('월요일 오전 9시입니다.', false)
      + `<div role="alert" style="flex:0 0 auto;margin:12px 20px 0;padding:10px 12px;border-radius:12px;background:#fdecea;color:#8f2219;font-size:14px;line-height:20px"><b style="font-size:15px">답변을 보내지 못했어요.</b><br>쓴 답은 그대로 있어요. 다시 보내 주세요.</div>`
      + row(btn('나중에') + btn('↻ 다시 시도', true)) + note;
  } else if (mode === 'done') {
    d.innerHTML = head('김기획') + `<div style="padding:8px 20px 4px"><div style="font-size:18px;line-height:26px;font-weight:700">이미 처리됐어요</div>
      <div style="margin-top:6px;font-size:15px;line-height:22px;color:#3a3a3f">‘다시 여는 날이 언제인가요?’ 질문은 다른 곳에서 먼저 처리했어요. 남은 질문이 없어요.</div></div>` + row(btn('닫기', true));
  } else if (mode === 'two') {
    const item = (t) => `<button style="display:flex;width:100%;align-items:center;min-height:56px;padding:0 16px;border-radius:16px;background:#fff;margin-bottom:8px;text-align:left;font-size:15px;font-weight:600">${t}<span style="margin-left:auto;color:#8e8e93">›</span></button>`;
    d.innerHTML = head('김기획 · 답변 대기 2건') + `<div style="padding:0 20px 20px">${label('휴무 안내문', 8)}${item('다시 여는 날이 언제인가요?')}${item('전화 상담도 쉬나요?')}</div>`;
  } else if (mode === 'sent') {
    d.style.width = 'auto'; d.style.left = `${cv[0] + cv[2] / 2 - 110}px`; d.style.top = `${cv[1] + cv[3] - 80}px`;
    d.innerHTML = `<div style="padding:12px 20px;font-weight:600">✓ 답변 전달됨 · 김기획이 이어서 써요</div>`;
  }
  document.body.append(d);
  if (zoomed) d.querySelectorAll('[data-mock-q]').forEach(q => { q.style.flex = '0 0 auto'; q.style.overflow = 'visible'; });
  if (zoomed === 'end') d.scrollTop = d.scrollHeight;
};
const HIT = async () => { const m = await import('/src/renderer/map/officeStage.ts'); const g = m.officeStage.game; const sc = g.scene.getScene('office');
  const a = [...sc.actors.values()].find(a => a.staff.name === '김기획'); const z = sc.cameras.main.zoom / (sc.cameras.main.width / document.querySelector('canvas').getBoundingClientRect().width);
  const S = 44 / z; const br = a.bubbleText.getBounds(); const cx = br.centerX, cy = br.centerY; // 말풍선 가운데 기준
  const gr = sc.add.graphics().setDepth(1e9); gr.lineStyle(2 / z, 0xff3b30, 1);
  for (let i = 0; i < 4; i++) { const pts = [[cx - S/2, cy - S/2, cx + S/2, cy - S/2], [cx + S/2, cy - S/2, cx + S/2, cy + S/2], [cx + S/2, cy + S/2, cx - S/2, cy + S/2], [cx - S/2, cy + S/2, cx - S/2, cy - S/2]][i];
    const n = 8; for (let j = 0; j < n; j += 2) { gr.lineBetween(pts[0] + (pts[2] - pts[0]) * j / n, pts[1] + (pts[3] - pts[1]) * j / n, pts[0] + (pts[2] - pts[0]) * (j + 1) / n, pts[1] + (pts[3] - pts[1]) * (j + 1) / n); } }
  const t = sc.add.text(cx + S/2 + 6 / z, cy - 9 / z, ' 누르는 영역 44×44 ', { fontSize: (12 / z) + 'px', color: '#ffffff', backgroundColor: '#ff3b30', fontStyle: 'bold', resolution: 4 }).setDepth(1e9);
  for (let i = 0; i < 6; i++) { g.step(performance.now(), 16); await new Promise(r => setTimeout(r, 40)); } };
export const shots = {
  before: async (p, w, ctx) => { await go(p, ctx, w); },
  'after': async (p, w, ctx) => { await go(p, ctx, w); await p.evaluate(FREEZE, w > 1100 ? 220 : 0); await p.evaluate(PANEL, ['one', w]); },
  'after-two': async (p, w, ctx) => { await go(p, ctx, w); await p.evaluate(FREEZE, w > 1100 ? 220 : 0); await p.evaluate(PANEL, ['two', w]); },
  'after-sent': async (p, w, ctx) => { await go(p, ctx, w); await p.evaluate(FREEZE, 0); await p.evaluate(PANEL, ['sent', w]); },
};
shots['before-hover'] = async (p, w, ctx) => { const k = await go(p, ctx, w); await p.mouse.move(k.sx, k.sy - 36); await p.waitForTimeout(800); };
shots['after-hit'] = async (p, w, ctx) => { await go(p, ctx, w); await p.evaluate(HIT); };
export const canvasBox = (w) => w > 1100 ? [0.2,0.32,0.42,0.88] : [0.25,0.4,0.45,0.85];
// ── 검수 3번 보충 장면 ──
// 직원 둘이 붙어 있거나(crowd) 화면 가장자리에 있을 때(edge): 누르는 영역(44×44)이 겹치면 한 표시를 위로 엇갈려 놓고 짧은 선으로 주인을 잇는다.
// 가장자리에선 표시를 안쪽으로 옮기고 선으로 잇는다. 빨강·파랑 점선은 설명용.
const OWNERS = async (mode) => {
  const m = await import('/src/renderer/map/officeStage.ts'); const g = m.officeStage.game; const sc = g.scene.getScene('office'); const cam = sc.cameras.main;
  const step = async (n = 4) => { for (let i = 0; i < n; i++) { g.step(performance.now(), 16); await new Promise(r => setTimeout(r, 40)); } };
  const cvr = document.querySelector('canvas').getBoundingClientRect(); const z = cam.zoom * cvr.width / cam.width; const S = 44 / z;
  const acts = [...sc.actors.values()]; const a = acts.find(x => x.staff.name === '김기획');
  const shift = new Map(); window.__shift = shift;
  let nb = null;
  if (mode === 'crowd') {
    // 김기획과 가장 가까이 앉은 직원 한 명에게도 같은 대기 말풍선
    nb = acts.filter(x => x !== a && x.container.visible && x.name.visible).sort((p, q) => Math.hypot(p.container.x - a.container.x, p.container.y - a.container.y) - Math.hypot(q.container.x - a.container.x, q.container.y - a.container.y))[0];
  }
  const orig = sc.applyLook; sc.applyLook = function (x, sel) { orig.call(this, x, sel); if (x === nb) this.setBubble(nb, '대표 답변 대기'); const s = shift.get(x); if (s) { x.bubble.x = s.dx; x.bubble.y += s.dy; } };
  if (mode === 'edge') { // 김기획을 사무실 그림 왼쪽 끝에 붙인다
    await step(); const sx = cvr.x + (a.container.x - cam.worldView.x) * z; cam.scrollX += (sx - (cvr.x + 10)) / z; await step(10);
  }
  await step(6);
  const box = (x) => { const r = x.bubbleText.getBounds(); return { cx: r.centerX, cy: r.centerY, w: r.width + 12, h: r.height + 8, bottom: r.bottom + 3 }; };
  const gr = sc.add.graphics().setDepth(1e9); const T = [];
  const dashed = (cx, cy, col) => { gr.lineStyle(2 / z, col, 1); const h = S / 2, P = [[cx - h, cy - h, cx + h, cy - h], [cx + h, cy - h, cx + h, cy + h], [cx + h, cy + h, cx - h, cy + h], [cx - h, cy + h, cx - h, cy - h]];
    for (const q of P) for (let j = 0; j < 8; j += 2) gr.lineBetween(q[0] + (q[2] - q[0]) * j / 8, q[1] + (q[3] - q[1]) * j / 8, q[0] + (q[2] - q[0]) * (j + 1) / 8, q[1] + (q[3] - q[1]) * (j + 1) / 8); };
  const tag = (x, y, t, bg, right) => T.push(sc.add.text(x, y, ` ${t} `, { fontSize: (12 / z) + 'px', color: '#ffffff', backgroundColor: bg, fontStyle: 'bold', resolution: 4 }).setOrigin(right ? 1 : 0, 0.5).setDepth(1e9));
  const lead = (from, to, col) => { gr.lineStyle(3 / z, col, 1); gr.lineBetween(from[0], from[1], to[0], to[1]); gr.fillStyle(col, 1).fillCircle(to[0], to[1], 2.5 / z); };
  if (mode === 'crowd') {
    const A = box(a), B = box(nb);
    // 겹치면 위에 있는(더 뒤쪽) 표시를 한 칸 위로
    const up = Math.abs(A.cx - B.cx) < S && Math.abs(A.cy - B.cy) < S + 4 / z;
    const mover = B.cy <= A.cy ? nb : a, still = mover === nb ? a : nb;
    const M0 = box(mover);
    if (up) shift.set(mover, { dx: 0, dy: -(S + 6 / z) + (box(still).cy - M0.cy) });
    await step(6);
    const M = box(mover), St = box(still);
    if (up) lead([M.cx, M.bottom + 5 / z], [M0.cx, M0.bottom + 5 / z], 0x2f6fe0);
    dashed(St.cx, St.cy, 0xff3b30); dashed(M.cx, M.cy, 0x2f6fe0);
    const L = (x) => x > cam.worldView.centerX; // 오른쪽 반이면 이름표를 왼쪽에
    tag(L(St.cx) ? St.cx - S / 2 - 4 / z : St.cx + S / 2 + 4 / z, St.cy, `${still.staff.name}`, '#ff3b30', L(St.cx));
    tag(L(M.cx) ? M.cx - S / 2 - 4 / z : M.cx + S / 2 + 4 / z, M.cy, `${mover.staff.name} · 위로 비킴`, '#2f6fe0', L(M.cx));
    window.__focusW = [(St.cx + M.cx) / 2, (St.cy + M.cy) / 2 - S * 0.25];
  } else if (mode === 'edge') {
    const A0 = box(a); const edgeX = cam.worldView.x + 8 / z; // 그림 왼쪽 안쪽 8
    const need = edgeX - (A0.cx - Math.max(S, A0.w) / 2);
    if (need > 0) shift.set(a, { dx: need, dy: -10 / z });
    await step(6);
    const A = box(a);
    lead([A.cx, A.bottom + 5 / z], [A0.cx, A0.bottom + 5 / z], 0xff3b30);
    dashed(A.cx, A.cy, 0xff3b30);
    tag(A.cx + S / 2 + 4 / z, A.cy, '김기획 · 안쪽으로', '#ff3b30');
    window.__focusW = [A.cx + S * 0.9, (A.cy + A0.cy) / 2 + S * 0.3];
  } else if (mode === 'focus') { // 탭으로 김기획 표시에 초점: 파란 초점 테두리 + 이름 안내
    const A = box(a); const h = S / 2 + 3 / z;
    gr.lineStyle(5 / z, 0xffffff, 1).strokeRoundedRect(A.cx - h - 2 / z, A.cy - h - 2 / z, 2 * h + 4 / z, 2 * h + 4 / z, 12 / z);
    gr.lineStyle(3 / z, 0x2f6fe0, 1).strokeRoundedRect(A.cx - h, A.cy - h, 2 * h, 2 * h, 10 / z);
    window.__focusW = [A.cx, A.cy];
    T.push(sc.add.text(A.cx, A.cy - h - 8 / z, ' 김기획, 답변 대기 1건 · Enter로 열기 ', { fontSize: (14 / z) + 'px', color: '#ffffff', backgroundColor: '#1c1c1e', resolution: 4, padding: { x: 4 / z, y: 3 / z } }).setOrigin(0.5, 1).setDepth(1e9));
  }
  // 설명용 확대 보기: 같은 장면을 2.5배로 비추는 두 번째 카메라를 사무실 그림 왼쪽 위에
  const MAG = 1.7; const k = cam.width / cvr.width, vw = Math.round(Math.min(300, cvr.width * 0.6) * k), vh = Math.round(Math.min(210, cvr.height * 0.48) * k), M = Math.round(12 * k);
  if (mode === 'edge') { // 확대 보기 왼쪽 20px에 사무실 그림 왼쪽 끝이 오게 + 끝 표시 점선
    const ex = cam.worldView.x + 1 / z; gr.lineStyle(2 / z, 0xffffff, 0.9);
    for (let y = cam.worldView.y; y < cam.worldView.bottom; y += 10 / z) gr.lineBetween(ex, y, ex, y + 5 / z);
    window.__focusW[0] = cam.worldView.x + (vw / k / 2 - 20) / (MAG * z);
  }
  const c2 = sc.cameras.add(M, M, vw, vh); c2.setZoom(cam.zoom * MAG); c2.setBackgroundColor(0x1d1d2b); c2.centerOn(window.__focusW[0], window.__focusW[1]); c2.ignore(T); // 이름표는 큰 그림에만
  const fr = document.createElement('div');
  fr.style.cssText = `position:fixed;z-index:20;pointer-events:none;left:${cvr.x + 12}px;top:${cvr.y + 12}px;width:${vw / k}px;height:${vh / k}px;border:3px solid #fff;border-radius:14px;box-shadow:0 8px 24px rgba(0,0,0,.45)`;
  fr.innerHTML = '<span style="position:absolute;left:8px;bottom:8px;padding:2px 8px;border-radius:999px;background:rgba(0,0,0,.72);color:#fff;font-size:13px;font-weight:600">1.7배 확대 · 설명용</span>';
  if (mode === 'edge') fr.innerHTML += '<span style="position:absolute;left:26px;top:8px;padding:2px 8px;border-radius:999px;background:rgba(0,0,0,.72);color:#fff;font-size:13px;font-weight:600">◀ 점선이 사무실 그림 왼쪽 끝</span>';
  document.body.append(fr);
  await step(6);
};
const ZOOM = async (p, w) => { // 화면 배율 200%: 1400×900 → 700×450, 1024×768 → 512×384 (CSS 폭 절반, 화소는 4배)
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: w / 2, height: w === 1400 ? 450 : 384, deviceScaleFactor: 4, mobile: false });
  await p.waitForTimeout(1500);
};
shots['after-long-q'] = async (p, w, ctx) => { await go(p, ctx, w); await p.evaluate(FREEZE, w > 1100 ? 220 : 0); await p.evaluate(PANEL, ['long', w]); };
shots['after-done'] = async (p, w, ctx) => { await go(p, ctx, w); await p.evaluate(FREEZE, w > 1100 ? 220 : 0); await p.evaluate(PANEL, ['done', w]); };
shots['after-fail'] = async (p, w, ctx) => { await go(p, ctx, w); await p.evaluate(FREEZE, w > 1100 ? 220 : 0); await p.evaluate(PANEL, ['fail', w]); };
shots['after-crowd'] = async (p, w, ctx) => { await go(p, ctx, w); await p.evaluate(OWNERS, 'crowd'); };
shots['after-edge'] = async (p, w, ctx) => { await go(p, ctx, w); await p.evaluate(OWNERS, 'edge'); };
shots['after-focus'] = async (p, w, ctx) => { await go(p, ctx, w); await p.evaluate(OWNERS, 'focus'); };
// 확대 장면은 화면 크기를 바꾸므로 맨 뒤 (다음 폭은 run.mjs가 새로 연다)
shots['after-zoom200'] = async (p, w, ctx) => { await ZOOM(p, w); await go(p, ctx, w / 2); await p.evaluate(FREEZE, 0); await p.evaluate(PANEL, ['one', w / 2, 'top']); };
shots['after-zoom200-end'] = async (p, w, ctx) => { await ZOOM(p, w); await go(p, ctx, w / 2); await p.evaluate(FREEZE, 0); await p.evaluate(PANEL, ['one', w / 2, 'end']); };

// 시험용: ONLY=장면1,장면2 로 일부만 다시 찍기 (평소엔 전체)
if (process.env.ONLY) for (const k of Object.keys(shots)) if (!process.env.ONLY.split(',').includes(k)) shots[k] = null;
