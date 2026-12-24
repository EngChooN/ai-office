import { openNT, HELP, scrollDlg } from '../nt.mjs';
export const slug = 'file-to-plan';
const F = '/tmp/pcmock/';
const PLAN = ([mode]) => {
  const add = [...document.querySelectorAll('[role=dialog] button')].find(b => b.textContent.includes('파일 붙이기'));
  const chipRow = add.parentElement; const hint = chipRow.nextElementSibling;
  const row = document.createElement('div'); row.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin-top:10px';
  const n = [...chipRow.querySelectorAll('*')].filter(e => e.children.length === 0 && / · (파일|사진)$/.test(e.textContent)).length;
  const label = n > 1 ? `파일 ${n}개로 계획 만들기` : '이 파일로 계획 만들기';
  const lock = mode === 'bad';
  row.innerHTML = window.__btn(label, window.__plan).replace('<button', `<button ${lock ? 'disabled style="opacity:.45"' : ''}`) + window.__note(lock ? '읽을 수 없는 파일을 빼면 쓸 수 있어요' : '위 칸에 요청이 들어가요. 맡기고 시작을 눌러야 시작해요');
  (hint || chipRow).after(row);
  if (mode === 'big') row.insertAdjacentHTML('afterend', `<div style="margin-top:6px">${window.__note('큰 파일은 AI를 더 많이 써요', '#9a5b00')}</div>`);
  if (mode === 'bad') { const leaf = [...chipRow.querySelectorAll('*')].find(e => e.children.length === 0 && e.textContent.includes('.hwp')); let chip = leaf; while (chip && chip.parentElement !== chipRow) chip = chip.parentElement; if (chip) { chip.style.outline = '2px solid #e5484d'; chip.insertAdjacentHTML('afterend', `<span style="display:inline-flex;align-items:center;gap:6px;font-size:13px;color:#c0362c;font-weight:600">읽을 수 없는 파일이에요 <button style="text-decoration:underline">파일 빼기</button></span>`); } }
  setTimeout(() => { const d = document.querySelector('[role=dialog]'); [...d.querySelectorAll('*')].forEach(e => { if (e.scrollHeight > e.clientHeight + 5 && /auto|scroll/.test(getComputedStyle(e).overflowY) && !window.__keepTop) e.scrollTop = 9999; }); }, 50);
  if (mode === 'long') { const c = chipRow.querySelector('button span, button'); const s = [...chipRow.querySelectorAll('*')].find(e => e.children.length === 0 && e.textContent.includes('.xlsx')); if (s) { s.textContent = '금요일 휴무…최종.xlsx · 파일'; s.title = '금요일 휴무 안내 대상 고객 명단_2026년 12월_수정본_최종.xlsx'; } }
};
const FILLED = () => { const inp = document.querySelector('[role=dialog] input[data-slot=input]');
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; setter.call(inp, '이 파일을 읽고 할 일을 계획으로 나눠 주세요'); inp.dispatchEvent(new Event('input', { bubbles: true }));
  inp.style.boxShadow = '0 0 0 2px #2f6fe0'; };
// 4번 [지시문으로 다듬기]와 함께 '무엇을 할까요?' 바로 아래 도구 줄: 1400은 한 줄, 1024는 두 줄. 첨부가 없으면 다듬기만
const TOOLS2 = ([w]) => {
  const inp = document.querySelector('[role=dialog] input[data-slot=input]'); const label = inp.closest('label');
  const files = [...document.querySelectorAll('[role=dialog] *')].filter(e => e.children.length === 0 && / · (파일|사진)$/.test(e.textContent)).length;
  const refine = window.__btn('지시문으로 다듬기', window.__spark); const plan = files ? window.__btn(files > 1 ? `파일 ${files}개로 계획 만들기` : '이 파일로 계획 만들기', window.__plan) : '';
  const noteR = window.__note('누를 때만 AI를 써요'); const noteP = window.__note('위 칸에 요청이 들어가요. 맡기고 시작을 눌러야 시작해요');
  const box = document.createElement('div'); box.style.cssText = 'display:flex;flex-direction:column;gap:8px;margin-top:8px';
  const line = (inner) => `<div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px">${inner}</div>`;
  if (!plan) box.innerHTML = line(refine + noteR);
  else if (w > 1100) box.innerHTML = line(refine + plan) + `<div style="display:flex;flex-direction:column;gap:2px">${window.__note('다듬기: 누를 때만 AI를 써요')}${window.__note('계획 만들기: 위 칸에 요청이 들어가요. 맡기고 시작을 눌러야 시작해요')}</div>`;
  else box.innerHTML = line(refine + noteR) + line(plan + noteP);
  label.after(box);
};
const prepTop = async (p, ctx, files, title = '금요일 휴무 공지') => { await openNT(p, ctx, { title, files }); await p.evaluate(HELP); await scrollDlg(p, 'top'); await p.waitForTimeout(300); };
const prep = async (p, ctx, files, title = '') => { await openNT(p, ctx, { title, files }); await p.evaluate(HELP); await scrollDlg(p, 'bottom'); await p.waitForTimeout(300); };
export const shots = {
  before: async (p, w, ctx) => { await prep(p, ctx, [F + '휴무 안내 대상.xlsx']); },
  after: async (p, w, ctx) => { await prepTop(p, ctx, [F + '휴무 안내 대상.xlsx']); await p.evaluate(TOOLS2, [w]); },
  'after-no-file': async (p, w, ctx) => { await prepTop(p, ctx, []); await p.evaluate(TOOLS2, [w]); },
  'after-filled': async (p, w, ctx) => { await prepTop(p, ctx, [F + '휴무 안내 대상.xlsx'], ''); await p.evaluate(FILLED); await p.evaluate(TOOLS2, [w]); await scrollDlg(p, 'top'); },
  'after-three': async (p, w, ctx) => { await prep(p, ctx, [F + '휴무 안내 대상.xlsx', F + '휴무 안내문 초안.docx', F + '매장 사진.png']); await p.evaluate(PLAN, ['three']); },
  'after-long-big': async (p, w, ctx) => { await prep(p, ctx, [F + '휴무 안내 대상.xlsx']); await p.evaluate(PLAN, ['long']); await p.evaluate(PLAN, ['big']); await p.evaluate(() => { const r = document.querySelectorAll('[role=dialog] button'); const b = [...r].filter(x => x.textContent.includes('계획 만들기')); if (b.length > 1) b[1].parentElement.remove(); }); },
  'after-unreadable': async (p, w, ctx) => { await prep(p, ctx, [F + '휴무 안내 대상.xlsx', F + '옛 안내문.hwp']); await p.evaluate(PLAN, ['bad']); },
};
