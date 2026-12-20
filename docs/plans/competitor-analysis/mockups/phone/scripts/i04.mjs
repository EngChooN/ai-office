import { open, shot, hideIsland } from './lib.mjs';
const DIR = '04-refine-instruction';
async function sheet(w = 360, h = 800) {
  const { b, p } = await open('holiday=1', w, h);
  await p.getByRole('button', { name: '메모', exact: true }).last().click(); await p.waitForTimeout(1200);
  await p.getByText('금요일 휴무 공지').first().click(); await p.waitForTimeout(1500); await hideIsland(p);
  await p.getByRole('button', { name: '고르기', exact: true }).click(); await p.waitForTimeout(800);
  await p.getByRole('checkbox', { name: '금요일 쉼 고객한테 알려야함 메일로' }).click();
  await p.getByRole('checkbox', { name: '월요일 9시 다시 염, 전화도 쉼' }).click();
  await p.getByRole('button', { name: '일 시키기', exact: true }).first().click(); await p.waitForTimeout(1200);
  await hideIsland(p);
  return { b, p };
}
const ADD = (o) => {
  let lab = [...document.querySelectorAll('*')].filter(e => e.textContent.trim().startsWith('보낼 글')).pop();
  while (!lab.nextElementSibling) lab = lab.parentElement;
  const box = lab.nextElementSibling;
  const ed = box.matches('textarea,input,[contenteditable]') ? box : box.querySelector('textarea,input,[contenteditable]');
  const setText = (t) => { if (ed && 'value' in ed) { ed.value = t; ed.style.height = 'auto'; ed.style.height = ed.scrollHeight + 'px'; } else { (ed || box).textContent = t; (ed || box).style.whiteSpace = 'pre-wrap'; } };
  if (o.long) { let e = ed || box; while (e && e !== box.parentElement) { e.style.maxHeight = 'none'; e.style.overflow = 'visible'; e = e.parentElement; } }
  if (o.long) setText(['금요일 쉼 고객한테 알려야함 메일로', '월요일 9시 다시 염, 전화도 쉼', '온라인 주문은 받는데 발송은 월요일', '교환 환불 접수도 월요일부터', '단골 손님들한텐 문자도?', '블로그에도 공지 올리기', '인스타 스토리에도', '가게 문 앞 안내문 프린트', '배달앱 영업 일시정지 걸기', '토요일은 정상 영업'].join('\n'));
  if (o.empty) { setText('고른 메모 줄이 없어요'); Object.assign((ed || box).style, { color: 'var(--muted-foreground)', minHeight: '48px' }); }
  const wrap = document.createElement('div');
  wrap.style.cssText = 'display:flex;flex-direction:column;gap:6px;margin-top:8px';
  const btn = `<button style="width:100%;min-height:48px;border-radius:999px;background:var(--fill);color:${o.empty ? 'var(--text-3)' : 'var(--primary)'};font-weight:600;font-size:16px;display:flex;align-items:center;justify-content:center;gap:6px" ${o.disabled || o.empty ? 'disabled' : ''}>✨ ${o.loading ? '다듬는 중이에요…' : '지시문으로 다듬기'}</button>`;
  const note = o.empty ? '<div style="font-size:14px;line-height:20px;color:var(--muted-foreground);text-align:center">보낼 글을 적으면 다듬을 수 있어요</div>' : o.noNote ? '' : '<div style="font-size:14px;line-height:20px;color:var(--muted-foreground);text-align:center">누를 때만 AI를 써요</div>';
  if (o.draft) {
    wrap.innerHTML = `<div style="font-size:14px;font-weight:600;color:var(--muted-foreground);margin-top:4px">초안</div>
      <div style="border-radius:16px;background:var(--surface-2);border:2px solid var(--primary);padding:12px 16px;font-size:16px;line-height:24px">${o.long ? '금요일 휴무 준비 일을 정리해 주세요.<br>1) 고객 메일: 금요일 휴무, 월요일 오전 9시 다시 염, 전화 상담도 쉼.<br>2) 온라인 주문은 받되 발송은 월요일부터, 교환·환불 접수도 월요일부터라고 적기.<br>3) 단골 문자·블로그·인스타 스토리·문 앞 안내문 문구 초안.<br>4) 배달앱 일시정지는 제가 직접 할게요. 토요일은 정상 영업.<br>발송하지 말고 초안만 보여 주세요.' : `금요일 휴무를 고객에게 알릴 메일을 세 줄로 써 주세요. 다시 여는 때는 월요일 오전 9시, 전화 상담도 쉰다고 적어 주세요. 발송하지 말고 초안만 보여 주세요.`}</div>
      <div style="display:flex;gap:8px"><button style="flex:1;min-height:48px;border-radius:999px;background:var(--fill);font-weight:600;font-size:16px">그대로 두기</button><button style="flex:1;min-height:48px;border-radius:999px;background:var(--primary);color:var(--primary-foreground);font-weight:600;font-size:16px">이걸로 바꾸기</button></div>
      <div style="font-size:14px;color:var(--muted-foreground)">바꿔도 바로 보내지 않아요. [시키기]를 눌러야 시작해요.</div>`;
  } else if (o.fail) {
    wrap.innerHTML = btn.replace('✨ 지시문으로 다듬기', '✨ 다시 시도') + '<div style="font-size:14px;line-height:20px;color:#c0362c">다듬지 못했어요. 원문은 그대로예요.</div>';
  } else wrap.innerHTML = btn + note;
  box.after(wrap);
};
async function scene(name, o, w, h, end) {
  if (process.env.ONLY && !process.env.ONLY.split(',').some(k => name.includes(k))) return; const { b, p } = await sheet(w, h); if (o) await p.evaluate(ADD, o); if (end) await p.evaluate(() => { [...document.querySelectorAll('*')].filter(e => { const y = getComputedStyle(e).overflowY; return (y === 'auto' || y === 'scroll') && e.scrollHeight > e.clientHeight + 4; }).forEach(e => e.scrollTop = 99999); }); await shot(p, DIR, name); await b.close(); }
await scene('memo-before-360', null);
await scene('memo-after-360', {});
await scene('memo-after-no-note-360', { noNote: 1 });
await scene('memo-after-loading-360', { loading: 1, disabled: 1 });
await scene('memo-after-draft-360', { draft: 1 });
await scene('memo-after-fail-360', { fail: 1 });
await scene('memo-after-320', {}, 320, 640);
// 2차 보충(이디자 검수 4번)
await scene('memo-after-draft-long-360', { draft: 1, long: 1 });
await scene('memo-after-draft-long-360-end', { draft: 1, long: 1 }, 360, 800, 1);
await scene('memo-after-empty-360', { empty: 1 });
