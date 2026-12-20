export const slug = 'connect-by-place';
const openGuide = async (p) => { await p.locator('[data-connect-entry=menu]').first().click(); await p.waitForTimeout(900); };
export const shots = {
  'before-pick': async (p, w, ctx) => { await ctx.view(p, 'today'); await openGuide(p); },
  'before-phone': async (p, w, ctx) => { await ctx.view(p, 'today'); await openGuide(p); await p.locator('[role=dialog]').getByText('휴대폰 연결', { exact: true }).first().click(); await p.waitForTimeout(900); },
};
const phone = async (p, ctx) => { await ctx.view(p, 'today'); await openGuide(p); await p.locator('[role=dialog]').getByText('휴대폰 연결', { exact: true }).first().click(); await p.waitForTimeout(900); };
const PLACE = ([mode, w]) => {
  const h = [...document.querySelectorAll('*')].filter(e => e.textContent.trim() === '휴대폰으로 사무실을 열어요').pop();
  const pc = [...document.querySelectorAll('*')].filter(e => e.textContent.trim() === '내 PC').pop();
  const dlg = h.closest('[role=dialog]') || document.body;
  let a = h; while (a && !a.contains(pc)) a = a.parentElement;
  const links = [...dlg.querySelectorAll('button,a')].find(b => b.textContent.includes('집 와이파이에서만'))?.parentElement;
  const wide = w > 1100;
  const card = (title, sub, sel) => `<div role="button" style="flex:1 1 0;min-width:0;border-radius:20px;padding:16px 18px;background:${sel ? 'rgba(47,111,224,.08)' : 'rgba(255,255,255,.7)'};border:2px solid ${sel ? '#2f6fe0' : 'rgba(0,0,0,.06)'}"><div style="font-size:17px;font-weight:700;line-height:24px">${title}</div><div style="margin-top:6px;font-size:14px;line-height:21px;color:var(--muted-foreground)">${sub}</div></div>`;
  const step = (n, t) => `<div style="display:flex;gap:10px;align-items:flex-start;font-size:15px;line-height:22px"><span style="flex:none;width:24px;height:24px;border-radius:99px;background:#2f6fe0;color:#fff;font-size:13px;font-weight:700;display:grid;place-items:center">${n}</span><span>${t}</span></div>`;
  let body = `<div style="font-size:22px;font-weight:700;line-height:30px">어디에서 쓰실 건가요?</div><div style="margin-top:6px;font-size:15px;color:var(--muted-foreground)">고른 곳에 맞춰 준비할 일만 보여 드려요. 나중에 바꿀 수 있어요.</div>
   <div style="display:flex;${wide ? '' : 'flex-direction:column;'}gap:12px;margin-top:16px">${card('📶 지금 같은 와이파이에 있어요', '집·사무실처럼 PC와 폰이 같은 와이파이일 때. 따로 설치할 것 없어요', mode === 'wifi')}${card('🌍 밖에서도 쓸래요', '카페·지하철에서도 결재하고 싶을 때. 연결 도구를 하나 더 깔아요', mode === 'out')}</div>`;
  if (mode === 'wifi') body += `<div style="margin-top:16px;display:flex;flex-direction:column;gap:10px">${step(1, '폰으로 QR 찍기 <span style="color:var(--muted-foreground);font-size:13px">· QR은 5분 안에 찍어 주세요</span>')}${step(2, 'PC에서 새 폰 허락 <span style="color:var(--muted-foreground);font-size:13px">· 2분 안에 허락해 주세요</span>')}${step(3, '폰에서 사무실 이름 확인')}</div><div style="margin-top:10px;font-size:13px;color:var(--muted-foreground)">PC는 켜 두세요. 와이파이를 벗어나면 폰에서 사무실이 안 보여요.</div>`;
  if (mode === 'out') body += `<div style="margin-top:16px;border-radius:16px;background:#fff6e5;padding:12px 14px;font-size:14px;line-height:21px;color:#5c3d00"><b>연결 도구가 하나 더 필요해요.</b> PC와 폰에 Tailscale을 설치하고 같은 계정으로 로그인해 주세요. 설치 시간은 환경에 따라 달라요.</div><div style="margin-top:12px;display:flex;flex-direction:column;gap:10px">${step(1, 'PC와 폰에 Tailscale 설치·로그인')}${step(2, '폰으로 QR 찍기')}${step(3, 'PC에서 새 폰 허락')}${step(4, '폰에서 사무실 이름 확인')}</div>`;
  if (mode === 'expired') body = `<div style="font-size:22px;font-weight:700">QR 찍기</div><div style="margin-top:14px;display:flex;gap:18px;align-items:center;${wide ? '' : 'flex-direction:column;align-items:flex-start'}"><div style="width:180px;height:180px;border-radius:16px;background:repeating-conic-gradient(#ccc 0 25%,#eee 0 50%) 0 0/24px 24px;opacity:.35;display:grid;place-items:center"></div><div><div style="font-size:17px;font-weight:700;color:#c0362c">시간이 지났어요</div><div style="margin-top:4px;font-size:14px;color:var(--muted-foreground)">QR은 5분 동안만 쓸 수 있어요. 새로 만들어 찍어 주세요.</div><div style="margin-top:12px"><span style="display:inline-flex;min-height:44px;align-items:center;padding:0 20px;border-radius:999px;background:#2f6fe0;color:#fff;font-weight:600">QR 다시 만들기</span></div></div></div>`;
  a.innerHTML = `<div style="grid-column:1/-1;width:100%">${body}</div>`; a.style.display = 'block';
  if (links) links.style.display = 'none';
  const start = [...dlg.querySelectorAll('button')].find(b => b.textContent.trim() === '시작하기'); if (start) { if (mode === 'pick' || mode === 'expired') { start.style.opacity = mode === 'pick' ? '.45' : '0'; } start.lastChild && (start.lastChild.textContent = mode === 'out' ? '설치했어요, 다음' : '다음'); }
};
shots['after-pick'] = async (p, w, ctx) => { await phone(p, ctx); await p.evaluate(PLACE, ['pick', w]); };
shots['after-wifi'] = async (p, w, ctx) => { await phone(p, ctx); await p.evaluate(PLACE, ['wifi', w]); };
shots['after-outside'] = async (p, w, ctx) => { await phone(p, ctx); await p.evaluate(PLACE, ['out', w]); };
shots['after-qr-expired'] = async (p, w, ctx) => { await phone(p, ctx); await p.evaluate(PLACE, ['expired', w]); };
