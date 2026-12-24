export const slug = 'company-info';
const all = async (p, ctx) => { await ctx.view(p, 'settings'); await p.waitForTimeout(700); await p.getByText('모두 보기', { exact: true }).first().click(); await p.waitForTimeout(900); };
export const shots = {
  'before-settings': async (p, w, ctx) => { await all(p, ctx); },
  'before-refdocs': async (p, w, ctx) => { await ctx.view(p, 'org'); await p.waitForTimeout(900); const v = p.getByText('먼저 읽을 문서').locator('visible=true'); console.log('vis', await v.count()); if (await v.count()) await v.first().click(); else await p.evaluate(() => [...document.querySelectorAll('button')].find(b => b.textContent.includes('먼저 읽을 문서'))?.click()); await p.waitForTimeout(900); },
};
const COMPANY = ([mode, w]) => {
  const hd = [...document.querySelectorAll('*')].find(e => e.children.length === 0 && e.textContent.trim() === 'AI와 비서');
  const card0 = [...document.querySelectorAll('*')].find(e => e.children.length === 0 && e.textContent.trim() === '언어').closest('div[class*=rounded]');
  let card = card0; while (card && !(card.parentElement && card.parentElement.contains(hd))) card = card.parentElement;
  const hd2 = hd.cloneNode(true); hd2.textContent = '우리 회사';
  const wide = w > 1100; const filled = mode !== 'empty';
  const V = { name: '다온상점', job: '생활용품 판매', cust: '매장 방문 고객', tone: '휴무 안내는 짧고 정중하게.' };
  if (mode === 'long') V.tone = ['휴무 안내는 짧고 정중하게.', '고객을 부를 때는 "고객님"이라고 써 주세요.', '가격·할인 이야기는 하지 말아 주세요.', '다시 여는 날과 문의 방법만 알려 주세요.', '문장 끝은 "~합니다"로 맞춰 주세요.', '이모티콘은 쓰지 않아요.', '첫 줄에 휴무 날짜를 먼저 적어 주세요.', '마지막 줄은 "이용에 참고해 주세요."로 끝내 주세요.', '매장 전화번호는 02-000-0000이에요.'].join('<br>');
  const field = (label, key, ph, rows) => `<label style="display:block;min-width:0"><span style="display:block;font-size:14px;line-height:20px;font-weight:600;margin-bottom:6px">${label}</span>${rows ? `<div class="mock-scroll" style="min-height:${rows * 22 + 20}px;max-height:${6 * 22 + 20}px;overflow-y:scroll;border-radius:14px;background:rgba(120,120,128,.1);padding:10px 14px;font-size:15px;line-height:22px;color:${filled ? 'inherit' : 'var(--muted-foreground)'}">${filled ? V[key] : '예: ' + ph}</div>` : `<div style="min-height:44px;display:flex;align-items:center;border-radius:999px;background:rgba(120,120,128,.1);padding:0 16px;font-size:15px;color:${filled ? 'inherit' : 'var(--muted-foreground)'}">${filled ? V[key] : '예: ' + ph}</div>`}</label>`;
  const box = document.createElement('div'); box.className = card.className; const cs = getComputedStyle(card0); box.style.cssText = `background:${cs.backgroundColor === 'rgba(0, 0, 0, 0)' ? '#fff' : cs.backgroundColor};border-radius:${cs.borderRadius};box-shadow:${cs.boxShadow}`;
  const n = (V.name + V.job + V.cust + V.tone.replace(/<br>/g, '\n')).length;
  if (!document.getElementById('mock-scroll-css')) document.head.insertAdjacentHTML('beforeend', '<style id="mock-scroll-css">.mock-scroll::-webkit-scrollbar{width:10px}.mock-scroll::-webkit-scrollbar-thumb{background:rgba(60,60,67,.35);border-radius:99px;border:2px solid transparent;background-clip:padding-box}.mock-scroll::-webkit-scrollbar-track{background:transparent}</style>');
  box.innerHTML = `<div style="padding:18px 20px">
    <div style="font-size:14px;color:var(--muted-foreground);margin-bottom:14px">여기 적어 두면 직원에게 매번 설명하지 않아도 돼요. 모든 직원이 일을 시작할 때 먼저 읽어요.</div>
    <div style="display:grid;grid-template-columns:${wide ? '1fr 1fr' : '1fr'};gap:14px">${field('회사 이름', 'name', '다온상점')}${field('하는 일', 'job', '생활용품 판매')}</div>
    <div style="display:grid;gap:14px;margin-top:14px">${field('고객', 'cust', '매장 방문 고객')}${field('말투', 'tone', '휴무 안내는 짧고 정중하게', 3)}</div>
    <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;margin-top:14px">
      <span style="min-height:40px;display:inline-flex;align-items:center;padding:0 18px;border-radius:999px;background:#2f6fe0;color:#fff;font-weight:600;font-size:14px;${filled ? '' : 'opacity:.4'}">저장</span>
      <span style="font-size:14px;line-height:20px;color:var(--muted-foreground)">지금 ${filled ? n : 0}자 · 길게 적을수록 AI 사용량이 늘어요</span>
      ${mode === 'saved' ? '<span style="font-size:14px;line-height:20px;font-weight:600;color:#1d7a3a">✓ 저장했어요. 다음 대화부터 적용돼요. 진행 중인 일에는 반영되지 않아요.</span>' : ''}
      </div>${mode === 'fail' ? '<div role="alert" style="display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin-top:10px;padding:10px 12px;border-radius:12px;background:rgba(229,72,77,.08)"><span style="font-size:14px;line-height:20px;font-weight:600;color:#c0362c">저장하지 못했어요. 적은 내용은 그대로예요.</span><span style="min-height:40px;display:inline-flex;align-items:center;padding:0 16px;border-radius:999px;background:rgba(120,120,128,.14);font-weight:600;font-size:14px">다시 시도</span></div>' : ''}</div>`;
  hd.before(hd2); hd2.after(box);
  hd2.scrollIntoView({ block: 'start' }); let a = hd2.parentElement; while (a && !(a.scrollHeight > a.clientHeight + 5 && /auto|scroll/.test(getComputedStyle(a).overflowY))) a = a.parentElement; if (a) a.scrollTop -= 130;
};
const REF = () => { const empty = [...document.querySelectorAll('*')].filter(d => d.textContent.trim().startsWith('아직 없어요. 일을 시작하기 전에')).pop();
  empty.insertAdjacentHTML('beforebegin', `<div style="display:flex;align-items:center;gap:10px;padding:10px 14px;border-radius:14px;background:rgba(47,111,224,.08);margin-bottom:8px"><span style="font-size:18px">🏢</span><div style="flex:1;min-width:0"><div style="font-size:14px;font-weight:700">우리 회사 정보 <span style="margin-left:6px;padding:1px 8px;border-radius:999px;background:#e8f4ea;color:#1d7a3a;font-size:14px">사용 중</span></div><div style="font-size:14px;line-height:20px;color:var(--muted-foreground)">다온상점 · 생활용품 판매 · 모든 직원이 먼저 읽어요</div></div><span style="font-size:14px;font-weight:600;color:#1f5bd6;min-height:40px;display:inline-flex;align-items:center">설정에서 바꾸기</span></div>`); };
