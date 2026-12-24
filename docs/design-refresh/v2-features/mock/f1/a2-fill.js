// query: view=today
// f1 A안 장면2: 카드를 고른 뒤 빈칸 채우기 창 (PC 가운데 대화창 / 폰 아래 시트)
{
  const { PH, svg, av, add } = MK
  const e = EX[0]
  const field = (lab, req, val, ph) => `<div><div class="mk-lab">${lab}${req ? '<em>*</em>' : ' <span>(선택)</span>'}</div><div class="mk-in ${val ? '' : 'ph'}">${val || ph}</div></div>`
  const who = `<div><div class="mk-lab">누구에게 맡길까요?</div>
    <div class="mk-in" style="display:flex;align-items:center;gap:10px;background:var(--surface);box-shadow:inset 0 0 0 1px var(--line)">${av(4)}<b style="font-weight:600">김기획</b><span style="color:var(--text-2);font-size:14px;flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">기획자 · 쉬는 중</span><span class="mk-tag" style="background:var(--ok-bg);color:var(--ok)">추천</span>${svg('down', 18)}</div></div>`
  const fmt = `<div><div class="mk-lab">결과를 어떤 파일로 받을까요?</div><div style="display:flex;gap:8px;flex-wrap:wrap">${['글로만', '워드', '엑셀', 'PPT'].map((t) => `<span class="mk-pill sm ${t === '엑셀' ? 'on' : ''}">${t}</span>`).join('')}</div></div>`
  const body = `우리 서비스와 경쟁 서비스 3곳을 가격·강점·약점으로 비교해 표로 정리해 줘.
• 우리 서비스: AI Office
• 경쟁사: 노션 AI, 마이크로소프트 코파일럿, 젠스파크
• 중요하게 볼 점: 처음 쓰는 사람도 쉬운지
결과는 엑셀 파일로 줘.`
  const head = (pad) => `<div style="padding:${pad};display:flex;gap:14px;align-items:flex-start">
      <span class="mk-ic" style="background:${e[4]};width:48px;height:48px;border-radius:14px">${svg(e[3], 26)}</span>
      <div style="flex:1;min-width:0"><div style="font-size:13px;color:var(--text-2);font-weight:600">이런 일 시켜 보세요 · ${e[0]}</div><h2 class="mk-h" style="font-size:21px;margin-top:2px">${e[1]}</h2><p class="mk-sub">${e[2]}</p></div>
      <span class="mk-x">${svg('x', 18)}</span></div>`
  if (!PH) {
    add(`<div class="mk-dim"></div>
    <div class="mk-win" style="left:50%;top:50%;transform:translate(-50%,-50%);width:680px">
      ${head('26px 30px 18px')}
      <div style="padding:4px 30px 20px;display:flex;flex-direction:column;gap:16px">
        ${field('우리 서비스는 무엇인가요?', 1, 'AI Office')}
        ${field('비교할 경쟁사 3곳', 1, '노션 AI, 마이크로소프트 코파일럿, 젠스파크')}
        ${field('중요하게 볼 점', 0, '처음 쓰는 사람도 쉬운지')}
        <div style="display:grid;grid-template-columns:1.2fr 1fr;gap:16px">${who}${fmt}</div>
        <div class="mk-card" style="padding:14px 16px;background:var(--fill);box-shadow:none">
          <div style="display:flex;align-items:center;gap:8px;font-size:14px;font-weight:700">${svg('doc', 18)}직원에게 갈 지시문<span style="margin-left:auto;color:var(--primary);font-weight:600;font-size:14px">접기</span></div>
          <div style="white-space:pre-line;font-size:14px;line-height:1.6;color:var(--text);margin-top:8px">${body}</div>
          <div class="mk-note" style="margin-top:6px">눌러서 직접 고쳐도 돼요.</div>
        </div>
      </div>
      <div class="mk-sep"></div>
      <div style="padding:16px 30px;display:flex;align-items:center;gap:10px">
        <span class="mk-note" style="flex:1">맡기면 김기획이 바로 시작해요.</span>
        <span class="mk-pill">취소</span><span class="mk-pill pri" style="padding:0 22px">${svg('play', 16)}맡기기</span>
      </div>
    </div>`)
  } else {
    add(`<div class="mk-dim"></div>
    <div class="mk-sheet" style="top:46px">
      <div class="mk-grab"></div>
      ${head('10px 20px 14px')}
      <div style="padding:2px 20px 14px;display:flex;flex-direction:column;gap:14px;flex:1;overflow:hidden">
        ${field('우리 서비스는 무엇인가요?', 1, 'AI Office')}
        ${field("비교할 경쟁사 3곳", 1, "", "예: 노션 AI, 코파일럿, 젠스파크").replace("mk-in ph", "mk-in ph err")}
        <div class="mk-errt" style="margin-top:-8px">여기를 채워 주세요</div>
        ${field('중요하게 볼 점', 0, '', '예: 처음 쓰는 사람도 쉬운지')}
        ${who}${fmt}
        <div style="display:flex;align-items:center;gap:8px;font-size:15px;font-weight:600;color:var(--primary);padding:4px 0">${svg('doc', 18)}내용 보기${svg('down', 16)}</div>
      </div>
      <div style="padding:12px 20px 30px;display:grid;grid-template-columns:1fr 2fr;gap:10px;border-top:1px solid var(--line)">
        <span class="mk-pill" style="height:50px">취소</span><span class="mk-pill" style="height:50px;color:var(--text-3)">${svg('play', 16)}맡기기</span>
      </div>
    </div>`)
  }
}
