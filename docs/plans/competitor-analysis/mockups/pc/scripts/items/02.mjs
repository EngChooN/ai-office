export const slug = 'keep-awake';
const go = async (p, ctx) => { await ctx.view(p, 'settings');
  await p.evaluate(() => { const e = [...document.querySelectorAll('*')].find(d => d.children.length === 0 && d.textContent === '밖에서도 쓸 수 있어요'); e.scrollIntoView({ block: 'center' }); }); await p.waitForTimeout(400); };
const ADD = ([mode, w]) => {
  const leaf = [...document.querySelectorAll('*')].find(d => d.children.length === 0 && d.textContent === '밖에서도 쓸 수 있어요');
  const row = leaf.parentElement.parentElement.parentElement;
  const n = row.cloneNode(true);
  n.style.borderTop = '1px solid var(--line)';
  const ic = n.querySelector('span > span'); ic.style.background = '#5856d6';
  ic.innerHTML = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';
  n.querySelector('b').textContent = '연결 중 PC 잠들지 않게 하기';
  n.querySelector('b + span').textContent = '자리를 비워도 폰 지시와 예약을 받을 수 있어요';
  const right = n.children[1]; right.querySelector('span.text-muted-foreground')?.remove();
  const sw = right.querySelector('[role=switch]');
  const offSw = document.querySelector('[data-slot=work-mode-row] [data-slot=switch]');
  if (mode !== 'on') { const o = offSw.cloneNode(true); o.className = sw.className; o.setAttribute('class', offSw.getAttribute('class')); sw.replaceWith(o); }
  const note = n.children[2];
  if (mode === 'on') note.innerHTML = '<div style="margin-top:8px;padding:10px 12px;border-radius:12px;background:#fff6e5;color:#7a4b00;font-size:13px;line-height:20px">노트북은 배터리가 더 닳아요. 뚜껑을 닫거나 PC를 끄면 멈춰요.</div>';
  if (mode === 'disabled') { n.style.opacity = '0.45'; note.innerHTML = '<div style="margin-top:4px;font-size:13px;color:var(--muted-foreground)">🔒 폰 연결을 켜면 쓸 수 있어요</div>';
    const ps = row.querySelector('[role=switch]'); const o = offSw.cloneNode(true); ps.replaceWith(o); row.querySelector('.text-muted-foreground.text-sm')?.remove(); }
  row.after(n);
  if (mode === 'on') { // 설정 밖 표시(안 B): 왼쪽 아래 연결 줄에 작은 표시
    const sub = document.querySelector('[data-connect-entry=menu] .text-pretty');
    sub.innerHTML = sub.textContent + '<br><span style="display:inline-flex;align-items:center;gap:4px;margin-top:2px;padding:0 6px;border-radius:999px;background:#ecebff;color:#4b49b8;font-weight:600">☾ 잠자기 방지 중</span>';
  }
};
export const shots = {
  before: async (p, w, ctx) => { await go(p, ctx); },
  'after-off': async (p, w, ctx) => { await go(p, ctx); await p.evaluate(ADD, ['off', w]); },
  'after-on': async (p, w, ctx) => { await go(p, ctx); await p.evaluate(ADD, ['on', w]); },
  'after-phone-off': async (p, w, ctx) => { await go(p, ctx); await p.evaluate(ADD, ['disabled', w]); },
};
