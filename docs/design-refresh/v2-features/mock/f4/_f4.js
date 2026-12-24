// f4 공통: 예시 파일 3개와 문서 모양(엑셀 표·워드 쪽·PPT 슬라이드) 그리기
const F4 = (() => {
  const FILES = [
    { k: 'xlsx', name: '3분기-매출-정리.xlsx', size: '48KB', note: '시트 3개 · 126줄' },
    { k: 'docx', name: '3분기-매출-보고서.docx', size: '120KB', note: '4쪽' },
    { k: 'pptx', name: '3분기-보고-발표.pptx', size: '2.4MB', note: '슬라이드 8장' },
  ]
  const ROWS = [
    ['월', '제품', '판매 수', '매출(원)', '지난해 대비'],
    ['7월', '기본 요금제', '1,240', '37,200,000', '+12%'],
    ['7월', '팀 요금제', '318', '47,700,000', '+21%'],
    ['7월', '기업 요금제', '22', '35,200,000', '+8%'],
    ['8월', '기본 요금제', '1,302', '39,060,000', '+15%'],
    ['8월', '팀 요금제', '355', '53,250,000', '+24%'],
    ['8월', '기업 요금제', '25', '40,000,000', '+11%'],
    ['9월', '기본 요금제', '1,416', '42,480,000', '+18%'],
    ['9월', '팀 요금제', '402', '60,300,000', '+29%'],
    ['9월', '기업 요금제', '27', '43,200,000', '+13%'],
    ['합계', '', '5,107', '398,390,000', '+18%'],
  ]
  // 엑셀 표 (종이처럼 흰 바탕 유지). fs=글자 크기, n=보일 줄 수, cols=보일 칸 수
  const sheet = (fs = 14, n = 11, cols = 5) => {
    const L = 'ABCDEFGHI'
    const th = `background:#F1F3F5;color:#5F6670;font-weight:600;font-size:${fs - 2}px;border:1px solid #DDE1E6;padding:4px 8px;text-align:center;white-space:nowrap`
    let h = `<table style="border-collapse:collapse;background:#fff;color:#1C1C1E;font-size:${fs}px;font-variant-numeric:tabular-nums;width:100%"><tr><td style="${th};width:34px"></td>${[...Array(cols)].map((_, i) => `<td style="${th};${i < 5 ? 'min-width:' + [70, 130, 90, 130, 100][i] * fs / 14 + 'px' : 'width:' + 90 * fs / 14 + 'px'}">${L[i]}</td>`).join('')}</tr>`
    ;[...ROWS, ...Array(Math.max(0, n - ROWS.length)).fill(['', '', '', '', '', '', '', ''])].slice(0, n).map((r) => [...r, '', '', '', '']).forEach((r, i) => {
      const head = i === 0, tot = r[0] === '합계'
      h += `<tr><td style="${th}">${i + 1}</td>${r.slice(0, cols).map((c, j) => `<td style="border:1px solid #E3E6EA;padding:${Math.round(fs * .45)}px ${Math.round(fs * .6)}px;white-space:nowrap;${head ? 'background:#E7F3EC;font-weight:700;color:#13502E' : ''}${tot ? 'font-weight:700;background:#FAFBFC' : ''};text-align:${j >= 2 && !head ? 'right' : 'left'};${j === 4 && !head ? 'color:#1B7A34' : ''}">${c}</td>`).join('')}</tr>`
    })
    return h + '</table>'
  }
  // 워드 쪽
  const page = (s = 1) => `<div style="background:#fff;color:#1C1C1E;padding:${56 * s}px ${60 * s}px;font-size:${15 * s}px;line-height:1.75;border-radius:${6 * s}px;box-shadow:0 2px 12px rgba(0,0,0,.14)">
    <div style="font-size:${26 * s}px;font-weight:800;letter-spacing:-.3px;margin-bottom:${4 * s}px">3분기 매출 보고서</div>
    <div style="font-size:${13 * s}px;color:#6E6E73;margin-bottom:${22 * s}px">2026년 10월 2일 · 작성 김기획</div>
    <div style="font-size:${18 * s}px;font-weight:700;color:#2B62C8;margin:${6 * s}px 0 ${6 * s}px">1. 한 줄 요약</div>
    <p style="margin:0 0 ${14 * s}px">3분기 매출은 약 <b>3억 9,800만 원</b>으로 지난해보다 18% 늘었습니다. 팀 요금제가 가장 크게 자랐고(+25%), 9월에 처음으로 한 달 1억 4천만 원을 넘었습니다.</p>
    <div style="font-size:${18 * s}px;font-weight:700;color:#2B62C8;margin:${6 * s}px 0 ${8 * s}px">2. 월별 매출</div>
    <table style="border-collapse:collapse;width:100%;font-size:${13.5 * s}px;margin-bottom:${16 * s}px">
      ${[['월', '매출', '지난해 대비'], ['7월', '1억 2,010만 원', '+14%'], ['8월', '1억 3,231만 원', '+17%'], ['9월', '1억 4,598만 원', '+21%']].map((r, i) => `<tr>${r.map((c) => `<td style="border-bottom:1px solid #E3E6EA;padding:${6 * s}px ${8 * s}px;${i === 0 ? 'font-weight:700;background:#EEF3FC' : ''}">${c}</td>`).join('')}</tr>`).join('')}
    </table>
    <div style="font-size:${18 * s}px;font-weight:700;color:#2B62C8;margin:${6 * s}px 0 ${6 * s}px">3. 다음 분기 제안</div>
    <ul style="margin:0;padding-left:${22 * s}px;list-style:disc"><li>팀 요금제 첫 달 할인을 한 번 더 진행합니다.</li><li>기업 요금제는 상담 신청부터 계약까지 걸리는 날을 줄입니다.</li><li>기본 요금제 사용자에게 팀 요금제 안내 메일을 보냅니다.</li></ul>
  </div>`
  // PPT 슬라이드 (16:9). w=가로 픽셀
  const slide = (n, w) => {
    const s = w / 960
    const box = (inner, bg = '#fff') => `<div style="width:${w}px;height:${w * 9 / 16}px;background:${bg};color:#1C1C1E;position:relative;overflow:hidden;border-radius:${Math.max(3, 8 * s)}px;box-shadow:0 1px 6px rgba(0,0,0,.16);flex:none;word-break:keep-all">${inner}</div>`
    const title = (t) => `<div style="position:absolute;left:${60 * s}px;top:${44 * s}px;font-size:${40 * s}px;font-weight:800;letter-spacing:-.5px">${t}</div><div style="position:absolute;left:${60 * s}px;top:${104 * s}px;width:${60 * s}px;height:${6 * s}px;background:#C9502A;border-radius:3px"></div>`
    if (n === 1) return box(`<div style="position:absolute;inset:0;background:linear-gradient(135deg,#C9502A,#E8854F)"></div><div style="position:absolute;left:${70 * s}px;top:${190 * s}px;color:#fff"><div style="font-size:${64 * s}px;font-weight:800;letter-spacing:-1px">3분기 매출 보고</div><div style="font-size:${26 * s}px;opacity:.9;margin-top:${12 * s}px">2026년 10월 · 기획팀</div></div>`)
    if (n === 2) return box(`${title('한눈에 보기')}<div style="position:absolute;left:${60 * s}px;right:${60 * s}px;top:${170 * s}px;display:flex;gap:${28 * s}px">${[['3억 9,800만 원', '3분기 매출', '+18%'], ['312명', '새 고객', '+24%'], ['41%', '다시 산 고객', '+5%p']].map(([a, b, c]) => `<div style="flex:1 1 0;min-width:0;background:#FBF1EC;border-radius:${18 * s}px;padding:${30 * s}px ${22 * s}px"><div style="font-size:${31 * s}px;font-weight:800;color:#C9502A;white-space:nowrap">${a}</div><div style="font-size:${22 * s}px;margin-top:${8 * s}px">${b}</div><div style="font-size:${20 * s}px;color:#1B7A34;font-weight:700;margin-top:${6 * s}px">${c}</div></div>`).join('')}</div>`)
    if (n === 3) return box(`${title('월별 매출')}<div style="position:absolute;left:${120 * s}px;right:${120 * s}px;bottom:${70 * s}px;top:${160 * s}px;display:flex;align-items:flex-end;gap:${70 * s}px;border-bottom:${2 * s}px solid #D0D4DA">${[[7, 1.2], [8, 1.32], [9, 1.46]].map(([m, v]) => `<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:${8 * s}px"><div style="font-size:${22 * s}px;font-weight:700">${v}억</div><div style="width:100%;height:${v * 190 * s}px;background:${m === 9 ? '#C9502A' : '#EBB49A'};border-radius:${8 * s}px ${8 * s}px 0 0"></div></div>`).join('')}</div><div style="position:absolute;left:${120 * s}px;right:${120 * s}px;bottom:${30 * s}px;display:flex;gap:${70 * s}px;font-size:${22 * s}px;color:#5F6670">${['7월', '8월', '9월'].map((m) => `<div style="flex:1;text-align:center">${m}</div>`).join('')}</div>`)
    const bul = (t, items) => box(`${title(t)}<ul style="position:absolute;left:${60 * s}px;right:${60 * s}px;top:${150 * s}px;margin:0;padding-left:${34 * s}px;font-size:${28 * s}px;line-height:1.8;list-style:disc">${items.map((i) => `<li>${i}</li>`).join('')}</ul>`)
    if (n === 4) return bul('잘된 점', ['팀 요금제 할인으로 새 팀 86곳', '9월 매출 처음으로 1억 4천만 원 넘김', '해지한 고객 지난 분기보다 3% 줄어듦'])
    return bul('다음 분기 할 일', ['팀 요금제 첫 달 할인 한 번 더', '기업 상담 → 계약 기간 줄이기', '기본 요금제 고객에게 안내 메일'])
  }
  const SLIDE_TITLES = ['3분기 매출 보고', '한눈에 보기', '월별 매출', '잘된 점', '다음 분기 할 일']
  return { FILES, sheet, page, slide, SLIDE_TITLES }
})()
