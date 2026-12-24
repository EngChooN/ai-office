// 새 업무 창 공용 준비
export async function openNT(p, ctx, { title = '금요일 휴무 공지', files = [] } = {}) {
  await ctx.view(p, 'today'); await ctx.store(p, `(S)=>S.getState().openNewTask()`); await p.waitForTimeout(800);
  if (files.length) await p.locator('[role=dialog] input[type=file]').first().setInputFiles(files);
  const t = p.locator('[role=dialog] input[data-slot=input]').first(); await t.fill(title); await p.evaluate(() => document.activeElement?.blur()); await p.waitForTimeout(300);
}
export const scrollDlg = (p, where) => p.evaluate((where) => { const d = document.querySelector('[role=dialog]'); [...d.querySelectorAll('*')].forEach(e => { if (e.scrollHeight > e.clientHeight + 5 && /auto|scroll/.test(getComputedStyle(e).overflowY)) e.scrollTop = where === 'bottom' ? 9999 : 0; }); }, where);
// 페이지 안에서 쓰는 도우미(문자열로 넣음)
export const HELP = () => {
  window.__btnCls = () => [...document.querySelectorAll('[role=dialog] button')].find(b => b.textContent.includes('파일 붙이기'))?.className || '';
  window.__btn = (txt, icon = '') => `<button type="button" class="${window.__btnCls()}">${icon}<span>${txt}</span></button>`;
  window.__spark = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2z"/></svg>';
  window.__plan = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>';
  window.__note = (t, c = 'var(--muted-foreground)') => `<span style="font-size:14px;line-height:20px;color:${c}">${t}</span>`;
};
