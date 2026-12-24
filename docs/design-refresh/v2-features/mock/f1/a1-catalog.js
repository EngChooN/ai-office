// query: view=today
// f1 A안 장면1: 전체 보기 — 직무 탭 + 카드 격자 (PC 유리 대화창 / 폰 긴 시트)
{
  const { PH, svg, add } = MK
  const card = (e, sm) => `<div class="mk-card" style="padding:${sm ? '14px' : '18px'};display:flex;flex-direction:column;gap:${sm ? 8 : 10}px;min-height:${sm ? 150 : 0}px">
    <span class="mk-ic" style="background:${e[4]};${sm ? 'width:36px;height:36px;border-radius:11px' : ''}">${svg(e[3], sm ? 20 : 22)}</span>
    <div style="font-size:${sm ? 15 : 16}px;font-weight:700;line-height:1.3">${e[1]}</div>
    <div style="font-size:${sm ? 13 : 14}px;color:var(--text-2);line-height:1.42;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${e[2]}</div>
    ${sm ? '' : `<div style="display:flex;gap:6px;align-items:center;margin-top:auto"><span class="mk-tag">${e[0]}</span><span style="margin-left:auto;color:var(--primary);font-size:14px;font-weight:600;display:flex;align-items:center;gap:2px">고르기${svg('chev', 16)}</span></div>`}
  </div>`
  const tabs = ROLES.map((r, i) => `<span class="mk-pill sm ${i === 0 ? 'on' : ''}">${r}</span>`).join('')
  if (!PH) {
    add(`<div class="mk-dim"></div>
    <div class="mk-win" style="left:50%;top:50%;transform:translate(-50%,-50%);width:1000px;height:840px">
      <div style="padding:28px 32px 16px;display:flex;align-items:flex-start;gap:16px">
        <div style="flex:1"><h2 class="mk-h">이런 일 시켜 보세요</h2><p class="mk-sub">카드를 고르고 빈칸만 채우면 직원이 바로 시작해요.</p></div>
        <div class="mk-in ph" style="width:260px;display:flex;align-items:center;gap:8px;min-height:42px;padding:0 14px;border-radius:999px">${svg('search', 18)}예시 찾기</div>
        <span class="mk-x">${svg('x', 18)}</span>
      </div>
      <div class="mk-scroll-x" style="padding:0 32px 16px;flex-wrap:wrap">${tabs}</div>
      <div style="padding:4px 32px 20px;display:grid;grid-template-columns:repeat(3,1fr);gap:14px;overflow:hidden;flex:1;align-content:start">${EX.slice(0, 9).map((e) => card(e)).join('')}</div>
      <div class="mk-sep"></div>
      <div style="padding:16px 32px;display:flex;align-items:center;gap:12px">
        <span class="mk-note" style="flex:1">원하는 예시가 없나요? 하고 싶은 일을 그대로 적어도 돼요.</span>
        <span class="mk-pill link">${svg('pen', 16)}직접 지시하기</span>
      </div>
    </div>`)
  } else {
    add(`<div class="mk-dim"></div>
    <div class="mk-sheet" style="top:54px">
      <div class="mk-grab"></div>
      <div style="padding:10px 20px 12px;display:flex;align-items:flex-start;gap:12px">
        <div style="flex:1"><h2 class="mk-h" style="font-size:21px">이런 일 시켜 보세요</h2><p class="mk-sub">카드를 고르고 빈칸만 채우면 직원이 바로 시작해요.</p></div>
        <span class="mk-x">${svg('x', 18)}</span>
      </div>
      <div style="padding:0 20px 12px"><div class="mk-in ph" style="display:flex;align-items:center;gap:8px;min-height:42px;padding:0 14px;border-radius:999px">${svg('search', 18)}예시 찾기</div></div>
      <div class="mk-scroll-x" style="padding:0 20px 14px">${tabs}</div>
      <div style="padding:0 16px;display:grid;grid-template-columns:1fr 1fr;gap:10px;overflow:hidden;flex:1;align-content:start">${EX.slice(0, 8).map((e) => card(e, 1)).join('')}</div>
    </div>`)
  }
}
