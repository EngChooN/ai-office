export const slug = 'first-task-examples';
export const prep = async (p, ctx) => { await ctx.view(p, 'today');
  for (let t = 0; t < 6; t++) { await ctx.store(p, `(S)=>S.setState(s => ({ staff: s.staff.map(x => ({ ...x, approvals: [], status: x.status === 'waiting' ? 'idle' : x.status })) }))`); await p.waitForTimeout(600);
    if (await p.evaluate(() => !![...document.querySelectorAll('input,textarea')].find(e => e.placeholder === '무엇을 맡길까요?'))) break; }
  await p.evaluate(() => document.querySelector('[data-tour="today-ask-group"]')?.scrollIntoView({ block: 'center' })); await p.waitForTimeout(300); };
const OLD = ['이번 주 할 일 정리해 줘', '이 글 쉽게 고쳐 줘', '주간 매출 요약해 줘'];
const SETS = { a: ['휴무 안내문 초안 만들기', '휴무 메일 제목 세 개 뽑기', '고객에게 보낼 휴무 안내문 줄이기'], b: ['휴무 안내 세 줄 쓰기', '메일 제목 짓기', '안내문 짧게 쓰기'] };
// 가안·나안 표시는 그림 밖(README)에만 둔다
const SWAP = ([OLD, NEW]) => { const bs = [...document.querySelectorAll('button')];
  OLD.forEach((o, i) => { const b = bs.find(x => x.textContent.trim() === o); if (!b) return; const leaf = [...b.querySelectorAll('*')].find(e => e.children.length === 0 && e.textContent.trim() === o) || b; leaf.textContent = NEW[i]; b.style.whiteSpace = 'normal'; b.style.height = 'auto'; b.style.minHeight = '40px'; b.style.textAlign = 'left'; }); };
const SET_INPUT = (v) => { const inp = [...document.querySelectorAll('input,textarea')].find(e => e.placeholder === '무엇을 맡길까요?');
  const proto = inp.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto, 'value').set.call(inp, v); inp.dispatchEvent(new Event('input', { bubbles: true })); return inp; };
const FILL = () => { const inp = [...document.querySelectorAll('input,textarea')].find(e => e.placeholder === '무엇을 맡길까요?');
  const proto = inp.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto, 'value').set.call(inp, '금요일 하루 쉽니다. 고객에게 보여 줄 안내문을 세 줄로 써 주세요'); inp.dispatchEvent(new Event('input', { bubbles: true }));
  inp.insertAdjacentHTML('afterend', '<div style="margin-top:6px;display:flex;gap:8px;align-items:center;font-size:14px;line-height:20px;color:var(--muted-foreground)"><span style="white-space:nowrap;flex-shrink:0;padding:2px 10px;border-radius:999px;background:#e8f0fe;color:#1f5bd6;font-weight:700">초안만 작성</span>보내거나 올리지 않아요. 보내기를 눌러야 시작해요</div>'); };

// 직원이 없을 때: 앱 상태에서만 직원을 비운다(저장하지 않음)
const noStaff = async (p, ctx) => { await ctx.view(p, 'today');
  for (let t = 0; t < 6; t++) { await ctx.store(p, `(S)=>{ const f = (s) => ({ staff: s.staff.filter(x => x.kind !== 'hired').map(x => ({ ...x, approvals: [] })) }); S.setState(f); if (!window.__noStaffSub) window.__noStaffSub = S.subscribe((st) => { if (st.staff.some(x => x.kind === 'hired')) S.setState(f); }); }`); await p.waitForTimeout(600);
    if (await p.evaluate(() => document.body.textContent.includes('일을 맡길 직원이 아직 없어요'))) break; }
  await p.evaluate(() => { const e = [...document.querySelectorAll('p')].find(x => x.textContent.includes('일을 맡길 직원이 아직 없어요')); e?.scrollIntoView({ block: 'center' }); }); await p.waitForTimeout(300); };
