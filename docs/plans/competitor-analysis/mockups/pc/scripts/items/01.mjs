export const slug = 'approval-mail';
const pick = async (p, ctx) => {
  await ctx.view(p, 'dashboard'); await ctx.view(p, 'today');
  await p.evaluate(() => document.querySelector('[role=status] button[aria-label], [data-toast] button')?.click());
  const row = p.locator('text=hana@example.com').first(); await row.click(); await p.waitForTimeout(500);
};
const CUT = `(() => {
  // 위 알림 숨김
  document.querySelectorAll('div').forEach(d => { if (/허락을 물어요/.test(d.textContent) && d.getBoundingClientRect().top < 60 && d.getBoundingClientRect().height < 60) d.style.visibility='hidden'; });
})()`;
const shotsAfter = async (p, w, ctx) => { await pick(p, ctx); await p.evaluate(CUT); await p.evaluate(AFTER, w); };
export const shots = {
  before: async (p, w, ctx) => { await pick(p, ctx); await p.evaluate(CUT);
    await p.evaluate(() => { const d=[...document.querySelectorAll('details')].find(x=>x.textContent.includes('실행할 명령')); if (d) d.open = true; }); },
  after: null,
};
const AFTER = (w) => {
  const T = '휴무 안내문 · 고객 3명에게 메일 발송';
  const h2 = [...document.querySelectorAll('h2')].find(h => h.textContent.startsWith('{"to"'));
  // 왼쪽 목록 줄
  [...document.querySelectorAll('*')].filter(e => e.children.length === 0 && e.textContent.startsWith('{"to"')).forEach(e => { e.textContent = T; });
  const sec = h2.closest('section');
  h2.innerHTML = w <= 1024 ? '휴무 안내문<br>고객 3명에게 메일 발송' : T;
  const meta = h2.nextElementSibling;
  const badge = meta.querySelector('[data-slot=badge]');
  const b2 = badge.cloneNode(false); b2.textContent = '밖으로 보내요'; b2.style.cssText = 'background:#fdecea;color:#c0362c';
  badge.after(b2);
  const blocks = [...sec.children];
  const what = blocks.find(b => b.textContent.startsWith('무엇을 허락하나요'));
  const eff = blocks.find(b => b.textContent.startsWith('실행하면 바뀌는 것'));
  const dlCls = eff.querySelector('dl').className, rowCls = eff.querySelector('dl > div').className, rowCls2 = eff.querySelectorAll('dl > div')[1].className;
  const dtCls = eff.querySelector('dt').className.replace('w-[72px]', w <= 1024 ? 'w-full' : 'w-[104px]'), ddCls = eff.querySelector('dd').className;
  const rowC = (i) => (i ? rowCls2 : rowCls) + (w <= 1024 ? ' flex-col gap-1' : ' gap-4');
  const row = (i, k, v) => `<div class="${rowC(i)}"><dt class="${dtCls}">${k}</dt><dd class="${ddCls}">${v}</dd></div>`;
  const ppl = [['김하나','hana@example.com'],['이봄','bom@example.com'],['박산','san@example.com']].map(([n,e]) => `<div style="line-height:22px"><b style="font-weight:600">${n}</b> <span style="color:var(--muted-foreground)">&lt;${e}&gt;</span></div>`).join('');
  const body = '안녕하세요. 다온상점입니다.\n이번 금요일은 하루 쉬어 갑니다. 방문과 전화 상담이 어려우니 이용에 참고해 주세요.\n남겨 주신 문의는 월요일 오전 9시부터 차례로 답해 드리겠습니다. 감사합니다.';
  what.querySelector('h3 span').textContent = '보낼 메일 — 허락하기 전에 확인해 주세요';
  const box = what.querySelector('h3').nextElementSibling;
  const dl = document.createElement('dl'); dl.className = dlCls; dl.style.maxWidth = w <= 1024 ? '480px' : '640px';
  dl.innerHTML = row(0, '받는 사람 3명', ppl) + row(1, '제목', '<b style="font-weight:600">금요일 하루 쉬어 갑니다</b>')
    + row(1, '본문', `<div style="white-space:pre-wrap;line-height:22px">${body}</div>`)
    + row(1, '첨부 1개', '<span style="display:inline-flex;align-items:center;gap:6px;padding:2px 10px;border-radius:999px;background:var(--fill)">📄 금요일 휴무 안내.pdf</span>');
  box.replaceWith(dl);
  // 바뀌는 것 표: 외부 전송 확정 문구
  const rows = [...eff.querySelectorAll('dl > div')];
  rows.forEach(r => { const k = r.querySelector('dt').textContent;
    if (k === '바뀌는 것') r.remove();
    if (k === '외부 전송') r.querySelector('dd').innerHTML = '<b style="color:#c0362c;font-weight:600">고객 3명에게 메일이 나가요.</b> 허락하면 바로 보내져요.';
    if (k === '대상 기기') r.querySelector('dd').textContent = '메일(이 PC에 연결한 계정)'; });
  // 확인 못 함 알약 제거, 버튼 교체
  const foot = blocks.find(b => b.querySelector('button[data-variant=default]'));
  foot.firstElementChild.remove();
  const ok = foot.querySelector('button[data-variant=default]'), no = foot.querySelector('button[data-variant=outline]');
  const wrap = ok.parentElement;
  no.textContent = '고쳐 달라';
  ok.lastChild.textContent = ' 보내기 허락'; [...ok.childNodes].forEach(n => { if (n.nodeType === 3) n.textContent = ''; });
  ok.append(' 보내기 허락');
  wrap.prepend(no); // [고쳐 달라] [보내기 허락] 순서
  wrap.insertBefore(ok, no.nextSibling);
  const det = sec.querySelector('details'); det.open = false; det.querySelector('summary span:nth-child(2)').textContent = '컴퓨터에 넘기는 원문 보기';
};
const STICKY = () => {
  const ok = [...document.querySelectorAll('button')].find(b => b.textContent.includes('보내기 허락'));
  const foot = ok.parentElement.parentElement;
  const r = foot.closest('section').getBoundingClientRect(); Object.assign(foot.style, { position: 'fixed', bottom: '0', left: r.left + 'px', width: r.width + 'px', zIndex: 50, background: 'var(--surface)', padding: '12px 20px 16px', borderRadius: '0 0 24px 24px', boxShadow: '0 -10px 18px -14px rgba(0,0,0,.35)' });
};
const MANY = () => {
  const dd = [...document.querySelectorAll('dt')].find(d => d.textContent.startsWith('받는 사람'));
  dd.textContent = '받는 사람 32명';
  const box = dd.nextElementSibling;
  box.insertAdjacentHTML('beforeend', '<button style="margin-top:6px;color:var(--primary);font-weight:600;font-size:13px">외 29명 펼치기 ▾</button>');
  document.querySelectorAll('h2').forEach(h => { if (h.textContent.includes('고객 3명')) h.innerHTML = h.innerHTML.replace('고객 3명', '고객 32명'); });
  [...document.querySelectorAll('*')].filter(e => e.children.length === 0 && e.textContent.includes('고객 3명')).forEach(e => e.textContent = e.textContent.replace('고객 3명', '고객 32명'));
};
shots.after = async (p, w, ctx) => { await (async()=>{})(); await shotsAfter(p, w, ctx); if (w <= 1024) await p.evaluate(STICKY); };
shots['after-many'] = async (p, w, ctx) => { await shotsAfter(p, w, ctx); await p.evaluate(MANY); if (w <= 1024) await p.evaluate(STICKY); };
