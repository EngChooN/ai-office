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
// o: { people: 3 | 32 | 'open' | 'unknown', body: 'short' | 'long' | 'empty' }
const shotsAfter = async (p, w, ctx, o = {}) => { await pick(p, ctx); await p.evaluate(CUT); await p.evaluate(AFTER, [w, o]); };
export const shots = {
  before: async (p, w, ctx) => { await pick(p, ctx); await p.evaluate(CUT);
    await p.evaluate(() => { const d=[...document.querySelectorAll('details')].find(x=>x.textContent.includes('실행할 명령')); if (d) d.open = true; }); },
  after: null,
};
const AFTER = ([w, o]) => {
  const narrow = w <= 1024;
  const people = o.people ?? 3, bodyKind = o.body ?? 'short';
  const n = people === 'unknown' ? 0 : people === 3 ? 3 : 32;
  const T = n ? `휴무 안내문 · 고객 ${n}명에게 메일 발송` : '휴무 안내문 · 메일 발송';
  const h2 = [...document.querySelectorAll('h2')].find(h => h.textContent.startsWith('{"to"'));
  // 왼쪽 목록 줄
  [...document.querySelectorAll('*')].filter(e => e.children.length === 0 && e.textContent.startsWith('{"to"')).forEach(e => { e.textContent = T; });
  const sec = h2.closest('section');
  sec.dataset.mockCard = '1';
  h2.innerHTML = narrow && n ? `휴무 안내문<br>고객 ${n}명에게 메일 발송` : T;
  const meta = h2.nextElementSibling;
  const badge = meta.querySelector('[data-slot=badge]');
  const b2 = badge.cloneNode(false); b2.textContent = '밖으로 보내요'; b2.style.cssText = 'background:#fdecea;color:#c0362c';
  badge.after(b2);
  const blocks = [...sec.children];
  const what = blocks.find(b => b.textContent.startsWith('무엇을 허락하나요'));
  const eff = blocks.find(b => b.textContent.startsWith('실행하면 바뀌는 것'));
  const dlCls = eff.querySelector('dl').className, rowCls = eff.querySelector('dl > div').className, rowCls2 = eff.querySelectorAll('dl > div')[1].className;
  const dtCls = eff.querySelector('dt').className.replace('w-[72px]', narrow ? 'w-full' : 'w-[104px]'), ddCls = eff.querySelector('dd').className;
  const rowC = (i) => (i ? rowCls2 : rowCls) + (narrow ? ' flex-col gap-1' : ' gap-4');
  // 메일 칸: 항목명 14, 값 16/24 (검수 1번: 본문 13 → 16/24)
  const row = (i, k, v) => `<div class="${rowC(i)}"><dt class="${dtCls}" style="font-size:14px;line-height:24px">${k}</dt><dd class="${ddCls}" style="font-size:16px;line-height:24px;min-width:0">${v}</dd></div>`;
  const NAMES = [['김하나','hana'],['이봄','bom'],['박산','san'],['최유리','yuri'],['정다은','daeun'],['한별','byeol'],['오세린','serin'],['윤지호','jiho'],['서하람','haram'],['강민','min'],['조은솔','eunsol'],['임채원','chaewon'],['신도윤','doyoon'],['홍서진','seojin'],['문가을','gaeul'],['배준','jun'],['노하늘','haneul'],['유솔','sol'],['권다인','dain'],['황보람','boram'],['안시우','siwoo'],['송나래','narae'],['전우진','woojin'],['고은','eun'],['남궁선','sun'],['류하진','hajin'],['장예린','yerin'],['차태오','taeo'],['구민서','minseo'],['백로아','roa'],['하윤','yoon'],['진새봄','saebom']];
  const person = ([nm, id]) => `<div><b style="font-weight:600">${nm}</b> <span style="color:var(--muted-foreground)">&lt;${id}@example.com&gt;</span></div>`;
  const linkBtn = (t, exp) => `<button aria-expanded="${exp}" aria-label="받는 사람 32명 ${exp ? '접기' : '모두 펼치기'}" style="display:inline-flex;align-items:center;min-height:40px;margin-top:4px;padding:0 2px;color:var(--primary);font-weight:600;font-size:15px">${t}</button>`;
  const muted = (t) => `<span style="display:inline-flex;align-items:center;min-height:28px;padding:0 10px;border-radius:999px;background:var(--fill);color:var(--muted-foreground);font-size:15px;font-weight:600">${t}</span>`;
  let ppl;
  if (people === 3) ppl = NAMES.slice(0, 3).map(person).join('');
  else if (people === 32) ppl = NAMES.slice(0, 3).map(person).join('') + linkBtn('외 29명 펼치기 ▾', false);
  else if (people === 'open') ppl = NAMES.map(person).join('') + linkBtn('접기 ▴', true);
  else ppl = `<div style="padding:10px 12px;border-radius:12px;background:#fff6e5;color:#7a4b00;font-weight:600">⚠ 받는 사람을 확인하지 못했어요. 원문을 봐 주세요.</div>
    <div style="margin-top:8px;font-size:14px;color:var(--muted-foreground)">컴퓨터에 넘기는 원문 (비밀값은 가렸어요)</div>
    <pre style="margin-top:4px;padding:10px 12px;border-radius:12px;background:var(--surface);border:1px solid var(--line);font-size:14px;line-height:22px;white-space:pre-wrap;word-break:break-all">{
  "to": "{{고객 목록}}",
  "subject": "금요일 하루 쉬어 갑니다",
  "body": "안녕하세요. 다온상점입니다. …",
  "attachments": ["금요일 휴무 안내.pdf"],
  "account_token": "[가림]"
}</pre>`;
  const SHORT = '안녕하세요. 다온상점입니다.\n이번 금요일은 하루 쉬어 갑니다. 방문과 전화 상담이 어려우니 이용에 참고해 주세요.\n남겨 주신 문의는 월요일 오전 9시부터 차례로 답해 드리겠습니다. 감사합니다.';
  const LONG = ['안녕하세요. 다온상점입니다.','늘 찾아 주셔서 고맙습니다.','이번 금요일은 하루 쉬어 갑니다.','매장 방문과 전화 상담이 모두 어렵습니다.','이용에 참고해 주세요.',
    '[주문]','온라인 주문은 금요일에도 받습니다.','금요일에 들어온 주문은 월요일부터 차례로 준비합니다.','급한 주문이라면 목요일까지 미리 주문해 주세요.',
    '[배송]','금요일에는 상품을 보내지 않습니다.','목요일에 보낸 상품은 평소처럼 도착합니다.','배송 조회는 주문 내역에서 그대로 하실 수 있습니다.',
    '[교환·환불]','교환과 환불 접수도 월요일부터 차례로 처리합니다.','접수가 늦어져도 불이익은 없습니다.','상품 사진을 함께 남겨 주시면 더 빨리 도와드릴 수 있습니다.',
    '[문의]','남겨 주신 문의는 월요일 오전 9시부터 차례로 답해 드리겠습니다.','게시판과 메일 문의 모두 순서대로 확인합니다.','같은 문의를 여러 번 남기지 않으셔도 됩니다.',
    '[매장]','금요일에는 매장 문을 열지 않습니다.','주차장도 함께 쉽니다.','월요일부터 평소처럼 문을 엽니다.',
    '[안내문]','휴무 안내문을 첨부했습니다.','매장에 붙여 둔 안내문과 같은 내용입니다.','불편을 드려 죄송합니다.','감사합니다. 다온상점 드림.'].join('\n');
  const empty = bodyKind === 'empty';
  const body = empty ? muted('본문 없음') + '<div style="margin-top:4px;font-size:14px;color:var(--muted-foreground)">빈 메일로 나가요</div>'
    : `<div style="white-space:pre-wrap">${bodyKind === 'long' ? LONG : SHORT}</div>`;
  const subj = empty ? muted('제목 없음') + '<div style="margin-top:4px;font-size:14px;color:var(--muted-foreground)">제목 없이 나가요</div>' : '<b style="font-weight:600">금요일 하루 쉬어 갑니다</b>';
  const att = empty ? row(1, '첨부', muted('첨부 없음'))
    : row(1, '첨부 1개', '<span style="display:inline-flex;align-items:center;gap:6px;min-height:32px;padding:0 12px;border-radius:999px;background:var(--fill)">📄 금요일 휴무 안내.pdf</span>');
  what.querySelector('h3 span').textContent = '보낼 메일 — 허락하기 전에 확인해 주세요';
  const box = what.querySelector('h3').nextElementSibling;
  const dl = document.createElement('dl'); dl.className = dlCls; dl.style.maxWidth = narrow ? '480px' : '640px';
  const pLabel = people === 'unknown' ? '받는 사람' : `받는 사람 ${n}명`;
  dl.innerHTML = row(0, pLabel, ppl) + (people === 'unknown' ? '' : row(1, '제목', subj) + row(1, '본문', body) + att);
  if (people === 'unknown') dl.innerHTML += row(1, '제목', subj) + row(1, '본문', body) + att;
  box.replaceWith(dl);
  // 바뀌는 것 표: 외부 전송 확정 문구
  const rows = [...eff.querySelectorAll('dl > div')];
  rows.forEach(r => { const k = r.querySelector('dt').textContent;
    if (k === '바뀌는 것') r.remove();
    if (k === '외부 전송') r.querySelector('dd').innerHTML = n ? `<b style="color:#c0362c;font-weight:600">고객 ${n}명에게 메일이 나가요.</b> 허락하면 바로 보내져요.` : '<b style="color:#7a4b00;font-weight:600">받는 사람을 확인하지 못해 허락할 수 없어요.</b>';
    if (k === '대상 기기') r.querySelector('dd').textContent = '메일(이 PC에 연결한 계정)'; });
  // 확인 못 함 알약 제거, 버튼 교체
  const foot = blocks.find(b => b.querySelector('button[data-variant=default]'));
  foot.dataset.mockFoot = '1';
  foot.firstElementChild.remove();
  const ok = foot.querySelector('button[data-variant=default]'), no = foot.querySelector('button[data-variant=outline]');
  const wrap = ok.parentElement;
  no.textContent = '고쳐 달라';
  [...ok.childNodes].forEach(n => { if (n.nodeType === 3) n.textContent = ''; });
  ok.append(' 보내기 허락');
  wrap.prepend(no); // [고쳐 달라] [보내기 허락] 순서
  wrap.insertBefore(ok, no.nextSibling);
  if (people === 'unknown') {
    ok.disabled = true; ok.setAttribute('aria-disabled', 'true'); ok.style.opacity = '0.4'; ok.style.cursor = 'not-allowed';
    foot.insertAdjacentHTML('afterbegin', '<div style="font-size:14px;line-height:20px;color:var(--muted-foreground)">받는 사람을 확인해야 허락할 수 있어요. 고쳐 달라고 요청할 수는 있어요.</div>');
  }
  const det = sec.querySelector('details'); det.open = false; det.querySelector('summary span:nth-child(2)').textContent = '컴퓨터에 넘기는 원문 보기';
  // PC 보조 글 11~13 → 14 이상 (상세 판 안만)
  sec.querySelectorAll('*').forEach(e => { if (!e.children.length || e.tagName === 'DT' || e.tagName === 'DD' || e.tagName === 'A') { const fs = parseFloat(getComputedStyle(e).fontSize); if (fs < 14) e.style.fontSize = '14px'; } });
};
// 판 최대 높이 = 화면 아래 16까지. 내용만 판 안에서 세로로 움직이고 [고쳐 달라][보내기 허락] 줄(최소 64)은 판 아래에 붙는다.
// 내용 끝은 버튼 줄 위로 32 여백, 더 내려갈 내용이 있으면 아래 28을 흐리게 해서 글이 버튼 줄에 닿아 보이지 않게 한다.
const LAYOUT = (end) => {
  const sec = document.querySelector('[data-mock-card]'), foot = sec.querySelector('[data-mock-foot]');
  const r = sec.getBoundingClientRect(); const H = Math.round(innerHeight - r.top - 16);
  const sc = document.createElement('div'); sc.dataset.mockScroll = '1';
  sc.style.cssText = 'flex:1 1 auto;min-height:0;overflow-y:auto;display:flex;flex-direction:column;gap:20px;padding:20px 20px 32px';
  [...sec.children].filter(c => c !== foot).forEach(c => sc.append(c));
  sec.append(sc, foot);
  Object.assign(sec.style, { height: H + 'px', gap: '0', padding: '0' });
  Object.assign(foot.style, { flex: '0 0 auto', minHeight: '64px', padding: '12px 20px', justifyContent: 'center', background: 'var(--surface)' });
  if (end === true) sc.scrollTop = sc.scrollHeight;
  else if (end && end.top) { const t = [...sc.querySelectorAll('dt')].find(d => d.textContent === end.top); sc.scrollTop = t.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop - 24; }
  else if (typeof end === 'string') { const t = [...sc.querySelectorAll('button')].find(b => b.textContent.includes(end)); sc.scrollTop = t.getBoundingClientRect().bottom - sc.getBoundingClientRect().top + sc.scrollTop - sc.clientHeight + 120; }
  const more = sc.scrollTop + sc.clientHeight < sc.scrollHeight - 2, above = sc.scrollTop > 2;
  const m = `linear-gradient(to bottom, ${above ? 'transparent, #000 24px' : '#000'}, #000 calc(100% - 28px), ${more ? 'transparent' : '#000'})`;
  sc.style.maskImage = sc.style.webkitMaskImage = m;
  if (more) foot.style.boxShadow = '0 -10px 18px -14px rgba(0,0,0,.35)';
};
// 허락을 보냈는데 결과를 못 받음: 중복 허락을 막고 [상태 확인]
const FAIL = () => {
  const foot = document.querySelector('[data-mock-foot]');
  const ok = [...foot.querySelectorAll('button')].find(b => b.textContent.includes('보내기 허락'));
  const no = [...foot.querySelectorAll('button')].find(b => b.textContent.includes('고쳐 달라'));
  const chk = ok.cloneNode(false); chk.innerHTML = '↻ 상태 확인'; ok.replaceWith(chk);
  no.disabled = true; no.style.opacity = '0.4';
  foot.insertAdjacentHTML('afterbegin', '<div role="alert" style="display:flex;flex-direction:column;gap:2px;padding:10px 12px;border-radius:12px;background:#fdecea;color:#8f2219"><b style="font-size:15px;font-weight:700">허락 여부를 확인하지 못했어요</b><span style="font-size:14px;line-height:20px">메일이 나갔는지 확인할 때까지 다시 허락할 수 없어요. 두 번 보내지지 않게 막아 두었어요.</span></div>');
};
// 키보드 초점: 탭으로 처음 닿는 [고쳐 달라]에 초점 테두리 (허락은 기본 초점이 아님)
const FOCUS = () => {
  const no = [...document.querySelectorAll('[data-mock-foot] button')].find(b => b.textContent.includes('고쳐 달라'));
  no.style.outline = '3px solid #2f6fe0'; no.style.outlineOffset = '3px';
};
const ZOOM = async (p, w) => { // 화면 배율 200%: 같은 화면을 CSS 폭 절반으로 (1400×900 → 700×450, 1024×768 → 512×384)
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: w / 2, height: w === 1400 ? 450 : 384, deviceScaleFactor: 4, mobile: false });
  await p.waitForTimeout(1200);
};
const ZOOMTO = (where) => { // 확대에선 버튼 고정을 풀고 페이지 전체가 움직인다
  const sec = document.querySelector('[data-mock-card]');
  let sc = sec.parentElement; while (sc && getComputedStyle(sc).overflowY !== 'auto') sc = sc.parentElement;
  // 확대하면 머리(제목·찾기·새 업무)가 위에 떠 있으므로 그 아래로
  const nb = [...document.querySelectorAll('button')].find(b => b.textContent.includes('새 업무')).getBoundingClientRect().bottom + 12;
  const t = where === 'end' ? sec.querySelector('[data-mock-foot]') : where === 'mail' ? sec.querySelector('dl') : sec;
  sc.scrollTop += t.getBoundingClientRect().top - (where === 'end' ? innerHeight - t.getBoundingClientRect().height - 110 : nb);
};
shots.after = async (p, w, ctx) => { await shotsAfter(p, w, ctx); await p.evaluate(LAYOUT, false); };
shots['after-many'] = async (p, w, ctx) => { await shotsAfter(p, w, ctx, { people: 32 }); await p.evaluate(LAYOUT, false); };
shots['after-many-open'] = async (p, w, ctx) => { await shotsAfter(p, w, ctx, { people: 'open' }); await p.evaluate(LAYOUT, '접기'); };
shots['after-long-end'] = async (p, w, ctx) => { await shotsAfter(p, w, ctx, { body: 'long' }); await p.evaluate(LAYOUT, true); };
shots['after-empty'] = async (p, w, ctx) => { await shotsAfter(p, w, ctx, { body: 'empty' }); await p.evaluate(LAYOUT, w <= 1024 ? { top: '제목' } : false); };
shots['after-unknown'] = async (p, w, ctx) => { await shotsAfter(p, w, ctx, { people: 'unknown' }); await p.evaluate(LAYOUT, false); };
shots['after-fail'] = async (p, w, ctx) => { await shotsAfter(p, w, ctx); await p.evaluate(LAYOUT, false); await p.evaluate(FAIL); };
shots['after-focus'] = async (p, w, ctx) => { await shotsAfter(p, w, ctx); await p.evaluate(LAYOUT, false); await p.evaluate(FOCUS); };
// 확대 장면은 화면 크기를 바꾸므로 맨 뒤에 둔다 (다음 폭은 run.mjs가 새로 연다)
shots['after-zoom200'] = async (p, w, ctx) => { await ZOOM(p, w); await shotsAfter(p, w / 2, ctx); await p.evaluate(ZOOMTO, 'top'); };
shots['after-zoom200-mail'] = async (p, w, ctx) => { await ZOOM(p, w); await shotsAfter(p, w / 2, ctx); await p.evaluate(ZOOMTO, 'mail'); };
shots['after-zoom200-end'] = async (p, w, ctx) => { await ZOOM(p, w); await shotsAfter(p, w / 2, ctx); await p.evaluate(ZOOMTO, 'end'); };

// 시험용: ONLY=장면1,장면2 로 일부만 다시 찍기 (평소엔 전체)
if (process.env.ONLY) for (const k of Object.keys(shots)) if (!process.env.ONLY.split(',').includes(k)) shots[k] = null;
