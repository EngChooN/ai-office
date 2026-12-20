export const slug = 'schedule-results-in-queue';
const today = async (p, ctx) => { await ctx.view(p, 'dashboard'); await ctx.view(p, 'today'); await p.waitForTimeout(500); };
const sched = async (p, ctx) => { await ctx.view(p, 'schedule'); await p.waitForTimeout(800); await p.locator('text=휴무 안내 메일 정리').first().click(); await p.waitForTimeout(800); };
const ROWS = ([mode, w]) => {
  const q = [...document.querySelectorAll('button')].find(b => b.textContent.includes('다시 여는 날이 언제인가요?') && b.querySelector('img'));
  const head = [...document.querySelectorAll('*')].find(e => e.children.length <= 2 && /^처리 대기/.test(e.textContent.trim()) && e.textContent.trim().length < 12);
  const mk = (title, kind, badge, meta, color) => { const n = q.cloneNode(true); n.classList.remove('bg-(--accent-soft)');
    const leafs = [...n.querySelectorAll('*')].filter(e => e.children.length === 0 && e.textContent.trim());
    leafs.forEach(e => { const t = e.textContent.trim();
      if (t.startsWith('다시 여는 날')) e.textContent = title; else if (t.includes('답변') && t.includes('보내기')) e.textContent = kind; else if (t === '질문') e.textContent = badge; else if (/김기획/.test(t)) e.textContent = meta; else if (/^·$/.test(t)) {} });
    const bd = n.querySelector('[data-slot=badge]'); if (bd) { bd.style.background = color[0]; bd.style.color = color[1]; bd.innerHTML = '<span style="font-size:11px">⏰</span> ' + badge; }
    const ap = [...document.querySelectorAll('button')].find(b => b.textContent.includes('hana@example') && b.querySelector('img')); if (ap && /블로그작가/.test(meta)) n.querySelector('img').src = ap.querySelector('img').src;
    return n; };
  const ok = ['#e8f4ea', '#1d7a3a'], bad = ['#fdecea', '#c0362c'];
  let rows = [];
  if (mode === 'one') rows = [mk('휴무 안내 메일 정리 · 07:00 끝남', ' · 결과 보기', '예약 결과', '블로그작가 · 오늘 아침', ok)];
  if (mode === 'many') rows = [mk('예약 결과 5건 · 밤사이 끝남', ' · 펼치기 ▾', '예약 결과', '07:00 ~ 08:10 · 실패 1 · 놓침 1', ok)];
  if (mode === 'open') { rows = [mk('예약 결과 5건 · 밤사이 끝남', ' · 접기 ▴', '예약 결과', '07:00 ~ 08:10', ok),
    mk('휴무 안내 메일 정리 · 07:00 끝남', '', '끝남', '블로그작가', ok), mk('문의 메일 분류 · 07:05 끝남', '', '끝남', '윤마음', ok), mk('주간 매출 요약 · 07:30 끝남', '', '끝남', '김기획', ok),
    mk('메일함 정리 · 07:00 실패 · 메일을 읽지 못했어요', '', '실패', '블로그작가', bad), mk('재고 확인 · 08:10 놓침 · 예정 시간에 실행되지 않았어요', '', '놓침', '정리드', bad)];
    rows.slice(1).forEach(r => { r.style.paddingLeft = '28px'; }); }
  q.after(...rows);
  if (mode !== 'many' && mode !== 'open') { const ap = [...document.querySelectorAll('button')].find(b => b.textContent.includes('hana@example') && b.querySelector('img')); if (ap) { const sel = ap.className; ap.className = q.className; rows[0].className = sel; } }
  if (head) { const n = head.querySelector('span, b') || head; n.innerHTML = n.innerHTML.replace(/\d+/, mode === 'one' ? 3 : 3); }
};
const DETAIL = ([w, isLong]) => {
  const draft = (n, who, q) => `<br><br><b>답장 초안 ${n} · ${who}</b><br>받은 문의: "${q}"<br>안녕하세요, 다온상점입니다.<br>이번 주 금요일은 하루 쉽니다.<br>월요일 오전 9시에 다시 엽니다.<br>이용에 참고해 주세요. 감사합니다.`;
  const LONG = draft(1, 'hana@example.com', '금요일에 매장 여나요?') + draft(2, 'bom@example.com', '이번 주 주문 언제 받을 수 있나요?') + draft(3, 'san@example.com', '금요일 방문 예약 가능한가요?') + draft(4, 'dal@example.com', '휴무일 알려 주세요.') + '<br><br>보내기 전에 받는 사람과 본문을 한 번 더 확인해 주세요.';
  const sec = [...document.querySelectorAll('section')].find(s => s.querySelector('nav') && s.querySelector('h2')); if (!sec) return;
  const crumbs = sec.querySelector('nav'); const kids = [...sec.children]; kids.slice(1).forEach(k => k.remove()); [...kids[0].children].forEach(c => { if (c !== crumbs) c.remove(); });
  [...crumbs.querySelectorAll('*')].filter(e => e.children.length === 0 && e.textContent.includes('허락 요청')).forEach(e => e.textContent = '예약 결과'); [...crumbs.childNodes].forEach(n => { if (n.nodeType === 3 && n.textContent.includes('허락 요청')) n.textContent = '예약 결과'; }); crumbs.querySelectorAll('span').forEach(sp => { for (const n of sp.childNodes) if (n.nodeType === 3 && n.textContent.includes('허락 요청')) n.textContent = '예약 결과'; });
  sec.insertAdjacentHTML('beforeend', `
  <div><h2 style="font-size:20px;line-height:28px;font-weight:700;margin:6px 0 4px">휴무 안내 메일 정리</h2>
   <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;font-size:14px;color:var(--muted-foreground)"><span style="display:inline-flex;height:24px;align-items:center;padding:0 10px;border-radius:999px;background:#e8f4ea;color:#1d7a3a;font-weight:600">⏰ 예약 결과</span>블로그작가 · 매일 07:00 · 오늘 07:00 시작 · 07:06 끝남</div></div>
  <div><h3 style="font-size:14px;font-weight:700;color:var(--muted-foreground);margin-bottom:8px">결과</h3>
   <div style="border-radius:14px;background:var(--surface-2);padding:12px 14px;font-size:16px;line-height:24px;max-width:720px">휴무 안내 메일 초안을 정리했어요. <b>보내지 않았어요.</b><br>· 밤사이 휴무 문의 메일 4통을 확인했어요.<br>· 답장 초안 4개를 만들었어요. 모두 "금요일은 쉬고 월요일 오전 9시에 다시 엽니다"로 맞췄어요.<br>· 첨부: 답장 초안 4개.docx${isLong ? LONG : ''}</div></div>
  <div style="display:flex;gap:8px;flex-wrap:wrap;border-top:1px solid var(--line);padding-top:16px">
   <span style="min-height:44px;display:inline-flex;align-items:center;padding:0 20px;border-radius:999px;background:#2f6fe0;color:#fff;font-weight:600;font-size:14px">✓ 확인했어요</span>
   <span style="min-height:44px;display:inline-flex;align-items:center;padding:0 20px;border-radius:999px;background:rgba(120,120,128,.14);font-weight:600;font-size:14px">결과물 열기</span>
   <span style="min-height:44px;display:inline-flex;align-items:center;padding:0 12px;color:#2f6fe0;font-weight:600;font-size:14px">예약 설정 보기</span></div>
  <div style="font-size:14px;line-height:20px;color:var(--muted-foreground)">[확인했어요]를 누르면 처리 대기에서만 빠져요. 기록은 '일정'에 그대로 남아요.</div>`);
  if (isLong) { let a = sec; while (a && !(a.scrollHeight > a.clientHeight + 5 && /auto|scroll/.test(getComputedStyle(a).overflowY))) a = a.parentElement; sec.lastElementChild.scrollIntoView({ block: 'end' }); if (a) a.scrollTop += 28; }
};
const TOAST = (t) => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;z-index:70;left:50%;top:20px;transform:translateX(-50%);display:flex;align-items:center;gap:12px;padding:12px 20px;border-radius:999px;background:rgba(28,28,30,.92);color:#fff;font-size:14px;line-height:20px;font-weight:600;box-shadow:0 10px 30px rgba(0,0,0,.3);max-width:calc(100vw - 40px)'; d.textContent = t; document.body.append(d); };
export const shots = {
  'before-queue': async (p, w, ctx) => { await today(p, ctx); },
  'before-schedule': async (p, w, ctx) => { await sched(p, ctx); },
  after: async (p, w, ctx) => { await today(p, ctx); await p.evaluate(ROWS, ['one', w]); await p.evaluate(DETAIL, [w]); },
  'after-many': async (p, w, ctx) => { await today(p, ctx); await p.evaluate(ROWS, ['many', w]); },
  'after-many-open': async (p, w, ctx) => { await today(p, ctx); await p.evaluate(ROWS, ['open', w]); },
  'after-long-end': async (p, w, ctx) => { await today(p, ctx); await p.evaluate(ROWS, ['one', w]); await p.evaluate(DETAIL, [w, true]); },
  'after-all-checked': async (p, w, ctx) => { await today(p, ctx); await p.evaluate(TOAST, "✓ 마지막 예약 결과까지 확인했어요. 기록은 '일정'에 남아요"); },
};
