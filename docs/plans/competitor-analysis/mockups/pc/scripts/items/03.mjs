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
  return r;
};
const FREEZE = (dx) => { const c = document.querySelector('canvas'); const r = c.getBoundingClientRect(); const im = document.createElement('img'); im.src = window.__snap;
  im.style.cssText = `position:fixed;z-index:55;left:${r.x}px;top:${r.y}px;width:${r.width}px;height:${r.height}px;object-fit:cover;object-position:0 0;clip-path:inset(0 round 24px);transform:none`;
  if (dx) { const w2 = document.createElement('div'); w2.style.cssText = `position:fixed;z-index:55;left:${r.x}px;top:${r.y}px;width:${r.width}px;height:${r.height}px;overflow:hidden;border-radius:24px;background:#1d1d2b`; im.style.cssText = `position:absolute;left:${dx}px;top:0;width:${r.width}px;height:${r.height}px`; w2.append(im);
    [...document.querySelectorAll('button')].filter(b => { const q = b.getBoundingClientRect(); return q.x > r.x + r.width - 80 && q.y > r.y && q.y < r.y + r.height; }).forEach(b => { b.style.position = 'relative'; b.style.zIndex = 56; });
    document.body.append(w2); return; }
  document.body.append(im); };
const PANEL = ([mode, w]) => {
  const { cv } = window.__kim; const host = document.querySelector('canvas').closest('div[class*=rounded]') || document.body;
  const W = w > 1100 ? 440 : 360;
  const glass = 'background:rgba(255,255,255,.82);backdrop-filter:blur(24px) saturate(1.6);-webkit-backdrop-filter:blur(24px) saturate(1.6);border:1px solid rgba(255,255,255,.7);box-shadow:0 18px 40px -12px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.8)';
  const d = document.createElement('div');
  d.style.cssText = `position:fixed;z-index:60;left:${w > 1100 ? cv[0] + 16 : innerWidth - W - 16}px;top:${cv[1] + 16}px;width:${W}px;max-height:${Math.round(innerHeight * .8)}px;overflow:auto;border-radius:24px;${glass};font-size:15px;color:#1c1c1e`;
  const head = (t) => `<div style="display:flex;align-items:center;gap:10px;min-height:56px;padding:12px 12px 8px 20px"><b style="font-size:17px;flex:1">${t}</b><button style="width:40px;height:40px;border-radius:999px;background:rgba(120,120,128,.14);font-size:18px">✕</button></div>`;
  const btn = (t, primary) => `<button style="min-height:44px;padding:0 18px;border-radius:999px;font-weight:600;font-size:14px;${primary ? 'background:#2f6fe0;color:#fff;box-shadow:inset 0 1px 0 rgba(255,255,255,.35)' : 'background:rgba(120,120,128,.14)'}">${t}</button>`;
  if (mode === 'one') {
    d.innerHTML = head('김기획 · 답변 대기') + `<div style="padding:0 20px 20px">
      <div style="font-size:13px;color:#6b6b70;font-weight:600">휴무 안내문</div>
      <div style="font-size:18px;line-height:26px;font-weight:700;margin:4px 0 14px">다시 여는 날이 언제인가요?</div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px">${btn('월요일 오전 9시')}${btn('월요일 오후 1시')}</div>
      <div style="font-size:13px;color:#6b6b70;font-weight:600;margin-bottom:6px">답변</div>
      <div style="min-height:72px;border-radius:14px;background:#fff;border:2px solid #2f6fe0;padding:10px 12px;line-height:22px">월요일 오전 9시입니다.<span style="border-left:2px solid #2f6fe0;margin-left:1px"></span></div>
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:12px;min-height:44px">${btn('나중에')}${btn('답변 보내기', true)}</div>
      <div style="margin-top:10px;font-size:13px;color:#6b6b70">사무실을 떠나지 않고 답해요. 결재라면 같은 자리에 결재 내용이 나와요.</div></div>`;
  } else if (mode === 'two') {
    const item = (t) => `<button style="display:flex;width:100%;align-items:center;min-height:56px;padding:0 16px;border-radius:16px;background:#fff;margin-bottom:8px;text-align:left;font-size:15px;font-weight:600">${t}<span style="margin-left:auto;color:#8e8e93">›</span></button>`;
    d.innerHTML = head('김기획 · 답변 대기 2건') + `<div style="padding:0 20px 20px"><div style="font-size:13px;color:#6b6b70;font-weight:600;margin-bottom:8px">휴무 안내문</div>${item('다시 여는 날이 언제인가요?')}${item('전화 상담도 쉬나요?')}</div>`;
  } else if (mode === 'sent') {
    d.style.width = 'auto'; d.style.left = `${cv[0] + cv[2] / 2 - 110}px`; d.style.top = `${cv[1] + cv[3] - 80}px`;
    d.innerHTML = `<div style="padding:12px 20px;font-weight:600">✓ 답변 전달됨 · 김기획이 이어서 써요</div>`;
  }
  document.body.append(d);
};
const HIT = async () => { const m = await import('/src/renderer/map/officeStage.ts'); const g = m.officeStage.game; const sc = g.scene.getScene('office');
  const a = [...sc.actors.values()].find(a => a.staff.name === '김기획'); const z = sc.cameras.main.zoom / (sc.cameras.main.width / document.querySelector('canvas').getBoundingClientRect().width);
  const S = 44 / z; const cx = a.container.x, cy = a.container.y - 106;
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
