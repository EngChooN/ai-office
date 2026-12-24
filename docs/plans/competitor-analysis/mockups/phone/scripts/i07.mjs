import { open, shot } from './lib.mjs';
const DIR = '07-first-task-examples';
const ADD = (o) => {
  const h = [...document.querySelectorAll('*')].filter(e => e.textContent.trim() === '첫 일 맡기기').pop();
  const card = h.parentElement;
  const input = card.querySelector('input,textarea');
  const A = ['휴무 안내문 초안 만들기', '휴무 메일 제목 세 개 뽑기', '고객에게 보낼 휴무 안내문 줄이기'];
  const B = ['휴무 안내 세 줄 쓰기', '메일 제목 짓기', '안내문 짧게 쓰기'];
  const L = o.b ? B : A;
  const box = document.createElement('div');
  box.style.cssText = 'display:flex;flex-direction:column;gap:8px;margin:4px 0 12px';
  box.innerHTML = '<div style="font-size:14px;line-height:20px;color:var(--muted-foreground);font-weight:600">눌러서 시작해 보세요</div>' + L.map((t, i) => `<button style="min-height:48px;text-align:left;padding:10px 16px;border-radius:16px;font-size:16px;line-height:24px;background:${o.pressed && i === 0 ? 'color-mix(in srgb,var(--primary) 14%,transparent)' : 'var(--fill)'};${o.pressed && i === 0 ? 'outline:2px solid var(--primary);' : ''}color:var(--foreground)">${t}</button>`).join('');
  let anchor = input; while (anchor.parentElement !== card) anchor = anchor.parentElement;
  anchor.after(box);
  // 첫 화면에서 세 예시가 아래 메뉴 위에 다 보이게: 빈 화면 안내를 한 줄로
  const desc = [...document.querySelectorAll('p,div')].filter(e => e.textContent.trim().startsWith('아래 칸에 맡길 일을') && e.children.length === 0).pop();
  if (desc) desc.textContent = '아래 칸에 적거나 예시를 눌러 보세요.';
  box.lastElementChild.id = 'mk-last';
  const sendBtn = [...card.querySelectorAll('button')].find(b => b.textContent.includes('맡기기'));
  if (o.noStaff) {
    const emp = [...card.querySelectorAll('*')].filter(e => e.textContent.trim().startsWith('받을 직원')).pop(); if (emp) { let x = emp; while (x.parentElement !== card) x = x.parentElement; x.style.display = 'none'; }
    if (sendBtn) sendBtn.style.display = 'none';
    const nb = document.createElement('div');
    nb.style.cssText = 'display:flex;flex-direction:column;gap:8px;padding:12px 16px;border-radius:16px;background:#fff3d6;color:#7a4f00;font-size:16px;line-height:24px;margin-bottom:8px';
    nb.id = 'mk-focus'; nb.innerHTML = '<b style="font-weight:650">아직 일할 직원이 없어요</b><div style="font-size:14px;line-height:20px">예시를 눌러 글은 채울 수 있어요. 맡기려면 먼저 직원을 한 명 들여 주세요.</div><button style="min-height:48px;border-radius:999px;background:var(--primary);color:var(--primary-foreground);font-size:16px;font-weight:600">직원 들이기</button>';
    box.before(nb);
  }
  if (o.result) {
    card.style.display = 'none';
    const empty = [...document.querySelectorAll('*')].filter(e => e.textContent.trim().startsWith('아직 맡긴 일이 없어요')).pop();
    let ec = empty; while (ec && ec.parentElement && !ec.parentElement.contains(card)) ec = ec.parentElement;
    const res = document.createElement('div');
    res.style.cssText = 'margin:0 16px 12px;padding:16px;border-radius:24px;background:var(--surface);box-shadow:var(--shadow-card);display:flex;flex-direction:column;gap:10px';
    res.innerHTML = `<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><span style="display:inline-flex;height:28px;align-items:center;padding:0 10px;border-radius:999px;background:#e3f4e8;color:#1f7a3d;font-size:14px;font-weight:600">끝남</span><span style="font-size:14px;color:var(--muted-foreground)">정리드 · 방금</span></div>
      <div style="font-size:18px;line-height:26px;font-weight:650">휴무 안내문 초안 만들기</div>
      <div style="border-radius:16px;background:var(--surface-2);padding:12px 16px;font-size:16px;line-height:24px">이번 금요일은 하루 쉬어 갑니다.<br>방문과 전화 상담은 월요일 오전 9시부터 다시 받아요.<br>남겨 주신 문의는 월요일에 차례로 답해 드릴게요.</div>
      <span style="align-self:flex-start;display:inline-flex;padding:2px 10px;border-radius:999px;background:#fff3d6;color:#8a5a00;font-size:14px;font-weight:600">초안만 작성 · 보내지 않았어요</span>
      <div style="display:flex;gap:8px"><button style="flex:1;min-height:48px;border-radius:999px;background:var(--fill);color:var(--primary);font-size:16px;font-weight:600">고쳐 달라</button><button style="flex:1;min-height:48px;border-radius:999px;background:var(--primary);color:var(--primary-foreground);font-size:16px;font-weight:600">복사하기</button></div>
      <div style="font-size:14px;line-height:20px;color:var(--muted-foreground)">첫 연습 끝! 다음 일도 아래 [새 업무]로 맡길 수 있어요.</div>`;
    (ec || card).before(res); if (ec) ec.style.display = 'none';
    return;
  }
  if (o.pressed) {
    const ta = document.createElement('div');
    ta.style.cssText = 'border-radius:20px;background:var(--fill);padding:12px 16px;font-size:16px;line-height:24px;outline:2px solid var(--primary)';
    ta.innerHTML = '금요일 하루 쉽니다. 고객에게 보여 줄 안내문을 세 줄로 써 주세요<div style="margin-top:8px"><span style="display:inline-flex;padding:2px 10px;border-radius:999px;background:#fff3d6;color:#8a5a00;font-size:14px;font-weight:600">초안만 작성 · 보내지 않아요</span></div>';
    anchor.style.display = 'none'; anchor.after(ta);
    const sb = document.createElement('button'); sb.textContent = '➤ 정리드에게 맡기기';
    sb.style.cssText = 'min-height:48px;padding:0 20px;border-radius:999px;background:var(--primary);color:var(--primary-foreground);font-size:16px;font-weight:600;align-self:flex-start;margin-top:8px';
    ta.after(sb);
    if (o.fail) { sb.textContent = '다시 시도'; const er = document.createElement('div'); er.style.cssText = 'color:#c0362c;font-size:14px;line-height:20px;margin-top:8px'; er.id = 'mk-focus'; er.textContent = '맡기지 못했어요. 적은 글은 그대로예요. PC 연결을 확인하고 다시 시도해 주세요.'; sb.before(er); }
    if (sendBtn) sendBtn.style.display = 'none';
  }
};
async function scene(name, o, w = 360, h = 800) {
  if (process.env.ONLY && !process.env.ONLY.split(',').some(k => name.includes(k))) return;
  const { b, p } = await open('fresh=1', w, h);
  
  if (o) await p.evaluate(ADD, o);
  if (o && o.focus) await p.evaluate(() => document.querySelector('#mk-focus').scrollIntoView({ block: 'center' }));
  if (o && o.end) await p.evaluate(() => { const t = document.querySelector('#mk-last'); const c = t.closest('div').parentElement; let card = t; for (let i = 0; i < 3; i++) card = card.parentElement; card.scrollIntoView({ block: 'end' }); [...document.querySelectorAll('*')].filter(e => { const y = getComputedStyle(e).overflowY; return (y === 'auto' || y === 'scroll') && e.contains(card); }).forEach(e => e.scrollTop += 120); });
  if (o && o.scroll) { await p.mouse.move(w / 2, h / 2); await p.mouse.wheel(0, o.scroll); await p.waitForTimeout(500); }
  await shot(p, DIR, name); await b.close();
}
await scene('before-360', null);
await scene('after-a-360', {});
await scene('after-a-360-end', { end: 1 });
await scene('after-b-360', { b: 1 });
await scene('after-a-pressed-360', { pressed: 1 });
await scene('after-a-320', { scroll: 420 }, 320, 640);
await scene('after-a-320-end', { end: 1 }, 320, 640);
// 2차 보충(이디자 검수 7번)
await scene('after-no-staff-360', { noStaff: 1, focus: 1 });
await scene('after-a-fail-360', { pressed: 1, fail: 1, focus: 1 });
await scene('after-a-result-360', { result: 1 });
