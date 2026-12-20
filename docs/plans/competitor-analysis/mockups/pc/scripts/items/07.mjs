export const slug = 'first-task-examples';
export const prep = async (p, ctx) => { await ctx.view(p, 'today');
  for (let t = 0; t < 6; t++) { await ctx.store(p, `(S)=>S.setState(s => ({ staff: s.staff.map(x => ({ ...x, approvals: [], status: x.status === 'waiting' ? 'idle' : x.status })) }))`); await p.waitForTimeout(600);
    if (await p.evaluate(() => !![...document.querySelectorAll('input,textarea')].find(e => e.placeholder === '무엇을 맡길까요?'))) break; }
  await p.evaluate(() => document.querySelector('[data-tour="today-ask-group"]')?.scrollIntoView({ block: 'center' })); await p.waitForTimeout(300); };
const OLD = ['이번 주 할 일 정리해 줘', '이 글 쉽게 고쳐 줘', '주간 매출 요약해 줘'];
const SETS = { a: ['휴무 안내문 초안 만들기', '휴무 메일 제목 세 개 뽑기', '고객에게 보낼 휴무 안내문 줄이기'], b: ['휴무 안내 세 줄 쓰기', '메일 제목 짓기', '안내문 짧게 쓰기'] };
const SWAP = ([OLD, NEW, tag]) => { const bs = [...document.querySelectorAll('button')];
  OLD.forEach((o, i) => { const b = bs.find(x => x.textContent.trim() === o); if (!b) return; const leaf = [...b.querySelectorAll('*')].find(e => e.children.length === 0 && e.textContent.trim() === o) || b; leaf.textContent = NEW[i]; b.style.whiteSpace = 'normal'; b.style.height = 'auto'; b.style.minHeight = '40px'; b.style.textAlign = 'left'; });
  if (tag) { const hint = [...document.querySelectorAll('*')].find(e => e.children.length === 0 && e.textContent.trim() === '예시를 누르면 아래 칸에 바로 채워져요'); if (hint) hint.innerHTML = `${hint.textContent} <b style="margin-left:6px;padding:1px 8px;border-radius:999px;background:#2f6fe0;color:#fff;font-size:11px">${tag}</b>`; } };
const FILL = () => { const inp = [...document.querySelectorAll('input,textarea')].find(e => e.placeholder === '무엇을 맡길까요?');
  const proto = inp.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto, 'value').set.call(inp, '금요일 하루 쉽니다. 고객에게 보여 줄 안내문을 세 줄로 써 주세요'); inp.dispatchEvent(new Event('input', { bubbles: true }));
  inp.insertAdjacentHTML('afterend', '<div style="margin-top:6px;display:flex;gap:6px;align-items:center;font-size:12px;color:var(--muted-foreground)"><span style="white-space:nowrap;flex-shrink:0;padding:2px 8px;border-radius:999px;background:#e8f0fe;color:#1f5bd6;font-weight:700">초안만 작성</span>보내거나 올리지 않아요. 보내기를 눌러야 시작해요</div>'); };
export const shots = {
  before: async (p, w, ctx) => { await prep(p, ctx); },
  'after-a': async (p, w, ctx) => { await prep(p, ctx); await p.evaluate(SWAP, [OLD, SETS.a, '가안']); },
  'after-b': async (p, w, ctx) => { await prep(p, ctx); await p.evaluate(SWAP, [OLD, SETS.b, '나안']); },
  'after-a-pressed': async (p, w, ctx) => { await prep(p, ctx); await p.evaluate(SWAP, [OLD, SETS.a, '가안']); await p.evaluate(FILL); },
};