const ONBOARD = ([w]) => { const back = document.createElement('div'); back.style.cssText = 'position:fixed;inset:0;z-index:65;background:rgba(0,0,0,.28);display:grid;place-items:center';
  const f = (l, ph, rows) => `<label style="display:block"><span style="display:block;font-size:14px;line-height:20px;font-weight:600;margin-bottom:6px">${l}</span><div style="min-height:${rows ? 86 : 44}px;display:flex;align-items:${rows ? 'flex-start' : 'center'};border-radius:${rows ? 14 : 999}px;background:rgba(120,120,128,.1);padding:${rows ? '10px 14px' : '0 16px'};font-size:15px;color:var(--muted-foreground)">예: ${ph}</div></label>`;
  back.innerHTML = `<div style="width:${w > 1100 ? 560 : 520}px;border-radius:28px;padding:24px;background:rgba(255,255,255,.95);box-shadow:0 30px 60px -20px rgba(0,0,0,.45)"><div style="font-size:14px;line-height:20px;font-weight:700;color:#1f5bd6">처음 시작하기 · 3/4</div><div style="font-size:22px;font-weight:700;margin-top:4px">우리 회사를 알려 주세요</div><div style="font-size:14px;color:var(--muted-foreground);margin:6px 0 16px">한 번 적어 두면 모든 직원이 알고 일해요. 나중에 설정에서 바꿀 수 있어요.</div><div style="display:grid;gap:12px">${f('회사 이름', '다온상점')}${f('하는 일', '생활용품 판매')}${f('고객', '매장 방문 고객')}${f('말투', '휴무 안내는 짧고 정중하게', 1)}</div><div style="display:flex;justify-content:flex-end;gap:8px;margin-top:18px"><span style="min-height:44px;display:inline-flex;align-items:center;padding:0 18px;border-radius:999px;background:rgba(120,120,128,.14);font-weight:600">나중에</span><span style="min-height:44px;display:inline-flex;align-items:center;padding:0 18px;border-radius:999px;background:#2f6fe0;color:#fff;font-weight:600">다음</span></div></div>`;
  document.body.append(back); };
shots['after-empty'] = async (p, w, ctx) => { await all(p, ctx); await p.evaluate(COMPANY, ['empty', w]); };
shots['after-saved'] = async (p, w, ctx) => { await all(p, ctx); await p.evaluate(COMPANY, ['saved', w]); };
shots['after-long'] = async (p, w, ctx) => { await all(p, ctx); await p.evaluate(COMPANY, ['long', w]); };
shots['after-fail'] = async (p, w, ctx) => { await all(p, ctx); await p.evaluate(COMPANY, ['fail', w]); };
shots['after-refdocs'] = async (p, w, ctx) => { await shots['before-refdocs'](p, w, ctx); await p.evaluate(REF); };
shots['after-onboarding'] = async (p, w, ctx) => { await ctx.view(p, 'today'); await p.evaluate(ONBOARD, [w]); };
