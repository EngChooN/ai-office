export const slug = 'keep-awake';
const go = async (p, ctx) => { // 설정은 '간단히' 보기로 (고른 보기를 기억하므로 다른 촬영이 바꿔 둬도 같게)
  await p.evaluate(() => localStorage.setItem('ai-office.settingsView', 'simple')); await ctx.view(p, 'today'); await ctx.view(p, 'settings');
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
  if (mode !== 'on' && mode !== 'on-nomark') { const o = offSw.cloneNode(true); o.className = sw.className; o.setAttribute('class', offSw.getAttribute('class')); sw.replaceWith(o); }
  const note = n.children[2];
  // 켜짐 주의: 1400은 한 줄, 1024는 배터리·덮개를 두 줄로 나눔 (검수 2번)
  if (mode === 'on' || mode === 'on-nomark') note.innerHTML = '<div style="margin-top:8px;padding:10px 12px;border-radius:12px;background:#fff6e5;color:#7a4b00;font-size:14px;line-height:22px">'
    + (w <= 1024 ? '<div>· 노트북은 배터리가 더 닳아요.</div><div>· 뚜껑을 닫거나 PC를 끄면 멈춰요.</div>' : '노트북은 배터리가 더 닳아요. 뚜껑을 닫거나 PC를 끄면 멈춰요.') + '</div>';
  // 켜기 실패: 스위치는 이전 상태(꺼짐)로 돌아가고 [다시 시도]
  if (mode === 'fail') note.innerHTML = '<div role="alert" style="margin-top:8px;display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:8px 8px 8px 12px;border-radius:12px;background:#fdecea;color:#8f2219;font-size:14px;line-height:22px"><span style="flex:1;min-width:200px"><b style="font-weight:700">설정을 바꾸지 못했어요.</b> 지금은 꺼져 있어요.</span><button style="min-height:40px;padding:0 16px;border-radius:999px;background:#fff;color:#1c1c1e;font-weight:600;font-size:14px;box-shadow:0 0 0 1px rgba(0,0,0,.08)">↻ 다시 시도</button></div>';
  if (mode === 'disabled') { n.style.opacity = '0.45'; note.innerHTML = '<div style="margin-top:4px;font-size:14px;color:var(--muted-foreground)">🔒 폰 연결을 켜면 쓸 수 있어요</div>';
    const ps = row.querySelector('[role=switch]'); const o = offSw.cloneNode(true); ps.replaceWith(o); row.querySelector('.text-muted-foreground.text-sm')?.remove(); }
  row.after(n);
  if (mode === 'on') { // 설정 밖 표시 안 (MARK와 같은 내용 — evaluate는 함수 하나만 넘어가서 안에 둠)
    const sub = document.querySelector('[data-connect-entry=menu] .text-pretty');
    sub.innerHTML = sub.textContent + '<br><span style="display:inline-flex;align-items:center;gap:4px;margin-top:4px;padding:2px 8px;border-radius:999px;background:#ecebff;color:#4b49b8;font-weight:600;font-size:14px;line-height:20px">☾ 잠자기 방지 중</span>';
    const nav = [...document.querySelectorAll('nav, aside *')].find(e => /auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 2 && e.textContent.includes('설정')); if (nav) nav.scrollTop = nav.scrollHeight;
  }
};
// 설정 밖 표시 안: 왼쪽 아래 '휴대폰·PC 연결' 줄 아래에 '잠자기 방지 중' (14px)
const MARK = () => {
  const sub = document.querySelector('[data-connect-entry=menu] .text-pretty');
  sub.innerHTML = sub.textContent + '<br><span style="display:inline-flex;align-items:center;gap:4px;margin-top:4px;padding:2px 8px;border-radius:999px;background:#ecebff;color:#4b49b8;font-weight:600;font-size:14px;line-height:20px">☾ 잠자기 방지 중</span>';
  // 한 줄 늘어난 만큼 1024에선 메뉴 목록이 넘친다 — 앱처럼 지금 메뉴(설정)가 다 보이게 목록 끝으로
  const nav = [...document.querySelectorAll('nav, aside *')].find(e => /auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 2 && e.textContent.includes('설정')); if (nav) nav.scrollTop = nav.scrollHeight;
};
export const shots = {
  before: async (p, w, ctx) => { await go(p, ctx); },
  'after-off': async (p, w, ctx) => { await go(p, ctx); await p.evaluate(ADD, ['off', w]); },
  'after-on': async (p, w, ctx) => { await go(p, ctx); await p.evaluate(ADD, ['on', w]); },
  'after-phone-off': async (p, w, ctx) => { await go(p, ctx); await p.evaluate(ADD, ['disabled', w]); },
  // 설정 밖 표시 없는 안 (after-on과 나란히)
  'after-on-nomark': async (p, w, ctx) => { await go(p, ctx); await p.evaluate(ADD, ['on-nomark', w]); },
  // 설정 밖(일정 화면)에서 본 왼쪽 아래: 표시 있는 안 / 없는 안
  'after-outside-mark': async (p, w, ctx) => { await ctx.view(p, 'schedule'); await p.evaluate(MARK); },
  'after-outside-nomark': async (p, w, ctx) => { await ctx.view(p, 'schedule'); },
  // 켜기 실패: 꺼짐으로 돌아가고 [다시 시도]
  'after-fail': async (p, w, ctx) => { await go(p, ctx); await p.evaluate(ADD, ['fail', w]); },
};

// 시험용: ONLY=장면1,장면2 로 일부만 다시 찍기 (평소엔 전체)
if (process.env.ONLY) for (const k of Object.keys(shots)) if (!process.env.ONLY.split(',').includes(k)) shots[k] = null;