const NOSTAFF_AFTER = () => { const e = [...document.querySelectorAll('p')].find(x => x.textContent.includes('일을 맡길 직원이 아직 없어요'));
  e.textContent = '먼저 직원을 채용해 주세요'; e.style.fontSize = '16px'; e.style.lineHeight = '24px'; e.style.color = 'var(--foreground)';
  e.insertAdjacentHTML('afterend', '<p style="margin:0;font-size:14px;line-height:20px;color:var(--muted-foreground)">직원이 생기면 여기에서 휴무 안내문 초안 같은 예시를 눌러 바로 맡길 수 있어요.</p>');
  const b = [...document.querySelectorAll('button')].find(x => x.textContent.includes('직원·조직에서 추가하기')); if (b) { const leaf = [...b.childNodes].reverse().find(n => n.nodeType === 3 && n.textContent.trim()); if (leaf) leaf.textContent = ' 채용하기'; b.style.minHeight = '40px'; } };
// 예시를 불러오지 못했을 때: 예시 줄 자리에 실패 + [다시 시도], 입력칸 글은 그대로
const FAIL = () => { const grp = document.querySelector('[data-tour="today-ask-group"]'); const hint = grp.firstElementChild; const chips = hint.nextElementSibling;
  hint.style.display = 'none'; chips.outerHTML = `<div role="alert" style="display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;padding:10px 12px;border-radius:12px;background:rgba(229,72,77,.08)"><span style="font-size:14px;line-height:20px;font-weight:600;color:#c0362c">예시를 불러오지 못했어요</span><span style="display:inline-flex;align-items:center;min-height:40px;padding:0 16px;border-radius:999px;background:rgba(120,120,128,.14);font-size:14px;font-weight:600">다시 시도</span><span style="flex-basis:100%;font-size:14px;line-height:20px;color:var(--muted-foreground)">적어 둔 글은 그대로예요. 예시 없이 바로 맡겨도 돼요.</span></div>`; };

// 첫 업무 연습: 앱 화면 상태(renderer)만 연습 중으로 바꿔 그린다. 실제 연습은 시작하지 않는다(사본 데이터의 안내 상태를 건드리지 않음)
const RESULT_OLD = ['## 이번 주 할 일 정리 — 결과 보고', '이번 주 할 일 6개를 급한 순서로 표에 정리했어요.', '', '- 요약: ① 오늘 할 일 2개 ② 이번 주 안에 할 일 3개 ③ 미뤄도 되는 일 1개', '', '_연습용 결과예요. 진짜 업무에서는 직원이 한 일과 결과물이 여기에 정리돼요._'].join('\n');
const RESULT_NEW = ['## 금요일 휴무 안내문 — 결과 보고', '고객에게 보여 줄 휴무 안내문을 세 줄로 썼어요. 보내거나 올리지 않았어요.', '', '금요일은 쉽니다.', '', '월요일 오전 9시에 다시 엽니다.', '', '이용에 참고해 주세요.', '', '_연습용 결과예요. 진짜 업무에서는 직원이 한 일과 결과물이 여기에 정리돼요._'].join('\n');
const practice = async (p, ctx, step, isNew) => { await ctx.view(p, 'today');
  const title = isNew ? '금요일 하루 쉽니다. 고객에게 보여 줄 안내문을 세 줄로 써 주세요' : '이번 주 할 일 정리해 줘';
  const result = isNew ? RESULT_NEW : RESULT_OLD;
  await ctx.store(p, `(S)=>{ window.__mockPatch = (s) => { const base = s.staff.find(x => x.kind === 'hired' && x.name === '정리드') || s.staff.find(x => x.kind === 'hired');
    const lead = { ...base, id: 'mock-practice-lead', name: '이리드', isPractice: true, approvals: [], status: 'idle', statusSince: Date.now() };
    const staff = [...s.staff.filter(x => x.id !== lead.id).map(x => ({ ...x, approvals: [] })), lead];
    let tasks = s.tasks.filter(x => x.id !== 'mock-practice-task');
    if (${JSON.stringify(step)} === 'x4') { const t0 = s.tasks[0]; tasks = [...tasks, { ...t0, id: 'mock-practice-task', title: ${JSON.stringify(title)}, detail: ${JSON.stringify(title)}, status: 'review', result: ${JSON.stringify(result)}, assigneeId: lead.id, teamId: base.teamId, isPractice: true, plan: undefined, failure: undefined, work: undefined, history: [], attachments: [], artifacts: [], resultFiles: [], requests: [], updatedAt: Date.now(), createdAt: Date.now() - 60000 }]; }
    return { staff, tasks, tutorial: { scenario: 'task', step: ${JSON.stringify(step)}, stepAt: Date.now(), hint: ${JSON.stringify(step)} === 'x1' ? 'tutorial.task.x1.hint' : 'tutorial.task.x4.hint', note: null, until: ${JSON.stringify(step)} === 'x1' ? 'taskCreated' : 'resultOpened', view: null, waitMs: null, completed: [], reward: 0, hasPractice: true, cast: { labId: base.labId || '', teamId: base.teamId, leadId: lead.id, designerId: null, devId: null }, taskId: ${JSON.stringify(step)} === 'x4' ? 'mock-practice-task' : null, meetingId: null, chatRoom: null } }; };
    S.setState(window.__mockPatch(S.getState()));
    // 사본 앱이 새 상태를 보내 덮어쓰면 다시 연습 상태로 맞춘다
    S.subscribe((st) => { if (!st.tutorial || st.tutorial.step !== ${JSON.stringify(step)} || !st.staff.some(x => x.id === 'mock-practice-lead')) S.setState(window.__mockPatch(st)); }); }`);
  await p.waitForTimeout(1500); };
