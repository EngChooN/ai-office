// query: view=today
// f4 A안 장면1: 끝난 업무 카드 안 "문서 3개를 만들었어요" 파일 줄 (미리보기·열기·내려받기)
{
  const { PH, svg, av, add, fileIc, KIND } = MK
  const { FILES } = F4
  const head = (pad) => `<div style="padding:${pad};display:flex;gap:12px;align-items:flex-start">
    <div style="flex:1;min-width:0"><div style="display:flex;gap:6px;align-items:center;margin-bottom:6px"><span class="mk-tag" style="background:var(--ok-bg);color:var(--ok)">완료</span><span style="font-size:13px;color:var(--text-2)">오늘 오후 3:12</span></div>
    <h2 class="mk-h" style="font-size:${PH ? 20 : 22}px">3분기 매출 정리와 보고 자료</h2>
    <div style="display:flex;align-items:center;gap:8px;margin-top:8px;font-size:14px;color:var(--text-2)">${av(4)}<b style="color:var(--text);font-weight:600">김기획</b><span>담당</span></div></div>
    <span class="mk-x">${svg('x', 18)}</span></div>`
  const summary = `<div><div class="mk-lab">결과</div><div style="font-size:15px;line-height:1.6">7~9월 판매 내역을 엑셀 표로 정리하고, 그 내용으로 보고서와 발표 자료를 만들었어요. 3분기 매출은 지난해보다 18% 늘었어요.</div></div>`
  const btn = (ic, t, pri) => `<span class="mk-pill sm ${pri ? 'link' : ''}" style="gap:5px">${svg(ic, 16)}${t}</span>`
  const rowPc = (f) => `<div class="mk-card" style="display:flex;align-items:center;gap:14px;padding:14px 16px">
    ${fileIc(f.k, 36)}
    <div style="flex:1;min-width:0"><div style="font-size:15px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${f.name}</div>
    <div style="font-size:13px;color:var(--text-2);margin-top:2px">${KIND[f.k][2]} · ${f.size} · ${f.note}</div></div>
    ${btn('eye', '미리보기', 1)}${btn('open', '열기')}${btn('dl', '내려받기')}</div>`
  const rowPh = (f) => `<div class="mk-card" style="padding:14px">
    <div style="display:flex;align-items:center;gap:12px">${fileIc(f.k, 32)}
    <div style="flex:1;min-width:0"><div style="font-size:15px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${f.name}</div>
    <div style="font-size:13px;color:var(--text-2);margin-top:2px">${KIND[f.k][2]} · ${f.size} · ${f.note}</div></div></div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px">${btn('eye', '미리보기', 1)}${btn('share', '내려받기')}</div></div>`
  const filesHead = `<div style="display:flex;align-items:center;gap:8px"><span style="width:26px;height:26px;border-radius:50%;background:var(--ok-bg);color:var(--ok);display:grid;place-items:center">${svg('check', 15, 2.4).replace('<rect x="3" y="3" width="18" height="18" rx="3"/>', '')}</span><b style="font-size:16px">문서 3개를 만들었어요</b></div>`
  const ask = `<div style="display:flex;align-items:center;gap:10px;padding:12px 16px;border-radius:18px;background:var(--fill)">${svg('redo', 18)}<span style="flex:1;font-size:14px">고칠 점이 있으면 이 파일 수정 요청을 보내세요</span><span style="color:var(--primary);font-weight:600;font-size:14px;white-space:nowrap">수정 요청</span></div>`
  if (!PH) {
    add(`<div class="mk-dim"></div>
    <div class="mk-win" style="left:50%;top:50%;transform:translate(-50%,-50%);width:760px">
      ${head('26px 30px 16px')}
      <div class="mk-sep" style="margin:0 30px"></div>
      <div style="padding:20px 30px 26px;display:flex;flex-direction:column;gap:18px">
        ${summary}
        ${filesHead}
        <div style="display:flex;flex-direction:column;gap:10px;margin-top:-6px">${FILES.map(rowPc).join('')}</div>
        <div class="mk-note" style="display:flex;gap:6px;align-items:center">${svg('info', 15)}열기를 누르면 이 컴퓨터의 워드·엑셀·파워포인트로 열려요.</div>
        ${ask}
      </div>
    </div>`)
  } else {
    add(`<div class="mk-dim"></div>
    <div class="mk-sheet" style="top:54px">
      <div class="mk-grab"></div>
      ${head('10px 20px 12px')}
      <div style="padding:6px 16px 30px;display:flex;flex-direction:column;gap:14px;overflow:hidden">
        <div style="padding:0 4px">${summary}</div>
        <div style="padding:0 4px">${filesHead}</div>
        ${FILES.map(rowPh).join('')}
        ${ask}
      </div>
    </div>`)
  }
}
