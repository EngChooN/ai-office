// A · 오늘의 업무(첫 화면). 처리 대기 → 이어서 하기 → 진행 중 → 최근 결과 → 사무실 요약.
// 폰: 목록 1칸(완료·긴 글은 상세 화면) / 태블릿: 목록 42% + 상세 / PC: 목록 320 + 상세 (+ 넓은 PC 현황 240)
(() => {
  const { ic, face, badge, btn, row, sec, tabs, empty, toast, NAME } = R;

  const PENDING = [
    { id: 'mail', f: 'ryu', t: '고객 안내 메일 발송', k: '다시 시도', b: ['err', '! 실패'], m: '류데이터 · 25분 전 실패' },
    { id: 'pay', f: 'pyo', t: '결제 기능에 필요한 도구 설치', k: '허락 요청', b: ['wait', '⏳ 승인 대기'], m: '표테스트 · 1시간 12분 기다림' },
    { id: 'home', f: 'baek', t: '홈페이지 검토', k: '결과 검토', b: ['info', '◎ 검토 대기'], m: '백서버 · 마감 오늘 18:00' }
  ];
  const RUNNING = [
    { f: 'chae', t: '랜딩 시안 정리', b: ['info', '▶ 진행 중'], m: '채컬러 · 12분째 · 최근 14:05' },
    { f: 'pyo', t: '출시 준비 기획', b: ['info', '▶ 진행 중'], m: '표테스트 · 2/3단계 · 최근 13:58' }
  ];
  const RESULTS = [
    ['baek', '홈페이지 검토', '화면 2 · 문서 1', '오늘 14:32'],
    ['ryu', '주간 매출 요약', '보고 · 첨부 없음', '오늘 11:40'],
    ['chae', '로그인 화면 수정', '화면 2', '어제 17:20']
  ];

  const continueCard = () => `<div class="card"><h4>주간 보고서 정리 요청</h4><div class="lbl-s" style="margin:2px 0 6px">작성하던 업무 지시 · 이어서 하기</div>
      <div class="small muted">류데이터에게 · ${R.saved('ok')}</div><div class="act">${btn('이어서 하기')}${btn('지우기', 'ghost')}</div></div>`;
  const recent = (list = RESULTS) => `<div class="card"><div class="between" style="margin-bottom:4px"><h3 class="ctitle" style="font-size:max(var(--fs-min),15px);line-height:max(var(--lh-min),22px)">최근 결과</h3><button class="more-link">보고·결과물 ›</button></div>
      ${list.map(([f, t, k, w]) => `<div class="mrow">${face(f, 28)}<div class="mm"><b>${t}</b><span>${k} · ${w}</span></div></div>`).join('')}</div>`;
  const office = (working = 2, waiting = 1) => `<div class="card"><div class="between" style="margin-bottom:8px"><h3 class="ctitle" style="font-size:max(var(--fs-min),15px);line-height:max(var(--lh-min),22px)">사무실</h3><button class="more-link">사무실 보기 ›</button></div>
      ${R.map()}<div class="hstack small muted" style="margin-top:8px"><span>▶ 일하는 중 ${working}</span><span>⏳ 확인 필요 ${waiting}</span><span>쉬는 중 ${4 - working - waiting}</span></div></div>`;
  const aside = (o = {}) => `<div class="aside">${office(o.working, o.waiting)}${o.noRecent ? '' : recent(o.results)}</div>`;

  const list = (pend, run, o = {}) => `<section class="pane">
      ${tabs([['오늘 할 일', pend.length + run.length, true], ['완료·보관', o.doneCount ?? 12]])}
      <div class="sh"><h2>처리 대기 <span class="n">${o.pendCount ?? pend.length}</span></h2><span class="note">내가 할 일</span></div>
      ${pend.length ? R.rows(pend.map((p) => ({ ...p, sel: p.id === o.sel }))) : `<div class="pane-pad small muted" style="border-top:1px solid var(--line)">✓ 지금 처리할 일이 없어요.</div>`}
      ${o.more ? `<div class="pane-pad" style="border-top:1px solid var(--line);padding-top:8px;padding-bottom:8px"><button class="more-link">모두 보기 ${o.more}건 ›</button></div>` : ''}
    </section>
    ${o.noContinue ? '' : continueCard()}
    ${sec('진행 중', run.length, 'AI가 하는 일', run.length ? R.rows(run) : `<div class="pane-pad small muted" style="border-top:1px solid var(--line)">지금 일하는 직원이 없어요.</div>`)}`;

  // 상세(선택한 업무)
  const detail = (o) => `<section class="pane det">
      <div><div class="crumb">오늘의 업무 ${ic('chev', 12)} ${o.crumb || '처리 대기'}</div>
        <h2 class="dt">${o.title}</h2>
        <div class="dmeta">${o.badge}${face(o.f, 20)}<b>${NAME[o.f]}</b><span>· ${o.meta}</span></div>
        ${o.actions && !o.below ? `<div class="dact pc-only">${o.actions}</div>` : ''}</div>
      ${o.body}
      ${o.actions && o.below ? `<div class="today-decide">${o.below}<div class="dact pc-only" style="margin-top:0">${o.actions}</div></div>` : ''}
      ${o.after || ''}
    </section>`;

  const homeDetail = (state) => {
    const done = state === 'done';
    return detail({
      f: 'baek', title: '홈페이지 검토', crumb: done ? '완료·보관' : '처리 대기',
      badge: done ? badge('ok', '✓ 검토 완료') : badge('info', '◎ 검토 대기'), meta: done ? '오늘 14:40 완료' : '마감 오늘 18:00',
      actions: done ? `${btn('보고·결과물에서 보기', 'primary')}${btn('관련 대화')}` : `${btn('검토 완료', 'primary', { icon: 'check' })}${btn('다시 요청')}`,
      body: `${done ? `<div class="donebox"><div class="dh">✓ 검토를 끝냈어요</div><div class="dd">이 업무는 완료·보관으로 옮겼어요. 결과는 보고·결과물에 모여 있어요.</div></div>` : ''}
        <div class="dsec"><h3>업무 원문</h3><div class="quote">첫 화면 문구를 쉬운 말로 바꾸고 폰·PC에서 깨지지 않는지 확인해 주세요.</div></div>
        <div class="dsec"><h3>최근 보고 <span class="small">14:32</span></h3><div class="quote" style="background:var(--surface)">첫 화면 문구를 바꾸고 390·1440 폭에서 확인했어요. 바뀐 화면 2장과 정리 문서를 첨부합니다.</div></div>
        <div class="dsec"><h3>첨부 3</h3><div class="pvs">
          <div class="pv"><div class="pv-shot"><i class="n"></i><i class="h"></i><i class="l"></i><i class="l s"></i></div><div class="pv-cap"><b>home-1440.png</b><span>PC 화면</span></div></div>
          <div class="pv"><div class="pv-shot m"><div class="frame"><i class="n" style="height:8%;background:#172033"></i><i style="flex:1;background:linear-gradient(120deg,#3156C8,#7C9BF0)"></i></div></div><div class="pv-cap"><b>home-390.png</b><span>폰 화면</span></div></div>
        </div><div class="fileline" style="margin-top:8px">${ic('file')}<div class="fm"><b>바뀐 문구 정리.md</b><span>문서 · 사무실 맥북</span></div>${btn('열기', 'ghost')}</div></div>
        <div class="dsec"><h3>처리 이력</h3><ul class="tl"><li><time>13:10</time>업무 시작</li><li><time>14:32</time>보고 올림</li>${done ? '<li class="now"><time>14:40</time>✓ 대표 검토 완료</li>' : ''}</ul></div>`
    });
  };

  // 승인 상세: 무엇을 허락하나요 → 바뀌는 것 → 영향 한 줄 + 이번 승인·반려 → 자세히(명령 원문) → 고급(앞으로 자동 승인)
  const payDetail = () => detail({
    f: 'pyo', title: '결제 기능에 필요한 도구 설치', badge: badge('wait', '⏳ 승인 대기'), meta: '1시간 12분 기다림',
    actions: `${btn('승인', 'primary')}${btn('반려')}`,
    below: R.impact(['폴더에 결제 기능 파일 추가', '설치 파일 받기 약 12MB', '돈·외부 전송 없음']),
    body: `<div class="dsec"><h3>무엇을 허락하나요</h3><div class="quote">표테스트가 <b>사무실 맥북</b>에 결제 기능에 필요한 도구를 설치하려고 해요.</div></div>
      <div class="dsec"><h3>실행하면 바뀌는 것</h3><ul class="tl"><li>• 프로젝트 폴더에 결제 기능 파일이 추가돼요</li><li>• 인터넷에서 설치 파일을 받아요 (약 12MB)</li><li>• 돈이 나가거나 외부로 보내는 일은 없어요</li></ul></div>`,
    after: `${R.more('<div class="small muted">표테스트가 실행할 명령 원문이에요.</div><div class="hint">npm install @pay/checkout</div>', '자세히 · 실행할 명령')}${R.autoRule('표테스트의 설치')}`
  });

  const mailDetail = () => detail({
    f: 'ryu', title: '고객 안내 메일 발송', badge: badge('err', '! 실패'), meta: '25분 전 실패',
    actions: `${btn('다시 시도', 'primary', { icon: 'retry' })}${btn('관련 대화')}${btn('이 일 멈추기', 'ghost')}`,
    body: `<div class="failbox"><b>! 메일을 보내지 못했어요</b><div class="small">메일 서비스 로그인이 만료됐어요. 다시 로그인한 뒤 다시 시도하면 이어서 보내요. 이미 보낸 120통은 다시 보내지 않아요.</div></div>
      <div class="dsec"><h3>진행 상황</h3><div class="progress"><i style="width:40%"></i></div><div class="small muted" style="margin-top:4px">300통 중 120통 보냄 · 사무실 맥북</div></div>
      <div class="dsec"><h3>처리 이력</h3><ul class="tl"><li><time>13:40</time>보내기 시작</li><li><time>13:52</time>120통 보냄</li><li style="color:var(--err);font-weight:650"><time>13:53</time>! 로그인 만료로 멈춤</li></ul></div>`
  });

  const runDetail = () => detail({
    f: 'chae', title: '랜딩 시안 정리', crumb: '진행 중', badge: badge('info', '▶ 진행 중'), meta: '12분째',
    actions: `${btn('대화 보기')}${btn('멈추기', 'ghost', { icon: 'pause' })}`,
    body: `<div class="dsec"><h3>지금 하는 일</h3><div class="quote">랜딩 페이지 시안 3종의 색과 글자 크기를 맞추는 중이에요.</div></div>
      <div class="dsec"><h3>단계</h3><div class="progress"><i style="width:66%"></i></div><div class="small muted" style="margin-top:4px">2/3단계 · 다음: 폰 화면 확인</div></div>
      <div class="dsec"><h3>처리 이력</h3><ul class="tl"><li><time>13:53</time>업무 시작</li><li><time>13:58</time>시안 1·2 정리</li><li class="now" style="color:var(--primary)"><time>14:05</time>▶ 시안 3 정리 중</li></ul></div>`
  });

  const head = { active: 'today', title: '오늘의 업무', sub: '12월 3일 목요일 · 예시 자료', actions: `<div class="inp" style="width:220px;height:40px">${ic('search', 16)}<span class="ph">업무·직원 찾기</span></div>${btn('새 업무', 'primary', { icon: 'plus' })}` };
  const CSS = `<style>
    .today-decide{display:flex;flex-direction:column;gap:10px;border-top:1px solid var(--line);padding-top:16px}
    .today-try{display:flex;flex-direction:column;gap:10px}
    .today-try .chiprow .btn{white-space:normal;text-align:left}
    .today-try .go{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
    .today-try .go .inp{flex:1 1 220px}
  </style>`;
  const page = (o) => R.shell({ ...head, ...o, body: CSS + (o.body || '') });

  R.page('today', {
    empty: () => page({
      counts: { today: 0, inbox: 0 },
      body: `<div class="split has-aside"><div class="list">
          ${empty({ f: 'chae', title: '아직 맡긴 일이 없어요', desc: '아래 칸에 맡길 일을 적거나 예시를 눌러 보세요. 맡긴 일은 여기에 진행 상황과 함께 모여요.' })}
          <div class="card today-try"><h3 class="ctitle" style="font-size:16px;line-height:24px">첫 일 맡기기</h3>
            <div class="lbl-s" style="margin:0">예시를 누르면 아래 칸에 바로 채워져요</div>
            <div class="chiprow">${btn('이번 주 할 일 정리해 줘')}${btn('이 글 쉽게 고쳐 줘')}${btn('주간 매출 요약해 줘')}</div>
            <div class="go"><div class="inp"><span class="ph">무엇을 맡길까요?</span></div>${btn('류데이터에게 맡기기', 'primary', { icon: 'send' })}</div>
            <div class="small muted">받을 직원은 맡기기 전에 바꿀 수 있어요. 직원이 한 명도 없으면 이 자리에 ‘첫 직원 데려오기’ 버튼이 나와요.</div></div>
        </div>
        <div class="detail pc-only"><section class="pane det"><h2 class="ctitle">업무를 고르면 여기에 내용이 보여요</h2><p class="muted" style="margin:0">처리 대기 → 진행 중 → 완료·보관 순서로 보여 드려요. 끝난 일은 보고·결과물에 모여요.</p></section></div>
        ${aside({ working: 0, waiting: 0, noRecent: true })}</div>`
    }),
    loading: () => page({
      body: `${R.loading('오늘 할 일을 불러오는 중…')}<div class="split has-aside"><div class="list">
          <section class="pane">${tabs([['오늘 할 일', '–', true], ['완료·보관', '–']])}<div class="sh"><h2>처리 대기</h2></div>${R.skRows(3)}</section>
          ${sec('진행 중', null, '', R.skRows(2))}</div>
        <div class="detail"><section class="pane det" aria-hidden="true"><span class="sk t"></span><span class="sk l"></span><span class="sk s"></span><span class="sk" style="height:120px"></span></section></div>
        <div class="aside"><div class="card"><span class="sk" style="height:160px"></span></div></div></div>`
    }),
    progress: () => page({
      counts: { today: 1, inbox: 1 },
      body: `<div class="split has-aside"><div class="list">${list([PENDING[1]], [{ ...RUNNING[0], sel: true }, RUNNING[1], { f: 'baek', t: '서버 로그 정리', b: ['info', '▶ 진행 중'], m: '백서버 · 3분째' }])}</div>
        <div class="detail">${runDetail()}</div>${aside({ working: 3, waiting: 1 })}</div>`
    }),
    waiting: () => page({
      body: `<div class="split has-aside"><div class="list">${list(PENDING, RUNNING, { sel: 'pay' })}</div>
        <div class="detail">${payDetail()}</div>${aside()}</div>`
    }),
    done: () => page({
      counts: { today: 2 },
      back: '오늘', phoneTitle: '업무 상세',
      actbar: btn('보고·결과물에서 보기', 'primary', { lg: true }),
      body: `<div class="split has-aside show-detail"><div class="list">${list(PENDING.slice(0, 2), RUNNING, { doneCount: 13 })}</div>
        <div class="detail">${homeDetail('done')}</div>${aside({ results: [['baek', '홈페이지 검토', '화면 2 · 문서 1', '방금'], ...RESULTS.slice(1)] })}</div>`,
      overlay: toast({ title: '검토 완료했어요', desc: '홈페이지 검토 · 완료·보관으로 옮김', actions: btn('결과 보기', 'ghost') })
    }),
    error: () => page({
      body: `${R.banner('err', '! 실패한 일 1건', '고객 안내 메일 발송이 멈췄어요. 다시 시도하면 이어서 보내요.', btn('다시 시도', 'secondary'))}
        <div class="split has-aside"><div class="list">${list(PENDING, RUNNING, { sel: 'mail' })}</div>
        <div class="detail">${mailDetail()}</div>${aside()}</div>`,
      overlay: toast({ kind: 'err', title: '메일을 보내지 못했어요', desc: '로그인이 만료됐어요 · 닫을 때까지 보여요', actions: btn('다시 시도', 'ghost') })
    }),
    long: () => page({
      back: '오늘', phoneTitle: '업무 상세',
      actbar: `${btn('다시 요청', 'secondary', { lg: true })}${btn('검토 완료', 'primary', { lg: true })}`,
      body: `<div class="split has-aside show-detail"><div class="list">${list([{ id: 'l', f: 'ryu', t: R.LONG_TITLE, k: '결과 검토', b: ['info', '◎ 검토 대기'], m: '류데이터 · 마감 12월 5일(금) 18:00 · 첨부 4개' }, ...PENDING.slice(0, 2)], RUNNING, { sel: 'l' })}</div>
        <div class="detail">${detail({
          f: 'ryu', title: R.LONG_TITLE, badge: badge('info', '◎ 검토 대기'), meta: '마감 12월 5일(금) 18:00',
          actions: `${btn('검토 완료', 'primary', { icon: 'check' })}${btn('다시 요청')}`,
          body: `<div class="dsec"><h3>최근 보고 <span class="small">14:32</span></h3><div class="quote read"><div class="clamp3">${R.LONG_TEXT}</div><button class="more-link">더 보기 (전체 8줄)</button></div></div>
            <div class="dsec"><h3>첨부 4</h3>${['상담 기록 분류표_2027년1분기_최종_검토본_v3.xlsx', '자주 묻는 질문 답변 초안(법무 확인 필요 3건 표시).docx', '고객 안내 메일 짧은 판.md', '근거 상담 번호 목록.csv'].map((n) => `<div class="fileline" style="margin-top:8px">${ic('file')}<div class="fm"><b>${n}</b><span>사무실 맥북</span></div>${btn('열기', 'ghost')}</div>`).join('')}</div>`
        })}</div>${aside()}</div>`
    }),
    many: () => {
      const more = [
        { f: 'baek', t: '기능 안내 문서 갱신', k: '질문 답변', b: ['wait', '? 질문'], m: '백서버 · 48분 기다림' },
        { f: 'chae', t: '배너 3종 색 확인', k: '결과 검토', b: ['info', '◎ 검토 대기'], m: '채컬러 · 마감 내일' }
      ];
      return page({
        counts: { today: 27, inbox: 128 },
        body: `<div class="hstack">${R.chip('전체 27', true)}${R.chip('실패 2')}${R.chip('승인 9')}${R.chip('질문 6')}${R.chip('검토 10')}<span class="grow"></span>${R.chip(`${ic('filter', 16)} 담당: 전체`)}</div>
          <div class="split has-aside"><div class="list">${list([...PENDING, ...more], [...RUNNING, { f: 'baek', t: '서버 로그 정리', b: ['info', '▶ 진행 중'], m: '백서버 · 3분째' }, { f: 'ryu', t: '매출 표 갱신', b: ['info', '▶ 진행 중'], m: '류데이터 · 40분째' }], { pendCount: 27, more: 22, doneCount: 342, sel: 'pay' })}</div>
          <div class="detail">${payDetail()}</div>${aside({ working: 2, waiting: 2 })}</div>`
      });
    }
  });
})();
