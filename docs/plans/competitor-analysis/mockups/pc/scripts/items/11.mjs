export const slug = 'layout-file';
const inside = async (p, ctx) => { await ctx.view(p, 'map'); await p.waitForTimeout(1500); await ctx.store(p, `(S)=>S.getState().setInside?.(true)`); await p.waitForTimeout(6000); };
export const canvasBox = (w) => w > 1100 ? [0.2, 0.32, 0.42, 0.88] : [0.25, 0.4, 0.45, 0.85];
export const shots = {
  'before-export': async (p, w, ctx) => { await inside(p, ctx); await p.getByText('내보내기', { exact: true }).first().click(); await p.waitForTimeout(800); },
  'before-decorate': async (p, w, ctx) => { await inside(p, ctx); await p.getByText('꾸미기', { exact: true }).first().click().catch(async () => { await p.locator('button:has(svg.lucide-pencil)').first().click(); }); await p.waitForTimeout(1500); },
};
const snap = async (p) => { for (let t = 0; t < 8; t++) { await p.evaluate(async () => { const m = await import('/src/renderer/map/officeStage.ts'); const g = m.officeStage.game; for (let i = 0; i < 4; i++) { g.step(performance.now(), 16); await new Promise(r => setTimeout(r, 30)); } });
  const box = await p.evaluate(() => { const c = document.querySelector('canvas').getBoundingClientRect(); return { x: c.x + 10, y: c.y + 50, width: c.width - 80, height: c.height - 100 }; });
  const b64 = (await p.screenshot({ clip: box })).toString('base64');
  const avg = await p.evaluate(async (b64) => { const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode(); const c = document.createElement('canvas'); c.width = 30; c.height = 30; const x = c.getContext('2d'); x.drawImage(im, 0, 0, 30, 30); const d = x.getImageData(0, 0, 30, 30).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; return s / (d.length / 4) / 3; }, b64);
  if (avg > 25) return 'data:image/png;base64,' + b64; await p.mouse.move(5 + t, 300); await p.waitForTimeout(1200); } return ''; };
const DRAWER = () => {
  const foot = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === '고르기 취소').parentElement;
  const row = document.createElement('div'); row.style.cssText = 'padding:10px 16px 4px;border-top:1px solid var(--line)';
  const pill = (t, primary) => `<span role="button" style="display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:0 14px;border-radius:999px;font-weight:600;font-size:14px;${primary ? 'background:rgba(47,111,224,.12);color:#1f5bd6' : 'background:rgba(120,120,128,.12)'}">${t}</span>`;
  row.innerHTML = `<div style="font-size:14px;line-height:20px;font-weight:700;color:var(--muted-foreground);margin-bottom:6px">배치 파일 · 가구·자리·벽·바닥</div><div style="display:flex;flex-wrap:wrap;gap:8px">${pill('⤓ 배치 저장', true)}${pill('⤒ 배치 불러오기')}</div><div style="margin-top:6px;font-size:14px;line-height:20px;color:var(--muted-foreground)">사무실 그림 저장은 '내보내기'에 있어요.</div>`;
  foot.before(row);
};
const TOAST = ([t, action]) => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;z-index:70;left:50%;top:20px;transform:translateX(-50%);display:flex;align-items:center;gap:12px;padding:10px 12px 10px 18px;border-radius:999px;background:rgba(28,28,30,.92);color:#fff;font-size:14px;font-weight:600;box-shadow:0 10px 30px rgba(0,0,0,.3)';
  d.innerHTML = t + (action ? `<span style="padding:6px 12px;border-radius:999px;background:rgba(255,255,255,.16);color:#9cc3ff">${action}</span>` : ''); document.body.append(d); };
