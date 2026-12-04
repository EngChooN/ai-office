// A · 창: 회의 결과 고르기·팀 만들기·팀에 일 시키기·단체방 만들기·빠른 대화 시작/관리.
// 기본 560, 긴 회의록은 800. 폰은 아래 시트. "건너뛰기"처럼 동작과 어긋난 이름은 동작대로 바꿈(→ 회의록만 남기기).
(() => {
  const { ic, face, badge, btn, toast, NAME, ROLE } = R;
  // 창이 열리면 뒤 화면은 누를 수 없음(inert) — 폰 검사에서 뒤 화면 줄과 창 버튼을 같은 흐름으로 세지 않게
  const modal = (h) => h.replace('<div class="app', '<div inert aria-hidden="true" class="app');

  const CSS = `<style>
  .dlg-team-win .da>.actbar{display:contents}
  .dlg-team-win details:not([open])>.adv-b{display:none}
  .dlg-team-win .db>*{flex-shrink:0}
  .dlg-team-th{display:flex;align-items:flex-start;gap:4px}
  .dlg-team-th h2{flex:1;min-width:0}
  .dlg-team-th .iconbtn{margin:-10px -12px 0 0}
  @media (max-width:767px){ .dlg-team-win .da .sp{display:none} .dlg-team-win .da{padding-top:8px} }
  .dlg-team-win .db>.dlg-team-scroll{flex:1 1 auto;min-height:120px;overflow:auto;border:0;border-radius:var(--r-in);background:var(--surface2)}
  .dlg-team-scroll .dlg-team-box{border:0;border-radius:0;background:none}
  .dlg-team-scroll .more-link{padding-left:12px}
  .dlg-team-pick{display:flex;align-items:center;gap:6px;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);color:var(--text);min-width:0;flex:1 1 100%}
  @media (max-width:767px){ .dlg-team-pick{order:-1} }
  @media (min-width:768px){ .dlg-team-pick{flex:0 1 auto} }
  .dlg-team-fix{border-left:3px solid var(--err);background:var(--errbg);border-radius:0 var(--r-in) var(--r-in) 0;padding:10px 12px;margin:-2px 0 0 12px;display:flex;flex-direction:column;gap:8px;min-width:0}
  .dlg-team-fix b{color:var(--err);font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px)}
  .dlg-team-opt{display:flex;gap:10px;align-items:flex-start;padding:12px;border:0;border-radius:var(--r-in);background:var(--surface2);min-width:0}
  .dlg-team-opt.on{box-shadow:inset 0 0 0 2px var(--primary);background:var(--surface)}
  .dlg-team-opt.err{box-shadow:inset 0 0 0 2px var(--err);background:#FFF5F4}
  .dlg-team-opt .mk{flex:none;width:20px;height:20px;border-radius:50%;border:2px solid var(--input);display:flex;align-items:center;justify-content:center;font-size:max(var(--fs-min),12px);font-weight:800;margin-top:1px}
  .dlg-team-opt.on .mk{border-color:var(--primary);background:var(--primary);color:#fff}
  .dlg-team-opt .om{flex:1;min-width:0}
  .dlg-team-opt .om b{display:block;font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px);overflow-wrap:anywhere}
  .dlg-team-opt .om>span{display:block;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
  .dlg-team-g2{display:grid;grid-template-columns:minmax(0,1fr);gap:8px}
  @media (min-width:768px){ .dlg-team-g2{grid-template-columns:repeat(2,minmax(0,1fr))} }
  .dlg-team-box{border:0;border-radius:var(--r-in);background:var(--surface2);min-width:0}
  .dlg-team-li{display:flex;gap:10px;align-items:center;min-height:52px;padding:8px 12px;border-top:1px solid var(--line);min-width:0;flex-wrap:wrap}
  .dlg-team-li:first-child{border-top:0}
  .dlg-team-li .mm{flex:1 1 160px;min-width:0}
  .dlg-team-li .mm b{display:block;font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px);font-weight:600;overflow-wrap:anywhere}
  .dlg-team-li .mm span{display:block;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted);overflow-wrap:anywhere}
  .dlg-team-ckarea{display:flex;gap:10px;align-items:center;flex:1 1 200px;min-width:0;min-height:48px;cursor:pointer}
  .dlg-team-li[role=checkbox],.dlg-team-opt[role=checkbox]{cursor:pointer}
  .dlg-team-cb{flex:none;width:22px;height:22px;border-radius:6px;border:2px solid var(--input);display:flex;align-items:center;justify-content:center;font-size:max(var(--fs-min),13px);font-weight:800;color:#fff}
  .dlg-team-cb.on{background:var(--primary);border-color:var(--primary)}
  .dlg-team-minutes{background:var(--surface2);border-radius:var(--r-in);padding:12px;font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),22px)}
  .dlg-team-minutes.open{max-height:280px;overflow:auto;background:var(--surface2);border:0}
  .dlg-team-minutes p{margin:0 0 8px}
  .dlg-team-minutes h4{margin:12px 0 4px;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);color:var(--muted)}
  .dlg-team-minutes h4:first-child{margin-top:0}
  .dlg-team-sum{display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px)}
  .dlg-team-seg{display:inline-flex;border:0;border-radius:999px;padding:3px;background:var(--fill);overflow:hidden;flex-wrap:wrap}
  .dlg-team-seg span{min-height:38px;padding:0 12px;display:flex;align-items:center;font-size:max(var(--fs-min),13px);font-weight:600;border-radius:999px}
  .dlg-team-seg span.on{background:var(--surface);color:var(--text);font-weight:600;box-shadow:0 3px 8px rgba(0,0,0,.12),0 0 0 .5px rgba(0,0,0,.04)}
  .dlg-team-color{display:flex;gap:8px;flex-wrap:wrap}
  .dlg-team-color i{width:32px;height:32px;border-radius:999px;display:flex;align-items:center;justify-content:center;color:#fff;font-style:normal;font-weight:800;font-size:max(var(--fs-min),14px)}
  .dlg-team-run{border:0;border-radius:var(--r-in);background:var(--surface2);padding:10px 12px;min-width:0}
  .dlg-team-run b{display:block;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);overflow-wrap:anywhere}
  @media (max-width:767px){
    .dlg-team-opt .om b,.dlg-team-li .mm b,.dlg-team-fix b{font-size:16px;line-height:24px}
    .dlg-team-opt .om>span,.dlg-team-li .mm span,.dlg-team-pick{font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),22px)}
    .dlg-team-minutes{font-size:16px;line-height:24px}
    .dlg-team-seg span{min-height:48px;font-size:max(var(--fs-min),14px)}
    .dlg-team-color i{width:48px;height:48px}
    .dlg-team-scroll .more-link{margin-top:8px}
    .dlg-team-win .adv .help,.dlg-team-win .adv .why{font-size:16px;line-height:24px}
    /* 긴 창 스크롤 단서: 본문 아래에 붙는 흐림 + 글. 끝까지 내리면 사라짐(지원 브라우저) */
    .dlg-team-cue{position:sticky;bottom:-16px;margin:-16px -16px -16px;padding:28px 16px 8px;background:linear-gradient(to bottom,rgba(255,255,255,0),var(--surface) 45%);text-align:center;font-size:16px;line-height:24px;color:var(--muted);font-weight:600;pointer-events:none;animation:dlg-team-cue linear both;animation-timeline:scroll(nearest block)}
    .dlg-team-scroll>.dlg-team-cue{bottom:0;margin:0;padding:20px 12px 4px}
  }
  @keyframes dlg-team-cue{0%,92%{opacity:1}100%{opacity:0}}
  </style>`;

  // 창: R.win + 페이지 표시(폰 아래 줄 한 줄, D17) + 제목 옆 닫기(o.x)
  // 폰에서 아래로 이어지는 긴 창 본문 끝 '더 있어요' 단서(o.cue, PC는 숨김)
  const CUE = '<div class="dlg-team-cue ph-only" aria-hidden="true">↓ 아래로 더 있어요</div>';
  const win = (o) => {
    if (o.cue) o = Object.assign({}, o, { body: `${o.body || ''}${CUE}` });
    let h = R.win(o).replace('class="dlg', 'class="dlg dlg-team-win');
    // 아래 행동 줄은 본문 스크롤과 따로 고정된 층(폰 검사에서 .actbar 층으로 셈). 감싼 상자는 display:contents라 모양은 그대로
    h = h.replace(/<div class="da">([\s\S]*)<\/div><\/div><\/div>$/, '<div class="da"><div class="actbar">$1</div></div></div></div>');
    if (o.x) h = h.replace(/<h2>([\s\S]*?)<\/h2>/, `<div class="dlg-team-th"><h2>$1</h2><button class="iconbtn" aria-label="닫기">${ic('close')}</button></div>`);
    return h;
  };

  const opt = (title, desc, on, o = {}) => `<div class="dlg-team-opt${on ? ' on' : ''}${o.err ? ' err' : ''}" role="radio" aria-checked="${on}"><span class="mk">${on ? '✓' : ''}</span><div class="om"><b>${title}</b><span>${desc}</span>${o.extra || ''}</div>${o.right || ''}</div>`;
  // 체크 네모는 그림만. 누르는 곳(role=checkbox)은 이름까지 포함한 줄·카드 전체(폰 48px 이상)
  const cb = (on) => `<span class="dlg-team-cb${on ? ' on' : ''}" aria-hidden="true">${on ? '✓' : ''}</span>`;
  const ckattr = (on) => `role="checkbox" aria-checked="${on}" tabindex="0"`;
  const seg = (opts, on) => `<span class="dlg-team-seg">${opts.map((x) => `<span class="${x === on ? 'on' : ''}">${x === on ? '● ' : ''}${x}</span>`).join('')}</span>`;

  // 뒤 화면
  const bg = (kind, overlay) => {
    const B = {
      meeting: { active: 'meeting', title: '회의', sub: '진행 중 / 지난 회의 · 예시 자료', rows: [{ f: 'pyo', t: '출시 준비 회의', b: ['ok', '✓ 끝남'], m: '진행 표테스트 · 4명 · 42분' }, { f: 'ryu', t: '주간 매출 회의', b: ['neutral', '회의록만'], m: '진행 류데이터 · 어제' }] },
      org: { active: 'org', title: '직원·조직', sub: '팀 3 · 프로젝트 2 · 예시 자료', rows: [{ f: 'chae', t: '디자인팀', b: ['info', '▶ 1명 일하는 중'], m: '리더 채컬러 · 2명' }, { f: 'baek', t: '개발팀', b: ['neutral', '쉬는 중'], m: '리더 백서버 · 2명' }, { f: 'ryu', t: '마케팅팀', b: ['wait', '⏳ 리더 없음'], m: '2명' }] },
      chat: { active: 'chat', title: '대화', sub: '단체방 6 · 빠른 대화 42 · 예시 자료', rows: [{ f: 'baek', t: '개발팀 단체방', b: ['info', '▶ 작업 중'], m: '백서버 · 방금' }, { f: 'chae', t: '디자인팀 단체방', b: ['neutral', '읽음'], m: '채컬러 · 10분 전' }, { f: 'ryu', t: '빠른 대화 · 매출 표 질문', b: ['neutral', '닫힘'], m: 'Claude · 어제' }] }
    }[kind];
    return modal(R.shell({ active: B.active, title: B.title, sub: B.sub, actions: btn(kind === 'chat' ? '＋ 새 단체방' : kind === 'org' ? '＋ 새 팀' : '＋ 새 회의', 'primary'), body: `${CSS}${R.rows(B.rows)}`, overlay }));
  };

  const TODO = ['결제 흐름 확인 20건 — 표테스트', '고객 안내 메일 초안 — 류데이터', '출시 배너 2종 — 채컬러'];
  const TODO_MORE = ['서버 점검·백업 — 백서버', '법무 확인 요청 — 류데이터', '출시 당일 문의 대응 — 류데이터', '배너 밝은 시안 다듬기 — 채컬러', '결제 실패 문구 정리 — 표테스트'];
  const MIN_SHORT = '출시일은 12월 10일로 정했어요. 결제 확인을 먼저 끝내고, 안내 메일은 결제 확인 결과를 보고 쓰기로 했어요. 배너는 두 가지 시안 중 밝은 쪽으로 가기로 했어요. 서버 점검은 출시 이틀 전에 하고, 백업을 꼭 남기기로 했어요. 마지막으로 출시 당일 문의 대응은 류데이터가 맡아요.';
  const tl = (list) => `<ul class="tl">${list.map((t) => `<li>• ${t}</li>`).join('')}</ul>`;
  // 회의 결과(D18): 결과 고르기를 위에, 지금 고른 것 요약을 주 행동 옆에. 긴 회의록은 요약 + 펼침
  const meetingWin = (long) => {
    const choice = `<div><div class="lbl-s">결과를 어떻게 할까요?</div><div class="stack" style="gap:8px" role="radiogroup">
        ${opt('결재함에 올리기', '회의록·결정·할 일을 기획안 한 건으로 올려요. 승인 전엔 아무 일도 시작하지 않아요.', !long)}
        ${opt('결과물 만들기', '진행자가 회의 내용으로 파일을 만들어 보고·결과물에 올려요.', long, { extra: long ? `<div style="margin-top:8px">${seg(['화면·대시보드', '정리 문서'], '정리 문서')}</div>` : '' })}</div></div>`;
    const summary = `<div class="dsec"><h3>회의 요약 <span class="small">할 일 ${long ? 8 : 3}개</span></h3>
        <div class="dlg-team-minutes"><div class="clamp3">${MIN_SHORT}</div></div>
        <div style="margin-top:8px">${tl(TODO)}</div>
        ${long ? R.more(tl(TODO_MORE), `할 일 ${TODO_MORE.length}개 더 보기`) : ''}</div>`;
    const full = long
      ? R.more(`<div class="dlg-team-minutes"><h4>1. 출시일</h4><p>${MIN_SHORT}</p><h4>2. 결제</h4><p>${R.LONG_TEXT}</p><h4>3. 안내 메일</h4><p>${R.LONG_TEXT}</p><h4>4. 남은 질문</h4><p>환불 문구 3개는 법무 확인이 필요해요. 확인이 늦어지면 출시를 하루 미루는 안도 이야기했어요.</p></div>`, '회의록 전체 보기 (4개 주제)')
      : R.more(`<div class="dlg-team-minutes">${MIN_SHORT}</div>`, '회의록 전체 보기');
    return win({
      cue: true, wide: long,
      title: '회의가 끝났어요. 결과를 어떻게 할까요?',
      desc: `출시 준비 회의 · 진행 표테스트 · ${long ? '2시간 14분 · 참여 4명' : '42분'}`,
      body: `${long ? `${choice}${summary}` : `${summary}${choice}`}${full}
        <div class="hint">닫아도 회의록은 남고, 지난 회의에서 다시 고를 수 있어요.</div>`,
      left: btn('회의록만 남기기', 'ghost'),
      actions: long
        ? `<span class="dlg-team-pick">${badge('info', '고름')}결과물 · 정리 문서 · 표테스트가 만들어요</span>${btn('만들기 시작', 'primary')}`
        : btn('결재함에 올리기', 'primary')
    });
  };

  const members = (picked, leader) => `<div class="dlg-team-box">${R.STAFF.map((k) => `<div class="dlg-team-li"><span class="dlg-team-ckarea" ${ckattr(picked.includes(k))}>${cb(picked.includes(k))}${face(k, 32)}<span class="mm"><b>${NAME[k]}</b><span>${ROLE[k]}</span></span></span>${picked.includes(k) ? (k === leader ? badge('info', '★ 리더') : btn('리더로', 'ghost')) : ''}</div>`).join('')}</div>`;

  const QUICK = [
    ['run', '매출 표 수식 질문', 'Claude · sales 폴더 · 방금', '적음'], ['run', '로그인 오류 원인 찾기', 'GPT · app 폴더 · 12분 전', '보통'], ['closed', '배너 문구 다듬기', 'Claude · 어제', '적음'],
    ['closed', '서버 기록 읽기', 'Claude · 어제', '보통'], ['closed', '엑셀 함수 물어보기', 'GPT · 12월 1일', '적음'], ['closed', '환불 규정 요약', 'Claude · 11월 30일', '보통'], ['closed', '회의록 영어로 옮기기', 'Claude · 11월 29일', '많음']
  ];

  R.page('dlg-team', {
    'meeting-result': () => bg('meeting', meetingWin(false)),
    'meeting-long': () => bg('meeting', meetingWin(true)),

    'team-new': () => bg('org', win({
      title: '＋ 새 팀', desc: '팀은 늘 함께 일하는 부서예요. 리더가 일을 받아 팀원에게 나눠요.',
      steps: [2, 3, '사람'],
      body: `<div class="hint">✓ 1단계 이름: <b>마케팅팀</b> · 색 초록</div>
        <div><div class="between"><div class="lbl-s">함께할 직원 (2명 고름)</div><span class="small muted">리더 1명을 정해 주세요</span></div>${members(['ryu', 'chae'], 'ryu')}</div>
        <div class="why">다른 팀 직원을 고르면 이 팀으로 옮겨요. 채컬러는 디자인팀에서 옮겨요.</div>`,
      left: btn('‹ 이전'), actions: btn('다음 ›', 'primary')
    })),

    'team-fail': () => bg('org', `${toast({ kind: 'err', title: '팀을 만들지 못했어요', desc: '같은 이름의 팀이 있어요 · 닫을 때까지 보여요' })}${win({
      title: '＋ 새 팀', desc: '마지막으로 확인하고 만들어요.',
      steps: [3, 3, '확인'],
      body: `<div class="failbox" role="alert"><b>! 팀을 만들지 못했어요</b><div class="small">‘디자인팀’이라는 팀이 이미 있어요. 이름을 바꾼 뒤 다시 시도해 주세요. 고른 직원과 설정은 그대로 남겨 두었어요.</div></div>
        ${R.field('팀 이름', '디자인팀', { req: true, error: '! 같은 이름의 팀이 있어요. 예: 디자인2팀, 브랜드팀' })}
        <div class="kv"><dt>직원</dt><dd>류데이터(★ 리더), 채컬러</dd><dt>색</dt><dd>● 초록</dd><dt>일하는 곳</dt><dd>1층 창가</dd></div>`,
      left: btn('‹ 이전'), actions: btn('다시 시도', 'primary', { icon: 'retry' })
    })}`),

    assign: () => bg('org', win({
      title: '디자인팀에 일 시키기', desc: '리더 채컬러가 받아서 팀원에게 나눠요. 맡기면 업무 보드에 카드가 생겨요.',
      body: `<div class="hstack">${face('chae', 32)}<div><b>채컬러</b> <span class="small muted">· ★ 리더 · 쉬는 중</span></div></div>
        ${R.field('할 일', '출시 배너 2종을 만들어 주세요. 밝은 시안 쪽으로, 폰·PC 크기 둘 다요.', { area: true, req: true })}
        <div class="field"><label>매뉴얼 (선택)</label><div class="inp" style="justify-content:space-between"><span>쓰지 않음</span>${ic('down', 16)}</div><div class="help">매뉴얼을 고르면 단계마다 확인하며 진행해요.</div></div>
        <div><div class="lbl-s">최근 맡긴 일</div><div class="stack" style="gap:8px">
          <div class="dlg-team-run"><div class="between"><b>랜딩 시안 정리</b>${badge('info', '▶ 진행 중')}</div><span class="small muted">2/3단계 · 12분째</span></div>
          <div class="dlg-team-run"><div class="between"><b>로그인 화면 수정</b>${badge('ok', '✓ 완료')}</div><span class="small muted">어제 17:20</span></div></div></div>`,
      left: btn('취소'), actions: btn('맡기기', 'primary', { icon: 'send' })
    })),

    'assign-noleader': () => bg('org', win({
      title: '마케팅팀에 일 시키기', desc: '팀 일은 리더가 받아서 나눠요.',
      body: `<div class="banner wait" role="status"><div class="bm"><b>⏳ 리더가 없어서 아직 맡길 수 없어요</b><span>아래에서 리더를 정하면 바로 맡길 수 있어요. 적은 내용은 그대로 남아요.</span></div></div>
        <div><div class="lbl-s">리더 정하기</div><div class="stack" style="gap:8px" role="radiogroup">
          ${opt('류데이터', `${ROLE.ryu} · 쉬는 중`, false, { right: face('ryu', 32) })}
          ${opt('표테스트', `${ROLE.pyo} · 일하는 중`, false, { right: face('pyo', 32) })}</div>
          <div class="why">리더를 정하면 ‘맡기기’를 누를 수 있어요.</div></div>
        ${R.field('할 일', '고객 안내 메일 초안을 써 주세요.', { area: true, req: true })}`,
      left: btn('취소'),
      actions: btn('맡기기', 'primary', { disabled: true })
    })),

    // D20: 한 팀과 그 리더·구성원으로 바로 시작이 기본, 다른 팀·프로젝트 초대는 추가 선택
    'room-new': () => bg('chat', win({
      cue: true, title: '＋ 새 단체방', desc: '한 팀이 리더와 함께 이야기하는 방이에요. 대표님이 말하면 리더가 기획하고 구성원에게 나눠요.',
      body: `<div><div class="lbl-s">어느 팀의 방인가요?</div><div class="dlg-team-g2" role="radiogroup">
          ${opt('개발팀', '리더 백서버 · 구성원 1명', true)}
          ${opt('디자인팀', '리더 채컬러 · 구성원 1명', false)}
          ${opt('마케팅팀', '리더 없음 · 2명', false, { extra: '<div class="small" style="color:var(--wait)">리더를 정하면 고를 수 있어요</div>' })}</div></div>
        <div><div class="lbl-s">방에 들어올 사람</div><div class="dlg-team-box">
          <div class="dlg-team-li">${face('baek', 32)}<div class="mm"><b>백서버</b><span>${ROLE.baek} · 일을 받아 나눠요</span></div>${badge('info', '★ 리더')}</div>
          <div class="dlg-team-li">${face('pyo', 32)}<div class="mm"><b>표테스트</b><span>${ROLE.pyo} · 구성원</span></div></div></div></div>
        ${R.field('방 이름', '개발팀 단체방', { help: '비우면 팀 이름으로 지어요.' })}
        ${R.adv(`<div class="small">다른 팀·프로젝트도 이 방에 부를 수 있어요. 부른 팀도 일은 개발팀 리더가 나눠요.</div>
          <div class="dlg-team-g2">${[['디자인팀', '채컬러 외 1명'], ['마케팅팀', '2명'], ['홈페이지 (프로젝트)', '3명'], ['출시 준비 (프로젝트)', '4명']].map(([t, d]) => `<div class="dlg-team-opt" ${ckattr(false)}>${cb(false)}<div class="om"><b>${t}</b><span>${d}</span></div></div>`).join('')}</div>
          <div><div class="lbl-s">방 색</div><div class="dlg-team-color">${['#3156C8', '#2F7D4B', '#C2577A', '#B7834E', '#6B4FC8'].map((c, i) => `<i style="background:${c}" aria-label="색 ${i + 1}">${i === 0 ? '✓' : ''}</i>`).join('')}</div></div>`, '다른 팀 부르기 · 방 색', '추가 선택')}
        <div class="dlg-team-sum">${badge('ok', '✓ 개발팀')}<span>참여 2명 · 리더 백서버 · 만들면 바로 그 방으로 가요</span></div>
        <div class="small muted">방이 생겨도 직원마다 결재 규칙은 그대로예요.</div>`,
      left: btn('취소'), actions: btn('만들기', 'primary')
    })),

    // copy: '터미널' 안내 → '로그인 방법 보기'. 작업 폴더·파일 고칠 때는 '자세히'. D15와 같게 복구 조작을 고른 AI 바로 아래에
    'quick-start': () => bg('chat', win({
      cue: true, title: '＋ 새 빠른 대화', desc: '임시 직원과 1:1로 가볍게 물어봐요. 파일도 읽고 고칠 수 있어요.',
      body: `<div><div class="lbl-s">누구와 이야기할까요?</div><div class="stack" style="gap:8px" role="radiogroup">
          ${opt('GPT', 'OpenAI 계정이 필요해요', true, { err: true, right: badge('err', '! 로그인 필요') })}
          <div class="dlg-team-fix" role="alert"><b>! GPT에 로그인해야 시작할 수 있어요</b><div class="small">‘로그인 방법 보기’를 따라 로그인한 뒤 아래 ‘다시 확인’을 눌러 주세요. 지금 바로 이야기하려면 Claude를 고르세요.</div>
            <div class="hstack">${btn('로그인 방법 보기', 'secondary')}${btn('Claude로 바꾸기', 'ghost')}</div></div>
          ${opt('Claude', '로그인됨', false, { right: badge('ok', '✓ 로그인됨') })}</div></div>
        ${R.field('무엇을 물어볼까요? (선택)', '', { ph: '예: 이 엑셀 수식이 왜 틀렸는지 봐 줘' })}
        ${R.adv(`<div class="field"><label>작업 폴더 (선택)</label><div class="inp" style="justify-content:space-between"><span class="ph">폴더 없이 대화만</span>${btn('폴더 고르기', 'ghost', { icon: 'results' })}</div></div>
          <div><div class="lbl-s">파일 고칠 때</div>${seg(['매번 묻기', '자동 승인'], '매번 묻기')}<div class="why">자동 승인을 고르면 고른 폴더 안 파일은 묻지 않고 고쳐요.</div></div>`, '폴더 없이 대화만 · 파일 고칠 땐 매번 묻기', '자세히')}
        <div class="why">로그인되면 아래 버튼이 ‘대화 시작’으로 바뀌어요.</div>`,
      left: btn('취소'),
      actions: btn('다시 확인', 'primary', { icon: 'retry' })
    })),

    // 빠른 대화 시작 창의 '자세히'를 펼친 모습(fill-spec §2 #3). 맨 위 '쓸 AI 종류', 그 아래 작업 폴더·파일 고칠 때
    'quick-detail': () => bg('chat', win({
      cue: true, title: '＋ 새 빠른 대화', desc: '임시 직원과 1:1로 가볍게 물어봐요. 파일도 읽고 고칠 수 있어요.',
      body: `<div><div class="lbl-s">누구와 이야기할까요?</div><div class="stack" style="gap:8px" role="radiogroup">
          ${opt('Claude', '로그인됨', true, { right: badge('ok', '✓ 로그인됨') })}
          ${opt('GPT', 'OpenAI 계정이 필요해요', false, { right: badge('neutral', '○ 로그인 전') })}</div></div>
        ${R.field('무엇을 물어볼까요? (선택)', '', { ph: '예: 이 엑셀 수식이 왜 틀렸는지 봐 줘' })}
        ${R.adv(`<div class="field"><label>쓸 AI 종류</label><div class="inp" style="justify-content:space-between" role="combobox" aria-label="쓸 AI 종류"><span>기본 (추천)</span>${ic('down', 16)}</div><div class="help">잘 모르겠으면 기본으로 두세요</div></div>
          <div class="field"><label>작업 폴더 (선택)</label><div class="inp" style="justify-content:space-between"><span class="ph">폴더 없이 대화만</span>${btn('폴더 고르기', 'ghost', { icon: 'results' })}</div></div>
          <div><div class="lbl-s">파일 고칠 때</div>${seg(['매번 묻기', '자동 승인'], '매번 묻기')}<div class="why">자동 승인을 고르면 고른 폴더 안 파일은 묻지 않고 고쳐요.</div></div>`, '기본 AI · 폴더 없이 대화만 · 파일 고칠 땐 매번 묻기', '자세히').replace('<details class="adv">', '<details class="adv" open>')}`,
      left: btn('취소'),
      actions: btn('대화 시작', 'primary')
    })),

    // D19: 검색·필터는 높이 그대로, 목록만 남은 자리에서 스크롤
    'quick-manage': () => bg('chat', win({
      x: true, title: '빠른 대화 관리', desc: '빠른 대화 42개 · 진행 중 2 · 닫힘 40',
      body: `<div class="inp">${ic('search', 16)}<span class="ph">제목·폴더로 찾기</span></div>
        <div class="chips">${R.chip('전체 42', true)}${R.chip('▶ 진행 중 2')}${R.chip('○ 닫힘 40')}${R.chip('Claude 31')}${R.chip('GPT 11')}</div>
        <div class="between"><span class="small"><b>3개</b> 고름 · 보기: 전체</span>${btn('모두 선택', 'ghost')}</div>
        <div class="dlg-team-scroll" tabindex="0" aria-label="빠른 대화 목록(스크롤)"><div class="dlg-team-box">${QUICK.map(([st, t, m, use], i) => `<div class="dlg-team-li" ${ckattr(i >= 4)}>${cb(i >= 4)}<div class="mm"><b>${t}</b><span>${m} · ₩${(120 + i * 37).toLocaleString('ko-KR')} · AI 사용량 ${use}</span></div>${st === 'run' ? badge('info', '▶ 진행 중') : badge('neutral', '○ 닫힘')}</div>`).join('')}</div>
          <button class="more-link" style="text-align:left">모두 보기 42건 (35건 더)</button>${CUE}</div>`,
      left: btn('선택 삭제 (3)', 'danger', { icon: 'trash' }), actions: btn('대화 열기', 'primary')
    }))
  });
})();
