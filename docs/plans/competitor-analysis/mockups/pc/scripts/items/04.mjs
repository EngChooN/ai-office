import { openNT, HELP } from '../nt.mjs';
export const slug = 'refine-instruction';
const TOOLS = ([mode, note]) => {
  const inp = document.querySelector('[role=dialog] input[data-slot=input]'); const label = inp.closest('label');
  const row = document.createElement('div'); row.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin-top:8px';
  const dis = mode === 'empty';
  row.innerHTML = window.__btn('지시문으로 다듬기', window.__spark).replace('<button', `<button ${dis ? 'disabled style="opacity:.45"' : ''}`) + (note ? window.__note('누를 때만 AI를 써요') : '');
  label.after(row);
  const box = (inner) => { const d = document.createElement('div'); d.style.cssText = 'margin-top:10px;border-radius:16px;background:var(--surface-2,#f2f2f7);padding:14px 16px;font-size:14px;line-height:22px'; d.innerHTML = inner; row.after(d); };
  if (mode === 'loading') box('<div style="display:flex;align-items:center;gap:8px;color:var(--muted-foreground)"><span style="width:14px;height:14px;border-radius:99px;border:2px solid #2f6fe0;border-right-color:transparent;display:inline-block"></span>다듬는 중이에요…</div>');
  if (mode === 'draft') box(`<div style="font-size:14px;line-height:20px;font-weight:700;color:var(--muted-foreground);margin-bottom:4px">초안 · 원문은 위에 그대로 있어요</div><div style="font-weight:600">금요일 휴무를 고객에게 알릴 메일을 세 줄로 써 주세요. 발송하지 말고 초안만 보여 주세요.</div><div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px">${window.__btn('그대로 두기')}<button type="button" style="min-height:40px;padding:0 16px;border-radius:999px;background:#2f6fe0;color:#fff;font-weight:600;font-size:14px">이걸로 바꾸기</button></div><div style="margin-top:6px;font-size:14px;line-height:20px;color:var(--muted-foreground)">바꿔도 바로 보내지지 않아요. [맡기고 시작]을 눌러야 시작돼요.</div>`);
  if (mode === 'fail') box('<div style="color:#c0362c;font-weight:600">다듬지 못했어요. 원문은 그대로예요.</div><div style="margin-top:8px">' + window.__btn('다시 시도') + '</div>');
};
const prep = async (p, ctx, title = '금요일 휴무 공지') => { await openNT(p, ctx, { title }); await p.evaluate(HELP); };
export const shots = {
  before: async (p, w, ctx) => { await prep(p, ctx); },
  after: async (p, w, ctx) => { await prep(p, ctx); await p.evaluate(TOOLS, ['idle', true]); },
  'after-no-note': async (p, w, ctx) => { await prep(p, ctx); await p.evaluate(TOOLS, ['idle', false]); },
  'after-loading': async (p, w, ctx) => { await prep(p, ctx); await p.evaluate(TOOLS, ['loading', true]); },
  'after-draft': async (p, w, ctx) => { await prep(p, ctx); await p.evaluate(TOOLS, ['draft', true]); },
  'after-fail': async (p, w, ctx) => { await prep(p, ctx); await p.evaluate(TOOLS, ['fail', true]); },
  'after-empty': async (p, w, ctx) => { await prep(p, ctx, ''); await p.evaluate(TOOLS, ['empty', true]); },
};
// 오늘 화면 '새 일을 맡겨 볼까요?' 빠른 입력칸 — 처리 대기가 비어야 보이므로 화면 상태에서만 결재 줄을 비운다(사본 앱, 저장 안 됨)
const prepToday = async (p, ctx) => {
  await ctx.view(p, 'today');
  await ctx.store(p, `(S)=>{ const st=S.getState(); S.setState({ staff: st.staff.map(s=>({...s, approvals: []})) }); }`);
  await p.waitForTimeout(800);
  await p.locator('[data-tour=today-ask] input').fill('금요일 휴무 공지'); await p.evaluate(() => document.activeElement?.blur()); await p.waitForTimeout(300);
};
const TODAY = ([mode]) => {
  const row = document.querySelector('[data-tour=today-ask]'); const ex = row.parentElement.querySelector('.flex.flex-wrap.gap-2 button');
  const send = [...row.querySelectorAll('button')].pop(); const sendName = send.textContent.trim();
  const mk = (txt, icon = '') => { const c = ex.cloneNode(true); c.textContent = ''; c.insertAdjacentHTML('beforeend', `${icon}<span>${txt}</span>`); return c; };
  const r = document.createElement('div'); r.style.cssText = 'flex:1 1 100%;display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px';
  r.append(mk('지시문으로 다듬기', '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2z"/></svg>'));
  r.insertAdjacentHTML('beforeend', '<span style="font-size:14px;line-height:20px;color:var(--muted-foreground)">누를 때만 AI를 써요</span>');
  row.querySelector('input').after(r);
  if (mode === 'draft') {
    const d = document.createElement('div'); d.style.cssText = 'flex:1 1 100%;border-radius:16px;background:var(--surface-2,#f2f2f7);padding:12px 14px;font-size:14px;line-height:22px';
    d.innerHTML = `<div style="font-size:14px;line-height:20px;font-weight:700;color:var(--muted-foreground);margin-bottom:4px">초안 · 원문은 위에 그대로 있어요</div><div style="font-weight:600">금요일 휴무를 고객에게 알릴 메일을 세 줄로 써 주세요. 발송하지 말고 초안만 보여 주세요.</div><div class="__pick" style="display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;margin-top:10px"></div><div style="margin-top:6px;font-size:14px;line-height:20px;color:var(--muted-foreground)">바꿔도 바로 보내지지 않아요. <span style="white-space:nowrap">[${sendName}]를</span> 눌러야 시작돼요.</div>`;
    const keep = mk('그대로 두기'); keep.style.minHeight = '40px';
    const use = document.createElement('button'); use.type = 'button'; use.textContent = '이걸로 바꾸기'; use.style.cssText = 'min-height:40px;padding:0 16px;border-radius:999px;background:#2f6fe0;color:#fff;font-weight:600;font-size:14px';
    d.querySelector('.__pick').append(keep, use);
    r.after(d);
  }
};
shots['before-today'] = async (p, w, ctx) => { await prepToday(p, ctx); };
shots['after-today'] = async (p, w, ctx) => { await prepToday(p, ctx); await p.evaluate(TODAY, ['idle']); };
shots['after-today-draft'] = async (p, w, ctx) => { await prepToday(p, ctx); await p.evaluate(TODAY, ['draft']); };
import { openAssign } from '../memo.mjs';
const MEMO = ([mode]) => {
  const dlg = document.querySelector('[role=dialog]'); const pv = dlg.querySelector('[data-memo-drafts]') || [...dlg.querySelectorAll('div')].find(d => d.textContent.trim() === '금요일 휴무 공지');
  document.activeElement?.blur(); window.getSelection()?.removeAllRanges();
  const row = document.createElement('div'); row.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;margin-top:8px';
  row.innerHTML = '<div role="button" style="display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:0 16px;border-radius:999px;background:rgba(47,111,224,.10);color:#1f5bd6;font-weight:600;font-size:14px"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2z"/></svg>지시문으로 다듬기</div><span style="font-size:14px;color:var(--muted-foreground)">' + (mode === 'empty' ? '보낼 글이 없으면 다듬을 수 없어요' : '누를 때만 AI를 써요') + '</span>';
  if (mode === 'empty') { const bt = row.firstElementChild; bt.setAttribute('aria-disabled', 'true'); bt.style.opacity = '.45'; }
  pv.after(row);
  const draft = mode === 'long' ? '다온상점이 이번 주 금요일 하루 쉰다는 안내 메일 초안을 단골 고객용으로 써 주세요. 토요일엔 평소처럼 문을 열고, 주문은 토요일부터 차례로 보낸다고 적어 주세요. 문의는 메일로 받는다고 알려 주세요. 제목에 \'휴무 안내\'를 넣고 짧고 친절한 말투로 써 주세요. 받는 사람은 example.com 시험 주소로 두고, 발송하지 말고 초안만 보여 주세요.' : '금요일 휴무를 고객에게 알릴 메일을 세 줄로 써 주세요. 발송하지 말고 초안만 보여 주세요.';
  const pill = 'min-height:40px;display:inline-flex;align-items:center;padding:0 16px;border-radius:999px;font-weight:600;font-size:14px';
  if (mode === 'draft' || mode === 'long') row.insertAdjacentHTML('afterend', `<div style="margin-top:8px;border-radius:16px;background:rgba(120,120,128,.08);padding:12px 14px;font-size:14px;line-height:22px"><div style="font-size:14px;line-height:20px;font-weight:700;color:var(--muted-foreground);margin-bottom:4px">초안 · 메모 원문은 그대로 있어요</div><div style="font-weight:600">${draft}</div><div style="display:flex;gap:8px;justify-content:flex-end;margin-top:8px"><span style="${pill};background:rgba(120,120,128,.14)">그대로 두기</span><span style="${pill};background:#2f6fe0;color:#fff">이걸로 바꾸기</span></div></div>`);
  if (mode === 'long') {
    const lines = ['금요일 휴무 공지', '다온상점 이번 주 금요일 하루 쉼', '단골 고객 명단에 메일로 알리기', '토요일엔 평소처럼 문 엶', '주문은 토요일부터 차례로 보냄', '문의는 메일로 받기', '말투는 짧고 친절하게', "제목에 '휴무 안내' 넣기", '보내기 전에 나한테 먼저 보여 주기', '받는 사람 주소는 example.com으로 시험'];
    const cls = pv.firstElementChild?.className || '';
    pv.innerHTML = lines.map(l => `<p class="${cls}" style="margin:0;font-size:14px;line-height:22px">${l}</p>`).join('');
    const lh = pv.firstElementChild.getBoundingClientRect().height; const cs = getComputedStyle(pv); pv.style.maxHeight = (lh * 6 + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom)) + 'px'; pv.style.overflowY = 'scroll'; pv.style.scrollbarWidth = 'thin'; pv.style.scrollbarColor = 'rgba(0,0,0,.35) transparent'; pv.scrollTop = 0;
    const st = document.createElement('style'); st.textContent = '[data-memo-drafts]::-webkit-scrollbar{width:6px}[data-memo-drafts]::-webkit-scrollbar-thumb{background:rgba(0,0,0,.28);border-radius:3px}[data-memo-drafts]::-webkit-scrollbar-track{background:transparent}'; document.head.append(st);
    pv.insertAdjacentHTML('afterend', '<div style="margin-top:6px;font-size:14px;line-height:20px;color:var(--muted-foreground)">원문 10줄 · 여섯 줄 높이 안에서 내려 봐요</div>');
  }
  if (mode === 'empty') { pv.innerHTML = '<p class="text-muted-foreground m-0" style="font-size:14px">시킬 수 있는 글이 없어요</p>'; const sb = dlg.querySelector('[data-memo-submit]'); if (sb) sb.disabled = true; }
};
shots['memo-before'] = async (p, w, ctx) => { await openAssign(p, ctx); await p.evaluate(() => { document.activeElement?.blur(); window.getSelection()?.removeAllRanges(); }); };
shots['memo-after'] = async (p, w, ctx) => { await openAssign(p, ctx); await p.evaluate(MEMO, ['idle']); };
shots['memo-after-draft'] = async (p, w, ctx) => { await openAssign(p, ctx); await p.evaluate(MEMO, ['draft']); };
shots['memo-after-draft-long'] = async (p, w, ctx) => { await openAssign(p, ctx); await p.evaluate(MEMO, ['long']); };
shots['memo-after-empty'] = async (p, w, ctx) => { await openAssign(p, ctx); await p.evaluate(MEMO, ['empty']); };
