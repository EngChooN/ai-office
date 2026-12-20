import { open, shot, hideIsland } from './lib.mjs';
const DIR = '08-schedule-results-in-queue';
const ADD = (o) => {
  const rows = [...document.querySelectorAll('button')].filter(b => b.className.includes('min-h-16'));
  const q = rows.find(r => r.textContent.startsWith('다시 여는 날'));
  const img = rows[0].querySelector('img').getAttribute('src');
  const badge = (txt, c) => `<span style="display:inline-flex;align-items:center;height:28px;padding:0 10px;border-radius:999px;font-size:14px;font-weight:600;${c}">${txt}</span>`;
  const OK = 'background:#e3f4e8;color:#1f7a3d', BAD = 'background:#fdecea;color:#b3261e', MISS = 'background:var(--fill);color:var(--muted-foreground)';
  const mk = (title, state, st = OK, extra = '') => {
    const r = q.cloneNode(true);
    r.querySelector('img').setAttribute('src', img);
    const box = r.querySelector('.flex-1');
    box.innerHTML = `<div>${badge('예약 결과', 'background:#e8eefc;color:#1d63d6')}</div>
      <div style="font-size:16px;line-height:24px;font-weight:650;margin-top:6px">${title}</div>
      <div style="font-size:16px;line-height:24px;margin-top:2px;display:flex;gap:8px;align-items:center;flex-wrap:wrap">${badge(state.split(' · ')[0], st)}<span style="color:var(--muted-foreground)">${state.split(' · ').slice(1).join(' · ')}</span></div>${extra}`;
    return r;
  };
  const head = [...document.querySelectorAll('*')].filter(e => /^처리 대기\d/.test(e.textContent.trim()) && e.children.length <= 2).pop();
  const setCount = (n) => { const s = head && [...head.querySelectorAll('*')].find(x => /^\d+$/.test(x.textContent.trim())); if (s) s.textContent = n; };
  if (o.many) {
    const g = q.cloneNode(true); g.querySelector('img').setAttribute('src', img);
    g.querySelector('.flex-1').innerHTML = `<div>${badge('예약 결과', 'background:#e8eefc;color:#1d63d6')}</div><div style="font-size:16px;line-height:24px;font-weight:650;margin-top:6px">예약 결과 5건</div><div style="font-size:16px;line-height:24px;color:var(--muted-foreground);margin-top:2px">끝남 3 · 실패 1 · 놓침 1</div>`;
    const svg = g.querySelector(':scope > svg'); if (svg) svg.outerHTML = `<span style="align-self:center;color:var(--primary);font-weight:600;font-size:16px;min-height:48px;display:flex;align-items:center">${o.open ? '접기' : '펼치기'}</span>`;
    q.after(g);
    if (o.open) {
      const list = [['휴무 안내 메일 정리', '07:00 끝남 · 블로그작가'], ['고객 문의 정리', '07:30 끝남 · 김기획'], ['주간 매출 요약', '08:00 끝남 · 정리드'],
        ['휴무 안내 메일 정리', '07:00 실패 · 메일을 읽지 못했어요', BAD], ['재고 확인', '07:00 놓침 · 예정 시간에 실행되지 않았어요', MISS]];
      let prev = g; list.forEach(([t, s, c]) => { const r = mk(t, s, c || OK); r.style.paddingLeft = '28px'; prev.after(r); prev = r; });
    }
    setCount(3);
  } else {
    q.after(mk('휴무 안내 메일 정리', '07:00 끝남 · 블로그작가'));
    setCount(3);
  }
};
const DETAIL = (o = {}) => {
  const who = ['김하나', '이봄', '박산', '최고객1'];
  const asked = ['금요일에 택배 받을 수 있나요?', '전화 상담도 쉬나요?', '월요일 몇 시에 여나요?', '교환 신청은 언제 되나요?'];
  const ans = ['택배는 월요일부터 다시 보내 드려요.', '전화 상담도 금요일은 쉬고 월요일 오전 9시부터 받아요.', '월요일 오전 9시에 다시 열어요.', '교환 신청은 월요일부터 차례로 받을게요.'];
  const LONG = who.map((w, i) => `<br><br><b>${i + 1}번째 메일 · ${w}</b><br>받은 내용: ${asked[i]}<br>답장 초안: 안녕하세요, 다온상점입니다. 이번 금요일은 하루 쉬어 갑니다. ${ans[i]} 감사합니다.`).join('') + '<br><br>끝. 보낼지는 직접 정해 주세요.';
  const STICK = 'position:sticky;bottom:-24px;margin:16px -16px -24px;padding:12px 16px 24px;background:linear-gradient(to bottom,rgba(250,250,252,0),rgba(250,250,252,.97) 12px)';
  const st = document.createElement('style'); st.textContent = `.mk-dim{position:fixed;inset:0;background:rgba(0,0,0,.18);z-index:9998}
  .mk-sheet{position:fixed;left:0;right:0;bottom:0;z-index:9999;max-height:85vh;overflow:auto;border-radius:28px 28px 0 0;background:rgba(250,250,252,.86);backdrop-filter:blur(30px) saturate(180%);box-shadow:0 -8px 32px rgba(0,0,0,.18);padding:8px 16px 24px;color:#1c1c1e}`;
  document.head.append(st);
  const d = document.createElement('div'); d.className = 'mk-dim'; document.body.append(d);
  const s = document.createElement('div'); s.className = 'mk-sheet';
  s.innerHTML = `<div style="width:36px;height:5px;border-radius:3px;background:rgba(60,60,67,.3);margin:0 auto 8px"></div>
  <div style="display:flex;align-items:center;min-height:56px;gap:8px"><b style="flex:1;font-size:18px;line-height:26px">예약 결과 · 휴무 안내 메일 정리</b><button style="min-width:48px;min-height:48px;border-radius:999px;background:rgba(120,120,128,.16);font-weight:600;font-size:16px;padding:0 14px">닫기</button></div>
  <div style="font-size:14px;color:#6b6b72;margin-bottom:12px">블로그작가 · 오늘 07:00 시작 · 07:06 끝남</div>
  <div style="font-size:16px;line-height:24px;font-weight:600;margin-bottom:8px">휴무 안내 메일 초안을 정리했어요. 보내지 않았어요.</div>
  <div style="border-radius:16px;background:#fff;padding:12px 16px;font-size:16px;line-height:24px;border:1px solid rgba(60,60,67,.12)">밤사이 휴무 문의 메일 4통을 확인했어요.<br>· 답장 초안 4개를 만들었어요(보내지 않음).<br>· 2통은 '전화 상담도 쉬는지' 묻는 내용이에요.${o.long ? LONG : ''}</div>
  <div class="mk-act" style="display:flex;gap:8px;margin-top:16px;${o.long ? STICK : ''}"><button style="flex:1;min-height:48px;border-radius:999px;background:rgba(120,120,128,.16);font-weight:600;font-size:16px">대화 보기</button><button style="flex:1;min-height:48px;border-radius:999px;background:#1d63d6;color:#fff;font-weight:600;font-size:16px">확인했어요</button></div>
  <div style="font-size:14px;color:#6b6b72;margin-top:8px">확인하면 처리 대기에서만 빠져요. 기록은 '일정'에 남아요.</div>`;
  document.body.append(s);
  if (o.long) s.style.background = 'rgba(250,250,252,.985)';
  if (o.end) s.scrollTop = 99999;
};
const TOAST = () => { const t = document.createElement('div'); t.style.cssText = 'position:fixed;left:16px;right:16px;bottom:104px;z-index:10000;background:rgba(28,28,30,.92);color:#fff;border-radius:20px;padding:12px 16px;font-size:16px;line-height:24px;font-weight:600'; t.innerHTML = "✓ 예약 결과를 모두 확인했어요<div style='font-size:14px;line-height:20px;font-weight:400;opacity:.85'>처리 대기에서 빠졌어요. 기록은 '일정'에 남아요.</div>"; document.body.append(t); };
async function home(w = 360, h = 800) { const { b, p } = await open('holiday=1', w, h); await hideIsland(p); return { b, p }; }
async function scene(name, o, w, h, after) {
  if (process.env.ONLY && !process.env.ONLY.split(',').some(k => name.includes(k))) return; const { b, p } = await home(w, h); if (o) await p.evaluate(ADD, o); if (after) await after(p); await shot(p, DIR, name); await b.close(); }
await scene('before-queue-360', null);
await scene('after-360', {});
await scene('after-detail-360', {}, 360, 800, (p) => p.evaluate(DETAIL, {}));
await scene('after-many-360', { many: 1 });
await scene('after-many-open-360', { many: 1, open: 1 });
await scene('after-320', {}, 320, 640);
await scene('after-many-open-360-scrolled', { many: 1, open: 1 }, 360, 800, async (p) => { await p.mouse.move(180, 400); await p.mouse.wheel(0, 520); await p.waitForTimeout(600); });
// 2차 보충(이디자 검수 8번)
await scene('after-detail-long-360', {}, 360, 800, (p) => p.evaluate(DETAIL, { long: 1 }));
await scene('after-detail-long-360-end', {}, 360, 800, (p) => p.evaluate(DETAIL, { long: 1, end: 1 }));
await scene('after-many-cleared-360', null, 360, 800, (p) => p.evaluate(TOAST));
