// query: view=gallery
// f4 B안 장면2: 갤러리에서 연 전체 화면 미리보기 — PPT 슬라이드 (왼쪽 슬라이드 줄 + 큰 슬라이드 + 글 목록)
{
  const { PH, DARK, svg, add, fileIc } = MK
  const { slide, SLIDE_TITLES } = F4
  const TEXT = ['2026년 10월 · 기획팀', '3분기 매출 3억 9,800만 원(+18%) · 새 고객 312명 · 다시 산 고객 41%', '7월 1.2억 · 8월 1.32억 · 9월 1.46억', '팀 요금제 할인으로 새 팀 86곳 · 9월 첫 1억 4천만 원 돌파', '팀 요금제 첫 달 할인 · 기업 계약 기간 줄이기 · 안내 메일']
  const notice = `<div style="display:flex;gap:8px;align-items:center;font-size:13px;color:var(--text-2)">${svg('info', 15)}<span>미리보기는 간단히 보여 드려요. 정확한 모양은 열기로 확인하세요.</span></div>`
  const stage = DARK ? '#15171C' : '#E9EAEE'
  if (!PH) {
    add(`<div class="mk-dim" style="background:rgba(0,0,0,${DARK ? .6 : .4})"></div>
    <div class="mk-win" style="left:28px;top:28px;right:28px;bottom:28px">
      <div style="padding:18px 22px;display:flex;align-items:center;gap:12px;border-bottom:1px solid var(--line)">
        <span class="mk-x">${svg('x', 18)}</span>
        ${fileIc('pptx', 28)}
        <div style="flex:1;min-width:0"><div style="font-size:17px;font-weight:700">3분기-보고-발표.pptx</div><div class="mk-note">PPT · 2.4MB · 슬라이드 8장 · 김기획 · 오늘</div></div>
        <span class="mk-pill sm" style="gap:5px">${svg('redo', 16)}수정 요청</span><span class="mk-pill sm" style="gap:5px">${svg('open', 16)}파워포인트로 열기</span><span class="mk-pill sm pri" style="gap:5px">${svg('dl', 16)}내려받기</span>
      </div>
      <div style="flex:1;display:flex;min-height:0">
        <div style="width:200px;flex:none;padding:16px 14px;display:flex;flex-direction:column;gap:12px;border-right:1px solid var(--line);overflow:hidden">
          ${[1, 2, 3, 4, 5].map((n) => `<div style="display:flex;gap:8px;align-items:flex-start"><span style="font-size:12px;color:var(--text-2);width:12px;padding-top:4px">${n}</span><div style="border-radius:8px;${n === 2 ? 'box-shadow:0 0 0 3px var(--primary)' : ''}">${slide(n, 148)}</div></div>`).join('')}
        </div>
        <div style="flex:1;display:flex;flex-direction:column;min-width:0;background:${stage}">
          <div style="flex:1;display:grid;place-items:center;padding:24px">${slide(2, 860)}</div>
          <div style="padding:14px 28px 18px;display:flex;flex-direction:column;gap:8px;background:var(--surface);border-top:1px solid var(--line)">
            <div style="display:flex;align-items:center;gap:10px"><b style="font-size:16px">2. 한눈에 보기</b><span class="mk-note" style="margin-left:auto">2 / 8장 · 앞 5장까지 보여 드려요</span></div>
            <div style="font-size:14.5px;color:var(--text-2);line-height:1.5">${TEXT[1]}</div>
            ${notice}
          </div>
        </div>
      </div>
    </div>`)
  } else {
    add(`<div class="mk-sheet" style="top:0;border-radius:0;background:var(--page);backdrop-filter:none">
      <div style="padding:54px 16px 10px;display:flex;align-items:center;gap:10px">
        <span class="mk-x">${svg('x', 18)}</span>
        <div style="flex:1;min-width:0;text-align:center"><div style="font-size:15px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">3분기-보고-발표.pptx</div><div style="font-size:12px;color:var(--text-2)">PPT · 슬라이드 8장</div></div>
        <span class="mk-x" style="color:var(--primary)">${svg('share', 18)}</span>
      </div>
      <div style="background:${stage};padding:16px 16px 12px;display:flex;flex-direction:column;align-items:center;gap:10px">
        ${slide(2, 358)}
        <div style="display:flex;gap:6px;align-items:center">${[1, 2, 3, 4, 5].map((n) => `<span style="width:${n === 2 ? 18 : 7}px;height:7px;border-radius:4px;background:${n === 2 ? 'var(--primary)' : 'var(--text-3)'};opacity:${n === 2 ? 1 : .5}"></span>`).join('')}<span style="font-size:12px;color:var(--text-2);margin-left:6px">2 / 8</span></div>
      </div>
      <div style="padding:14px 16px 0;flex:1;overflow:hidden;display:flex;flex-direction:column;gap:8px">
        <div style="padding:0 4px">${notice}</div>
        <div class="mk-card" style="padding:4px 0">
          ${SLIDE_TITLES.map((t, i) => `<div style="display:flex;gap:12px;padding:10px 14px;${i ? 'border-top:1px solid var(--line)' : ''};${i === 1 ? 'background:var(--sel)' : ''}"><span style="font-size:13px;font-weight:700;color:var(--text-2);width:14px;padding-top:2px">${i + 1}</span><div style="flex:1;min-width:0"><div style="font-size:15px;font-weight:700">${t}</div><div style="font-size:13px;color:var(--text-2);line-height:1.45;margin-top:2px">${TEXT[i]}</div></div></div>`).join('')}
        </div>
      </div>
      <div style="padding:10px 16px 30px;display:grid;grid-template-columns:1fr 1fr;gap:10px;border-top:1px solid var(--line)">
        <span class="mk-pill" style="height:50px;gap:6px">${svg('open', 17)}다른 앱으로 열기</span><span class="mk-pill pri" style="height:50px;gap:6px">${svg('share', 17)}내려받기</span>
      </div>
    </div>`)
  }
}
