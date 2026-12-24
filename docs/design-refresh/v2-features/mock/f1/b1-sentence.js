// query: view=today
// f1 B안 장면1: 왼쪽 목록+필터, 오른쪽 "문장 속 빈칸" 채우기 (PC 한 창 / 폰은 고른 뒤 시트)
{
  const { PH, svg, av, add } = MK
  const e = EX[0]
  const blank = (v, ph, opt) => v
    ? `<span style="display:inline;padding:2px 10px;border-radius:10px;background:var(--sel);color:var(--primary);font-weight:700;box-decoration-break:clone;-webkit-box-decoration-break:clone">${v}</span>`
    : `<span style="display:inline;padding:2px 10px;border-radius:10px;border:1.5px dashed ${opt ? 'var(--line)' : 'var(--primary)'};color:var(--text-3);font-weight:600;box-decoration-break:clone;-webkit-box-decoration-break:clone">${ph}</span>`
  const sentence = (fs) => `<div style="font-size:${fs}px;line-height:2;font-weight:500">
    ${blank('AI Office')}와 경쟁 서비스 ${blank('노션 AI, 코파일럿, 젠스파크')}를 가격·강점·약점으로 비교해 표로 정리해 줘. 특히 ${blank('', '중요하게 볼 점 (선택)', 1)}을 꼼꼼히 봐 줘.</div>`
  const people = [[4, '김기획', '쉬는 중', 1], [0, '정리드', '일하는 중'], [5, '이디자', '쉬는 중']]
  const who = (wrap) => `<div><div class="mk-lab">누구에게 맡길까요?</div><div style="display:flex;gap:8px;${wrap ? 'flex-wrap:wrap' : ''}">${people.map(([i, n, s, on]) => `<span class="mk-pill sm ${on ? 'on' : ''}" style="padding:0 14px 0 4px;height:40px;gap:8px">${av(i)}${n}<span style="font-weight:500;opacity:.7;font-size:13px">${s}</span></span>`).join('')}</div></div>`
  const fmt = `<div><div class="mk-lab">결과를 어떤 파일로 받을까요?</div><div style="display:flex;gap:8px;flex-wrap:wrap">${['글로만', '워드', '엑셀', 'PPT'].map((t) => `<span class="mk-pill sm ${t === '엑셀' ? 'on' : ''}">${t}</span>`).join('')}</div></div>`
  if (!PH) {
    const row = (x, on) => `<div style="display:flex;gap:12px;align-items:center;padding:10px 12px;border-radius:16px;${on ? 'background:var(--sel)' : ''}">
      <span class="mk-ic" style="background:${x[4]};width:34px;height:34px;border-radius:10px">${svg(x[3], 18)}</span>
      <div style="flex:1;min-width:0"><div style="font-size:15px;font-weight:700">${x[1]}</div><div style="font-size:13px;color:var(--text-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${x[2]}</div></div></div>`
    add(`<div class="mk-dim"></div>
    <div class="mk-win" style="left:50%;top:50%;transform:translate(-50%,-50%);width:1120px;height:780px;flex-direction:row">
      <div style="width:390px;flex:none;display:flex;flex-direction:column;border-right:1px solid var(--line);padding:24px 16px 0 20px">
        <h2 class="mk-h" style="padding-left:4px">이런 일 시켜 보세요</h2>
        <div class="mk-in ph" style="display:flex;align-items:center;gap:8px;min-height:40px;padding:0 14px;border-radius:999px;margin:14px 0 12px">${svg('search', 18)}예시 찾기</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">${ROLES.slice(0, 7).map((r, i) => `<span class="mk-pill sm ${i === 1 ? 'on' : ''}" style="height:30px;padding:0 12px;font-size:13px">${r}</span>`).join('')}<span class="mk-pill sm" style="height:30px;padding:0 12px;font-size:13px">더보기</span></div>
        <div style="font-size:13px;font-weight:700;color:var(--text-2);margin:6px 4px 4px">기획자 · 3개</div>
        <div style="display:flex;flex-direction:column;gap:2px;overflow:hidden">${EX.slice(0, 3).map((x, i) => row(x, i === 0)).join('')}
          <div style="font-size:13px;font-weight:700;color:var(--text-2);margin:12px 4px 4px">많이 쓰는 예시</div>
          ${[EX[4], EX[15], EX[7], EX[17]].map((x) => row(x)).join('')}</div>
      </div>
      <div style="flex:1;display:flex;flex-direction:column;min-width:0">
        <div style="padding:26px 30px 6px;display:flex;align-items:center;gap:12px">
          <span class="mk-ic" style="background:${e[4]}">${svg(e[3], 22)}</span>
          <div style="flex:1"><div style="font-size:19px;font-weight:700">${e[1]}</div><div class="mk-note">파란 칸을 눌러 채우면 지시문이 완성돼요.</div></div>
          <span class="mk-x">${svg('x', 18)}</span>
        </div>
        <div style="padding:18px 30px;flex:1;display:flex;flex-direction:column;gap:22px">
          <div class="mk-card" style="padding:22px 24px">${sentence(19)}</div>
          ${who()}${fmt}
        </div>
        <div class="mk-sep"></div>
        <div style="padding:16px 30px;display:flex;align-items:center;gap:10px">
          <span class="mk-note" style="flex:1">필수 칸 2개를 다 채웠어요.</span>
          <span class="mk-pill">취소</span><span class="mk-pill pri" style="padding:0 22px">${svg('play', 16)}김기획에게 맡기기</span>
        </div>
      </div>
    </div>`)
  } else {
    add(`<div class="mk-dim"></div>
    <div class="mk-sheet" style="top:54px">
      <div class="mk-grab"></div>
      <div style="padding:8px 16px 10px;display:flex;align-items:center;gap:8px">
        <span class="mk-pill sm ghost" style="padding:0 6px">${svg('chev', 18).replace('m9 6 6 6-6 6', 'm15 6-6 6 6 6')}예시 목록</span><span style="flex:1"></span><span class="mk-x">${svg('x', 18)}</span>
      </div>
      <div style="padding:0 20px;display:flex;gap:12px;align-items:center">
        <span class="mk-ic" style="background:${e[4]}">${svg(e[3], 22)}</span>
        <div style="flex:1"><div style="font-size:19px;font-weight:700">${e[1]}</div><div class="mk-note">파란 칸을 눌러 채워요</div></div>
      </div>
      <div style="padding:16px 16px 0;display:flex;flex-direction:column;gap:18px;flex:1;overflow:hidden">
        <div class="mk-card" style="padding:18px">${sentence(17)}</div>
        <div style="padding:0 4px;display:flex;flex-direction:column;gap:18px">${who(1)}${fmt}</div>
      </div>
      <div style="padding:12px 20px 30px;border-top:1px solid var(--line)">
        <span class="mk-pill pri" style="height:52px;width:100%;font-size:16px">${svg('play', 16)}김기획에게 맡기기</span>
      </div>
    </div>`)
  }
}
