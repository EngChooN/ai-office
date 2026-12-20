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
  if (mode === 'draft') box(`<div style="font-size:12px;font-weight:700;color:var(--muted-foreground);margin-bottom:4px">초안 · 원문은 위에 그대로 있어요</div><div style="font-weight:600">금요일 휴무를 고객에게 알릴 메일을 세 줄로 써 주세요. 발송하지 말고 초안만 보여 주세요.</div><div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px">${window.__btn('그대로 두기')}<button type="button" style="min-height:40px;padding:0 16px;border-radius:999px;background:#2f6fe0;color:#fff;font-weight:600;font-size:13px">이걸로 바꾸기</button></div><div style="margin-top:6px;font-size:12px;color:var(--muted-foreground)">바꿔도 바로 보내지지 않아요. [맡기고 시작]을 눌러야 시작돼요.</div>`);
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
import { openAssign } from '../memo.mjs';
const MEMO = ([mode]) => {
  const dlg = document.querySelector('[role=dialog]'); const pv = dlg.querySelector('[data-memo-drafts]') || [...dlg.querySelectorAll('div')].find(d => d.textContent.trim() === '금요일 휴무 공지');
  document.activeElement?.blur(); window.getSelection()?.removeAllRanges();
  const row = document.createElement('div'); row.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;margin-top:8px';
  row.innerHTML = '<div role="button" style="display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:0 16px;border-radius:999px;background:rgba(47,111,224,.10);color:#1f5bd6;font-weight:600;font-size:14px"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2z"/></svg>지시문으로 다듬기</div><span style="font-size:12px;color:var(--muted-foreground)">누를 때만 AI를 써요</span>';
  pv.after(row);
  if (mode === 'draft') row.insertAdjacentHTML('afterend', '<div style="margin-top:8px;border-radius:16px;background:rgba(120,120,128,.08);padding:12px 14px;font-size:14px;line-height:22px"><div style="font-size:12px;font-weight:700;color:var(--muted-foreground);margin-bottom:4px">초안 · 메모 원문은 그대로 있어요</div><div style="font-weight:600">금요일 휴무를 고객에게 알릴 메일을 세 줄로 써 주세요. 발송하지 말고 초안만 보여 주세요.</div><div style="display:flex;gap:8px;justify-content:flex-end;margin-top:8px"><span style="min-height:36px;display:inline-flex;align-items:center;padding:0 14px;border-radius:999px;background:rgba(120,120,128,.14);font-weight:600;font-size:13px">그대로 두기</span><span style="min-height:36px;display:inline-flex;align-items:center;padding:0 14px;border-radius:999px;background:#2f6fe0;color:#fff;font-weight:600;font-size:13px">이걸로 바꾸기</span></div></div>');
};
shots['memo-before'] = async (p, w, ctx) => { await openAssign(p, ctx); await p.evaluate(() => { document.activeElement?.blur(); window.getSelection()?.removeAllRanges(); }); };
shots['memo-after'] = async (p, w, ctx) => { await openAssign(p, ctx); await p.evaluate(MEMO, ['idle']); };
shots['memo-after-draft'] = async (p, w, ctx) => { await openAssign(p, ctx); await p.evaluate(MEMO, ['draft']); };
