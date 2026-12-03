// A · 창: 업무 카드 상세·기획 확인·하위 업무·대표 응답 대기 목록·결과물 상세/보기·되돌리기.
// 긴 내용(카드 상세·기획·결과물)은 800 넓은 창, 확인 창은 560. 폰은 아래 시트, 행동은 아래 고정.
(() => {
  const { ic, face, badge, btn, toast, NAME } = R;
  // 창이 열리면 뒤 화면은 누를 수 없음(inert) — 폰 검사에서 뒤 화면 줄과 창 버튼을 같은 흐름으로 세지 않게
  const modal = (h) => h.replace('<div class="app', '<div inert aria-hidden="true" class="app');

  const CSS = `<style>
  .dlg-work-win .da>.actbar{display:contents}
  .dlg-work-win details:not([open])>.adv-b{display:none}
  .dlg-work-win .db>*{flex-shrink:0}
  .dlg-work-th{display:flex;align-items:flex-start;gap:4px}
  .dlg-work-th h2{flex:1;min-width:0}
  .dlg-work-th .iconbtn{margin:-10px -12px 0 0}
  @media (max-width:767px){ .dlg-work-win .da .sp{display:none} .dlg-work-win .da{padding-top:8px} }
  .dlg-work-site{aspect-ratio:16/9;padding:0;gap:0;background:#fff;container-type:inline-size;overflow:hidden}
  .dlg-work-site>.in{font-size:2.4cqw;line-height:1.4;height:100%}
  .dlg-work-site .nv{display:flex;align-items:center;gap:3cqw;padding:1.6cqw 3cqw;border-bottom:1px solid #E5E9F0;color:#526078}
  .dlg-work-site .nv b{color:#172033;margin-right:auto;font-size:2.8cqw}
  .dlg-work-site .nv em{font-style:normal;background:#3156C8;color:#fff;border-radius:1cqw;padding:.6cqw 2cqw;font-weight:700}
  .dlg-work-site .hero{display:grid;grid-template-columns:1.1fr 1fr;gap:3cqw;align-items:center;padding:3.5cqw 3cqw 2.5cqw}
  .dlg-work-site h4{margin:0 0 1.2cqw;font-size:4.6cqw;line-height:1.25;color:#172033}
  .dlg-work-site p{margin:0 0 2cqw;color:#526078}
  .dlg-work-site .cta{display:inline-block;background:#3156C8;color:#fff;border-radius:1.2cqw;padding:1.2cqw 3cqw;font-weight:700}
  .dlg-work-site img{display:block;width:100%;aspect-ratio:16/10;object-fit:cover;border-radius:1.5cqw;image-rendering:pixelated}
  .dlg-work-site .ft{display:grid;grid-template-columns:repeat(3,1fr);gap:2cqw;padding:0 3cqw}
  .dlg-work-site .ft div{background:#F4F6FA;border-radius:1.2cqw;padding:1.4cqw 2cqw}
  .dlg-work-site .ft b{display:block;color:#172033}
  .dlg-work-site .ft span{color:#526078}
  .dlg-work-imp{margin-top:6px}
  .dlg-work-imp.warn .impact span{background:var(--waitbg);color:var(--wait);font-weight:600}
  @media (max-width:767px){
    body .dlg-work-sub .mm b{font-size:16px;line-height:24px}
    body .dlg-work-sub .mm span{font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),22px)}
    body .dlg-work-meta{font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),22px)}
  }
  .dlg-work-meta{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
  .dlg-work-meta b{color:var(--text);font-weight:600}
  .dlg-work-tabs{border-bottom:1px solid var(--line)}
  .dlg-work-tabs .tabs{border-bottom:0;width:max-content;padding:0}
  .dlg-work-two{display:grid;grid-template-columns:minmax(0,1fr);gap:16px}
  @media (min-width:768px){ .dlg-work-two{grid-template-columns:minmax(0,1fr) 220px} }
  .dlg-work-sub{display:flex;gap:10px;align-items:center;min-height:52px;padding:8px 12px;border-top:1px solid var(--line);min-width:0;flex-wrap:wrap}
  .dlg-work-sub:first-child{border-top:0}
  .dlg-work-sub .mm{flex:1 1 180px;min-width:0}
  .dlg-work-sub .mm b{display:block;font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px);font-weight:600;overflow-wrap:anywhere}
  .dlg-work-sub .mm span{display:block;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
  .dlg-work-sub.done .mm b{color:var(--muted)}
  .dlg-work-box{border:1px solid var(--line);border-radius:8px;min-width:0}
  .dlg-work-num{flex:none;width:24px;height:24px;border-radius:50%;background:var(--surface2);display:flex;align-items:center;justify-content:center;font-size:max(var(--fs-min),12px);font-weight:700}
  .dlg-work-view{border:1px solid var(--line);border-radius:8px;background:var(--surface2);min-height:280px;display:flex;flex-direction:column;gap:8px;padding:16px;min-width:0}
  .dlg-work-view .pv-shot{aspect-ratio:16/9;border:1px solid var(--line);border-radius:6px}
  .dlg-work-file{font-family:ui-monospace,Menlo,monospace;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);overflow-wrap:anywhere}
  /* 새 업무(B2-①): 폰은 전체 화면 시트, 버튼 셋은 취소 → 할 일에 넣기 → 맡기고 시작(맨 아래) 세로 */
  @media (max-width:767px){
    .dlg-work-full .dlg{height:100vh;max-height:100vh;border-radius:0}
    .dlg-work-full .dlg .dh .grab{display:none}
    .dlg-work-full .dlg .dh{padding-top:16px}
    .dlg-work-vert .da{flex-direction:column;align-items:stretch}
    .dlg-work-vert .da .btn{flex:0 0 auto}
  }
  .dlg-work-sel{justify-content:space-between}
  .dlg-work-sel .grow{flex:1;min-width:0}
  .dlg-work-attach{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
  .dlg-work-chip{display:inline-flex;align-items:center;gap:6px;max-width:100%;min-height:40px;padding:0 0 0 10px;border:1px solid var(--line);border-radius:8px;background:var(--surface2);font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);min-width:0}
  .dlg-work-chip span{min-width:0;overflow-wrap:anywhere}
  .dlg-work-chip .x{flex:none;width:40px;height:40px;border:0;background:none;color:var(--muted);font-size:18px;border-radius:8px}
  .dlg-work-swrow{display:flex;align-items:flex-start;gap:12px;min-width:0;cursor:pointer}
  .dlg-work-kvlink{padding:0}
  .dlg-work-swrow .sm{flex:1;min-width:0}
  .dlg-work-swrow .sm b{display:block;font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px)}
  .dlg-work-swrow .sm span{display:block;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
  .dlg-work-sw{flex:none;width:44px;height:24px;border-radius:12px;background:var(--input);position:relative;border:0;margin-top:2px}
  .dlg-work-sw::after{content:'';position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff}
  .dlg-work-sw.on{background:var(--primary)}
  .dlg-work-sw.on::after{left:23px}
  .dlg-work-why{font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);color:var(--muted);text-align:right}
  .dlg-work-pts{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:8px}
  .dlg-work-pts li{display:flex;gap:10px;align-items:flex-start;font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),22px);min-width:0}
  .dlg-work-pts li .lb{flex:none;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);font-weight:700;border-radius:4px;padding:2px 8px;margin-top:2px}
  .dlg-work-pts li .lb.gone{background:var(--errbg);color:var(--err)}
  .dlg-work-pts li .lb.stay{background:var(--okbg);color:var(--ok)}
  .dlg-work-steps{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px)}
  .dlg-work-steps li{display:inline-flex;align-items:center;gap:6px;min-height:32px;padding:0 10px;border:1px solid var(--line);border-radius:16px;background:var(--surface)}
  .dlg-work-steps li.ok{color:var(--ok);background:var(--okbg);border-color:#A7E3BC}
  .dlg-work-steps li.now{color:var(--press);background:var(--sel);border-color:var(--primary);font-weight:700}
  .dlg-work-steps .ar{border:0;background:none;padding:0;min-height:0;color:var(--muted)}
  @media (max-width:767px){
    .dlg-work-steps{flex-direction:column;align-items:stretch}
    .dlg-work-steps .ar{display:none}
    .dlg-work-steps li{min-height:48px;font-size:16px;line-height:24px;border-radius:8px}
    .dlg-work-why,.dlg-work-swrow .sm span,.dlg-work-chip,.dlg-work-pts li .lb{font-size:16px;line-height:24px}
    .dlg-work-swrow .sm b,.dlg-work-pts li{font-size:16px;line-height:24px}
    .dlg-work-chip{min-height:48px}
    .dlg-work-chip .x{width:48px;height:48px}
    .dlg-work-why{text-align:left}
    .dlg-work-full .help,.dlg-work-full .saved,.dlg-work-vert .lbl-s{font-size:16px;line-height:24px}
    .dlg-work-swrow{min-height:48px;padding:4px 0;margin-top:4px;align-items:center}
    .dlg-work-win .kv{row-gap:8px}
    .dlg-work-kvlink{min-height:48px}
    .dlg-work-win .dh h2{word-break:keep-all;overflow-wrap:anywhere}
    /* 긴 창 스크롤 단서: 본문 아래에 붙는 흐림 + 글. 끝까지 내리면 사라짐(지원 브라우저) */
    .dlg-work-cue{position:sticky;bottom:-16px;margin:-16px -16px -16px;padding:28px 16px 8px;background:linear-gradient(to bottom,rgba(255,255,255,0),var(--surface) 45%);text-align:center;font-size:16px;line-height:24px;color:var(--muted);font-weight:600;pointer-events:none;animation:dlg-work-cue linear both;animation-timeline:scroll(nearest block)}
    .dlg-work-full .db{padding-bottom:16px}
  }
  @keyframes dlg-work-cue{0%,92%{opacity:1}100%{opacity:0}}
  </style>`;

  // 창: R.win + 페이지 표시(폰 아래 줄 한 줄, D17) + 제목 옆 닫기(o.x)
  // 폰에서 아래로 이어지는 긴 창 본문 끝 '더 있어요' 단서(o.cue, PC는 숨김)
  const CUE = '<div class="dlg-work-cue ph-only" aria-hidden="true">↓ 아래로 더 있어요</div>';
  const win = (o) => {
    if (o.cue) o = Object.assign({}, o, { body: `${o.body || ''}${CUE}` });
    let h = R.win(o).replace('class="dlg', 'class="dlg dlg-work-win');
    // 아래 행동 줄은 본문 스크롤과 따로 고정된 층(폰 검사에서 .actbar 층으로 셈). 감싼 상자는 display:contents라 모양은 그대로
    h = h.replace(/<div class="da">([\s\S]*)<\/div><\/div><\/div>$/, '<div class="da"><div class="actbar">$1</div></div></div></div>');
    if (o.cls) h = h.replace('class="overlay"', `class="overlay ${o.cls}"`);
    if (o.x) h = h.replace(/<h2>([\s\S]*?)<\/h2>/, `<div class="dlg-work-th"><h2>$1</h2><button class="iconbtn" aria-label="닫기">${ic('close')}</button></div>`);
    return h;
  };

  // 결과 미리보기(D26): 회색 막대 대신 실제 시안 예시(홈페이지 첫 화면)
  const site = () => `<div class="pv-shot dlg-work-site" role="img" aria-label="홈페이지 시안 미리보기: AI 직원에게 일을 맡겨 보세요"><div class="in">
      <div class="nv"><b>AI Office</b><span>기능</span><span>요금</span><span>도움말</span><em>시작하기</em></div>
      <div class="hero"><div><h4>AI 직원에게 일을 맡겨 보세요</h4><p>할 일을 적으면 직원이 하고, 끝나면 결과를 보여 드려요.</p><span class="cta">무료로 시작하기</span></div><img src="${R.asset('office-map.webp')}" alt=""></div>
      <div class="ft"><div><b>맡기기</b><span>말로 적으면 끝</span></div><div><b>확인하기</b><span>중요한 일만 물어봐요</span></div><div><b>받기</b><span>결과는 한곳에</span></div></div></div></div>`;

  // 뒤 화면: 업무 보드 몇 줄
  const board = (overlay, o = {}) => modal(R.shell({
    active: o.active || 'board', title: o.title || '업무 보드', sub: o.sub || '할 일 / 진행 중 / 검토 / 완료 · 예시 자료',
    actions: btn('＋ 새 업무', 'primary'), counts: o.counts,
    body: `${CSS}${o.top || ''}${R.rows(o.rows || [
      { f: 'baek', t: '홈페이지 검토', b: ['info', '◎ 검토 대기'], m: '백서버 · 검토 칸' },
      { f: 'pyo', t: '출시 준비 기획', b: ['wait', '⏳ 기획 확인 대기'], m: '표테스트 · 할 일 칸' },
      { f: 'chae', t: '랜딩 시안 정리', b: ['info', '▶ 진행 중'], m: '채컬러 · 하위 2/3' }
    ])}`,
    overlay
  }));

  const meta = (f, extra) => `<div class="dlg-work-meta">${face(f, 20)}<b>${NAME[f]}</b>${extra}</div>`;
  const tabs = (on, sub = 3) => `<div class="hscroll dlg-work-tabs">${R.tabs([['설명', null, on === '설명'], ['하위 업무', sub, on === '하위 업무'], ['보고', 2, on === '보고'], ['기획안', null, on === '기획안']])}</div>`;
  const facts = (rows) => `<dl class="kv" style="align-content:start">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;

  const SUBS = [
    ['done', '첫 화면 문구 목록 뽑기', '백서버 · 13:20 완료'], ['done', '쉬운 말로 바꾸기', '백서버 · 13:58 완료'], ['run', '폰 화면 확인', '표테스트 · 6분째'],
    ['fail', '영문 페이지 같이 바꾸기', '채컬러 · 번역 파일을 찾지 못함'], ['todo', 'PC 화면 확인', '표테스트 · 대기'], ['todo', '바뀐 화면 캡처 올리기', '백서버 · 대기']
  ];
  const subRow = ([st, t, m], i) => `<div class="dlg-work-sub ${st}"><span class="dlg-work-num">${i + 1}</span><div class="mm"><b>${t}</b><span>${m}</span></div>${{
    done: badge('ok', '✓ 완료'), run: badge('info', '▶ 진행 중'), fail: `${badge('err', '! 실패')}${btn('다시 시도', 'ghost', { icon: 'retry' })}`, todo: badge('neutral', '○ 할 일')
  }[st]}</div>`;

  // 대표 응답 대기(D12): 허락 요청에는 영향 한 줄을 붙이고, 외부로 보내는 일은 열어서 확인한 뒤 처리
  const WAIT = [
    ['pyo', '결제 기능에 필요한 도구 설치', '허락 요청', '1시간 12분째', '승인', ['결제 폴더에 도구 1개 추가', '돈·외부 전송 없음']],
    ['baek', '서버 안내 문서 고치기', '질문: 옛 주소도 남길까요?', '48분째', '답하기'],
    ['pyo', '출시 준비 기획', '기획 확인', '35분째', '기획 보기', ['업무 4개 시작', '예상 비용 약 ₩18,000', '외부 전송 없음']],
    ['chae', '배너 3종 색 확인', '결과 검토 · 배너 3장', '22분째', '결과 보기'],
    ['ryu', '고객 목록 내보내기', '허락 요청', '18분째', '열어서 확인', ['고객 1,240명 목록을 메일 서비스로 보냄', '외부 전송 있음'], true],
    ['baek', '서버 재시작', '허락 요청', '9분째', '승인', ['홈페이지 약 1분 멈춤', '돈·외부 전송 없음']],
    ['ryu', '주간 매출 요약', '질문: 환불도 포함할까요?', '3분째', '답하기']
  ];

  const artifactBody = (state) => {
    if (state === 'loading') {
      return `<div class="dlg-work-view" aria-hidden="true"><span class="sk t"></span><span class="sk" style="flex:1;min-height:200px"></span><span class="sk l"></span></div>
        ${R.loading('결과물을 불러오는 중… 사무실 맥북에서 받는 중이에요')}`;
    }
    if (state === 'error') {
      return `<div class="failbox" role="alert"><b>! 결과를 열지 못했어요</b><div class="small">사무실 맥북과 연결이 끊겨서 불러오지 못했어요. 업무는 완료 그대로이고, 파일도 그 기기에 남아 있어요. 맥북이 켜져 있는지 확인한 뒤 다시 시도해 주세요.</div>
          <div class="hstack" style="margin-top:8px">${btn('다시 시도', 'primary', { icon: 'retry' })}${btn('연결 상태 보기', 'ghost')}</div></div>
        <div class="dlg-work-box" style="padding:12px"><div class="lbl-s">기기 연결</div><div class="hstack"><span class="dev off">사무실 맥북 · ! 끊김 · 마지막 14:35</span><span class="dev">이 PC · 연결됨</span></div></div>
        <div class="dsec"><h3>보고 본문</h3><div class="quote">첫 화면 문구를 바꾸고 폰·PC 폭에서 확인했어요. 바뀐 화면 2장과 정리 문서를 첨부합니다.</div></div>`;
    }
    return `<div class="dlg-work-view">${site()}<span class="small muted">PC 화면 · 실제 결과의 첫 화면</span></div>`;
  };
  const viewer = (state) => win({
    cue: state === 'error', x: true, wide: true, title: '홈페이지 시안 (PC)',
    desc: '백서버 · 홈페이지 검토 · 오늘 14:32',
    body: `<div class="between"><div class="hscroll dlg-work-tabs" style="border-bottom:0">${R.tabs([['실제 화면', null, true], ['원본 파일', null, false]])}</div><span style="display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:0 10px;border:1px solid var(--input);border-radius:8px;font-size:max(var(--fs-min),13px);font-weight:600">2번째 판 · 오늘 14:32${ic('down', 14)}</span></div>${artifactBody(state)}`,
    actions: `${btn('브라우저로 열기', 'secondary', { disabled: state !== 'ok' })}${btn('파일 위치 열기', 'secondary', { disabled: state !== 'ok' })}`
  });

  const FILES = [['첫 화면 큰 제목', 'src/home/Hero.tsx'], ['첫 화면 문구 모음', 'src/home/copy.ko.json'], ['아래쪽 안내', 'src/home/Footer.tsx'], ['첫 화면 꾸밈(색·크기)', 'src/styles/home.css'], ['공유용 미리보기 그림', 'public/og-home.png']];

  /* ---------- 새 업무 (fill-spec B2-①) ---------- */
  const sel = (label, value, o = {}) => `<div class="field"><label>${label}</label><div class="inp dlg-work-sel"${o.open ? ' aria-expanded="true"' : ''}>${value}<span class="grow"></span>${ic('down', 16)}</div>${o.list || ''}${o.help ? `<div class="help">${o.help}</div>` : ''}</div>`;
  // 스위치는 글까지 포함한 줄 전체를 누르는 곳으로(폰 48px)
  const sw = (on, label, desc) => `<div class="dlg-work-swrow" role="switch" aria-checked="${on}" aria-label="${label}" tabindex="0"><div class="sm"><b>${label}</b><span>${desc}</span></div><span class="dlg-work-sw${on ? ' on' : ''}" aria-hidden="true"></span></div>`;
  // 담당 고르기 목록은 직원(얼굴) → 팀 순 (fill-spec B2-①). 칸에는 닫힌 모습만 그린다
  const LONG_DESC = ['11월 한 달 매출을 주 단위로 나눠 표로 정리해 주세요.', '1. 매장·온라인을 따로 나눠 주세요.', '2. 환불은 빼고, 환불 건수는 맨 아래에 따로 적어 주세요.', '3. 지난달과 비교해 10% 넘게 바뀐 칸은 색을 칠해 주세요.', '4. 첨부한 캡처의 표 모양을 그대로 따라 주세요.', '5. 금액은 원 단위, 천 단위 쉼표를 넣어 주세요.', '완료 기준:', '- 표 1장(엑셀)과 세 줄 요약이 있으면 끝이에요.', '- 숫자가 맞지 않는 칸이 있으면 표 아래에 적어 주세요.', '- 금요일 17시 전에 보고해 주세요.'].join('<br>');
  const chip = (icon, name, kind) => `<span class="dlg-work-chip">${ic(icon, 16)}<span>${name} · ${kind}</span><button class="x" aria-label="${name} 빼기">×</button></span>`;
  const newWork = (detail) => {
    const more = R.adv(sel('매뉴얼대로 진행하기', detail ? '주간 매출 보고 · 류데이터 혼자 · 절차 5줄' : '쓰지 않음'), '매뉴얼대로 진행하기', '자세히');
    const adv = R.adv(sw(false, '중간 확인 없이 끝까지 하게 하기', '기획 확인·결과 검토를 건너뛰어요. 설치·돈·외부 보내기는 그래도 물어봐요.'), '중간 확인 없이 끝까지', '고급');
    const open = (h) => (detail ? h.replace('<details class="adv">', '<details class="adv" open>') : h);
    return win({
      wide: true, cls: 'dlg-work-full dlg-work-vert',
      title: '새 업무', desc: R.saved('ok', '14:20'),
      body: `${R.field('무엇을 할까요?', detail ? '이번 주 매출을 표로 정리해 줘' : '', { req: true, ph: '예: 이번 주 매출을 표로 정리해 줘' })}
        ${detail ? sel('누구에게 맡길까요?', `${face('ryu', 24)}<span>류데이터 · <span class="muted">데이터 분석</span></span>`) : sel('누구에게 맡길까요?', '아직 정하지 않음 (할 일 칸에 둬요)')}
        ${sel('어느 프로젝트의 일인가요? (선택)', detail ? '경영' : '프로젝트 없음')}
        ${R.field('자세한 설명·완료 기준 (선택)', detail ? LONG_DESC : '', { area: true, ph: '어떻게 되면 끝난 건지 적어 주면 결과가 더 정확해요' })}
        <div class="field"><label>첨부 (선택)</label><div class="dlg-work-attach">${detail ? `${chip('eye', '매출표_캡처.png', '사진')}${chip('file', '11월 매출.xlsx', '파일')}` : ''}${btn('파일 붙이기', 'secondary', { icon: 'clip' })}</div><div class="help">사진은 복사해서 여기에 붙여 넣어도 돼요</div></div>
        ${open(more)}${open(adv)}${CUE}`,
      // 담당을 안 고르면 [맡기고 시작] 비활성 + 이유를 버튼 위(PC는 버튼 줄 왼쪽)에
      left: detail ? '' : '<span class="dlg-work-why">누구에게 맡길지 고르면 바로 시작할 수 있어요</span>',
      actions: `${btn('취소')}${btn('할 일에 넣기')}${btn('맡기고 시작', 'primary', { icon: 'play', disabled: !detail })}`
    });
  };

  R.page('dlg-work', {
    // D16: 폰에서도 설명·하위 업무·보고·기획안 탭이 보이게(탭 줄이 줄어들지 않게)
    card: () => board(win({
      cue: true, x: true, wide: true, title: '홈페이지 검토',
      desc: '첫 화면 문구를 쉬운 말로 바꾸고 폰·PC에서 깨지지 않는지 확인',
      body: `${meta('baek', `${badge('info', '◎ 검토 대기')}<span>· 보고 도착 14:32 · 마감 오늘 18:00</span>`)}${tabs('설명')}
        <div class="dlg-work-two"><div class="stack">
          <div class="dsec"><h3>업무 원문</h3><div class="quote">첫 화면 문구를 쉬운 말로 바꾸고 폰·PC에서 깨지지 않는지 확인해 주세요. 영문 페이지는 이번엔 빼도 돼요.</div></div>
          <div class="dsec"><h3>완료 기준</h3><ul class="tl"><li>✓ 폰·PC 화면 캡처 첨부</li><li>✓ 바뀐 문구 목록 문서</li><li>○ 대표 검토 완료</li></ul></div>
          <div class="dsec"><h3>첨부 3</h3><div class="fileline">${ic('file')}<div class="fm"><b>바뀐 문구 정리</b><span>문서 · 사무실 맥북</span></div>${btn('열기', 'ghost')}</div></div></div>
          <div class="stack" style="gap:8px">${facts([['담당', '백서버'], ['칸', '검토'], ['프로젝트', '홈페이지'], ['하위 업무', '6개 중 2개 완료'], ['AI 사용 비용', '₩1,240 · 사용량 보통'], ['관련 대화', '<button class="more-link dlg-work-kvlink">개발팀 단체방 ›</button>']])}
          ${R.adv('<dl class="kv"><dt>AI 사용 단위</dt><dd>토큰 31k</dd></dl>', 'AI 사용 단위', '자세히')}</div></div>`,
      left: btn('멈추기', 'ghost', { icon: 'pause' }),
      actions: `${btn('다시 요청')}${btn('검토 완료', 'primary', { icon: 'check' })}`
    })),

    plan: () => board(win({
      cue: true, x: true, wide: true, title: '출시 준비 기획',
      desc: '표테스트가 기획안을 올렸어요. 승인하면 하위 업무 4개를 직원에게 나눠 맡겨요.',
      body: `${meta('pyo', `${badge('wait', '⏳ 기획 확인 대기')}<span>· 35분째 기다림</span>`)}${tabs('기획안', 4)}
        <div class="dsec"><h3>목표</h3><div class="quote">12월 10일 출시 전에 결제·안내 메일·화면 점검을 끝내요.</div></div>
        <div class="dsec"><h3>나눌 일 4개</h3><div class="dlg-work-box">${[['pyo', '결제 흐름 확인 20건', '12월 5일'], ['ryu', '고객 안내 메일 초안', '12월 6일'], ['chae', '출시 배너 2종', '12월 6일'], ['baek', '서버 점검·백업', '12월 8일']].map(([f, t, d], i) => `<div class="dlg-work-sub"><span class="dlg-work-num">${i + 1}</span>${face(f, 28)}<div class="mm"><b>${t}</b><span>${NAME[f]} · 마감 ${d}</span></div></div>`).join('')}</div></div>
        <div class="dsec"><h3>승인하면 생기는 일</h3>${R.impact(['업무 보드에 카드 4장 · 바로 시작', '예상 비용 약 ₩18,000', '외부로 보내는 일 없음'])}</div>
        ${R.field('의견 (선택)', '', { ph: '다시 요청할 때 고칠 점을 적어 주세요' })}`,
      left: btn('이 일 그만두기', 'ghost'),
      actions: `${btn('다시 요청')}${btn('승인하고 배정', 'primary')}`
    }), { counts: { inbox: 5 } }),

    subtasks: () => board(win({
      cue: true, x: true, wide: true, title: '홈페이지 검토 · 하위 업무',
      desc: '24개 중 9개 완료 · 1개 실패',
      body: `<div><div class="progress"><i style="width:38%"></i></div><div class="small muted" style="margin-top:4px">하위 9/24 완료 · ▶ 진행 중 5 · ! 실패 1</div></div>
        <div class="between"><div class="hscroll"><div class="chips" style="flex-wrap:nowrap">${R.chip('전체 24', true)}${R.chip('! 실패 1')}${R.chip('▶ 진행 중 5')}${R.chip('○ 할 일 9')}${R.chip('✓ 완료 9')}</div></div></div>
        <div class="inp">${ic('search', 16)}<span class="ph">하위 업무 찾기</span></div>
        <div class="dlg-work-box">${[SUBS[3], SUBS[2], ...SUBS.slice(4), SUBS[0], SUBS[1]].map(subRow).join('')}</div>
        <button class="more-link" style="text-align:left">모두 보기 24건 (18건 더)</button>`,
      actions: btn('＋ 새 하위 업무', 'primary')
    })),

    waitlist: () => board(win({
      cue: true, x: true, title: '대표 응답을 기다리는 일', desc: '7건 · 오래 기다린 순. 허락 요청은 무슨 일이 생기는지 보고 처리해요.',
      body: `<div class="dlg-work-box">${WAIT.map(([f, t, k, w, a, imp, warn], i) => `<div class="dlg-work-sub">${face(f, 32)}<div class="mm"><b>${t}</b><span>${k} · ${w}</span>${imp ? `<div class="dlg-work-imp${warn ? ' warn' : ''}">${R.impact(imp)}</div>` : ''}</div>${btn(a, i === 0 ? 'primary' : 'secondary')}</div>`).join('')}</div>`,
      actions: btn('결재함에서 모두 보기', 'secondary')
    }), { top: R.banner('wait', '⏳ 대표 응답 대기 7건', '결제 기능에 필요한 도구 설치 1시간 12분째 · 서버 안내 문서 고치기 48분째 · +5건', btn('모두 보기')), counts: { inbox: 7 } }),

    // D26: 결과 자리에 실제 시안 예시
    artifact: () => board(win({
      cue: true, x: true, wide: true, title: '홈페이지 시안 (PC)',
      desc: '홈페이지 검토의 결과물이에요.',
      body: `${meta('baek', `${badge('ok', '✓ 완료')}<span>· 오늘 14:32 · 화면</span>`)}
        <div class="dlg-work-two"><div class="stack">${artifactBody('ok')}
          <div class="dsec"><h3>요약</h3><div class="quote">첫 화면 문구 12곳을 쉬운 말로 바꿨어요. 폰·PC 폭에서 줄바꿈과 버튼 크기를 확인했어요.</div></div></div>
          <div class="stack" style="gap:8px">${facts([['종류', '화면(웹 페이지)'], ['판', '2번째 판'], ['있는 곳', '<span class="dev">사무실 맥북</span> · home 폴더'], ['관련 업무', '<button class="more-link dlg-work-kvlink">홈페이지 검토 ›</button>'], ['관련 대화', '<button class="more-link dlg-work-kvlink">개발팀 단체방 ›</button>']])}
          ${R.adv('<dl class="kv"><dt>파일</dt><dd class="dlg-work-file">~/projects/home/out/home-1440.html</dd></dl>', '파일 경로', '자세히')}</div></div>`,
      actions: `${btn('파일 위치 열기')}${btn('결과 보기', 'primary', { icon: 'eye' })}`
    }), { active: 'results', title: '보고·결과물', sub: '최근 30일 · 예시 자료' }),

    'viewer-loading': () => board(viewer('loading'), { active: 'results', title: '보고·결과물', sub: '최근 30일 · 예시 자료' }),
    'viewer-error': () => modal(R.shell({
      active: 'results', title: '보고·결과물', sub: '최근 30일 · 예시 자료', body: `${CSS}${R.rows([{ f: 'baek', t: '홈페이지 시안 (PC)', b: ['ok', '✓ 완료'], m: '백서버 · 오늘 14:32' }, { f: 'ryu', t: '주간 매출 요약', b: ['ok', '✓ 완료'], m: '류데이터 · 오늘 11:40' }])}`,
      overlay: `${toast({ kind: 'err', title: '결과를 열지 못했어요', desc: '사무실 맥북 연결 끊김 · 닫을 때까지 보여요', actions: btn('다시 시도', 'ghost') })}${viewer('error')}`
    })),

    revert: () => modal(R.shell({
      active: 'staff-tools', title: '바뀐 파일', sub: '백서버 · home 폴더 · 예시 자료',
      body: `${CSS}${R.rows(FILES.map(([n], i) => ({ t: n, b: ['info', i === 4 ? '＋ 새 파일' : '± 고침'], m: i === 4 ? '그림' : '내용 고침' })))}`,
      overlay: win({
        cue: true, title: '작업 전으로 되돌릴까요?',
        desc: '백서버가 ‘홈페이지 검토’에서 바꾼 파일 5개를 일을 시작하기 전 상태로 돌려요.',
        body: `<div class="failbox"><b>! 되돌리면 이 변경은 사라져요</b><div class="small">고친 파일 4개는 원래 내용으로, 새로 만든 파일 1개는 지워져요. 이미 ‘이대로 두기’로 남긴 변경과 결과물에 올린 캡처는 남아요.</div></div>
          ${R.impact(['고친 파일 4개 → 원래대로', '새 파일 1개 → 지움', '돈·외부 전송 없음'])}
          <div class="dlg-work-box">${FILES.map(([n], i) => `<div class="dlg-work-sub"><div class="mm"><b>${n}</b><span>${i === 4 ? '새 파일 → 지움' : '고친 파일 → 원래대로'}</span></div></div>`).join('')}</div>
          <div class="kv"><dt>기기</dt><dd><span class="dev">사무실 맥북</span></dd><dt>폴더</dt><dd>home 폴더</dd></div>
          ${R.more(`<div class="kv"><dt>폴더 경로</dt><dd class="dlg-work-file">~/projects/home</dd>${FILES.map(([n, p]) => `<dt>${n}</dt><dd class="dlg-work-file">${p}</dd>`).join('')}</div>`, '파일 경로', '자세히')}`,
        left: btn('취소'), actions: btn('되돌리기', 'danger', { icon: 'retry' })
      })
    })),

    // B2-①: 새 업무. 버튼 [취소] [할 일에 넣기] [맡기고 시작] — 두 실행 버튼은 추천안(대표 미확인)
    new: () => board(newWork(false)),
    'new-detail': () => board(newWork(true)),

    // B2-②: 업무 지우기 확인 — 추천안(지금 앱은 확인 없이 지움)
    delete: () => board(win({
      cls: 'dlg-work-vert',
      title: '‘주간 매출 요약’을 지울까요?',
      desc: '업무 보드에서 이 카드가 없어져요.',
      body: `<ul class="dlg-work-pts">
          <li><span class="lb gone">지워져요</span><span>하위 업무 2개도 함께 지워져요</span></li>
          <li><span class="lb stay">남아요</span><span>이 업무에서 나온 결과물·대화 기록은 남아요</span></li>${'' /* 확인 필요: 지운 업무의 결과물·대화 기록이 실제로 남는지 */}
        </ul>`,
      actions: `${btn('취소')}${btn('지우기', 'danger', { icon: 'trash' })}`
    }), { rows: [
      { f: 'ryu', t: '주간 매출 요약', b: ['ok', '✓ 완료'], m: '류데이터 · 완료 칸 · 하위 2개', sel: true },
      { f: 'baek', t: '홈페이지 검토', b: ['info', '◎ 검토 대기'], m: '백서버 · 검토 칸' },
      { f: 'chae', t: '랜딩 시안 정리', b: ['info', '▶ 진행 중'], m: '채컬러 · 하위 2/3' }
    ] }),

    // B5-①: 매뉴얼 단계 확인(결재 상세 구조 재사용). 단계 줄 → 이번 단계 결과물 → 단계 기록 → 버튼
    'manual-step': () => board(win({
      cue: true, x: true, wide: true, cls: 'dlg-work-vert',
      title: '신규 기능 출시 · 2/4단계 ‘디자인’ 끝',
      desc: '채컬러가 2단계를 끝냈어요. 확인하면 다음 단계가 시작돼요.',
      body: `${meta('chae', `${badge('wait', '📘 매뉴얼 단계 확인')}<span>· 6분째 기다림</span>`)}
        <div class="dsec"><h3>단계</h3><ol class="dlg-work-steps" aria-label="매뉴얼 4단계 중 2단계">
          <li class="ok">① 기획 ✓</li><li class="ar" aria-hidden="true">→</li><li class="now">② 디자인 (지금)</li><li class="ar" aria-hidden="true">→</li><li>③ 개발</li><li class="ar" aria-hidden="true">→</li><li>④ 검수</li></ol></div>
        <div class="dsec"><h3>이번 단계 결과물</h3><div class="quote read"><div class="clamp3">결제 화면 시안 2종을 만들었어요. A안은 지금 화면과 같은 순서에 버튼만 크게 키웠고, B안은 결제 수단 고르기를 맨 위로 올렸어요. 두 안 모두 폰 390 폭과 PC 1400 폭에서 확인했어요. 버튼 글자는 16px 아래로 줄이지 않았고, 오류 문구는 입력칸 바로 아래에 두었어요. 개발 단계에서 바로 쓸 수 있게 색·간격 값을 정리한 문서도 함께 올렸어요. 고객센터 문의가 많았던 ‘카드 등록 실패’ 안내 문구도 쉬운 말로 바꿨어요.</div><button class="more-link">전체 보기</button></div>
          <div class="dlg-work-attach" style="margin-top:8px"><span class="dlg-work-chip">${ic('file', 16)}<span>결제 화면 A안.png</span><button class="x" aria-label="열기">${ic('eye', 16)}</button></span><span class="dlg-work-chip">${ic('file', 16)}<span>결제 화면 B안.png</span><button class="x" aria-label="열기">${ic('eye', 16)}</button></span><span class="dlg-work-chip">${ic('file', 16)}<span>색·간격 정리.md</span><button class="x" aria-label="열기">${ic('eye', 16)}</button></span></div></div>
        <div class="dsec"><h3>확인하면 생기는 일</h3>${R.impact(['확인하면 3단계 ‘개발’을 백서버가 시작해요', '돈·외부 전송 없음'])}</div>
        ${R.more('<ul class="tl"><li><time>12:40</time>1단계 ‘기획’ 확인함 (대표)</li><li><time>13:02</time>채컬러 시작</li><li class="now"><time>14:10</time>결과 올림</li></ul>', '단계 기록')}`,
      left: btn('멈추기', 'ghost', { icon: 'pause' }),
      actions: `${btn('다시 하게 하기')}${btn('확인하고 다음 단계로', 'primary', { icon: 'check' })}`
    // 폰: 제목이 오른쪽 닫기 버튼에 밀려 끝이 잘려 보이지 않게 '·' 뒤에서 줄을 나눔
    }).replace('<h2>신규 기능 출시 · ', '<h2>신규 기능 출시 ·<br class="ph-only"> '), { active: 'inbox', title: '결재함', sub: '직원이 허락·답변·검토를 기다리는 일 · 예시 자료', counts: { inbox: 5 }, rows: [
      { f: 'chae', t: '신규 기능 출시 · 2/4단계 ‘디자인’ 끝', b: ['wait', '📘 매뉴얼 단계 확인'], m: '확인하면 3단계 ‘개발’을 백서버가 시작해요 · 돈·외부 전송 없음', sel: true },
      { f: 'pyo', t: '결제 기능에 필요한 도구 설치', b: ['wait', '⏳ 승인 대기'], m: '표테스트 · 1시간 12분 기다림' }
    ] })
  });
})();
