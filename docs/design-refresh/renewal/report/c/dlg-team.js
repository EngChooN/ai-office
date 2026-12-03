// C · (A안과 같은 칸 구성, 모양은 c/kit.js·theme.css) 창: 회의 결과 고르기·팀 만들기·팀에 일 시키기·단체방 만들기·빠른 대화 시작/관리.
// 기본 560, 긴 회의록은 800. 폰은 아래 시트. "건너뛰기"처럼 동작과 어긋난 이름은 동작대로 바꿈(→ 회의록만 남기기).
(() => {
  const { ic, face, badge, btn, toast, NAME, ROLE } = R;

  const CSS = `<style>
  .dlg-team-opt{display:flex;gap:10px;align-items:flex-start;padding:12px;border:1px solid var(--input);border-radius:8px;background:var(--surface);min-width:0}
  .dlg-team-opt.on{border-color:var(--primary);box-shadow:inset 0 0 0 1px var(--primary);background:var(--sel)}
  .dlg-team-opt.err{border-color:var(--err);box-shadow:inset 0 0 0 1px var(--err);background:var(--errbg)}
  .dlg-team-opt .mk{flex:none;width:20px;height:20px;border-radius:50%;border:2px solid var(--input);display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:800;margin-top:1px}
  .dlg-team-opt.on .mk{border-color:var(--primary);background:var(--primary);color:var(--on-primary)}
  .dlg-team-opt .om{flex:1;min-width:0}
  .dlg-team-opt .om b{display:block;font-size:14px;line-height:20px;overflow-wrap:anywhere}
  .dlg-team-opt .om span{display:block;font-size:12px;line-height:18px;color:var(--muted)}
  .dlg-team-g2{display:grid;grid-template-columns:minmax(0,1fr);gap:8px}
  @media (min-width:768px){ .dlg-team-g2{grid-template-columns:repeat(2,minmax(0,1fr))} }
  .dlg-team-box{border:1px solid var(--line);border-radius:8px;min-width:0}
  .dlg-team-li{display:flex;gap:10px;align-items:center;min-height:52px;padding:8px 12px;border-top:1px solid var(--line);min-width:0;flex-wrap:wrap}
  .dlg-team-li:first-child{border-top:0}
  .dlg-team-li .mm{flex:1 1 160px;min-width:0}
  .dlg-team-li .mm b{display:block;font-size:14px;line-height:20px;font-weight:600;overflow-wrap:anywhere}
  .dlg-team-li .mm span{display:block;font-size:12px;line-height:18px;color:var(--muted);overflow-wrap:anywhere}
  .dlg-team-cb{flex:none;width:22px;height:22px;border-radius:6px;border:2px solid var(--input);display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:800;color:var(--on-primary)}
  .dlg-team-cb.on{background:var(--primary);border-color:var(--primary)}
  .dlg-team-minutes{background:var(--surface2);border-radius:8px;padding:12px;font-size:14px;line-height:22px}
  .dlg-team-minutes.open{max-height:280px;overflow:auto;background:var(--surface);border:1px solid var(--line)}
  .dlg-team-minutes p{margin:0 0 8px}
  .dlg-team-minutes h4{margin:12px 0 4px;font-size:13px;line-height:20px;color:var(--muted)}
  .dlg-team-minutes h4:first-child{margin-top:0}
  .dlg-team-sum{display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:13px;line-height:20px}
  .dlg-team-seg{display:inline-flex;border:1px solid var(--input);border-radius:8px;overflow:hidden;flex-wrap:wrap}
  .dlg-team-seg span{min-height:38px;padding:0 12px;display:flex;align-items:center;font-size:13px;font-weight:600;border-left:1px solid var(--line)}
  .dlg-team-seg span:first-child{border-left:0}
  .dlg-team-seg span.on{background:var(--sel);color:var(--press)}
  .dlg-team-color{display:flex;gap:8px;flex-wrap:wrap}
  .dlg-team-color i{width:32px;height:32px;border-radius:8px;display:flex;align-items:center;justify-content:center;color:#fff;font-style:normal;font-weight:800;font-size:14px}
  .dlg-team-run{border:1px solid var(--line);border-radius:8px;padding:10px 12px;min-width:0}
  .dlg-team-act{display:flex;flex-direction:column;align-items:stretch;gap:4px;flex:1 1 100%;text-align:center}
  @media (min-width:768px){ .dlg-team-act{align-items:flex-end;flex:0 0 auto;text-align:right} }
  .dlg-team-run b{display:block;font-size:13px;line-height:20px;overflow-wrap:anywhere}
  </style>`;

  const opt = (title, desc, on, o = {}) => `<div class="dlg-team-opt${on ? ' on' : ''}${o.err ? ' err' : ''}" role="radio" aria-checked="${on}"><span class="mk">${on ? '✓' : ''}</span><div class="om"><b>${title}</b><span>${desc}</span>${o.extra || ''}</div>${o.right || ''}</div>`;
  const cb = (on) => `<span class="dlg-team-cb${on ? ' on' : ''}" role="checkbox" aria-checked="${on}">${on ? '✓' : ''}</span>`;
  const seg = (opts, on) => `<span class="dlg-team-seg">${opts.map((x) => `<span class="${x === on ? 'on' : ''}">${x === on ? '● ' : ''}${x}</span>`).join('')}</span>`;

  // 뒤 화면
  const bg = (kind, overlay) => {
    const B = {
      meeting: { active: 'meeting', title: '회의', sub: '진행 중 / 지난 회의 · 예시 자료', rows: [{ f: 'pyo', t: '출시 준비 회의', b: ['ok', '✓ 끝남'], m: '진행 표테스트 · 4명 · 42분' }, { f: 'ryu', t: '주간 매출 회의', b: ['neutral', '회의록만'], m: '진행 류데이터 · 어제' }] },
      org: { active: 'org', title: '직원·조직', sub: '팀 3 · 프로젝트 2 · 예시 자료', rows: [{ f: 'chae', t: '디자인팀', b: ['info', '▶ 1명 일하는 중'], m: '리더 채컬러 · 2명' }, { f: 'baek', t: '개발팀', b: ['neutral', '쉬는 중'], m: '리더 백서버 · 2명' }, { f: 'ryu', t: '마케팅팀', b: ['wait', '⏳ 리더 없음'], m: '2명' }] },
      chat: { active: 'chat', title: '대화', sub: '단체방 6 · 빠른 대화 42 · 예시 자료', rows: [{ f: 'baek', t: '개발팀 단체방', b: ['info', '▶ 작업 중'], m: '백서버 · 방금' }, { f: 'chae', t: '디자인팀 단체방', b: ['neutral', '읽음'], m: '채컬러 · 10분 전' }, { f: 'ryu', t: '빠른 대화 · 매출 표 질문', b: ['neutral', '닫힘'], m: 'Claude · 어제' }] }
    }[kind];
    return R.shell({ active: B.active, title: B.title, sub: B.sub, actions: btn(kind === 'chat' ? '＋ 새 단체방' : kind === 'org' ? '＋ 새 팀' : '＋ 새 회의', 'primary'), body: `${CSS}${R.rows(B.rows)}`, overlay });
  };

  const TODO = ['결제 흐름 테스트 20건 — 표테스트', '고객 안내 메일 초안 — 류데이터', '출시 배너 2종 — 채컬러'];
  const MIN_SHORT = '출시일은 12월 10일로 정했어요. 결제 테스트를 먼저 끝내고, 안내 메일은 결제 테스트 결과를 보고 쓰기로 했어요. 배너는 두 가지 시안 중 밝은 쪽으로 가기로 했어요. 서버 점검은 출시 이틀 전에 하고, 백업을 꼭 남기기로 했어요. 마지막으로 출시 당일 문의 대응은 류데이터가 맡아요.';
  const meetingWin = (long) => R.win({
    wide: long,
    title: '회의가 끝났어요. 결과를 어떻게 할까요?',
    desc: `출시 준비 회의 · 진행 표테스트 · ${long ? '2시간 14분 · 참여 4명' : '42분'}`,
    body: `<div class="dsec"><h3>회의록 <span class="small">할 일 ${long ? 8 : 3}개</span></h3>
        ${long ? `<div class="dlg-team-minutes open" tabindex="0" aria-label="회의록 전체(스크롤)">
            <h4>1. 출시일</h4><p>${MIN_SHORT}</p><h4>2. 결제</h4><p>${R.LONG_TEXT}</p><h4>3. 안내 메일</h4><p>${R.LONG_TEXT}</p><h4>4. 남은 질문</h4><p>환불 문구 3개는 법무 확인이 필요해요. 확인이 늦어지면 출시를 하루 미루는 안도 이야기했어요.</p></div>
            <button class="more-link" style="text-align:left">회의록 접기</button>`
          : `<div class="dlg-team-minutes"><div class="clamp3">${MIN_SHORT}</div></div><button class="more-link" style="text-align:left">회의록 전체 보기</button>`}
        <ul class="tl" style="margin-top:4px">${(long ? [...TODO, '서버 점검·백업 — 백서버', '법무 확인 요청 — 류데이터', '출시 당일 문의 대응 — 류데이터', '배너 밝은 시안 다듬기 — 채컬러', '결제 실패 문구 정리 — 표테스트'] : TODO).map((t) => `<li>• ${t}</li>`).join('')}</ul></div>
      <div><div class="lbl-s">결과를 어떻게 할까요?</div><div class="stack" style="gap:8px" role="radiogroup">
        ${opt('결재함에 올리기', '회의록·결정·할 일을 기획안 한 건으로 올려요. 승인 전엔 아무 일도 시작하지 않아요.', !long)}
        ${opt('결과물 만들기', '진행자가 회의 내용으로 파일을 만들어 보고·결과물에 올려요.', long, { extra: long ? `<div style="margin-top:8px">${seg(['화면·대시보드', '정리 문서'], '정리 문서')}</div>` : '' })}</div></div>
      <div class="hint">닫아도 회의록은 남고, 지난 회의에서 다시 고를 수 있어요.</div>`,
    left: btn('회의록만 남기기', 'ghost'),
    actions: long ? btn('만들기 시작', 'primary') : btn('결재함에 올리기', 'primary')
  });

  const members = (picked, leader) => `<div class="dlg-team-box">${R.STAFF.map((k) => `<div class="dlg-team-li">${cb(picked.includes(k))}${face(k, 32)}<div class="mm"><b>${NAME[k]}</b><span>${ROLE[k]}</span></div>${picked.includes(k) ? (k === leader ? badge('info', '★ 리더') : btn('리더로', 'ghost')) : ''}</div>`).join('')}</div>`;

  const QUICK = [
    ['run', '매출 표 수식 질문', 'Claude · ~/sales · 방금'], ['run', '로그인 오류 원인 찾기', 'GPT · ~/app · 12분 전'], ['closed', '배너 문구 다듬기', 'Claude · 어제'],
    ['closed', '서버 로그 읽기', 'Claude · 어제'], ['closed', '엑셀 함수 물어보기', 'GPT · 12월 1일'], ['closed', '환불 규정 요약', 'Claude · 11월 30일'], ['closed', '회의록 영어로 옮기기', 'Claude · 11월 29일']
  ];

  R.page('dlg-team', {
    'meeting-result': () => bg('meeting', meetingWin(false)),
    'meeting-long': () => bg('meeting', meetingWin(true)),

    'team-new': () => bg('org', R.win({
      title: '＋ 새 팀', desc: '팀은 늘 함께 일하는 부서예요. 리더가 일을 받아 팀원에게 나눠요.',
      steps: [2, 3, '사람'],
      body: `<div class="hint">✓ 1단계 이름: <b>마케팅팀</b> · 색 초록</div>
        <div><div class="between"><div class="lbl-s">함께할 직원 (2명 고름)</div><span class="small muted">리더 1명을 정해 주세요</span></div>${members(['ryu', 'chae'], 'ryu')}</div>
        <div class="why">다른 팀 직원을 고르면 이 팀으로 옮겨요. 채컬러는 디자인팀에서 옮겨요.</div>`,
      left: btn('‹ 이전'), actions: btn('다음 ›', 'primary')
    })),

    'team-fail': () => bg('org', `${R.win({
      title: '＋ 새 팀', desc: '마지막으로 확인하고 만들어요.',
      steps: [3, 3, '확인'],
      body: `<div class="failbox" role="alert"><b>! 팀을 만들지 못했어요</b><div class="small">‘디자인팀’이라는 팀이 이미 있어요. 이름을 바꾼 뒤 다시 시도해 주세요. 고른 직원과 설정은 그대로 남겨 두었어요.</div></div>
        ${R.field('팀 이름', '디자인팀', { req: true, error: '! 같은 이름의 팀이 있어요. 예: 디자인2팀, 브랜드팀' })}
        <div class="kv"><dt>직원</dt><dd>류데이터(★ 리더), 채컬러</dd><dt>색</dt><dd>● 초록</dd><dt>일하는 곳</dt><dd>2층 창가</dd></div>`,
      left: btn('‹ 이전'), actions: btn('다시 시도', 'primary', { icon: 'retry' })
    })}${toast({ kind: 'err', title: '팀을 만들지 못했어요', desc: '같은 이름의 팀이 있어요 · 닫을 때까지 보여요' })}`),

    assign: () => bg('org', R.win({
      title: '디자인팀에 일 시키기', desc: '리더 채컬러가 받아서 팀원에게 나눠요. 맡기면 업무 보드에 카드가 생겨요.',
      body: `<div class="hstack">${face('chae', 32)}<div><b>채컬러</b> <span class="small muted">· ★ 리더 · 쉬는 중</span></div></div>
        ${R.field('할 일', '출시 배너 2종을 만들어 주세요. 밝은 시안 쪽으로, 폰·PC 크기 둘 다요.', { area: true, req: true })}
        <div class="field"><label>매뉴얼 (선택)</label><div class="inp" style="justify-content:space-between"><span>쓰지 않음</span>${ic('down', 16)}</div><div class="help">매뉴얼을 고르면 단계마다 확인하며 진행해요.</div></div>
        <div><div class="lbl-s">최근 맡긴 일</div><div class="stack" style="gap:8px">
          <div class="dlg-team-run"><div class="between"><b>랜딩 시안 정리</b>${badge('info', '▶ 진행 중')}</div><span class="small muted">2/3단계 · 12분째</span></div>
          <div class="dlg-team-run"><div class="between"><b>로그인 화면 수정</b>${badge('ok', '✓ 완료')}</div><span class="small muted">어제 17:20</span></div></div></div>`,
      left: btn('취소'), actions: btn('맡기기', 'primary', { icon: 'send' })
    })),

    'assign-noleader': () => bg('org', R.win({
      title: '마케팅팀에 일 시키기', desc: '팀 일은 리더가 받아서 나눠요.',
      body: `<div class="banner wait" role="status"><div class="bm"><b>⏳ 리더가 없어서 아직 맡길 수 없어요</b><span>아래에서 리더를 정하면 바로 맡길 수 있어요. 적은 내용은 그대로 남아요.</span></div></div>
        <div><div class="lbl-s">리더 정하기</div><div class="stack" style="gap:8px" role="radiogroup">
          ${opt('류데이터', '데이터 분석 · 쉬는 중', false, { right: face('ryu', 32) })}
          ${opt('표테스트', 'QA · 일하는 중', false, { right: face('pyo', 32) })}</div></div>
        ${R.field('할 일', '고객 안내 메일 초안을 써 주세요.', { area: true, req: true })}`,
      left: btn('취소'),
      actions: `<div class="dlg-team-act">${btn('맡기기', 'primary', { disabled: true })}<span class="why">리더를 정하면 누를 수 있어요</span></div>`
    })),

    'room-new': () => bg('chat', R.win({
      title: '＋ 새 단체방', desc: '함께 이야기할 팀·프로젝트를 둘 이상 고르세요. 방이 생겨도 직원마다 권한·결재 규칙은 그대로예요.',
      body: `${R.field('방 이름', '', { ph: '출시 준비방', help: '비우면 고른 이름을 이어 붙여요: 개발팀·디자인팀' })}
        <div><div class="lbl-s">색</div><div class="dlg-team-color">${['#8BDFBD', '#2F7D4B', '#C2577A', '#B7834E', '#6B4FC8'].map((c, i) => `<i style="background:${c}" aria-label="색 ${i + 1}">${i === 0 ? '✓' : ''}</i>`).join('')}</div></div>
        <div><div class="lbl-s">팀·프로젝트</div><div class="dlg-team-g2">
          ${[['개발팀', '백서버 외 1명', true], ['디자인팀', '채컬러 외 1명', true], ['마케팅팀', '2명', false], ['홈페이지 (프로젝트)', '3명', false], ['출시 준비 (프로젝트)', '4명', false]].map(([t, d, on]) => `<div class="dlg-team-opt${on ? ' on' : ''}">${cb(on)}<div class="om"><b>${t}</b><span>${d}</span></div></div>`).join('')}</div></div>
        <div class="dlg-team-sum">${badge('ok', '✓ 2곳')}<span>참여 4명 · 만들면 바로 그 방으로 가요</span></div>`,
      left: btn('취소'), actions: btn('만들기', 'primary')
    })),

    'quick-start': () => bg('chat', R.win({
      title: '＋ 새 빠른 대화', desc: '임시 직원과 1:1로 가볍게 물어봐요. 파일도 읽고 고칠 수 있어요.',
      body: `<div><div class="lbl-s">누구와 이야기할까요?</div><div class="stack" style="gap:8px" role="radiogroup">
          ${opt('Claude', '로그인됨', false, { right: badge('ok', '✓ 로그인됨') })}
          ${opt('GPT', 'OpenAI 계정이 필요해요', true, { err: true, right: badge('err', '! 로그인 필요') })}</div></div>
        <div class="failbox" role="alert"><b>! GPT에 로그인해야 시작할 수 있어요</b><div class="small">이 PC의 터미널에서 GPT 로그인을 마친 뒤 ‘다시 확인’을 눌러 주세요. 지금 바로 이야기하려면 Claude를 고르세요.</div>
          <div class="hstack" style="margin-top:8px">${btn('다시 확인', 'secondary', { icon: 'retry' })}${btn('로그인 방법 보기', 'ghost')}</div></div>
        <div class="field"><label>작업 폴더 (선택)</label><div class="inp" style="justify-content:space-between"><span class="ph">폴더 없이 대화만</span><span class="hstack">${btn('고르기', 'ghost')}</span></div></div>
        <div><div class="lbl-s">파일 고칠 때</div>${seg(['매번 묻기', '자동 허용'], '매번 묻기')}</div>`,
      left: btn('취소'),
      actions: `<div class="dlg-team-act">${btn('대화 시작', 'primary', { disabled: true })}<span class="why">로그인된 상대를 고르면 누를 수 있어요</span></div>`
    })),

    'quick-manage': () => bg('chat', R.win({
      title: '빠른 대화 관리', desc: '빠른 대화 42개 · 진행 중 2 · 닫힘 40',
      body: `<div class="inp">${ic('search', 16)}<span class="ph">제목·폴더로 찾기</span></div>
        <div class="hscroll"><div class="chips" style="flex-wrap:nowrap">${R.chip('전체 42', true)}${R.chip('▶ 진행 중 2')}${R.chip('○ 닫힘 40')}${R.chip('Claude 31')}${R.chip('GPT 11')}</div></div>
        <div class="between"><span class="small"><b>3개</b> 고름</span>${btn('모두 선택', 'ghost')}</div>
        <div class="dlg-team-box">${QUICK.map(([st, t, m], i) => `<div class="dlg-team-li">${cb(i >= 4)}<div class="mm"><b>${t}</b><span>${m} · ₩${(120 + i * 37).toLocaleString('ko-KR')} · 입력 ${(4 + i) * 3}k 토큰</span></div>${st === 'run' ? badge('info', '▶ 진행 중') : badge('neutral', '○ 닫힘')}</div>`).join('')}</div>
        <button class="more-link" style="text-align:left">모두 보기 42건 (35건 더)</button>`,
      left: btn('선택 삭제 (3)', 'danger', { icon: 'trash' }), actions: `${btn('닫기')}${btn('대화 열기', 'primary')}`
    }))
  });
})();
