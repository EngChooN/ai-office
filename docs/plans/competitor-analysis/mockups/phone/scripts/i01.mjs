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
  const FN = ['최','정','강','조','윤','장','임','한','오','서','신','권','황','안','송','류','전','홍','고','문','양','손','배','백','허','유','남','심','노'];
  if (opt.manyOpen) FN.forEach((f, i) => all.push([f + '고객' + (i + 1), 'guest' + (i + 4)]));
  const pbtn = (t) => `<button type="button" style="margin-top:8px;min-height:48px;padding:0 16px;border-radius:999px;background:var(--fill);color:var(--primary);font-weight:600;font-size:16px">${t}</button>`;
  let ppl = all.map(person).join('');
  if (many && !opt.manyOpen) ppl += pbtn('외 29명 펼치기');
  if (opt.manyOpen) ppl += pbtn('접기 · 3명만 보기');
  if (opt.noTo) ppl = `<div style="color:#b3261e;font-weight:600">받는 사람을 확인하지 못했어요</div><div style="color:var(--muted-foreground);font-size:14px;line-height:20px;margin-top:2px">컴퓨터에 넘기는 원문에서 받는 사람 칸을 읽지 못했어요. 누구에게 가는지 모르면 허락할 수 없어요.</div>`;
  let body = '안녕하세요. 다온상점입니다.\n이번 금요일은 하루 쉬어 갑니다. 방문과 전화 상담이 어려우니 이용에 참고해 주세요.\n남겨 주신 문의는 월요일 오전 9시부터 차례로 답해 드리겠습니다. 감사합니다.';
  if (opt.long) body = Array.from({ length: 30 }, (_, i) => i === 29 ? '30. 끝까지 읽어 주셔서 감사합니다. — 다온상점 드림' : `${i + 1}. ${['이번 금요일은 하루 쉬어 갑니다.', '방문과 전화 상담이 어려워요.', '온라인 주문은 받지만 발송은 월요일부터예요.', '남겨 주신 문의는 월요일 오전 9시부터 답해요.', '교환·환불 접수도 월요일에 이어서 해요.'][i % 5]}`).join('\n');
  const dl = document.createElement('div'); dl.className = 'rounded-(--r-in) bg-(--surface-2)'; dl.style.overflow = 'hidden';
  const none = (t) => `<span style="color:var(--muted-foreground)">${t}</span>`;
  const warn = '<div style="color:#8a5a00;font-size:14px;line-height:20px;margin-top:4px">빈 칸이 있어요. 이대로 보내도 되는지 확인해 주세요.</div>';
  dl.innerHTML = part(1, opt.noTo ? '받는 사람' : `받는 사람 ${n}명`, ppl)
    + part(0, '제목', opt.empty ? none('제목 없음') + warn : '<b style="font-weight:600">금요일 하루 쉬어 갑니다</b>')
    + part(0, opt.long ? '본문 30줄' : '본문', opt.empty ? none('본문 없음') : `<div style="white-space:pre-wrap">${body}</div>`)
    + part(0, opt.empty ? '첨부' : '첨부 1개', opt.empty ? none('첨부 없음') : '<span style="display:inline-flex;align-items:center;gap:6px;padding:4px 12px;border-radius:999px;background:var(--fill);max-width:100%;overflow-wrap:anywhere">📄 금요일 휴무 안내.pdf</span>');
  box.replaceWith(dl);
  [...eff.querySelectorAll('dl > div')].forEach(r => { const k = r.querySelector('dt').textContent;
    if (k === '바뀌는 것') r.remove();
    if (k === '외부 전송') r.querySelector('dd').innerHTML = opt.noTo ? '<b style="color:#b3261e;font-weight:600">받는 사람을 모르는 메일이에요.</b> 허락할 수 없어요.' : `<b style="color:#b3261e;font-weight:600">고객 ${n}명에게 메일이 나가요.</b> 허락하면 바로 보내져요.`;
    if (k === '대상 기기') r.querySelector('dd').textContent = '메일(이 PC에 연결한 계정)'; });
  const pills = [...sec.querySelectorAll('span')].find(s => s.textContent === '바뀌는 것 확인 못 함');
  if (pills) pills.parentElement.remove();
  const det = sec.querySelector('details'); if (det) { det.open = false; const s = [...det.querySelectorAll('summary span')].pop(); if (s) s.textContent = '컴퓨터에 넘기는 원문 보기'; }
  // 아래 고정 버튼 줄
  const btns = [...document.querySelectorAll('button')].filter(b => !sec.contains(b));
  const no = btns.find(b => b.textContent.trim() === '반려'), ok = btns.find(b => b.textContent.trim().endsWith('승인'));
  if (no) no.textContent = '고쳐 달라';
  if (ok) { [...ok.childNodes].forEach(n => { if (n.nodeType === 3) n.textContent = ''; }); ok.append(' 보내기 허락'); }
  // 아래 고정 줄 뒤에 바탕을 깔아 내용이 버튼 뒤로 비치지 않게
  const fbar = no.parentElement;
  if (!opt.stack) Object.assign(fbar.style, { left: '0', right: '0', bottom: '0', padding: '12px 16px max(16px, env(safe-area-inset-bottom))', background: 'linear-gradient(to bottom, color-mix(in srgb, var(--page) 0%, transparent), var(--page) 12px)', borderTop: '0' });
  if (opt.noTo && ok) { ok.disabled = true; ok.innerHTML = '🔒 보내기 허락'; ok.style.cssText += ';background:var(--fill);color:var(--text-3);box-shadow:none';
    const cap = document.createElement('div'); cap.textContent = '받는 사람을 확인해야 허락할 수 있어요'; fbar.style.background = 'var(--page)'; fbar.style.borderTop = '1px solid var(--line)'; cap.style.cssText = 'flex-basis:100%;order:-1;text-align:center;font-size:14px;line-height:20px;color:var(--muted-foreground)'; fbar.prepend(cap); }
  if (opt.noTo && det) { det.open = true; const s2 = [...det.querySelectorAll('summary span')].pop(); if (s2) s2.textContent = '컴퓨터에 넘기는 원문 (받는 사람 칸 확인 안 됨)'; }
  if (opt.unknown) {
    fbar.style.display = 'none';
    const st = document.createElement('div');
    st.style.cssText = 'display:flex;flex-direction:column;gap:8px;border-radius:16px;background:#fff3d6;color:#7a4f00;padding:12px 16px;font-size:16px;line-height:24px';
    st.innerHTML = '<b style="font-weight:650">허락은 전달했어요. 메일이 나갔는지는 아직 확인하지 못했어요.</b><div style="font-size:14px;line-height:20px">한 번 더 허락하지 마세요. 두 번 보내질 수 있어요. 잠시 뒤 다시 확인하거나 블로그작가 대화에서 결과를 보세요.</div>'
      + '<div style="display:flex;gap:8px;flex-wrap:wrap"><button style="flex:1;min-height:48px;border-radius:999px;background:var(--primary);color:var(--primary-foreground);font-weight:600;font-size:16px;padding:0 16px">결과 다시 확인</button><button style="flex:1;min-height:48px;border-radius:999px;background:var(--surface);color:var(--primary);font-weight:600;font-size:16px;padding:0 16px">대화 보기</button></div>';
    sec.insertBefore(st, sec.children[1]);
    const bd = meta.querySelector('[data-slot=badge]'); if (bd) { bd.textContent = '결과 확인 중'; }
  }
  if (opt.stack) {
    const h1 = [...document.querySelectorAll('h1')].find(e => e.textContent.trim() === '허락 요청' && e.getBoundingClientRect().height > 0);
    if (h1) { h1.classList.remove('truncate'); Object.assign(h1.style, { whiteSpace: 'normal', wordBreak: 'keep-all', lineHeight: '24px' }); Object.assign(h1.parentElement.style, { height: 'auto', minHeight: '64px' }); }
    sec.querySelectorAll('details summary').forEach(sm => { sm.style.flexWrap = 'wrap'; const sp = sm.querySelectorAll('span'); if (sp[0]) sp[0].style.display = 'none'; const last = sp[sp.length - 1]; if (last) Object.assign(last.style, { flex: '1 1 0', wordBreak: 'keep-all', overflowWrap: 'normal' }); }); const bar = no.parentElement; const col = document.createElement('div'); col.style.cssText = 'display:flex;flex-direction:column;gap:8px;border-top:1px solid var(--line);padding-top:16px'; [no, ok].forEach(b => { const c = b.cloneNode(true); c.style.width = '100%'; col.append(c); }); sec.append(col); bar.style.display = 'none'; }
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
  if (process.env.ONLY && !process.env.ONLY.split(',').some(k => name.includes(k))) return;
  const { b, p } = await open(q, w, h);
  await p.locator('text=허락 요청').first().click(); await p.waitForTimeout(1200);
  await hideIsland(p);
  await fn(p);
  await shot(p, DIR, name);
  await b.close();
}
const scrollEnd0 = (p) => p.evaluate(() => { [...document.querySelectorAll('*')].filter(e => { const o = getComputedStyle(e).overflowY; return (o === 'auto' || o === 'scroll') && e.scrollHeight > e.clientHeight + 4 && e.contains(document.querySelector('h2')); }).forEach(e => e.scrollTop = 99999); window.scrollTo(0, 99999); });
await scene('holiday=1', 360, 800, 'before-360', async () => {});
await scene('holiday=1', 360, 800, 'before-360-end', scrollEnd);
await scene('holiday=1', 360, 800, 'after-360', p => p.evaluate(AFTER, {}));
await scene('holiday=1', 360, 800, 'after-360-end', async p => { await p.evaluate(AFTER, {}); await scrollEnd(p); });
await scene('holiday=1', 320, 640, 'after-320', p => p.evaluate(AFTER, {}));
await scene('holiday=1', 360, 800, 'after-many-360', p => p.evaluate(AFTER, { many: 1 }));
await scene('holiday=1', 180, 400, 'after-zoom200-360', p => p.evaluate(AFTER, { stack: 1 }));
await scene('holiday=1', 180, 400, 'after-zoom200-360-end', async p => { await p.evaluate(AFTER, { stack: 1 }); await scrollEnd(p); });
await scene('holiday=1', 360, 470, 'after-fix-keyboard-360', async p => { await p.evaluate(AFTER, { fix: 1 }); await scrollEnd(p); });
// 2차 보충(이디자 검수 1번)
const scrollTo = (p, txt) => p.evaluate((t) => { const e = [...document.querySelectorAll('button,div')].reverse().find(x => x.textContent.trim().startsWith(t) && x.getBoundingClientRect().height > 0); e.scrollIntoView({ block: 'center' }); }, txt);
await scene('holiday=1', 360, 800, 'after-long-360-end', async p => { await p.evaluate(AFTER, { long: 1 }); await scrollEnd(p); });
await scene('holiday=1', 360, 800, 'after-long-360-attach', async p => { await p.evaluate(AFTER, { long: 1 }); await scrollTo(p, '첨부 1개'); });
await scene('holiday=1', 360, 800, 'after-many-open-360', async p => { await p.evaluate(AFTER, { many: 1, manyOpen: 1 }); await scrollTo(p, '접기 · 3명만'); });
await scene('holiday=1', 360, 800, 'after-many-closed-360', async p => { await p.evaluate(AFTER, { many: 1 }); await scrollTo(p, '외 29명'); });
await scene('holiday=1', 360, 800, 'after-empty-360', async p => { await p.evaluate(AFTER, { empty: 1 }); await scrollTo(p, '받는 사람 3명'); await p.mouse.wheel(0, 0); });
await scene('holiday=1', 360, 800, 'after-no-recipient-360', p => p.evaluate(AFTER, { noTo: 1 }));
await scene('holiday=1', 360, 800, 'after-no-recipient-360-end', async p => { await p.evaluate(AFTER, { noTo: 1 }); await scrollTo(p, '컴퓨터에 넘기는 원문'); });
await scene('holiday=1', 360, 800, 'after-result-unknown-360', p => p.evaluate(AFTER, { unknown: 1 }));
