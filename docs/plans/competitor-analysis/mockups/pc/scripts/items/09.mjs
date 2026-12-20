export const slug = 'usage-plain-words';
const go = async (p, ctx, w) => { await ctx.view(p, 'payroll'); await p.waitForTimeout(1200); if (w && w <= 1100) { await p.evaluate(() => { const e = [...document.querySelectorAll('*')].find(x => x.children.length === 0 && x.textContent.trim() === '요금제별 남은 양'); e.scrollIntoView({ block: 'start' }); let a = e.parentElement; while (a && !(a.scrollHeight > a.clientHeight + 5 && /auto|scroll/.test(getComputedStyle(a).overflowY))) a = a.parentElement; if (a) a.scrollTop -= 150; }); await p.waitForTimeout(400); } };
const PLAIN = ([mode, w]) => {
  const spans = [...document.querySelectorAll('span.tabular-nums')].filter(s => /% 씀/.test(s.textContent));
  const word = (pct) => pct >= 100 ? ['다 썼어요', '#c0362c', '#fdecea'] : pct >= 80 ? ['아껴 쓰세요', '#9a5b00', '#fff3dc'] : ['아직 여유가 있어요', '#1d7a3a', '#e8f4ea'];
  const demo = mode === 'states' ? [72, 85, 100] : mode === 'notime' ? [100] : null;
  spans.forEach((s, i) => {
    let pct = parseInt(s.textContent);
    if (demo && i < demo.length) { pct = demo[i]; s.textContent = `${pct}% 씀 · ${100 - pct}% 남음`; const bar = s.previousElementSibling?.firstElementChild; if (bar) { bar.style.width = pct + '%'; bar.style.background = pct >= 100 ? '#e5484d' : pct >= 80 ? '#f5a524' : ''; } }
    const line = s.parentElement; let html;
    if (mode === 'b') html = `<span style="font-weight:600;color:#1f5bd6">대략 업무 ○건 더</span><div style="font-size:14px;line-height:20px;color:var(--muted-foreground)">비교용 예시예요. 실제 남은 건수는 알 수 없어요</div>`;
    else { let [t, c, bg] = word(pct); if (pct >= 100 && mode !== 'notime') { const rt = s.closest('.flex.flex-col')?.querySelector('span.text-muted-foreground')?.textContent || ''; const m = rt.match(/(\d+)\. (\d+)\..*?(오전|오후) (\d+):(\d+)/); if (m) t = `다 썼어요. ${m[1]}월 ${m[2]}일 ${m[3]} ${m[4]}시에 다시 채워져요`; } html = `<span style="display:inline-block;padding:1px 8px;border-radius:999px;background:${bg};color:${c};font-weight:700">${t}</span>`; }
    const box = document.createElement('div'); box.style.cssText = w > 1100 && mode !== 'b' ? 'text-align:right;margin-top:4px;font-size:14px;line-height:20px' : 'margin-top:4px;font-size:14px;line-height:20px'; box.innerHTML = html;
    line.after(box);
  });
  if (mode === 'a') { const sub = [...document.querySelectorAll('*')].find(e => e.children.length === 0 && /다시 채워져요$/.test(e.textContent.trim()) && e.textContent.includes('Claude')); if (sub) sub.insertAdjacentHTML('afterend', '<div style="margin-top:4px;font-size:14px;line-height:20px;font-weight:700;color:#1d7a3a">아직 여유가 있어요</div>'); }
  // '초기화'를 '다시 채워져요'로 통일 (시각을 모르는 줄은 시각 대신 안내)
  [...document.querySelectorAll('span.text-muted-foreground')].filter(e => e.children.length === 0 && /초기화/.test(e.textContent)).forEach((e, i) => { e.textContent = (mode === 'notime' && i === 0) ? '다시 채워지는 시각을 아직 몰라요' : (/초기화됨/.test(e.textContent) ? e.textContent.replace(/\s*초기화.*$/, '에 다시 채워졌어요') : e.textContent.replace(/\s*초기화/, '에 다시 채워져요')); });
};
const LOAD = ([mode]) => { const top = [...document.querySelectorAll('*')].find(x => x.children.length === 0 && x.textContent.trim() === '남은 사용 가능량');
  if (top) { const c = top.parentElement; const leafs = [...c.querySelectorAll('*')].filter(e => e.children.length === 0 && e !== top); if (leafs[0]) leafs[0].textContent = '—'; if (leafs[1]) { leafs[1].textContent = mode === 'load' ? '확인하고 있어요' : '확인하지 못했어요'; leafs.slice(2).forEach(e => e.remove()); } }
  const card = [...document.querySelectorAll('*')].find(x => x.children.length === 0 && x.textContent.trim() === '요금제별 남은 양').closest('section, div[class*=rounded]');
  const list = card.querySelector('.flex.flex-col.gap-1'); list.innerHTML = mode === 'load' ? '<div style="padding:24px 0;font-size:16px;line-height:24px;color:var(--muted-foreground)">사용량을 확인하고 있어요…</div>' : '<div style="padding:16px 0;font-size:16px;line-height:24px"><b style="color:#c0362c">사용량을 확인하지 못했어요.</b><div style="margin-top:4px;font-size:14px;line-height:20px;color:var(--muted-foreground)">0%로 보이지 않게 비워 두었어요.</div></div>';
  const btn = [...card.querySelectorAll('button')].find(b => b.textContent.includes('지금 확인'));
  if (btn) { if (mode === 'load') { btn.style.opacity = '.45'; const leaf = [...btn.childNodes].reverse().find(n => n.nodeType === 3 && n.textContent.trim()); if (leaf) leaf.textContent = '확인하는 중'; } else { const leaf = [...btn.childNodes].reverse().find(n => n.nodeType === 3 && n.textContent.trim()); if (leaf) leaf.textContent = '다시 시도'; } } };
export const shots = {
  before: async (p, w, ctx) => { await go(p, ctx, w); },
  'after-a': async (p, w, ctx) => { await go(p, ctx, w); await p.evaluate(PLAIN, ['a', w]); },
  'after-a-states': async (p, w, ctx) => { await go(p, ctx, w); await p.evaluate(PLAIN, ['states', w]); },
  'after-b': async (p, w, ctx) => { await go(p, ctx, w); await p.evaluate(PLAIN, ['b', w]); },
  'after-fail': async (p, w, ctx) => { await go(p, ctx, w); await p.evaluate(LOAD, ['fail']); },
  'after-loading': async (p, w, ctx) => { await go(p, ctx, w); await p.evaluate(LOAD, ['load']); },
  'after-no-time': async (p, w, ctx) => { await go(p, ctx, w); await p.evaluate(PLAIN, ['notime', w]); },
};
