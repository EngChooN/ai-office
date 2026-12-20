import { open, shot, hideIsland } from './lib.mjs';
const DIR = '01-approval-mail';
const AFTER = (opt) => {
  const many = opt.many, fix = opt.fix;
  const n = many ? 32 : 3;
  const T = `휴무 안내문<br>고객 ${n}명에게 메일 발송`;
  const h2 = [...document.querySelectorAll('h2')].find(h => h.textContent.startsWith('{"to"'));
  const sec = h2.closest('section');
  h2.innerHTML = T;
  const meta = h2.nextElementSibling;
  const badge = meta.querySelector('[data-slot=badge]');
  const b2 = badge.cloneNode(false); b2.textContent = '밖으로 보내요'; b2.style.cssText = 'background:#fdecea;color:#b3261e';
  badge.after(b2);
  const blocks = [...sec.children];
  const what = blocks.find(b => b.textContent.startsWith('무엇을 허락하나요'));
  const eff = blocks.find(b => b.textContent.startsWith('실행하면 바뀌는 것'));
  what.querySelector('h3 span').textContent = '보낼 메일 — 허락하기 전에 확인해 주세요';
  const box = what.querySelector('h3').nextElementSibling;
  const lab = (t) => `<div style="font-size:14px;line-height:20px;font-weight:600;color:var(--muted-foreground);margin-bottom:4px">${t}</div>`;
  const part = (first, t, v) => `<div style="padding:12px;${first ? '' : 'border-top:1px solid var(--line)'}">${lab(t)}<div style="font-size:16px;line-height:24px">${v}</div></div>`;
  const all = [['김하나','hana'],['이봄','bom'],['박산','san']];
  const person = ([nm, id]) => `<div style="padding:2px 0"><b style="font-weight:600">${nm}</b><div style="color:var(--muted-foreground);font-size:14px;line-height:20px;overflow-wrap:anywhere">${id}@example.com</div></div>`;
  let ppl = all.map(person).join('');
  if (many) ppl += `<button type="button" style="margin-top:8px;min-height:48px;padding:0 16px;border-radius:999px;background:var(--fill);color:var(--primary);font-weight:600;font-size:16px">외 29명 펼치기</button>`;
  const body = '안녕하세요. 다온상점입니다.\n이번 금요일은 하루 쉬어 갑니다. 방문과 전화 상담이 어려우니 이용에 참고해 주세요.\n남겨 주신 문의는 월요일 오전 9시부터 차례로 답해 드리겠습니다. 감사합니다.';
  const dl = document.createElement('div'); dl.className = 'rounded-(--r-in) bg-(--surface-2)'; dl.style.overflow = 'hidden';
  dl.innerHTML = part(1, `받는 사람 ${n}명`, ppl) + part(0, '제목', '<b style="font-weight:600">금요일 하루 쉬어 갑니다</b>')
    + part(0, '본문', `<div style="white-space:pre-wrap">${body}</div>`)
    + part(0, '첨부 1개', '<span style="display:inline-flex;align-items:center;gap:6px;padding:4px 12px;border-radius:999px;background:var(--fill)">📄 금요일 휴무 안내.pdf</span>');
  box.replaceWith(dl);
  [...eff.querySelectorAll('dl > div')].forEach(r => { const k = r.querySelector('dt').textContent;
    if (k === '바뀌는 것') r.remove();
    if (k === '외부 전송') r.querySelector('dd').innerHTML = `<b style="color:#b3261e;font-weight:600">고객 ${n}명에게 메일이 나가요.</b> 허락하면 바로 보내져요.`;
    if (k === '대상 기기') r.querySelector('dd').textContent = '메일(이 PC에 연결한 계정)'; });
  const pills = [...sec.querySelectorAll('span')].find(s => s.textContent === '바뀌는 것 확인 못 함');
  if (pills) pills.parentElement.remove();
  const det = sec.querySelector('details'); if (det) { det.open = false; const s = [...det.querySelectorAll('summary span')].pop(); if (s) s.textContent = '컴퓨터에 넘기는 원문 보기'; }
  // 아래 고정 버튼 줄
  const btns = [...document.querySelectorAll('button')].filter(b => !sec.contains(b));
  const no = btns.find(b => b.textContent.trim() === '반려'), ok = btns.find(b => b.textContent.trim().endsWith('승인'));
  if (no) no.textContent = '고쳐 달라';
  if (ok) { [...ok.childNodes].forEach(n => { if (n.nodeType === 3) n.textContent = ''; }); ok.append(' 보내기 허락'); }
  if (opt.stack) { const bar = no.parentElement; const col = document.createElement('div'); col.style.cssText = 'display:flex;flex-direction:column;gap:8px;border-top:1px solid var(--line);padding-top:16px'; [no, ok].forEach(b => { const c = b.cloneNode(true); c.style.width = '100%'; col.append(c); }); sec.append(col); bar.style.display = 'none'; }
  if (fix) {
    const bar = no.parentElement;
    const box2 = document.createElement('div');
    box2.style.cssText = 'display:flex;flex-direction:column;gap:8px;width:100%';
    box2.innerHTML = `<div style="font-size:14px;font-weight:600;color:var(--muted-foreground)">블로그작가에게 고칠 점 알려 주기</div>
      <textarea style="width:100%;min-height:72px;border-radius:16px;padding:12px;font-size:16px;line-height:24px;background:var(--surface-2);border:2px solid var(--primary);outline:none;resize:none">제목에 다온상점을 넣어 주세요</textarea>
      <div style="display:flex;gap:8px"><button style="flex:1;min-height:48px;border-radius:999px;background:var(--fill);font-weight:600;font-size:16px">취소</button><button style="flex:1;min-height:48px;border-radius:999px;background:var(--primary);color:var(--primary-foreground);font-weight:600;font-size:16px">고칠 점 보내기</button></div>
      <div style="font-size:14px;color:var(--muted-foreground)">메일은 보내지 않고 블로그작가에게 다시 맡겨요</div>`;
    box2.style.cssText += ';border-top:1px solid var(--line);padding-top:16px';
    sec.append(box2);
    bar.style.display = 'none';
    setTimeout(() => box2.querySelector('textarea').focus(), 0);
  }
};
const scrollEnd = async (p) => { const v = p.viewportSize(); await p.mouse.move(v.width / 2, v.height / 2); for (let i = 0; i < 8; i++) { await p.mouse.wheel(0, 800); await p.waitForTimeout(80); } await scrollEnd0(p); };
async function scene(q, w, h, name, fn) {
  const { b, p } = await open(q, w, h);
  await p.locator('text=허락 요청').first().click(); await p.waitForTimeout(1200);
  await hideIsland(p);
  await fn(p);
  await shot(p, DIR, name);
  await b.close();
}
const scrollEnd0 = (p) => p.evaluate(() => { [...document.querySelectorAll('*')].filter(e => { const o = getComputedStyle(e).overflowY; return (o === 'auto' || o === 'scroll') && e.scrollHeight > e.clientHeight + 4 && e.contains(document.querySelector('h2')); }).forEach(e => e.scrollTop = 99999); window.scrollTo(0, 99999); });
if (!process.env.ONLY) await scene('holiday=1', 360, 800, 'before-360', async () => {});
await scene('holiday=1', 360, 800, 'before-360-end', scrollEnd);
await scene('holiday=1', 360, 800, 'after-360', p => p.evaluate(AFTER, {}));
await scene('holiday=1', 360, 800, 'after-360-end', async p => { await p.evaluate(AFTER, {}); await scrollEnd(p); });
await scene('holiday=1', 320, 640, 'after-320', p => p.evaluate(AFTER, {}));
await scene('holiday=1', 360, 800, 'after-many-360', p => p.evaluate(AFTER, { many: 1 }));
await scene('holiday=1', 180, 400, 'after-zoom200-360', p => p.evaluate(AFTER, { stack: 1 }));
await scene('holiday=1', 180, 400, 'after-zoom200-360-end', async p => { await p.evaluate(AFTER, { stack: 1 }); await scrollEnd(p); });
await scene('holiday=1', 360, 470, 'after-fix-keyboard-360', async p => { await p.evaluate(AFTER, { fix: 1 }); await scrollEnd(p); });
