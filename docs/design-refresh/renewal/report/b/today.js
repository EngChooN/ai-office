// B · 오늘의 업무(첫 화면). 대화 중심: 인사 한 줄 → 오늘 처리 카드 → 이어서 하기 → 대화방 → 진행 중 → 결과 카드 → 사무실 가로 그림.
// 폰: 한 칸, 아래 메뉴는 화면 아래 고정 / 태블릿: 오늘 목록 40% + 고른 업무의 대화 / PC: 340 + 대화 / 넓은 PC: 340 + 대화 + 업무·결과 320
// 고른 업무는 대화 맨 위에 '고정 업무 카드'로 붙어 있어 대화가 길어져도 승인·검토 버튼이 묻히지 않는다.
(() => {
  const { ic, face, badge, btn, row, empty, toast, NAME, ROLE } = R;

  const CSS = `<style>
    .today-hello{display:flex;align-items:center;gap:12px;min-width:0}
    .today-hello .hm{flex:1;min-width:0}
    .today-hello b{display:block;font-size:20px;line-height:28px}
    .today-hello span{color:var(--muted);font-size:15px;line-height:22px}
    .today-room{display:flex;gap:12px;align-items:flex-start;padding:14px 16px;border:1px solid var(--line);border-radius:16px;background:var(--surface);min-width:0}
    .today-room .tm{flex:1;min-width:0}
    .today-room .tm b{display:block;font-size:16px;line-height:24px;overflow-wrap:anywhere}
    .today-room .tm span{display:block;font-size:14px;line-height:22px;color:var(--muted);overflow-wrap:anywhere}
    .today-room time{font-size:13px;line-height:20px;color:var(--muted);flex:none}
    .today-rooms{display:flex;flex-direction:column;gap:8px;padding:4px 12px 12px}
    .today-res{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,220px),1fr));gap:12px;padding:4px 12px 12px}
    .today-rc{border:1px solid var(--line);border-radius:16px;overflow:hidden;background:var(--surface);min-width:0;display:flex;flex-direction:column}
    .today-rc .pv-shot{aspect-ratio:auto;height:120px}
    .today-rc .rb{padding:12px 14px;display:flex;flex-direction:column;gap:4px;min-width:0}
    .today-rc .rb b{font-size:15px;line-height:22px;overflow-wrap:anywhere}
    .today-rc .rb span{font-size:13px;line-height:20px;color:var(--muted)}
    .today-rc .btn{align-self:flex-start;margin-top:4px}
    .today-pin{position:sticky;top:0;z-index:2;background:var(--surface);border:1px solid var(--primary);border-radius:16px;padding:16px;box-shadow:0 6px 16px rgba(43,37,54,.08);display:flex;flex-direction:column;gap:8px;min-width:0}
    .today-pin .pt{font-size:13px;line-height:20px;font-weight:700;color:var(--primary)}
    .today-pin h2{font-size:22px;line-height:30px;margin:0;overflow-wrap:anywhere}
    .today-pin .pa{display:flex;gap:8px;flex-wrap:wrap}
    .today-conv{display:flex;flex-direction:column;gap:16px;min-width:0}
    .today-day{text-align:center;font-size:13px;line-height:20px;color:var(--muted)}
    .today-office{display:flex;flex-direction:column;gap:8px}
    .today-office .map{height:96px}
    @media (min-width:1400px){ .today-office .map{height:144px} }
  </style>`;

  const PENDING = [
    { id: 'mail', f: 'ryu', t: '고객 안내 메일 발송', k: '다시 시도', b: ['err', '! 실패'], m: '류데이터 · 25분 전 실패' },
    { id: 'pay', f: 'pyo', t: '결제 모듈 설치', k: '권한 승인', b: ['wait', '⏳ 승인 대기'], m: '표테스트 · 1시간 12분 기다림' },
    { id: 'home', f: 'baek', t: '홈페이지 검토', k: '결과 검토', b: ['info', '◎ 검토 대기'], m: '백서버 · 마감 오늘 18:00' }
  ];
  const RUNNING = [
    { f: 'chae', t: '랜딩 시안 정리', b: ['info', '▶ 진행 중'], m: '채컬러 · 12분째 · 최근 14:05' },
    { f: 'pyo', t: '출시 준비 기획', b: ['info', '▶ 진행 중'], m: '표테스트 · 2/3단계 · 최근 13:58' }
  ];
  const ROOMS = [
    ['baek', '홈페이지 개편 방', '백서버: 바뀐 화면 2장 올렸어요. 확인 부탁드려요.', '14:32'],
    ['chae', '디자인 팀', '채컬러: 시안 3번 색을 조금 더 밝게 할게요.', '14:05'],
    ['ryu', '류데이터와 1:1', '류데이터: 메일 서비스 로그인이 만료됐어요.', '13:53']
  ];
  const RESULTS = [
    ['baek', '홈페이지 검토', '화면 2 · 문서 1', '오늘 14:32', true],
    ['ryu', '주간 매출 요약', '보고 · 첨부 없음', '오늘 11:40', false],
    ['chae', '로그인 화면 수정', '화면 2', '어제 17:20', true]
  ];

  const hello = (n) => `<div class="today-hello">${face('chae', 40)}<div class="hm"><b>${n ? `오늘 처리할 일이 ${n}건 있어요` : '오늘은 처리할 일이 없어요'}</b><span>12월 3일 목요일 · 예시 자료</span></div></div>`;
  const pane = (title, n, note, inner) => R.sec(title, n, note, inner);
  const continueCard = () => `<div class="card"><div class="lbl-s">작성하던 업무 지시 · 이어서 하기</div><h4>주간 보고서 정리 요청</h4>
      <div class="small muted">류데이터에게 · ${R.saved('ok')}</div><div class="act">${btn('이어서 하기', 'primary')}${btn('지우기', 'ghost')}</div></div>`;
  const rooms = (list = ROOMS) => pane('대화방', list.length, '최근 대화', `<div class="today-rooms">${list.map(([f, t, d, w]) => `<div class="today-room">${face(f, 40)}<div class="tm"><b>${t}</b><span>${d}</span></div><time>${w}</time></div>`).join('')}</div>`);
  const shot = (pic) => pic
    ? `<div class="pv-shot"><i class="n"></i><i class="h"></i><i class="l"></i><i class="l s"></i></div>`
    : `<div class="pv-shot" style="justify-content:center;align-items:center;color:var(--muted);font-size:13px">보고 글만 있어요</div>`;
  const results = (list = RESULTS) => pane('최근 결과', null, '<button class="more-link">보고·결과물 ›</button>', `<div class="today-res">${list.map(([f, t, k, w, pic]) => `<div class="today-rc">${shot(pic)}<div class="rb"><b>${t}</b><span>${NAME[f]} · ${k} · ${w}</span>${btn('결과 보기', 'secondary')}</div></div>`).join('')}</div>`);
  const office = (working = 2, waiting = 1) => `<div class="card today-office"><div class="between"><h3 class="ctitle" style="font-size:17px;line-height:24px">사무실</h3><button class="more-link">사무실 보기 ›</button></div>
      ${R.map()}<div class="hstack small muted"><span>▶ 일하는 중 ${working}</span><span>⏳ 확인 필요 ${waiting}</span><span>쉬는 중 ${4 - working - waiting}</span></div></div>`;

  const list = (pend, run, o = {}) => `${hello(o.pendCount ?? pend.length)}
    <section class="pane">
      ${R.tabs([['오늘 처리', o.pendCount ?? pend.length, true], ['완료·보관', o.doneCount ?? 12]])}
      ${pend.length ? R.rows(pend.map((p) => ({ ...p, sel: p.id === o.sel }))) : `<div class="pane-pad muted">✓ 지금 처리할 일이 없어요.</div>`}
      ${o.more ? `<div class="pane-pad" style="padding-top:0"><button class="more-link">모두 보기 ${o.more}건 ›</button></div>` : ''}
    </section>
    ${o.noContinue ? '' : continueCard()}
    ${rooms(o.rooms)}
    <div class="ph-only stack">${pane('진행 중', run.length, 'AI가 하는 일', run.length ? R.rows(run) : '<div class="pane-pad muted">지금 일하는 직원이 없어요.</div>')}${results(o.results)}${office(o.working, o.waiting)}</div>`;

  const aside = (run, o = {}) => `<div class="aside pc-only">${pane('진행 중', run.length, 'AI가 하는 일', run.length ? R.rows(run) : '<div class="pane-pad muted">지금 일하는 직원이 없어요.</div>')}${o.noResults ? '' : results(o.results)}${office(o.working, o.waiting)}</div>`;

  const bub = (who, text, time, att = '') => who === 'me'
    ? `<div class="bub me"><div class="who"><b>나</b> · ${time}</div><div class="body">${text}</div></div>`
    : `<div class="bub staff"><div class="who">${face(who, 28)}<b>${NAME[who]}</b> ${ROLE[who]} · ${time}</div><div class="body">${text}${att ? `<div class="att">${att}</div>` : ''}</div></div>`;
  const file = (n) => `<span class="chip-file">${ic('file', 16)}${n}</span>`;

  // 고른 업무의 대화 + 위 고정 업무 카드
  const conv = (o) => `<section class="pane det">
      <div class="crumb">오늘의 업무 ${ic('chev', 12)} ${o.crumb || '오늘 처리'} ${ic('chev', 12)} ${o.room}</div>
      <div class="today-pin"><div class="pt">📌 이 대화의 업무</div><div class="hstack">${o.badge}<span class="small muted">${NAME[o.f]} · ${o.meta}</span></div>
        <h2>${o.title}</h2>${o.extra || ''}<div class="pa">${o.actions}</div></div>
      <div class="today-conv"><div class="today-day">오늘</div>${o.talk}</div>
      <div class="pc-only">${R.composer(`${NAME[o.f]}에게 답장`)}</div>
    </section>`;

  const homeConv = (done) => conv({
    f: 'baek', room: '홈페이지 개편 방', title: '홈페이지 검토', crumb: done ? '완료·보관' : '오늘 처리',
    badge: done ? badge('ok', '✓ 검토 완료') : badge('info', '◎ 검토 대기'), meta: done ? '오늘 14:40 완료' : '마감 오늘 18:00',
    extra: done ? `<div class="donebox"><div class="dh">✓ 검토를 끝냈어요</div><div class="dd">완료·보관으로 옮겼어요. 결과는 보고·결과물에 모여 있어요.</div></div>` : '',
    actions: done ? `${btn('보고·결과물에서 보기', 'primary')}${btn('대화 계속')}` : `${btn('검토 완료', 'primary', { icon: 'check' })}${btn('다시 요청')}${btn('결과 보기', 'ghost')}`,
    talk: `${bub('me', '첫 화면 문구를 쉬운 말로 바꾸고 폰·PC에서 깨지지 않는지 확인해 주세요.', '13:10')}
      ${bub('baek', '첫 화면 문구를 바꾸고 390·1440 폭에서 확인했어요. 바뀐 화면 2장과 정리 문서를 첨부합니다.', '14:32', `${file('home-1440.png')}${file('home-390.png')}${file('바뀐 문구 정리.md')}`)}
      ${done ? bub('me', '좋아요. 검토 완료할게요.', '14:40') : ''}`
  });
  const payConv = () => conv({
    f: 'pyo', room: '표테스트와 1:1', title: '결제 모듈 설치', badge: badge('wait', '⏳ 승인 대기'), meta: '1시간 12분 기다림',
    extra: `<div class="quote">표테스트가 <b>사무실 맥북</b>에서 결제 모듈 설치 명령을 실행하려고 해요. 파일이 추가되고 설치 파일(약 12MB)을 받아요. 돈이 나가는 일은 없어요.</div>`,
    actions: `${btn('승인', 'primary')}${btn('반려')}${btn('앞으로 자동 승인', 'ghost')}`,
    talk: `${bub('me', '결제 화면 시험할 수 있게 준비해 주세요.', '12:50')}${bub('pyo', '시험하려면 결제 모듈을 설치해야 해요. 설치 명령을 실행해도 될까요? <b>npm install @pay/checkout</b>', '13:02')}`
  });
  const mailConv = () => conv({
    f: 'ryu', room: '류데이터와 1:1', title: '고객 안내 메일 발송', badge: badge('err', '! 실패'), meta: '25분 전 실패',
    extra: `<div class="failbox"><b>! 메일을 보내지 못했어요</b><div class="small">메일 서비스 로그인이 만료됐어요. 다시 로그인한 뒤 다시 시도하면 이어서 보내요. 이미 보낸 120통은 다시 보내지 않아요.</div></div><div class="progress"><i style="width:40%"></i></div><div class="small muted">300통 중 120통 보냄 · 사무실 맥북</div>`,
    actions: `${btn('다시 시도', 'primary', { icon: 'retry' })}${btn('이 일 멈추기', 'ghost')}`,
    talk: `${bub('me', '신규 가입 고객에게 안내 메일 보내 주세요.', '13:38')}${bub('ryu', '120통 보냈는데 메일 서비스 로그인이 만료돼서 멈췄어요. 다시 로그인해 주시면 이어서 보낼게요.', '13:53')}`
  });
  const runConv = () => conv({
    f: 'chae', room: '디자인 팀', title: '랜딩 시안 정리', crumb: '진행 중', badge: badge('info', '▶ 진행 중'), meta: '12분째 · 최근 14:05',
    extra: `<div class="progress"><i style="width:66%"></i></div><div class="small muted">2/3단계 · 다음: 폰 화면 확인</div>`,
    actions: `${btn('멈추기', 'secondary', { icon: 'pause' })}`,
    talk: `${bub('me', '랜딩 시안 3종 색이랑 글자 크기 맞춰 주세요.', '13:53')}${bub('chae', '시안 1·2는 맞췄어요. 지금 시안 3 정리 중이에요.', '14:05')}`
  });

  const head = { active: 'today', title: '오늘의 업무', sub: '12월 3일 목요일 · 예시 자료', actions: `<div class="inp" style="width:240px;height:48px">${ic('search', 16)}<span class="ph">업무·직원·대화 찾기</span></div>${btn('새 업무', 'primary', { icon: 'plus' })}` };
  const page = (o) => R.shell({ ...head, ...o, body: CSS + o.body });

  R.page('today', {
    empty: () => page({
      counts: { today: 0, inbox: 0 },
      body: `<div class="split has-aside"><div class="list">${hello(0)}
          ${empty({ f: 'chae', title: '직원에게 첫 일을 맡겨 보세요', desc: '대화하듯 적으면 돼요. 처리할 일과 진행 상황이 여기에 모여요.', action: `<div class="chiprow" style="justify-content:center;margin-top:16px">${R.chip('주간 매출 요약해 줘')}${R.chip('홈페이지 문구 검토해 줘')}</div>${btn('새 업무', 'primary', { icon: 'plus' })}` })}
          ${rooms([['chae', '채컬러와 1:1', '아직 대화가 없어요. 인사를 건네 보세요.', '']])}</div>
        <div class="detail pc-only"><section class="pane det"><h2 class="ctitle">업무를 고르면 그 대화가 여기에 열려요</h2><p class="muted" style="margin:0">맨 위에 업무 카드가 고정돼서 승인·검토 버튼을 바로 누를 수 있어요. 끝난 일은 보고·결과물에 모여요.</p>${R.composer('채컬러에게 첫 지시 적기')}</section></div>
        ${aside([], { working: 0, waiting: 0, noResults: true })}</div>`
    }),
    loading: () => page({
      body: `${R.loading('오늘 할 일과 대화를 불러오는 중…')}<div class="split has-aside"><div class="list">
          <section class="pane"><div class="sh"><h2>오늘 처리</h2></div>${R.skRows(3)}</section>
          <section class="pane"><div class="sh"><h2>대화방</h2></div>${R.skRows(2)}</section></div>
        <div class="detail"><section class="pane det" aria-hidden="true"><span class="sk t"></span><span class="sk l"></span><span class="sk" style="height:96px"></span><span class="sk s"></span><span class="sk" style="height:96px"></span></section></div>
        <div class="aside pc-only"><div class="card"><span class="sk" style="height:144px"></span></div></div></div>`
    }),
    progress: () => page({
      counts: { today: 1, inbox: 1 },
      body: `<div class="split has-aside"><div class="list">${list([PENDING[1]], [{ ...RUNNING[0], sel: true }, RUNNING[1], { f: 'baek', t: '서버 로그 정리', b: ['info', '▶ 진행 중'], m: '백서버 · 3분째' }], { working: 3 })}</div>
        <div class="detail">${runConv()}</div>${aside([{ ...RUNNING[0], sel: true }, RUNNING[1], { f: 'baek', t: '서버 로그 정리', b: ['info', '▶ 진행 중'], m: '백서버 · 3분째' }], { working: 3, waiting: 1 })}</div>`
    }),
    waiting: () => page({
      body: `<div class="split has-aside"><div class="list">${list(PENDING, RUNNING, { sel: 'pay' })}</div>
        <div class="detail">${payConv()}</div>${aside(RUNNING)}</div>`
    }),
    done: () => page({
      counts: { today: 2 },
      back: '오늘', phoneTitle: '홈페이지 개편 방',
      actbar: btn('보고·결과물에서 보기', 'primary', { lg: true }),
      body: `<div class="split has-aside show-detail"><div class="list">${list(PENDING.slice(0, 2), RUNNING, { doneCount: 13 })}</div>
        <div class="detail">${homeConv(true)}</div>${aside(RUNNING, { results: [['baek', '홈페이지 검토', '화면 2 · 문서 1', '방금', true], ...RESULTS.slice(1)] })}</div>`,
      overlay: toast({ title: '검토 완료했어요', desc: '홈페이지 검토 · 완료·보관으로 옮김', actions: btn('결과 보기', 'ghost') })
    }),
    error: () => page({
      body: `${R.banner('err', '! 실패한 일 1건', '고객 안내 메일 발송이 멈췄어요. 다시 시도하면 이어서 보내요.', btn('다시 시도', 'secondary'))}
        <div class="split has-aside"><div class="list">${list(PENDING, RUNNING, { sel: 'mail' })}</div>
        <div class="detail">${mailConv()}</div>${aside(RUNNING)}</div>`,
      overlay: toast({ kind: 'err', title: '메일을 보내지 못했어요', desc: '로그인이 만료됐어요 · 닫을 때까지 보여요', actions: btn('다시 시도', 'ghost') })
    }),
    long: () => page({
      back: '오늘', phoneTitle: '류데이터와 1:1',
      actbar: `${btn('다시 요청', 'secondary', { lg: true })}${btn('검토 완료', 'primary', { lg: true })}`,
      body: `<div class="split has-aside show-detail"><div class="list">${list([{ id: 'l', f: 'ryu', t: R.LONG_TITLE, k: '결과 검토', b: ['info', '◎ 검토 대기'], m: '류데이터 · 마감 12월 5일(금) 18:00 · 첨부 4개' }, ...PENDING.slice(0, 2)], RUNNING, { sel: 'l' })}</div>
        <div class="detail">${conv({
          f: 'ryu', room: '류데이터와 1:1', title: R.LONG_TITLE, badge: badge('info', '◎ 검토 대기'), meta: '마감 12월 5일(금) 18:00',
          actions: `${btn('검토 완료', 'primary', { icon: 'check' })}${btn('다시 요청')}`,
          talk: `${bub('me', '상담 기록 정리해서 자주 묻는 질문 답변 초안 만들어 주세요.', '어제 16:10')}
            <div class="bub staff"><div class="who">${face('ryu', 28)}<b>${NAME.ryu}</b> ${ROLE.ryu} · 14:32</div><div class="body"><div class="clamp3">${R.LONG_TEXT}</div><button class="more-link">더 보기 (전체 8줄)</button>
              <div class="att">${['상담 기록 분류표_2027년1분기_최종_검토본_v3.xlsx', '자주 묻는 질문 답변 초안(법무 확인 필요 3건 표시).docx', '고객 안내 메일 짧은 판.md', '근거 상담 번호 목록.csv'].map(file).join('')}</div></div></div>`
        })}</div>${aside(RUNNING)}</div>`
    }),
    many: () => {
      const more = [
        { f: 'baek', t: 'API 문서 갱신', k: '질문 답변', b: ['wait', '? 질문'], m: '백서버 · 48분 기다림' },
        { f: 'chae', t: '배너 3종 색 확인', k: '결과 검토', b: ['info', '◎ 검토 대기'], m: '채컬러 · 마감 내일' }
      ];
      const run = [...RUNNING, { f: 'baek', t: '서버 로그 정리', b: ['info', '▶ 진행 중'], m: '백서버 · 3분째' }, { f: 'ryu', t: '매출 표 갱신', b: ['info', '▶ 진행 중'], m: '류데이터 · 40분째' }];
      return page({
        counts: { today: 27, inbox: 128 },
        body: `<div class="chiprow">${R.chip('전체 27', true)}${R.chip('실패 2')}${R.chip('승인 9')}${R.chip('질문 6')}${R.chip('검토 10')}${R.chip(`${ic('filter', 16)} 담당: 전체`)}</div>
          <div class="split has-aside"><div class="list">${list([...PENDING, ...more], run, { pendCount: 27, more: 22, doneCount: 342, sel: 'pay', rooms: [...ROOMS, ['pyo', 'QA 팀', '표테스트: 결제 시험 준비 중이에요.', '13:02'], ['ryu', '데이터 팀', '류데이터: 매출 표 갱신 40분째예요.', '12:40']] })}</div>
          <div class="detail">${payConv()}</div>${aside(run, { working: 2, waiting: 2 })}</div>`
      });
    }
  });
})();