// 바뀐 모습: 연습 예시 버튼·안내 상자 글도 첫 예시(휴무 안내문 초안 만들기)로
const PRACTICE_SWAP = () => { const b = [...document.querySelectorAll('[data-tour="today-ask-group"] button')].find(x => x.textContent.trim() === '이번 주 할 일 정리해 줘');
  if (b) { const leaf = [...b.querySelectorAll('*')].find(e => e.children.length === 0 && e.textContent.trim() === '이번 주 할 일 정리해 줘') || b; leaf.textContent = '휴무 안내문 초안 만들기'; }
  const tip = document.querySelector('[data-tutorial-guide] b'); if (tip) tip.textContent = tip.textContent.replace('이번 주 할 일 정리해 줘', '휴무 안내문 초안 만들기'); };
const openResult = async (p) => { const row = p.locator('[data-tour="tut-result"]').first(); if (await row.count()) { await row.click(); await p.waitForTimeout(1200); }
  const more = p.getByText(/더 보기 \(전체/).first(); if (await more.count()) { await more.click(); await p.waitForTimeout(600); } };

export const shots = {
  before: async (p, w, ctx) => { await prep(p, ctx); },
  'after-a': async (p, w, ctx) => { await prep(p, ctx); await p.evaluate(SWAP, [OLD, SETS.a]); },
  'after-b': async (p, w, ctx) => { await prep(p, ctx); await p.evaluate(SWAP, [OLD, SETS.b]); },
  'after-a-pressed': async (p, w, ctx) => { await prep(p, ctx); await p.evaluate(SWAP, [OLD, SETS.a]); await p.evaluate(FILL); },
  'before-practice': async (p, w, ctx) => { await practice(p, ctx, 'x1', false); },
  'after-practice': async (p, w, ctx) => { await practice(p, ctx, 'x1', true); await p.evaluate(PRACTICE_SWAP); },
  'before-practice-result': async (p, w, ctx) => { await practice(p, ctx, 'x4', false); await openResult(p); },
  'after-practice-result': async (p, w, ctx) => { await practice(p, ctx, 'x4', true); await openResult(p); },
  'after-no-staff': async (p, w, ctx) => { await noStaff(p, ctx); await p.evaluate(NOSTAFF_AFTER); },
  'after-fail': async (p, w, ctx) => { await prep(p, ctx); await p.evaluate(SET_INPUT, '금요일 휴무 안내문'); await p.evaluate(FAIL); },
};
