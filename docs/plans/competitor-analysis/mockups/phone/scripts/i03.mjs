import { open, shot, hideIsland } from './lib.mjs';
const DIR = '03-office-bubble-answer';
async function office(w = 360, h = 800) {
  const { b, p } = await open('holiday=1', w, h);
  await p.getByText('사무실 보기').first().click(); await p.waitForTimeout(2500);
  await p.getByRole('button', { name: '들어가기', exact: true }).click(); await p.waitForTimeout(2500);
  await p.getByRole('button', { name: '2층', exact: true }).first().click(); await p.waitForTimeout(1500);
  for (let i = 0; i < 3; i++) { await p.getByRole('button', { name: '크게', exact: true }).last().click(); await p.waitForTimeout(700); }
  await p.waitForTimeout(800);
  await hideIsland(p);
  return { b, p };
}
// 말풍선 위치(CSS px, 360폭 기준) — 캔버스 그림이라 측정값
const BUB = { x: 245, y: 317 };
const SHEET = (o) => {
  const css = `
  .mk-dim{position:fixed;inset:0;background:rgba(0,0,0,.18);z-index:9998}
  .mk-sheet{position:fixed;left:0;right:0;bottom:0;z-index:9999;max-height:85vh;overflow:auto;border-radius:28px 28px 0 0;
    background:rgba(250,250,252,.86);backdrop-filter:blur(30px) saturate(180%);-webkit-backdrop-filter:blur(30px) saturate(180%);
    box-shadow:0 -8px 32px rgba(0,0,0,.18);padding:8px 16px calc(16px + env(safe-area-inset-bottom));font-family:inherit;color:#1c1c1e}
  .mk-grab{width:36px;height:5px;border-radius:3px;background:rgba(60,60,67,.3);margin:0 auto 4px}
  .mk-head{display:flex;align-items:center;gap:10px;min-height:56px}
  .mk-head b{font-size:18px;line-height:26px;font-weight:700;flex:1}
  .mk-x{min-width:48px;min-height:48px;border-radius:999px;background:rgba(120,120,128,.16);font-size:16px;font-weight:600;padding:0 14px}
  .mk-sub{font-size:14px;line-height:20px;color:#6b6b72;margin-top:4px}
  .mk-q{font-size:18px;line-height:26px;font-weight:600;margin:4px 0 12px}
  .mk-opts{display:flex;flex-direction:column;gap:8px;margin-bottom:12px}
  .mk-opt{min-height:48px;border-radius:14px;background:#fff;text-align:left;padding:0 16px;font-size:16px;border:1px solid rgba(60,60,67,.12)}
  .mk-lab{font-size:14px;font-weight:600;color:#6b6b72;margin:4px 0 6px}
  .mk-in{width:100%;min-height:72px;border-radius:14px;background:#fff;border:1px solid rgba(60,60,67,.18);padding:12px;font-size:16px;line-height:24px;resize:none;outline:none}
  .mk-in:focus{border:2px solid #1d63d6}
  .mk-row{display:flex;gap:8px;margin-top:12px;min-height:64px;align-items:center}
  .mk-b{flex:1;min-height:48px;border-radius:999px;font-size:16px;font-weight:600;background:rgba(120,120,128,.16)}
  .mk-p{background:#1d63d6;color:#fff}
  .mk-p[disabled]{background:rgba(120,120,128,.16);color:#a0a0a8}
  .mk-item{display:flex;align-items:center;min-height:56px;border-radius:14px;background:#fff;padding:8px 16px;font-size:16px;line-height:24px;margin-bottom:8px;border:1px solid rgba(60,60,67,.12)}
  .mk-item span{flex:1}
  .mk-toast{position:fixed;left:50%;transform:translateX(-50%);bottom:110px;z-index:10000;background:rgba(28,28,30,.92);color:#fff;border-radius:999px;padding:12px 20px;font-size:16px;font-weight:600;white-space:nowrap}
  .mk-hit{position:fixed;z-index:10001;border:2px dashed #e5484d;border-radius:6px;pointer-events:none}
  .mk-hitlab{position:fixed;z-index:10001;background:#e5484d;color:#fff;font-size:12px;font-weight:700;border-radius:6px;padding:2px 6px}
  `;
  const st = document.createElement('style'); st.textContent = css; document.head.append(st);
  if (o.hit) {
    const h = document.createElement('div'); h.className = 'mk-hit'; Object.assign(h.style, { left: o.bx - 24 + 'px', top: o.by - 24 + 'px', width: '48px', height: '48px' }); document.body.append(h);
    const l = document.createElement('div'); l.className = 'mk-hitlab'; l.textContent = '누르는 곳 48×48 (설명용 점선)'; Object.assign(l.style, { left: o.bx - 110 + 'px', top: o.by + 30 + 'px' }); document.body.append(l);
    return;
  }
  if (o.sent) { const t = document.createElement('div'); t.className = 'mk-toast'; t.textContent = '✓ 김기획에게 답변을 전달했어요'; document.body.append(t); return; }
  const dim = document.createElement('div'); dim.className = 'mk-dim'; document.body.append(dim);
  const s = document.createElement('div'); s.className = 'mk-sheet'; s.setAttribute('role', 'dialog');
  const head = (t) => `<div class="mk-grab"></div><div class="mk-head"><b>${t}</b><button class="mk-x">닫기</button></div>`;
  if (o.two) {
    s.innerHTML = head('김기획 · 답변 대기 2건') + `<div class="mk-sub" style="margin:-6px 0 12px">휴무 안내문</div>
      <div class="mk-item"><span>다시 여는 날이 언제인가요?</span>›</div>
      <div class="mk-item"><span>전화 상담도 쉬나요?</span>›</div>
      <div class="mk-sub">고르면 이 판에서 바로 답해요</div>`;
  } else if (o.done) {
    s.innerHTML = head('김기획 · 답변 대기') + `<div style="padding:24px 0;font-size:16px;line-height:24px">이미 처리됐어요. 다른 곳에서 먼저 답했을 수 있어요.</div><div class="mk-row"><button class="mk-b">닫기</button></div>`;
  } else {
    s.innerHTML = head('김기획 · 답변 대기') + `<div class="mk-sub" style="margin-top:-6px">휴무 안내문</div>
      <div class="mk-q">다시 여는 날이 언제인가요?</div>
      ${o.long ? '<div style="font-size:16px;line-height:24px;margin:-4px 0 12px">안내문 끝에 다시 여는 날을 적으려고 해요. 월요일 오전에 여는지, 오후에 여는지에 따라 고객 문의 답변 시각도 같이 바꿔야 해요. 정해진 시간이 없으면 직접 적어 주세요. 전화 상담 시작 시각이 다르면 그것도 함께 알려 주세요.</div>' : ''}
      <div class="mk-opts"><button class="mk-opt">월요일 오전 9시</button><button class="mk-opt">월요일 오후 1시</button></div>
      <div class="mk-lab">직접 답하기</div>
      <textarea class="mk-in" placeholder="예: 월요일 오전 9시입니다.">${o.typed || ''}</textarea>
      ${o.fail ? '<div style="color:#c0362c;font-size:14px;margin-top:6px">답변을 보내지 못했어요. 쓴 답은 그대로 있어요.</div>' : ''}
      <div class="mk-row"><button class="mk-b">나중에</button><button class="mk-b mk-p" ${o.typed ? '' : 'disabled'}>${o.fail ? '다시 시도' : '답변 보내기'}</button></div>`;
  }
  document.body.append(s);
  if (o.focus) { const t = s.querySelector('textarea'); t.focus(); s.scrollTop = 9999; }
};
async function scene(name, o = {}, w = 360, h = 800) {
  const { b, p } = await office(w, h);
  await p.evaluate(SHEET, { ...o, bx: BUB.x, by: BUB.y });
  await shot(p, DIR, name);
  await b.close();
}
// 지금: 확대한 사무실(말풍선은 작고, 눌러도 아무것도 안 뜸)
{ const { b, p } = await office(); await shot(p, DIR, 'before-360'); await p.touchscreen.tap(BUB.x, BUB.y); await p.waitForTimeout(1200); await shot(p, DIR, 'before-tap-360'); await b.close(); }
await scene('after-hit-360', { hit: 1 });
await scene('after-360', {});
await scene('after-typed-360', { typed: '월요일 오전 9시입니다.' });
await scene('after-keyboard-360', { typed: '월요일 오전 9시입니다.', focus: 1 }, 360, 470);
await scene('after-long-360', { long: 1 });
await scene('after-two-360', { two: 1 });
await scene('after-sent-360', { sent: 1 });
await scene('after-fail-360', { typed: '월요일 오전 9시입니다.', fail: 1 });
await scene('after-done-360', { done: 1 });
await scene('after-320', {}, 320, 640);
await scene('after-zoom200-360', { typed: '월요일 오전 9시입니다.' }, 180, 400);
