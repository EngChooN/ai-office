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
  const wrap = document.createElement('div');
  wrap.style.cssText = 'display:flex;flex-direction:column;gap:6px;margin-top:8px';
  const btn = `<button style="width:100%;min-height:48px;border-radius:999px;background:var(--fill);color:var(--primary);font-weight:600;font-size:16px;display:flex;align-items:center;justify-content:center;gap:6px" ${o.disabled ? 'disabled' : ''}>✨ ${o.loading ? '다듬는 중이에요…' : '지시문으로 다듬기'}</button>`;
  const note = o.noNote ? '' : '<div style="font-size:14px;line-height:20px;color:var(--muted-foreground);text-align:center">누를 때만 AI를 써요</div>';
  if (o.draft) {
    wrap.innerHTML = `<div style="font-size:14px;font-weight:600;color:var(--muted-foreground);margin-top:4px">초안</div>
      <div style="border-radius:16px;background:var(--surface-2);border:2px solid var(--primary);padding:12px 16px;font-size:16px;line-height:24px">금요일 휴무를 고객에게 알릴 메일을 세 줄로 써 주세요. 다시 여는 때는 월요일 오전 9시, 전화 상담도 쉰다고 적어 주세요. 발송하지 말고 초안만 보여 주세요.</div>
      <div style="display:flex;gap:8px"><button style="flex:1;min-height:48px;border-radius:999px;background:var(--fill);font-weight:600;font-size:16px">그대로 두기</button><button style="flex:1;min-height:48px;border-radius:999px;background:var(--primary);color:var(--primary-foreground);font-weight:600;font-size:16px">이걸로 바꾸기</button></div>
      <div style="font-size:14px;color:var(--muted-foreground)">바꿔도 바로 보내지 않아요. [시키기]를 눌러야 시작해요.</div>`;
  } else if (o.fail) {
    wrap.innerHTML = btn.replace('✨ 지시문으로 다듬기', '✨ 다시 시도') + '<div style="font-size:14px;line-height:20px;color:#c0362c">다듬지 못했어요. 원문은 그대로예요.</div>';
  } else wrap.innerHTML = btn + note;
  box.after(wrap);
};
async function scene(name, o, w, h) { const { b, p } = await sheet(w, h); if (o) await p.evaluate(ADD, o); await shot(p, DIR, name); await b.close(); }
await scene('memo-before-360', null);
await scene('memo-after-360', {});
await scene('memo-after-no-note-360', { noNote: 1 });
await scene('memo-after-loading-360', { loading: 1, disabled: 1 });
await scene('memo-after-draft-360', { draft: 1 });
await scene('memo-after-fail-360', { fail: 1 });
await scene('memo-after-320', {}, 320, 640);