const MODAL = ([a, b, w, mode]) => {
  const wide = w > 1100; const back = document.createElement('div'); back.style.cssText = 'position:fixed;inset:0;z-index:65;background:rgba(0,0,0,.28);display:grid;place-items:center';
  const W = wide ? 900 : 560;
  const pane = (src, label, extra = '') => `<div style="flex:1;min-width:0"><div style="font-size:14px;line-height:20px;font-weight:700;margin-bottom:6px">${label}</div><div style="position:relative;border-radius:16px;overflow:hidden;background:#1d1d2b;aspect-ratio:${wide ? '16/9' : '16/6'}">${src ? `<img src="${src}" style="width:100%;height:100%;object-fit:cover">` : ''}${extra}</div></div>`;
  const miss = mode === 'missing' ? `<div style="position:absolute;left:58%;top:40%;padding:3px 8px;border-radius:8px;background:rgba(229,72,77,.92);color:#fff;font-size:14px;line-height:20px;font-weight:700">빠짐 ×3</div>` : '';
  let body = `<div style="display:flex;${wide ? '' : 'flex-direction:column;'}gap:14px">${pane(a, '지금 배치')}${pane(b, '불러올 배치', miss)}</div>`;
  let note = mode === 'missing' ? '<div style="margin-top:12px;padding:10px 12px;border-radius:12px;background:#fff6e5;color:#5c3d00;font-size:14px"><b>가구 3개는 아직 없어서 빼고 놓을게요.</b> 상점에서 사면 다시 놓을 수 있어요. 공짜로 생기지는 않아요.</div>' : '';
  if (mode === 'wrong') { body = `<div style="padding:22px 18px;border-radius:16px;background:rgba(229,72,77,.08)"><b style="color:#c0362c">사무실 배치 파일을 골라 주세요.</b><div style="margin-top:4px;font-size:14px;color:var(--muted-foreground)">고른 파일(휴무 안내 대상.xlsx)은 배치 파일이 아니에요. 지금 배치는 그대로예요.</div></div>`; }
  if (mode === 'big') { note = '<div style="margin-top:12px;padding:10px 12px;border-radius:12px;background:rgba(229,72,77,.08);font-size:14px;line-height:20px"><b style="color:#c0362c">지금 사무실보다 넓어서 불러올 수 없어요.</b><div style="margin-top:2px;color:var(--muted-foreground)">지금 배치는 그대로예요.</div></div>'; }
  if (mode === 'empty') { body = `<div style="padding:22px 18px;border-radius:16px;background:rgba(120,120,128,.08)"><b>저장된 배치가 없어요.</b><div style="margin-top:4px;font-size:14px;line-height:20px;color:var(--muted-foreground)">고른 파일 안이 비어 있어요. 지금 배치는 그대로예요.</div></div>`; }
  const lock = mode === 'wrong' || mode === 'big' || mode === 'empty';
  const other = mode === 'wrong' || mode === 'big' || mode === 'empty';
  const fname = mode === 'wrong' ? '휴무 안내 대상.xlsx' : mode === 'empty' ? '다온상점 사무실 배치 빈 파일.aioffice-layout' : mode === 'longname' ? '다온상점 금요일 휴무 주간 1층 사무실 배치 최종 수정본 2026-12-20 오후 정리 완료.aioffice-layout' : '다온상점 사무실 배치 2026-12-20.aioffice-layout';
  back.innerHTML = `<div style="width:${W}px;max-width:calc(100vw - 40px);border-radius:28px;padding:22px 24px 18px;background:rgba(255,255,255,.94);box-shadow:0 30px 60px -20px rgba(0,0,0,.45)">
    <div style="display:flex;align-items:flex-start;gap:12px"><div style="flex:1"><div style="font-size:20px;font-weight:700">배치 불러오기</div><div style="margin-top:4px;font-size:14px;line-height:20px;color:var(--muted-foreground);word-break:keep-all;overflow-wrap:anywhere">${fname}</div></div><span style="width:40px;height:40px;border-radius:99px;background:rgba(120,120,128,.14);display:grid;place-items:center">✕</span></div>
    <div style="margin-top:16px">${body}${note}</div>
    <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px">${other ? '<span style="min-height:44px;display:inline-flex;align-items:center;padding:0 18px;border-radius:999px;background:rgba(120,120,128,.14);font-weight:600">다른 파일 선택</span>' : ''}<span style="min-height:44px;display:inline-flex;align-items:center;padding:0 18px;border-radius:999px;background:rgba(120,120,128,.14);font-weight:600">취소</span><span style="min-height:44px;display:inline-flex;align-items:center;padding:0 18px;border-radius:999px;background:#2f6fe0;color:#fff;font-weight:600;${lock ? 'opacity:.4' : ''}">이 배치로 바꾸기</span></div></div>`;
  document.body.append(back); };
const deco = async (p, ctx) => { await inside(p, ctx); await p.getByText('꾸미기', { exact: true }).first().click(); await p.waitForTimeout(1500); };
const pair = async (p) => { const a = await snap(p); await p.getByText('2층', { exact: true }).first().click(); await p.waitForTimeout(4000); const b = await snap(p); await p.getByText('1층', { exact: true }).first().click(); await p.waitForTimeout(3000); return [a, b]; };
shots['after-drawer'] = async (p, w, ctx) => { await deco(p, ctx); await p.evaluate(DRAWER); };
shots['after-saved'] = async (p, w, ctx) => { await deco(p, ctx); await p.evaluate(DRAWER); await p.evaluate(TOAST, ['✓ 배치를 저장했어요 · 다온상점 사무실 배치 2026-12-21', '폴더 열기']); };
shots['after-preview'] = async (p, w, ctx) => { await inside(p, ctx); const [a, b] = await pair(p); await p.evaluate(MODAL, [a, b, w, 'ok']); };
shots['after-missing'] = async (p, w, ctx) => { await inside(p, ctx); const [a, b] = await pair(p); await p.evaluate(MODAL, [a, b, w, 'missing']); };
shots['after-wrong-file'] = async (p, w, ctx) => { await inside(p, ctx); await p.evaluate(MODAL, ['', '', w, 'wrong']); };
shots['after-empty-file'] = async (p, w, ctx) => { await inside(p, ctx); await p.evaluate(MODAL, ['', '', w, 'empty']); };
shots['after-too-big'] = async (p, w, ctx) => { await inside(p, ctx); const [a, b] = await pair(p); await p.evaluate(MODAL, [a, b, w, 'big']); };
shots['after-long-name'] = async (p, w, ctx) => { await inside(p, ctx); const [a, b] = await pair(p); await p.evaluate(MODAL, [a, b, w, 'longname']); };
shots['after-undo'] = async (p, w, ctx) => { await inside(p, ctx); await p.evaluate(TOAST, ['✓ 불러온 배치로 바꿨어요', '방금 전 배치로 되돌리기']); };
