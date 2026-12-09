// query: view=gallery
// f4 B안 장면1: 결과물 갤러리 — 문서마다 첫 쪽 그림(썸네일) 카드 + 종류 꼬리표·필터
{
  const { PH, DARK, svg, av, add, fileIc, KIND } = MK
  const { sheet, page, slide } = F4
  const srch = [...document.querySelectorAll('input')].find((x) => /제목/.test(x.placeholder || ''))
  const r = srch ? srch.getBoundingClientRect() : { left: PH ? 16 : 250, bottom: 120 }
  const L = PH ? 0 : r.left - 4, T = r.bottom + (PH ? 2 : 12)
  const items = [
    ['pptx', '3분기-보고-발표.pptx', '3분기 매출 정리와 보고 자료', 4, '오늘', () => slide(2, PH ? 172 : 262)],
    ['xlsx', '3분기-매출-정리.xlsx', '3분기 매출 정리와 보고 자료', 4, '오늘', () => `<div style="width:${PH ? 300 : 420}px;transform:scale(.62);transform-origin:0 0">${sheet(12, 9, 4)}</div>`],
    ['docx', '3분기-매출-보고서.docx', '3분기 매출 정리와 보고 자료', 4, '오늘', () => `<div style="width:${PH ? 180 : 240}px;margin:10px auto 0">${page(PH ? .3 : .4)}</div>`],
    ['docx', '경쟁사-비교.docx', '경쟁사 한눈에 비교', 4, '어제', () => `<div style="width:${PH ? 180 : 240}px;margin:10px auto 0">${page(PH ? .3 : .4).replace('3분기 매출 보고서', '경쟁사 비교')}</div>`],
    ['pptx', '신제품-소개.pptx', '신제품 소개 발표 자료', 5, '어제', () => slide(1, PH ? 172 : 262).replace('3분기 매출 보고', '신제품 소개').replace('linear-gradient(135deg,#C9502A,#E8854F)', 'linear-gradient(135deg,#2B62C8,#5B8DEF)')],
    ['xlsx', '자주-묻는-질문.xlsx', '자주 묻는 질문 정리', 9, '12월 7일', () => `<div style="width:${PH ? 300 : 420}px;transform:scale(.62);transform-origin:0 0">${sheet(12, 9, 4).replace(/기본 요금제/g, '환불 문의').replace(/팀 요금제/g, '로그인 문의')}</div>`],
    ['pptx', '이번-주-할-일.pptx', '이번 주 할 일 나누기', 0, '12월 6일', () => slide(5, PH ? 172 : 262)],
    ['docx', '행사-안내문.docx', '행사 안내문', 7, '12월 5일', () => `<div style="width:${PH ? 180 : 240}px;margin:10px auto 0">${page(PH ? .3 : .4).replace('3분기 매출 보고서', '연말 행사 안내')}</div>`],
  ]
  const tb = PH ? 104 : 152
  const card = (it, i) => `<div class="mk-card" style="overflow:hidden;display:flex;flex-direction:column">
    <div style="height:${tb}px;background:${DARK ? '#15171C' : '#EEF0F3'};position:relative;overflow:hidden;display:flex;justify-content:center;${it[0] === 'pptx' ? 'align-items:center' : ''}">
      <div style="${it[0] === 'xlsx' ? 'position:absolute;left:10px;top:10px' : ''}">${it[5]()}</div>
      <span class="mk-tag" style="position:absolute;left:8px;bottom:8px;background:${KIND[it[0]][0]};color:#fff">${KIND[it[0]][2]}</span>
      ${!PH && i === 0 ? `<div style="position:absolute;inset:0;background:rgba(0,0,0,.38);display:flex;align-items:center;justify-content:center;gap:8px"><span class="mk-pill sm" style="background:#fff;color:#1C1C1E;gap:5px">${svg('eye', 16)}미리보기</span><span class="mk-x" style="background:rgba(255,255,255,.9);color:#1C1C1E">${svg('open', 16)}</span><span class="mk-x" style="background:rgba(255,255,255,.9);color:#1C1C1E">${svg('dl', 16)}</span></div>` : ''}
    </div>
    <div style="padding:${PH ? '10px 12px 12px' : '12px 14px 14px'};display:flex;flex-direction:column;gap:4px">
      <div style="font-size:${PH ? 14 : 15}px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${it[1]}</div>
      <div style="font-size:13px;color:var(--text-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${it[2]}</div>
      <div style="display:flex;align-items:center;gap:6px;font-size:12.5px;color:var(--text-2);margin-top:2px">${av(it[3]).replace('mk-av"', 'mk-av" style="width:20px;height:20px"')}${it[4]}</div>
    </div></div>`
  const chips = ['전체', '워드', '엑셀', 'PPT', '웹 문서', '사진'].map((t, i) => `<span class="mk-pill sm ${i === 0 ? 'on' : ''}">${t}</span>`).join('')
  add(`<div style="position:fixed;left:${L}px;top:${T}px;right:0;bottom:0;z-index:${PH ? 3 : 50};background:var(--page);background-image:var(--page-glow);background-attachment:fixed;padding:${PH ? '10px 16px 0' : '0 36px 0 4px'};overflow:hidden">
    <div style="display:flex;align-items:center;gap:8px;margin-bottom:14px">
      <div class="mk-scroll-x" style="flex:1;${PH ? 'margin-right:-16px' : ''}">${chips}</div>
      ${PH ? '' : `<span class="mk-note">문서 8개 · 최근 순</span>`}
    </div>
    <div style="display:grid;grid-template-columns:repeat(${PH ? 2 : 4},1fr);gap:${PH ? 10 : 16}px">${items.slice(0, PH ? 6 : 8).map(card).join('')}</div>
  </div>`)
}
