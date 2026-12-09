// f4 A안 미리보기 창 (장면 파일에서 VIEW_A(0|1) 로 부름: 0=엑셀, 1=워드)
const VIEW_A = (idx) => {
  const { PH, svg, add, fileIc, KIND } = MK
  const { FILES, sheet, page } = F4
  const f = FILES[idx]
  const notice = `<div style="display:flex;gap:8px;align-items:center;padding:10px 14px;border-radius:14px;background:var(--fill);font-size:13.5px;color:var(--text-2);line-height:1.45">${svg('info', 16)}<span>미리보기는 간단히 보여 드려요. 정확한 모양은 <b style="color:var(--text)">열기</b>로 확인하세요.</span></div>`
  const body = (ph) => idx === 0
    ? `<div style="flex:1;overflow:hidden;border-radius:14px;box-shadow:0 0 0 1px var(--line);background:#fff">${sheet(ph ? 13 : 14, ph ? 14 : 17, ph ? 4 : 7)}</div>
       <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">${['매출 정리', '제품별', '메모'].map((t, i) => `<span class="mk-pill sm ${i === 0 ? 'on' : ''}" style="height:32px">${t}</span>`).join('')}<span class="mk-note" style="margin-left:auto">${ph ? '첫 시트 50줄까지' : '첫 시트 위 50줄까지 보여 드려요'}</span></div>`
    : `<div style="flex:1;overflow:hidden;border-radius:14px;background:${MK.DARK ? '#15171C' : '#E9EAEE'};padding:${ph ? '14px 12px 0' : '28px 0 0'};display:flex;justify-content:center"><div style="width:${ph ? '100%' : '700px'}">${page(ph ? .62 : 1)}</div></div>
       <div style="display:flex;align-items:center"><span class="mk-note">1 / 4쪽 · 앞 3쪽까지 보여 드려요</span></div>`
  if (!PH) {
    add(`<div class="mk-dim"></div>
    <div class="mk-win" style="left:50%;top:50%;transform:translate(-50%,-50%);width:1180px;height:830px">
      <div style="padding:22px 26px 14px;display:flex;align-items:center;gap:14px">
        ${fileIc(f.k, 36)}
        <div style="flex:1;min-width:0"><div style="font-size:18px;font-weight:700">${f.name}</div><div class="mk-note">${KIND[f.k][2]} · ${f.size} · 3분기 매출 정리와 보고 자료 · 김기획</div></div>
        <span class="mk-pill sm" style="gap:5px">${svg('open', 16)}열기</span><span class="mk-pill sm pri" style="gap:5px">${svg('dl', 16)}내려받기</span><span class="mk-x">${svg('x', 18)}</span>
      </div>
      <div style="display:flex;gap:6px;padding:0 26px 12px">${FILES.map((g, i) => `<span class="mk-pill sm ${i === idx ? 'on' : ''}" style="gap:7px;padding-left:8px">${fileIc(g.k, 16).replace(/font-size:\d+px/, 'font-size:9px')}${g.name}</span>`).join('')}</div>
      <div style="padding:0 26px 22px;flex:1;display:flex;flex-direction:column;gap:12px;min-height:0">${notice}${body()}</div>
    </div>`)
  } else {
    add(`<div class="mk-sheet" style="top:0;border-radius:0;background:var(--page);backdrop-filter:none">
      <div style="padding:54px 16px 10px;display:flex;align-items:center;gap:10px">
        <span class="mk-x">${svg('x', 18)}</span>
        <div style="flex:1;min-width:0;text-align:center"><div style="font-size:15px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${f.name}</div><div style="font-size:12px;color:var(--text-2)">${KIND[f.k][2]} · ${f.size}</div></div>
        <span class="mk-x" style="color:var(--primary)">${svg('share', 18)}</span>
      </div>
      <div style="padding:4px 12px 12px;flex:1;display:flex;flex-direction:column;gap:10px;min-height:0">${notice}${body(1)}</div>
      <div style="padding:10px 16px 30px;display:grid;grid-template-columns:1fr 1fr;gap:10px;border-top:1px solid var(--line)">
        <span class="mk-pill" style="height:50px;gap:6px">${svg('open', 17)}다른 앱으로 열기</span><span class="mk-pill pri" style="height:50px;gap:6px">${svg('share', 17)}내려받기</span>
      </div>
    </div>`)
  }
}
