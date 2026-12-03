// A · 창: 업무 카드 상세·기획 확인·하위 업무·대표 응답 대기 목록·결과물 상세/보기·되돌리기.
// 긴 내용(카드 상세·기획·결과물)은 800 넓은 창, 확인 창은 560. 폰은 아래 시트, 행동은 아래 고정.
(() => {
  const { ic, face, badge, btn, toast, NAME } = R;

  const CSS = `<style>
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
    body .dlg-work-sub .mm span{font-size:14px;line-height:22px}
    body .dlg-work-meta{font-size:14px;line-height:22px}
  }
  .dlg-work-meta{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:12px;line-height:18px;color:var(--muted)}
  .dlg-work-meta b{color:var(--text);font-weight:600}
  .dlg-work-tabs{border-bottom:1px solid var(--line)}
  .dlg-work-tabs .tabs{border-bottom:0;width:max-content;padding:0}
  .dlg-work-two{display:grid;grid-template-columns:minmax(0,1fr);gap:16px}
  @media (min-width:768px){ .dlg-work-two{grid-template-columns:minmax(0,1fr) 220px} }
  .dlg-work-sub{display:flex;gap:10px;align-items:center;min-height:52px;padding:8px 12px;border-top:1px solid var(--line);min-width:0;flex-wrap:wrap}
  .dlg-work-sub:first-child{border-top:0}
  .dlg-work-sub .mm{flex:1 1 180px;min-width:0}
  .dlg-work-sub .mm b{display:block;font-size:14px;line-height:20px;font-weight:600;overflow-wrap:anywhere}
  .dlg-work-sub .mm span{display:block;font-size:12px;line-height:18px;color:var(--muted)}
  .dlg-work-sub.done .mm b{color:var(--muted)}
  .dlg-work-box{border:1px solid var(--line);border-radius:8px;min-width:0}
  .dlg-work-num{flex:none;width:24px;height:24px;border-radius:50%;background:var(--surface2);display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700}
  .dlg-work-view{border:1px solid var(--line);border-radius:8px;background:var(--surface2);min-height:280px;display:flex;flex-direction:column;gap:8px;padding:16px;min-width:0}
  .dlg-work-view .pv-shot{aspect-ratio:16/9;border:1px solid var(--line);border-radius:6px}
  .dlg-work-file{font-family:ui-monospace,Menlo,monospace;font-size:12px;line-height:18px;overflow-wrap:anywhere}
  </style>`;

  // 창: R.win + 페이지 표시(폰 아래 줄 한 줄, D17) + 제목 옆 닫기(o.x)
  const win = (o) => {
    let h = R.win(o).replace('class="dlg', 'class="dlg dlg-work-win');
    if (o.x) h = h.replace(/<h2>([\s\S]*?)<\/h2>/, `<div class="dlg-work-th"><h2>$1</h2><button class="iconbtn" aria-label="닫기">${ic('close')}</button></div>`);
    return h;
  };

  // 결과 미리보기(D26): 회색 막대 대신 실제 시안 예시(홈페이지 첫 화면)
  const site = () => `<div class="pv-shot dlg-work-site" role="img" aria-label="홈페이지 시안 미리보기: AI 직원에게 일을 맡겨 보세요"><div class="in">
      <div class="nv"><b>AI Office</b><span>기능</span><span>요금</span><span>도움말</span><em>시작하기</em></div>
      <div class="hero"><div><h4>AI 직원에게 일을 맡겨 보세요</h4><p>할 일을 적으면 직원이 하고, 끝나면 결과를 보여 드려요.</p><span class="cta">무료로 시작하기</span></div><img src="${R.asset('office-map.webp')}" alt=""></div>
      <div class="ft"><div><b>맡기기</b><span>말로 적으면 끝</span></div><div><b>확인하기</b><span>중요한 일만 물어봐요</span></div><div><b>받기</b><span>결과는 한곳에</span></div></div></div></div>`;

  // 뒤 화면: 업무 보드 몇 줄
  const board = (overlay, o = {}) => R.shell({
    active: o.active || 'board', title: o.title || '업무 보드', sub: o.sub || '할 일 / 진행 중 / 검토 / 완료 · 예시 자료',
    actions: btn('＋ 새 업무', 'primary'), counts: o.counts,
    body: `${CSS}${o.top || ''}${R.rows(o.rows || [
      { f: 'baek', t: '홈페이지 검토', b: ['info', '◎ 검토 대기'], m: '백서버 · 검토 칸' },
      { f: 'pyo', t: '출시 준비 기획', b: ['wait', '⏳ 기획 확인 대기'], m: '표테스트 · 할 일 칸' },
      { f: 'chae', t: '랜딩 시안 정리', b: ['info', '▶ 진행 중'], m: '채컬러 · 하위 2/3' }
    ])}`,
    overlay
  });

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
    x: true, wide: true, title: '홈페이지 시안 (PC)',
    desc: '백서버 · 홈페이지 검토 · 오늘 14:32',
    body: `<div class="between"><div class="hscroll dlg-work-tabs" style="border-bottom:0">${R.tabs([['실제 화면', null, true], ['원본 파일', null, false]])}</div><span style="display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:0 10px;border:1px solid var(--input);border-radius:8px;font-size:13px;font-weight:600">2번째 판 · 오늘 14:32${ic('down', 14)}</span></div>${artifactBody(state)}`,
    actions: `${btn('브라우저로 열기', 'secondary', { disabled: state !== 'ok' })}${btn('파일 위치 열기', 'secondary', { disabled: state !== 'ok' })}`
  });

  const FILES = [['첫 화면 큰 제목', 'src/home/Hero.tsx'], ['첫 화면 문구 모음', 'src/home/copy.ko.json'], ['아래쪽 안내', 'src/home/Footer.tsx'], ['첫 화면 꾸밈(색·크기)', 'src/styles/home.css'], ['공유용 미리보기 그림', 'public/og-home.png']];

  R.page('dlg-work', {
    // D16: 폰에서도 설명·하위 업무·보고·기획안 탭이 보이게(탭 줄이 줄어들지 않게)
    card: () => board(win({
      x: true, wide: true, title: '홈페이지 검토',
      desc: '첫 화면 문구를 쉬운 말로 바꾸고 폰·PC에서 깨지지 않는지 확인',
      body: `${meta('baek', `${badge('info', '◎ 검토 대기')}<span>· 보고 도착 14:32 · 마감 오늘 18:00</span>`)}${tabs('설명')}
        <div class="dlg-work-two"><div class="stack">
          <div class="dsec"><h3>업무 원문</h3><div class="quote">첫 화면 문구를 쉬운 말로 바꾸고 폰·PC에서 깨지지 않는지 확인해 주세요. 영문 페이지는 이번엔 빼도 돼요.</div></div>
          <div class="dsec"><h3>완료 기준</h3><ul class="tl"><li>✓ 폰·PC 화면 캡처 첨부</li><li>✓ 바뀐 문구 목록 문서</li><li>○ 대표 검토 완료</li></ul></div>
          <div class="dsec"><h3>첨부 3</h3><div class="fileline">${ic('file')}<div class="fm"><b>바뀐 문구 정리</b><span>문서 · 사무실 맥북</span></div>${btn('열기', 'ghost')}</div></div></div>
          <div class="stack" style="gap:8px">${facts([['담당', '백서버'], ['칸', '검토'], ['프로젝트', '홈페이지'], ['하위 업무', '6개 중 2개 완료'], ['AI 사용 비용', '₩1,240 · 사용량 보통'], ['관련 대화', '<button class="more-link" style="padding:0">개발팀 단체방 ›</button>']])}
          ${R.adv('<dl class="kv"><dt>AI 사용 단위</dt><dd>토큰 31k</dd></dl>', 'AI 사용 단위', '자세히')}</div></div>`,
      left: btn('멈추기', 'ghost', { icon: 'pause' }),
      actions: `${btn('다시 요청')}${btn('검토 완료', 'primary', { icon: 'check' })}`
    })),

    plan: () => board(win({
      x: true, wide: true, title: '출시 준비 기획',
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
      x: true, wide: true, title: '홈페이지 검토 · 하위 업무',
      desc: '24개 중 9개 완료 · 1개 실패',
      body: `<div><div class="progress"><i style="width:38%"></i></div><div class="small muted" style="margin-top:4px">하위 9/24 완료 · ▶ 진행 중 5 · ! 실패 1</div></div>
        <div class="between"><div class="hscroll"><div class="chips" style="flex-wrap:nowrap">${R.chip('전체 24', true)}${R.chip('! 실패 1')}${R.chip('▶ 진행 중 5')}${R.chip('○ 할 일 9')}${R.chip('✓ 완료 9')}</div></div></div>
        <div class="inp">${ic('search', 16)}<span class="ph">하위 업무 찾기</span></div>
        <div class="dlg-work-box">${[SUBS[3], SUBS[2], ...SUBS.slice(4), SUBS[0], SUBS[1]].map(subRow).join('')}</div>
        <button class="more-link" style="text-align:left">모두 보기 24건 (18건 더)</button>`,
      actions: btn('＋ 새 하위 업무', 'primary')
    })),

    waitlist: () => board(win({
      x: true, title: '대표 응답을 기다리는 일', desc: '7건 · 오래 기다린 순. 허락 요청은 무슨 일이 생기는지 보고 처리해요.',
      body: `<div class="dlg-work-box">${WAIT.map(([f, t, k, w, a, imp, warn], i) => `<div class="dlg-work-sub">${face(f, 32)}<div class="mm"><b>${t}</b><span>${k} · ${w}</span>${imp ? `<div class="dlg-work-imp${warn ? ' warn' : ''}">${R.impact(imp)}</div>` : ''}</div>${btn(a, i === 0 ? 'primary' : 'secondary')}</div>`).join('')}</div>`,
      actions: btn('결재함에서 모두 보기', 'secondary')
    }), { top: R.banner('wait', '⏳ 대표 응답 대기 7건', '결제 기능에 필요한 도구 설치 1시간 12분째 · 서버 안내 문서 고치기 48분째 · +5건', btn('모두 보기')), counts: { inbox: 7 } }),

    // D26: 결과 자리에 실제 시안 예시
    artifact: () => board(win({
      x: true, wide: true, title: '홈페이지 시안 (PC)',
      desc: '홈페이지 검토의 결과물이에요.',
      body: `${meta('baek', `${badge('ok', '✓ 완료')}<span>· 오늘 14:32 · 화면</span>`)}
        <div class="dlg-work-two"><div class="stack">${artifactBody('ok')}
          <div class="dsec"><h3>요약</h3><div class="quote">첫 화면 문구 12곳을 쉬운 말로 바꿨어요. 폰·PC 폭에서 줄바꿈과 버튼 크기를 확인했어요.</div></div></div>
          <div class="stack" style="gap:8px">${facts([['종류', '화면(웹 페이지)'], ['판', '2번째 판'], ['있는 곳', '<span class="dev">사무실 맥북</span> · home 폴더'], ['관련 업무', '<button class="more-link" style="padding:0">홈페이지 검토 ›</button>'], ['관련 대화', '<button class="more-link" style="padding:0">개발팀 단체방 ›</button>']])}
          ${R.adv('<dl class="kv"><dt>파일</dt><dd class="dlg-work-file">~/projects/home/out/home-1440.html</dd></dl>', '파일 경로', '자세히')}</div></div>`,
      actions: `${btn('파일 위치 열기')}${btn('결과 보기', 'primary', { icon: 'eye' })}`
    }), { active: 'results', title: '보고·결과물', sub: '최근 30일 · 예시 자료' }),

    'viewer-loading': () => board(viewer('loading'), { active: 'results', title: '보고·결과물', sub: '최근 30일 · 예시 자료' }),
    'viewer-error': () => R.shell({
      active: 'results', title: '보고·결과물', sub: '최근 30일 · 예시 자료', body: `${CSS}${R.rows([{ f: 'baek', t: '홈페이지 시안 (PC)', b: ['ok', '✓ 완료'], m: '백서버 · 오늘 14:32' }, { f: 'ryu', t: '주간 매출 요약', b: ['ok', '✓ 완료'], m: '류데이터 · 오늘 11:40' }])}`,
      overlay: `${viewer('error')}${toast({ kind: 'err', title: '결과를 열지 못했어요', desc: '사무실 맥북 연결 끊김 · 닫을 때까지 보여요', actions: btn('다시 시도', 'ghost') })}`
    }),

    revert: () => R.shell({
      active: 'staff-tools', title: '바뀐 파일', sub: '백서버 · home 폴더 · 예시 자료',
      body: `${CSS}${R.rows(FILES.map(([n], i) => ({ t: n, b: ['info', i === 4 ? '＋ 새 파일' : '± 고침'], m: i === 4 ? '그림' : '내용 고침' })))}`,
      overlay: win({
        title: '작업 전으로 되돌릴까요?',
        desc: '백서버가 ‘홈페이지 검토’에서 바꾼 파일 5개를 일을 시작하기 전 상태로 돌려요.',
        body: `<div class="failbox"><b>! 되돌리면 이 변경은 사라져요</b><div class="small">고친 파일 4개는 원래 내용으로, 새로 만든 파일 1개는 지워져요. 이미 ‘이대로 두기’로 남긴 변경과 결과물에 올린 캡처는 남아요.</div></div>
          ${R.impact(['고친 파일 4개 → 원래대로', '새 파일 1개 → 지움', '돈·외부 전송 없음'])}
          <div class="dlg-work-box">${FILES.map(([n], i) => `<div class="dlg-work-sub"><div class="mm"><b>${n}</b><span>${i === 4 ? '새 파일 → 지움' : '고친 파일 → 원래대로'}</span></div></div>`).join('')}</div>
          <div class="kv"><dt>기기</dt><dd><span class="dev">사무실 맥북</span></dd><dt>폴더</dt><dd>home 폴더</dd></div>
          ${R.more(`<div class="kv"><dt>폴더 경로</dt><dd class="dlg-work-file">~/projects/home</dd>${FILES.map(([n, p]) => `<dt>${n}</dt><dd class="dlg-work-file">${p}</dd>`).join('')}</div>`, '파일 경로', '자세히')}`,
        left: btn('취소'), actions: btn('되돌리기', 'danger', { icon: 'retry' })
      })
    })
  });
})();
