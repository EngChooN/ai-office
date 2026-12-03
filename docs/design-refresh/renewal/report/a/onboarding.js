// A · 첫 실행·안내. 첫 실행 창은 폰에서 전체 화면, 태블릿·PC는 가운데 창(560).
// "건너뛰기"와 "나중에"(같은 동작)는 "나중에 하기" 하나로 정리. 끝 화면의 카드·버튼 중복도 버튼 하나로 합침.
(() => {
  const { ic, face, badge, btn, NAME } = R;

  const wb = (...a) => R.banner(...a).replace('class="banner ', 'class="banner onboarding-wrap ');
  const CSS = `<style>
  @media (max-width:767px){
    .onboarding-full .dlg{height:100vh;max-height:100vh;border-radius:0}
    .onboarding-full .dh{padding-top:24px}
    .onboarding-full .dh .grab{display:none}
    .onboarding-full .db{flex:1}
    /* 긴 창 스크롤 단서: 본문 아래에 붙는 흐림 + 글. 끝까지 내리면 사라짐(지원 브라우저) */
    .onboarding-cue{position:sticky;bottom:-16px;margin:-16px -16px -16px;padding:28px 16px 8px;background:linear-gradient(to bottom,rgba(255,255,255,0),var(--surface) 45%);text-align:center;font-size:16px;line-height:24px;color:var(--muted);font-weight:600;pointer-events:none;animation:onboarding-cue linear both;animation-timeline:scroll(nearest block)}
  }
  @keyframes onboarding-cue{0%,92%{opacity:1}100%{opacity:0}}
  .onboarding-flow{display:grid;grid-template-columns:minmax(0,1fr);gap:8px}
  @media (min-width:768px){.onboarding-flow{grid-template-columns:repeat(3,minmax(0,1fr))}}
  .onboarding-flow .card{display:flex;gap:10px;align-items:flex-start;padding:12px}
  @media (min-width:768px){.onboarding-flow .card{flex-direction:column}}
  .onboarding-flow .no{width:28px;height:28px;border-radius:14px;background:var(--sel);color:var(--press);font-weight:800;display:flex;align-items:center;justify-content:center;flex:none}
  .onboarding-flow b{display:block;font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px)}
  .onboarding-flow span.d{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
  .onboarding-hero{display:flex;align-items:center;gap:12px;padding:12px;border-radius:12px;background:var(--surface2)}
  .onboarding-opt{border:1px solid var(--input);border-radius:12px;padding:12px;display:flex;gap:10px;align-items:flex-start;min-width:0;background:var(--surface)}
  .onboarding-opt.sel{border-color:var(--primary);box-shadow:inset 0 0 0 1px var(--primary);background:var(--sel)}
  .onboarding-opt .om{flex:1;min-width:0}
  .onboarding-opt b{display:block;font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px)}
  .onboarding-opt span.d{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
  .onboarding-dot{width:20px;height:20px;border-radius:50%;border:1.5px solid var(--input);flex:none;margin-top:1px;background:var(--surface)}
  .onboarding-opt.sel .onboarding-dot{border:6px solid var(--primary)}
  .onboarding-opts{display:grid;grid-template-columns:minmax(0,1fr);gap:8px}
  .onboarding-steps{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:8px;font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),22px)}
  .onboarding-steps li{display:flex;gap:8px;min-width:0}
  .onboarding-steps li>span:first-child{flex:none;width:22px;height:22px;border-radius:11px;background:var(--surface2);font-size:max(var(--fs-min),12px);font-weight:700;display:flex;align-items:center;justify-content:center;margin-top:0}
  .onboarding-steps li.ok>span:first-child{background:var(--okbg);color:var(--ok)}
  .onboarding-steps li.now>span:first-child{background:var(--primary);color:#fff}
  .onboarding-done{display:flex;flex-direction:column;align-items:center;text-align:center;gap:6px;padding:8px 0}
  .onboarding-done .mk{width:64px;height:64px;border-radius:32px;background:var(--okbg);color:var(--ok);font-size:32px;font-weight:800;display:flex;align-items:center;justify-content:center}
  .onboarding-guide{position:fixed;z-index:30;left:16px;right:16px;bottom:calc(98px + 12px);background:var(--surface);border:2px solid var(--primary);border-radius:12px;box-shadow:var(--shadow-win);padding:12px 16px;display:flex;flex-direction:column;gap:8px}
  @media (min-width:768px){.onboarding-guide{left:auto;right:24px;bottom:24px;width:380px}}
  .onboarding-ring{box-shadow:0 0 0 3px var(--surface),0 0 0 6px var(--primary);border-radius:12px}
  .onboarding-spot{position:relative;z-index:31;box-shadow:0 0 0 4px var(--primary),0 0 0 9999px rgba(0,0,0,.45)}
  .onboarding-coach{position:relative;z-index:32;background:var(--surface);border-radius:12px;padding:16px;box-shadow:var(--shadow-win);display:flex;flex-direction:column;gap:10px;max-width:480px}
  .onboarding-coach::before{content:"";position:absolute;top:-8px;left:32px;width:16px;height:16px;background:var(--surface);transform:rotate(45deg)}
  .onboarding-pips{display:flex;gap:6px;align-items:center;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted);flex-wrap:wrap}
  .onboarding-pips i{display:inline-block;width:20px;height:4px;border-radius:2px;background:var(--line)}
  .onboarding-pips i.on{background:var(--primary)}
  .onboarding-hint{position:relative;background:var(--sel);border:1px solid #B9C6F2;border-radius:12px;padding:12px 16px;display:flex;flex-direction:column;gap:8px;color:var(--text)}
  .onboarding-hint::before{content:"";position:absolute;bottom:-8px;left:28px;width:14px;height:14px;background:var(--sel);border-right:1px solid #B9C6F2;border-bottom:1px solid #B9C6F2;transform:rotate(45deg)}
  .onboarding-x{width:40px;height:40px;border:0;background:none;border-radius:8px;color:inherit;display:inline-flex;align-items:center;justify-content:center;flex:none}
  .onboarding-seats{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,150px),1fr));gap:12px}
  .onboarding-seat{border:1px dashed var(--input);border-radius:12px;padding:12px;min-height:72px;display:flex;flex-direction:column;justify-content:center;color:var(--muted);font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);background:var(--surface)}
  .onboarding-seat b{color:var(--text);font-size:max(var(--fs-min),14px)}
  .onboarding-mapwrap{position:relative}
  .onboarding-mapwrap .map{height:240px;filter:grayscale(1) brightness(.55)}
  .onboarding-mapwrap .lab{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);background:rgba(23,32,51,.85);color:#fff;font-weight:700;border-radius:8px;padding:8px 14px;text-align:center;max-width:calc(100% - 32px)}
  .onboarding-opt.big{padding:16px}
  .onboarding-opt.big b{font-size:16px;line-height:24px}
  .onboarding-blank{min-height:200px;display:flex;align-items:center;justify-content:center;text-align:center;padding:24px 16px;border-radius:8px;background:var(--surface2);border:1px dashed var(--input);color:var(--muted);font-weight:650}
  @media (max-width:767px){.onboarding-opt b,.onboarding-flow b{font-size:16px;line-height:24px}.onboarding-opt span.d,.onboarding-flow span.d{font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),22px)}}
  .onboarding-wrap.banner{flex-wrap:wrap}
  .onboarding-wrap.banner .bm{flex:1 1 240px}
  @media (max-width:767px){.onboarding-x{width:48px;height:48px}}
  /* 접힌 '자세히' 안쪽은 접혀 있는 동안 자리를 차지하지 않음 */
  .onboarding-full details.adv:not([open])>.adv-b{display:none}
  </style>`;

  // 폰에서 아래로 이어지는 긴 창 본문 끝 '더 있어요' 단서(o.cue, PC는 숨김)
  const CUE = '<div class="onboarding-cue ph-only" aria-hidden="true">↓ 아래로 더 있어요</div>';
  const full = (o) => R.win(o.cue ? Object.assign({}, o, { body: `${o.body || ''}${CUE}` }) : o).replace('class="overlay"', 'class="overlay onboarding-full"');
  const opt = (sel, title, d, right = '', cls = '') => `<div class="onboarding-opt${sel ? ' sel' : ''}${cls ? ` ${cls}` : ''}" role="radio" aria-checked="${sel}"><span class="onboarding-dot"></span><div class="om"><b>${title}</b><span class="d">${d}</span></div>${right}</div>`;
  const stepLi = (mark, text, cls = '') => `<li class="${cls}"><span aria-hidden="true">${mark}</span><span>${text}</span></li>`;
  const LATER_NOTE = '<div class="small muted">나중에 하기를 누르면 안내를 닫아요. 도움말(?) › 처음 안내 다시 보기에서 언제든 다시 열 수 있어요.</div>';

  /* ---------- 뒤 화면 ---------- */
  const emptyToday = (overlay, o = {}) => R.shell({
    active: 'today', title: '오늘의 업무', sub: '12월 3일 목요일 · 예시 자료', counts: { today: 0, inbox: 0 },
    actions: btn('새 업무', 'primary', { icon: 'plus' }),
    body: `${o.top || ''}<div class="split"><div class="list">${R.empty({ f: 'chae', title: '아직 맡긴 일이 없어요', desc: '직원에게 첫 업무를 맡기면 여기에 처리할 일과 진행 상황이 모여요.', action: btn('새 업무', 'primary', { icon: 'plus' }) })}</div>
      <div class="detail"><section class="pane det"><h2 class="ctitle">업무를 고르면 여기에 내용이 보여요</h2><p class="muted" style="margin:0">처리 대기 → 진행 중 → 완료·보관 순서로 보여 드려요.</p></section></div></div>`,
    overlay
  }).replace('<div class="app', overlay && overlay.includes('class="overlay') ? '<div aria-hidden="true" class="app' : '<div class="app'); // 안내 창(모달) 뒤 화면은 누를 수 없음

  const PEND = [
    { f: 'pyo', t: '결제 기능에 필요한 도구 설치', k: '허락 요청', b: ['wait', '⏳ 승인 대기'], m: '표테스트 · 1시간 12분 기다림' },
    { f: 'baek', t: '홈페이지 검토', k: '결과 검토', b: ['info', '◎ 검토 대기'], m: '백서버 · 마감 오늘 18:00' },
    { f: 'ryu', t: '주간 매출 요약', k: '질문 답변', b: ['wait', '? 질문'], m: '류데이터 · 20분 기다림' }
  ];

  R.page('onboarding', {
    welcome: () => CSS + emptyToday(full({
      cue: true, steps: [1, 4, '환영'],
      title: 'AI Office에 오신 걸 환영해요',
      desc: 'AI 직원에게 일을 맡기고, 허락할 일만 확인하고, 결과를 받아 보는 사무실이에요.',
      body: `<div class="onboarding-hero">${R.faces(R.STAFF, 40)}<div class="grow small"><b>연습 회사 직원</b> 류데이터·백서버·채컬러·표테스트가 연습을 도와줘요. 대표님의 진짜 회사는 아직 비어 있고, 연습이 끝나면 첫 직원을 데려와요.</div></div>
        <div class="onboarding-flow">
          <div class="card"><span class="no">1</span><div><b>일 시키기</b><span class="d">직원에게 할 일을 적어 보내요</span></div></div>
          <div class="card"><span class="no">2</span><div><b>결재하기</b><span class="d">설치·발송처럼 중요한 일만 허락해요</span></div></div>
          <div class="card"><span class="no">3</span><div><b>결과 받기</b><span class="d">보고·결과물에 모여요</span></div></div>
        </div>
        <div class="hint">약 3분 걸려요. 계정 연결 → 연습 한 번 → 끝. 연습은 AI 사용량이 들지 않아요.</div>
        ${LATER_NOTE}`,
      left: btn('나중에 하기', 'ghost'),
      actions: btn('시작하기 · 약 3분', 'primary', { lg: true })
    })),

    account: () => CSS + emptyToday(full({
      steps: [2, 4, 'AI 계정 연결'],
      title: 'AI 계정을 연결해 주세요',
      desc: '직원은 대표님의 AI 계정으로 일해요. 이미 쓰는 계정을 고르면 돼요.',
      body: `<div class="onboarding-opts" role="radiogroup" aria-label="AI 계정">
          ${opt(true, 'Claude 계정 · 추천', '이 PC에 로그인 기록이 있어요. 처음이면 이걸로 시작하세요.', badge('neutral', '◎ 확인 전'), 'big')}</div>
        ${R.more(`<div class="onboarding-opts" role="radiogroup" aria-label="다른 AI 계정">${opt(false, 'ChatGPT 계정', '로그인 창에서 로그인해요')}${opt(false, 'Gemini 계정', '로그인 창에서 로그인해요')}</div>`, '다른 AI 계정 고르기 (ChatGPT·Gemini)')}
        <div class="mrow">${ic('help')}<div class="mm"><b>AI 계정이 없어요</b><span>만드는 법을 차례로 알려 드려요. 그동안 연습은 먼저 할 수 있어요.</span></div>${btn('만드는 법 보기', 'secondary')}</div>
        <ol class="onboarding-steps">${stepLi('1', '쓸 계정을 골라요', 'ok')}${stepLi('2', '로그인 창이 열리면 로그인해요', 'now')}${stepLi('3', '돌아와서 ‘확인하고 연습 시작’을 눌러요')}</ol>`,
      left: `${btn('‹ 이전', 'ghost')}${btn('계정은 나중에 · 연습 먼저', 'ghost')}`,
      actions: btn('확인하고 연습 시작', 'primary', { lg: true })
    })),

    'account-fail': () => CSS + emptyToday(full({
      steps: [2, 4, 'AI 계정 연결'],
      title: 'AI 계정을 연결해 주세요',
      desc: '직원은 대표님의 AI 계정으로 일해요.',
      body: `<div class="failbox" role="alert"><b>! Claude 계정을 확인하지 못했어요</b><div class="small">로그인 창에서 로그인을 마치지 않았거나, 5분이 지나 로그인 창이 닫혔어요(14:12). 로그인 창을 다시 열어 로그인을 마친 뒤 다시 시도해 주세요.</div>
          <div class="dact">${btn('로그인 창 다시 열기', 'secondary', { icon: 'link' })}</div></div>
        <div class="onboarding-opts" role="radiogroup" aria-label="AI 계정">
          ${opt(true, 'Claude 계정 · 추천', '로그인 창 열림 · 14:07', badge('err', '! 확인 실패'), 'big')}</div>
        ${R.more(`<div class="onboarding-opts" role="radiogroup" aria-label="다른 AI 계정">${opt(false, 'ChatGPT 계정', '로그인 창에서 로그인해요')}${opt(false, 'Gemini 계정', '로그인 창에서 로그인해요')}</div>`, '다른 AI 계정 고르기 (ChatGPT·Gemini)')}
        <div class="mrow">${ic('help')}<div class="mm"><b>AI 계정이 없어요</b><span>만드는 법을 알려 드려요. 계정 없이도 연습은 할 수 있어요.</span></div>${btn('만드는 법 보기', 'secondary')}</div>`,
      left: `${btn('‹ 이전', 'ghost')}${btn('계정은 나중에 · 연습 먼저', 'ghost')}`,
      actions: btn('다시 시도', 'primary', { lg: true, icon: 'retry' })
    })),

    'practice-pick': () => CSS + emptyToday(full({
      steps: [3, 4, '연습'],
      title: '처음부터 끝까지 한 번 해 보기',
      desc: '연습 회사에서 해 봐요. AI 사용량이 들지 않고, 끝나면 정리돼요.',
      body: `<div class="onboarding-opts" role="radiogroup" aria-label="연습 고르기">
          ${opt(true, '업무 맡기기 · 추천', '류데이터에게 일 맡기기 → 결재 → 결과 받기 · 약 2분')}
          ${opt(false, '회의 열기', '직원 3명과 회의하고 결정 남기기 · 약 3분')}</div>
        <div class="hint">✓ Claude 계정 연결됨 · 연습이 끝나면 진짜 일을 맡길 수 있어요.</div>
        ${LATER_NOTE}`,
      left: btn('나중에 하기', 'ghost'),
      actions: btn('연습 시작', 'primary', { lg: true, icon: 'play' })
    })),

    'practice-run': () => CSS + R.shell({
      active: 'today', title: '오늘의 업무', sub: '연습 회사 · 예시 자료', counts: { today: 0, inbox: 0 },
      actions: `${badge('info', '▶ 연습 중 · 1/3')}`,
      phoneActions: `${badge('info', '▶ 연습 1/3')}<span style="width:8px"></span>`,
      body: `${wb('info', '연습 중이에요 · 진짜 업무가 아니에요', 'AI 사용량이 들지 않아요. 끝나면 연습으로 만든 업무는 정리돼요.')}
        <div class="split"><div class="list">
          <section class="card onboarding-ring stack" style="gap:12px"><div class="between"><h3 class="ctitle" style="font-size:max(var(--fs-min),15px);line-height:max(var(--lh-min),22px)">새 업무</h3>${badge('info', '◎ 여기를 채워요')}</div>
            <div class="field"><label>맡을 직원</label><div class="inp">${face('ryu', 24)}<span>류데이터</span><span class="grow"></span>${ic('down', 16)}</div></div>
            ${R.field('할 일', '지난주 매출을 세 줄로 요약해 줘', {})}
            <div>${btn('보내기', 'primary', { icon: 'send' })}</div></section>
        </div>
        <div class="detail pc-only"><section class="pane det"><h2 class="ctitle">보내면 여기서 진행 상황이 보여요</h2><p class="muted" style="margin:0">류데이터가 일을 시작하면 ▶ 진행 중으로 바뀌어요.</p></section></div></div>`,
      overlay: `<div class="onboarding-guide" role="dialog" aria-label="연습 안내">
          <div class="onboarding-pips"><i class="on"></i><i></i><i></i><span>1/3 · 일 시키기</span></div>
          <b>파란 테두리 칸에 할 일을 적고 ‘보내기’를 눌러 보세요</b>
          <div class="small muted">예시 글이 미리 적혀 있어요. 그대로 보내도 돼요.</div>
          <div class="hstack" style="justify-content:flex-end">${btn('연습 끝내기', 'ghost')}${btn('이 단계 건너뛰기', 'secondary')}</div>
        </div>`
    }),

    'practice-done': () => CSS + emptyToday(full({
      cue: true, steps: [4, 4, '끝'],
      title: '해냈어요!',
      body: `<div class="onboarding-done"><span class="mk" aria-hidden="true">✓</span><b style="font-size:16px;line-height:24px">처음부터 끝까지 한 번 해 봤어요</b><span class="small muted">일 시키기 → 결재하기 → 결과 받기</span></div>
        <div class="card" style="background:var(--sel);border-color:#B9C6F2"><b style="display:block;font-size:16px;line-height:24px;color:var(--press)">다음: 첫 직원 데려오고 일 맡기기</b><div class="small" style="margin-top:4px">이제 진짜 회사 차례예요. 직원 한 명을 고르면 바로 방금처럼 첫 일을 적는 칸이 열려요. 직원 고르기 → 첫 일 적기, 두 단계로 이어져요.</div></div>
        <div class="stats"><div class="stat"><span>연습 보상</span><b>${ic('coin', 16)} 코인 +300</b></div><div class="stat"><span>걸린 시간</span><b>2분 10초</b></div></div>
        <div><div class="lbl-s">원하면 더 해 보기 (선택)</div>
          <div class="mrow">${ic('meeting')}<div class="mm"><b>회의 열기 연습</b><span>약 3분 · AI 사용량 없음</span></div>${btn('시작', 'secondary')}</div>
          <div class="mrow">${ic('eye')}<div class="mm"><b>화면 둘러보기</b><span>6곳 · 결과물·지식 포함</span></div>${btn('시작', 'secondary')}</div></div>
        <div class="small muted">연습으로 만든 업무와 대화는 이 창을 닫으면 정리돼요.</div>`,
      left: btn('나중에 하기', 'ghost'),
      actions: btn('첫 직원 데려오고 일 맡기기', 'primary', { lg: true, icon: 'plus' })
    })),

    tour: () => CSS + R.shell({
      active: 'today', title: '오늘의 업무', sub: '12월 3일 목요일 · 예시 자료',
      actions: btn('새 업무', 'primary', { icon: 'plus' }),
      body: `<div class="split"><div class="list">
          <section class="pane onboarding-spot">${R.tabs([['오늘 할 일', 5, true], ['완료·보관', 12]])}<div class="sh"><h2>처리 대기 <span class="n">3</span></h2><span class="note">내가 할 일</span></div>${R.rows(PEND)}</section>
          <div class="onboarding-coach" role="dialog" aria-label="화면 둘러보기">
            <div class="onboarding-pips"><i class="on"></i><i class="on"></i><i></i><i></i><i></i><i></i><span>2/6장 · 처리 대기</span></div>
            <b style="font-size:16px;line-height:24px">대표님이 할 일은 여기에 모여요</b>
            <div class="small">실패한 일 → 승인·질문(오래된 순) → 마감 가까운 일 순서예요. 줄을 누르면 오른쪽에서 바로 처리해요.</div>
            <div class="between">${btn('그만 보기', 'ghost')}<span class="hstack">${btn('‹ 이전')}${btn('다음 ›', 'primary')}</span></div>
            <div class="small muted">다음 장: 결재함 · 보고·결과물 · 매뉴얼·지식 · 사무실 보기</div>
          </div>
        </div>
        <div class="detail"><section class="pane det"><h2 class="ctitle">홈페이지 검토</h2><div class="quote">첫 화면 문구를 쉬운 말로 바꾸고 폰·PC에서 깨지지 않는지 확인해 주세요.</div></section></div></div>`
    }),

    hint: () => CSS + R.shell({
      active: 'inbox', title: '결재함', sub: '승인 대기 2 · 질문 1 · 예시 자료',
      body: `<div class="onboarding-hint" role="note"><div class="between"><b>${ic('sparkle', 16)} 처음 한 번만 보여요</b></div>
          <div>결재함은 직원이 대표님께 허락을 구하는 곳이에요. <b>승인</b>하면 일이 이어지고, <b>반려</b>하면 이유와 함께 돌려보내요. 자주 허락하는 일은 ‘앞으로 자동 승인’으로 바꿀 수 있어요.</div>
          <div class="hstack" style="justify-content:flex-end">${btn('힌트 모두 끄기', 'ghost')}${btn('닫기', 'primary')}</div></div>
        ${R.sec('기다리는 결재', 3, '오래된 순', R.rows(PEND.map((p, i) => ({ ...p, sel: i === 0 }))))}`
    }),

    'empty-office': () => CSS + R.shell({
      active: 'office', title: '사무실 보기', sub: '직원 0명 · 예시 자료', counts: { today: 0, inbox: 0 },
      body: `${wb('info', '아직 직원이 없어요', '직원을 데려오면 빈자리에 앉아 일을 시작해요. 처음이면 직원 마켓에서 고르는 게 빨라요.', `${btn('새 직원', 'primary', { icon: 'plus' })}${btn('직원 마켓에서 고르기')}${btn('처음 안내 다시 보기', 'ghost')}`)}
        <div class="card"><div class="onboarding-blank">빈 사무실 · 직원이 오면 자리에 앉아요</div><div class="small muted" style="margin-top:8px">책상 4자리 · 모두 비어 있음</div></div>
        <div class="onboarding-seats">${['데이터 분석', '서버·기능 개발', '디자인', '검수 담당'].map((r, i) => `<div class="onboarding-seat"><b>빈자리 ${i + 1}</b>추천: ${r}</div>`).join('')}</div>`
    }),

    'account-banner': () => CSS + emptyToday('', {
      top: `<div class="banner info onboarding-wrap" role="status"><div class="bm"><b>AI 계정을 연결하면 직원이 진짜 일을 시작해요</b><span>지금은 연습만 할 수 있어요. 연결은 1분이면 끝나요.</span></div><div class="ba">${btn('연결하러 가기', 'primary')}</div><button class="onboarding-x" aria-label="닫기 · 다시 보지 않기">${ic('close')}</button></div>`
    }),

    'alert-line': () => CSS + R.shell({
      active: 'staff', title: '직원·조직', sub: '직원 4명 · 예시 자료',
      actions: btn('새 직원', 'primary', { icon: 'plus' }),
      body: `<div class="stack" style="gap:8px">
          ${wb('err', '! 백서버가 문제로 멈췄어요', '메일 서비스 로그인이 만료돼 고객 안내 메일 보내기가 멈췄어요 · 25분 전', `${btn('다시 시도', 'secondary', { icon: 'retry' })}${btn('자세히 보기', 'ghost')}`)}
          ${wb('wait', '⏳ AI 요금제를 82% 썼어요', '15:00에 다시 채워져요. 다 쓰면 직원이 잠깐 쉬어요.', `${btn('비용 보기', 'secondary')}${btn('오늘은 그만 보기', 'ghost')}`)}
        </div>
        <section class="pane">${R.rows([
          { f: 'baek', t: '백서버', k: R.ROLE.baek, b: ['err', '! 멈춤'], m: '고객 안내 메일 발송 · 25분 전' },
          { f: 'chae', t: '채컬러', k: '디자이너', b: ['info', '▶ 일하는 중'], m: '랜딩 시안 정리 · 12분째' },
          { f: 'ryu', t: '류데이터', k: '데이터 분석', b: ['wait', '⏳ 확인 필요'], m: '질문 1건 · 20분 기다림' },
          { f: 'pyo', t: '표테스트', k: R.ROLE.pyo, b: ['neutral', '쉬는 중'], m: '마지막 일 13:10' }
        ])}</section>`
    })
  });
})();
