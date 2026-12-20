import { open, shot, hideIsland } from './lib.mjs';
const DIR = '06-phone-notify';
const ADD = (o) => {
  let h = [...document.querySelectorAll('*')].filter(e => /^처리 대기\d/.test(e.textContent.trim())).pop();
  const card = h.closest('section') || h.parentElement.parentElement;
  const bar = document.createElement('div');
  const warn = o.old || o.fail;
  bar.style.cssText = `display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;margin:0 16px 12px;padding:8px 8px 8px 16px;border-radius:16px;font-size:14px;line-height:20px;background:${o.fail ? '#fdecea' : warn ? '#fff3d6' : 'rgba(120,120,128,.10)'};color:${o.fail ? '#b3261e' : warn ? '#7a4f00' : 'var(--muted-foreground)'}`;
  const txt = o.first ? '아직 확인한 적이 없어요' : o.fail ? 'PC에 연결하지 못했어요 · 마지막 확인 14시 10분' : o.old ? '마지막 확인 2시간 전 · 새 내용이 있을 수 있어요' : '마지막 확인 14시 10분';
  bar.innerHTML = `<span style="flex:1;min-width:${o.narrow ? '100%' : '0'}">${txt}${o.hint ? '<br><span style="opacity:.8">보통 15분마다 확인해요. 절전 중에는 더 늦을 수 있어요</span>' : ''}</span><button style="min-height:48px;padding:0 16px;border-radius:999px;background:var(--surface);color:var(--primary);font-weight:600;font-size:16px;${o.narrow ? 'margin-left:auto' : ''}">새로고침</button>`;
  card.parentElement.insertBefore(bar, card);
  if (o.quiet) {
    const q = document.createElement('div');
    q.style.cssText = 'margin:0 16px 12px;padding:12px 16px;border-radius:16px;background:#e8eefc;color:#1d4fa8;font-size:16px;line-height:24px';
    q.innerHTML = '<b style="font-weight:650">🌙 쉬는 동안 기다리는 일 2건</b><div style="font-size:14px;line-height:20px;margin-top:2px">22:00~08:00 알림 받지 않는 시간이었어요</div>';
    card.parentElement.insertBefore(q, card);
  }
};
async function scene(name, o, w = 360, h = 800) { if (process.env.ONLY && !process.env.ONLY.split(',').some(k => name.includes(k))) return; const { b, p } = await open('holiday=1', w, h); await hideIsland(p); if (o) await p.evaluate(ADD, o); await shot(p, DIR, name); await b.close(); }
await scene('before-home-360', null);
await scene('after-home-360', {});
await scene('after-home-hint-360', { hint: 1 });
await scene('after-home-quiet-360', { quiet: 1 });
await scene('after-home-old-360', { old: 1 });
await scene('after-home-fail-360', { fail: 1 });
await scene('after-home-first-360', { first: 1 });
await scene('after-home-320', { old: 1, narrow: 1 }, 320, 640);
// 2차 보충(이디자 검수 6번): '마지막 확인'을 결재 목록 위에 두는 대안
const ADD_APPR = () => {
  const vis = (e) => e.getBoundingClientRect().height > 0;
  const first = [...document.querySelectorAll('button,a,li')].filter(vis).find(e => e.textContent.includes('승인 대기') || e.textContent.includes('{"to"'));
  let list = first; while (list && list.parentElement && list.parentElement.getBoundingClientRect().width >= list.getBoundingClientRect().width && !/section/i.test(list.tagName)) list = list.parentElement;
  const bar = document.createElement('div');
  bar.style.cssText = 'display:flex;align-items:center;gap:8px;margin:0 0 12px;padding:8px 8px 8px 16px;border-radius:16px;font-size:14px;line-height:20px;background:rgba(120,120,128,.10);color:var(--muted-foreground)';
  bar.innerHTML = '<span style="flex:1">마지막 확인 14시 10분</span><button style="min-height:48px;padding:0 16px;border-radius:999px;background:var(--surface);color:var(--primary);font-weight:600;font-size:16px">새로고침</button>';
  list.parentElement.insertBefore(bar, list);
};
async function appr(name, add) {
  if (process.env.ONLY && !process.env.ONLY.split(',').some(k => name.includes(k))) return;
  const { b, p } = await open('holiday=1', 360, 800);
  await p.getByRole('button', { name: /^결재/ }).last().click(); await p.waitForTimeout(1500);
  await hideIsland(p);
  if (add) await p.evaluate(ADD_APPR);
  await shot(p, DIR, name); await b.close();
}
await appr('before-approvals-360', false);
await appr('after-approvals-360', true);
