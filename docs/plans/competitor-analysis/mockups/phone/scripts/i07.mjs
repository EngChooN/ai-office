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
  if (o.pressed) {
    const ta = document.createElement('div');
    ta.style.cssText = 'border-radius:20px;background:var(--fill);padding:12px 16px;font-size:16px;line-height:24px;outline:2px solid var(--primary)';
    ta.innerHTML = '금요일 하루 쉽니다. 고객에게 보여 줄 안내문을 세 줄로 써 주세요<div style="margin-top:8px"><span style="display:inline-flex;padding:2px 10px;border-radius:999px;background:#fff3d6;color:#8a5a00;font-size:14px;font-weight:600">초안만 작성 · 보내지 않아요</span></div>';
    anchor.style.display = 'none'; anchor.after(ta);
    const sb = document.createElement('button'); sb.textContent = '➤ 정리드에게 맡기기';
    sb.style.cssText = 'min-height:48px;padding:0 20px;border-radius:999px;background:var(--primary);color:var(--primary-foreground);font-size:16px;font-weight:600;align-self:flex-start;margin-top:8px';
    ta.after(sb);
  }
};
async function scene(name, o, w = 360, h = 800) {
  const { b, p } = await open('fresh=1', w, h);
  
  if (o) await p.evaluate(ADD, o);
  if (o && o.scroll) { await p.mouse.move(w / 2, h / 2); await p.mouse.wheel(0, o.scroll); await p.waitForTimeout(500); }
  await shot(p, DIR, name); await b.close();
}
await scene('after-a-pressed-360', { pressed: 1 });
await scene('after-a-320', { scroll: 420 }, 320, 640);
