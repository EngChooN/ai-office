// A · 직원 패널(대화·결재 탭). 직원을 누르면 본문 위에 겹치지 않고 목록 옆 칸에 열린다.
// 폰: 패널 전체 화면(뒤로=직원) / 태블릿: 직원 목록 42% + 패널 / PC: 직원 목록 320 + 패널 (+ 넓은 PC 이 직원의 지금 일 240)
// 처리 대기 = 결재 탭 '기다리는 결재'(대화 탭 위에는 띠로 요약), 완료·보관 = 결재 탭 '내가 내린 결재'(필터 전체/승인/반려/답변/자동).
(() => {
  const { ic, face, badge, btn, empty, toast, NAME, ROLE } = R;

  const CSS = `<style>
    .staff-panel-ph{display:flex;gap:12px;align-items:center;padding:16px;min-width:0}
    .staff-panel-ph .av{border-radius:12px}
    .staff-panel-ph .pm{flex:1;min-width:0}
    .staff-panel-ph .pm b{display:block;font-size:18px;line-height:26px}
    .staff-panel-ph .pm span{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
    .staff-panel-ph .pa{display:flex;gap:8px;flex-wrap:wrap}
    @media (max-width:767px){.staff-panel-ph .pa{display:none}}
    .staff-panel-tabs{padding:0 16px 8px} /* 판 가장자리에서 띄우기(대표 12-04) */
    .staff-panel-log{display:flex;flex-direction:column;gap:16px;padding:16px;min-width:0}
    @media (min-width:768px){ .detail>.staff-panel-room{height:calc(100vh - 152px)} }
    @media (max-width:767px){ .staff-panel-tabs{overflow:visible;-webkit-mask-image:none;mask-image:none} .staff-panel-tabs.hscroll>.tabs{width:100%;background:var(--fill);padding:2px;gap:0} .staff-panel-tabs.hscroll>.tabs .tab:not(.on){background:none;-webkit-backdrop-filter:none;backdrop-filter:none} .staff-panel-tabs .tab{flex:1 1 auto;padding:0 6px} }
    .staff-panel-strip{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:10px 16px;background:var(--waitbg);color:var(--wait);font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);border-top:0}
    .staff-panel-strip .grow{min-width:140px}
    .staff-panel-run{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:10px 16px;background:var(--sel);color:var(--press);font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px)}
    .staff-panel-run .grow{min-width:140px}
    .staff-panel-seg{display:flex;gap:8px;flex-wrap:wrap;padding:12px 16px}
    .staff-panel-card{border:0;border-radius:var(--r-in);box-shadow:inset 4px 0 0 var(--wait);padding:12px 12px 12px 16px;margin:0 16px 12px;display:flex;flex-direction:column;gap:8px;background:var(--surface2)}
    .staff-panel-card .act{display:flex;gap:8px;flex-wrap:wrap}
    .staff-panel-sub{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);font-weight:700;color:var(--muted);padding:8px 16px 6px;border-top:1px solid var(--line);background:var(--surface2)}
    .staff-panel-sub.wait{color:var(--wait);background:var(--waitbg)}
    .staff-panel-tabs .tabs{align-items:center}
    .staff-panel-tabs .tab.adv-tab{margin-left:auto;color:var(--muted);font-weight:600}
    .staff-panel-ph .pa{position:relative}
    .staff-panel-ph .pa .iconbtn{width:40px;height:40px}
    .staff-panel-ph .pa .iconbtn.on{background:var(--fill);color:var(--text)}
    .staff-panel-pop{position:absolute;top:calc(100% + 4px);right:0;z-index:20;width:264px;background:var(--surface);border:0;border-radius:var(--r-card);box-shadow:var(--shadow-win);padding:6px}
    .staff-panel-mi{display:flex;align-items:center;gap:10px;width:100%;min-height:48px;padding:6px 12px;border:0;border-radius:var(--r-pill);background:none;font:inherit;font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px);color:var(--text);text-align:left}
    .staff-panel-mi .mm{flex:1;min-width:0;display:flex;flex-direction:column}
    .staff-panel-mi .mm span{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
    .staff-panel-mi .cb{flex:none;width:20px;height:20px;border-radius:6px;border:2px solid var(--input);display:inline-flex;align-items:center;justify-content:center;font-size:max(var(--fs-min),12px);font-weight:800;color:#fff}
    .staff-panel-mi .cb.on{background:var(--primary);border-color:var(--primary)}
    .staff-panel-mi.danger{color:var(--err);font-weight:650}
    .staff-panel-mdiv{height:1px;background:var(--line);margin:4px 0}
    .staff-panel-mnote{display:flex;align-items:flex-start;gap:8px;margin:4px 2px 4px;padding:8px 10px;border-radius:var(--r-in);background:var(--surface2);color:var(--muted);font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px)}
    .staff-panel-mnote .ic{flex:none;margin-top:1px}
    .staff-panel-sheet{position:fixed;inset:0;z-index:30;background:rgba(0,0,0,.36);display:flex;align-items:flex-end}
    .staff-panel-sheet .sh-in{width:100%;background:var(--surface);border-radius:var(--r-card) var(--r-card) 0 0;box-shadow:var(--shadow-win);padding:8px 8px 34px}
    .staff-panel-sheet h2{font-size:18px;line-height:26px;margin:0 8px 8px}
    .staff-panel-sheet .staff-panel-mi{font-size:16px;line-height:24px;padding:8px}
    .staff-panel-sheet .staff-panel-mi .mm span{font-size:16px;line-height:24px}
    .staff-panel-help{display:inline-block;align-self:flex-start}
    .staff-panel-help>summary{list-style:none;display:inline-flex;align-items:center;gap:4px;min-height:32px;padding:0 12px;border-radius:999px;background:var(--surface);border:0;color:var(--press);font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);font-weight:650;cursor:pointer}
    .staff-panel-help>summary::-webkit-details-marker{display:none}
    .staff-panel-help ul{margin:6px 0 0;padding:8px 12px;list-style:none;background:var(--surface);border:0;border-radius:var(--r-in);font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);color:var(--text)}
    .staff-panel-help ul span{color:var(--muted)}
    @media (max-width:767px){
      .staff-panel-help>summary{min-height:48px;font-size:16px;padding:0 14px}
      .staff-panel-help ul{font-size:16px;line-height:24px}
      .staff-panel-run{font-size:16px;line-height:24px}
    }
    .staff-panel-tabs .tab.adv-tab .al{display:inline-flex;align-items:center;height:22px;padding:0 8px;border-radius:999px;background:var(--fill);color:var(--text);font-size:max(var(--fs-min),12px)}
  </style>`;

  const ST = { work: ['info', '▶ 일하는 중'], wait: ['wait', '⏳ 확인 필요'], rest: ['neutral', '– 쉬는 중'], err: ['err', '! 문제 생김'] };
  const staffList = (sel, o = {}) => `<section class="pane"><div class="sh"><h2>직원 <span class="n">${o.total ?? 4}</span></h2><button class="more-link">＋ 새 직원</button></div>
      ${o.tools || ''}
      ${R.rows((o.rows || [['pyo', 'wait', '결제 기능에 필요한 도구 설치 승인 요청'], ['ryu', 'work', '주간 매출 요약 · 12분째'], ['baek', 'work', '서버 로그 정리 · 3분째'], ['chae', 'rest', '최근: 로그인 화면 수정']]).map(([k, s, m]) => ({ f: k, t: NAME[k], k: ROLE[k], b: ST[s], m, sel: k === sel })))}
      ${o.more ? `<div class="pane-pad" style="border-top:1px solid var(--line);padding-top:8px;padding-bottom:8px"><button class="more-link">${o.more}</button></div>` : ''}</section>`;

  // ⋯ 메뉴(fill-spec B1①): 매뉴얼대로 일 시키기 / 지시·보고만 보기 / 대화 기록 저장하기 / ─ / 퇴사시키기…
  // 입력창 ＋ 메뉴(파일 붙이기·매뉴얼대로 시키기·고급: 명령어 목록)는 chat · plus-menu와 같음 — 이 칸에 따로 그리지 않음
  // o.work: 업무 모드 — 꾸미기 성격인 '생김새 바꾸기'를 숨기고 메뉴 아래에 이유·끄는 곳 한 줄
  const menuItems = (o = {}) => `<button class="staff-panel-mi" role="menuitem">${ic('book', 18)}<span class="mm">매뉴얼대로 일 시키기</span></button>
      <button class="staff-panel-mi" role="menuitemcheckbox" aria-checked="false"><span class="cb"></span><span class="mm">지시·보고만 보기<span>도구를 쓴 기록은 숨겨요</span></span></button>
      <button class="staff-panel-mi" role="menuitem">${ic('download', 18)}<span class="mm">대화 기록 저장하기</span></button>
      ${o.work ? '' : `<button class="staff-panel-mi" role="menuitem">${ic('edit', 18)}<span class="mm">생김새 바꾸기</span></button>`}
      <div class="staff-panel-mdiv" role="separator"></div>
      <button class="staff-panel-mi danger" role="menuitem">${ic('trash', 18)}<span class="mm">퇴사시키기…</span></button>
      ${o.work ? `<div class="staff-panel-mnote" role="note">${ic('eye', 16)}<span>업무 모드라 생김새 바꾸기는 숨겨 두었어요 · <span style="white-space:nowrap">설정 › 일반</span>에서 끌 수 있어요</span></div>` : ''}`;
  const menuPop = (k, o) => `<div class="staff-panel-pop" role="menu" aria-label="${NAME[k]}에게 더 할 일">${menuItems(o)}</div>`;
  const menuSheet = (k, o) => `<div class="staff-panel-sheet ph-only"><div class="sh-in" role="menu" aria-label="${NAME[k]}에게 더 할 일"><div class="grab"></div><h2>${NAME[k]}에게 더 할 일</h2>${menuItems(o)}</div></div>`;
  // 도우미 칩(fill-spec §4-4): 누르면 '도우미가 하는 일' 2줄
  const helpers = (open) => `<details class="staff-panel-help"${open ? ' open' : ''}><summary>${ic('people', 16)}도우미 2명 ${ic('down', 14)}</summary><ul><li>• 지난주 매출 표 읽기 <span>· 1분째</span></li><li>• 지역별 합계 비교 <span>· 40초째</span></li></ul></details>`;

  const panel = (k, tab, inner, o = {}) => `<section class="pane${tab === 'chat' ? ' room staff-panel-room' : ''}" aria-label="${NAME[k]} 패널">
      <div class="staff-panel-ph">${face(k, 48)}<div class="pm"><b>${NAME[k]}</b><span>${ROLE[k]} · ${o.status || '▶ 일하는 중'}</span></div><div class="pa">${btn('일 시키기')}<button class="iconbtn${o.menu ? ' on' : ''}" aria-label="더 할 일" aria-haspopup="menu"${o.menu ? ' aria-expanded="true"' : ''}>${ic('more')}</button><button class="iconbtn" aria-label="닫기">${ic('close')}</button>${o.menu ? menuPop(k, { work: o.work }) : ''}</div></div>
      <div class="staff-panel-tabs hscroll">${R.tabs([['대화', null, tab === 'chat'], ['결재', o.waitN ?? 0, tab === 'approve'], ['소개', null]]).replace(/<\/div>$/, `<button class="tab adv-tab pc-only" aria-haspopup="menu" aria-label="고급: 도구·바뀐 파일"><span class="al">고급</span>도구·바뀐 파일 ${ic('down', 14)}</button><button class="tab ph-only" role="tab">바뀐 파일</button><button class="tab ph-only" role="tab">도구</button></div>`)}</div>
      ${inner}</section>`;

  const staffBub = (k, t, time = '14:05', extra = '') => `<div class="bub staff"><div class="who">${face(k, 24)}<b>${NAME[k]}</b><span>${time}</span></div><div class="body">${t}</div>${extra}</div>`;
  const meBub = (t, time = '14:00', extra = '') => `<div class="bub me"><div class="who"><span>${time}</span><b>나</b></div><div class="body">${t}</div>${extra}</div>`;
  const chatTab = (log, o = {}) => `${o.top || ''}<div class="room-scroll"><div class="staff-panel-log">${log}</div></div><div class="room-foot staff-panel-foot">${o.foot || ''}${R.roomInput({ ph: o.ph || `${o.name || '류데이터'}에게 지시하기`, mode: false, disabled: o.disabled, hint: o.hint })}</div>`;

  const approveCard = (o = {}) => `<div class="staff-panel-card"><div class="hstack">${o.badge || badge('wait', '⏳ 승인 대기')}<span class="small muted">${o.wait || '1시간 12분 기다림 · 사무실 맥북'}</span></div>
      <b>${o.title || '결제 기능에 필요한 도구 설치'}</b><div class="small">${o.desc || '프로젝트 폴더에 결제 기능 파일이 추가돼요(약 12MB). 돈이 나가거나 외부로 보내는 일은 없어요.'}</div>
      ${o.impact === false ? '' : R.impact(o.impact || ['폴더에 파일 추가 · 약 12MB', '돈·외부 전송 없음'])}
      ${o.extra || ''}<div class="act">${o.act ?? `${btn('승인', 'primary')}${btn('반려')}`}</div>${o.auto === false ? '' : R.autoRule(o.auto || '표테스트의 설치')}</div>`;
  const HIST = [
    { f: 'pyo', t: '데이터 폴더 읽기', k: '승인함', b: ['ok', '✓ 승인'], m: '오늘 10:12 · 내가 결정' },
    { f: 'pyo', t: '테스트 서버 끄기', k: '반려함', b: ['neutral', '↩ 반려'], m: '어제 18:02 · “내일 아침에”' },
    { f: 'pyo', t: '브라우저 열기', k: '자동 승인', b: ['ok', '✓ 자동'], m: '어제 15:40 · 규칙: 읽기만' }
  ];
  const approveTab = (o = {}) => `<div class="staff-panel-seg">${R.chip(`기다리는 결재 ${o.waitN ?? 1}`, !o.hist)}${R.chip(`내가 내린 결재 ${o.histN ?? 23}`, !!o.hist)}</div>
      ${o.hist ? `<div class="staff-panel-seg" style="padding-top:0">${['전체', '승인', '반려', '답변', '자동'].map((t, i) => R.chip(t, i === 0)).join('')}</div>${o.histBody ?? R.rows(o.rows || HIST)}`
        : (o.waitBody ?? `<div class="staff-panel-sub wait">처리 대기 · 오래된 순</div><div style="padding-top:12px">${approveCard(o.card)}</div>`)}
      ${o.more ? `<div class="pane-pad" style="border-top:1px solid var(--line);padding-top:8px;padding-bottom:8px"><button class="more-link">${o.more}</button></div>` : ''}`;

  const aside = (k, o = {}) => `<div class="aside"><div class="card"><div class="lbl-s">${NAME[k]} · 지금 하는 일</div><div class="small">${o.now || '▶ 주간 매출 요약 · 12분째 · 최근 14:05'}</div><div class="progress" style="margin-top:8px"><i style="width:${o.pct ?? 66}%"></i></div><div class="small muted" style="margin-top:4px">${o.step || '2/3단계'}</div></div>
      <div class="card"><div class="lbl-s">오늘</div><div class="small">✓ 끝낸 일 ${o.fin ?? 3}건 · 보고 ${o.rep ?? 2}건</div><button class="more-link">보고·결과물 ›</button></div></div>`;

  const head = {
    active: 'staff-panel', title: '직원', sub: '직원을 누르면 옆에 패널이 열려요 · 예시 자료',
    actions: `<div class="inp" style="width:220px;height:40px">${ic('search', 16)}<span class="ph">이름·직무 찾기</span></div>${btn('＋ 새 직원', 'primary')}`
  };
  const page = (k, o) => R.shell({ ...head, back: '직원', phoneTitle: NAME[k], phoneActions: `<button class="iconbtn" aria-label="일 시키기">${ic('plus')}</button><button class="iconbtn" aria-label="더 할 일" aria-haspopup="menu">${ic('more')}</button>`, ...o, body: CSS + o.body });
  const split = (sel, pnl, side) => `<div class="split has-aside show-detail"><div class="list">${staffList(sel)}</div><div class="detail">${pnl}</div>${side}</div>`;

  R.page('staff-panel', {
    empty: () => page('chae', {
      body: split('chae', panel('chae', 'chat', chatTab(`<div class="empty" style="border:0;background:none;padding:24px 8px">${face('chae', 48)}<h4>아직 기록이 없어요</h4><p>아래 칸에 첫 지시를 적어 보세요. 채컬러가 하는 일과 보고가 여기에 쌓여요.</p>
          <div class="chiprow" style="justify-content:center;margin-top:16px">${R.chip('로그인 화면 시안 3개 만들어 줘')}${R.chip('배너 색 맞춰 줘')}</div></div>`, { name: '채컬러' }), { status: '– 쉬는 중' }),
        `<div class="aside"><div class="card"><div class="lbl-s">채컬러 · 지금 하는 일</div><div class="small">– 쉬는 중 · 맡은 일 없음</div><div class="act">${btn('일 시키기', 'primary')}</div></div></div>`)
    }),
    loading: () => page('ryu', {
      body: split('ryu', panel('ryu', 'chat', `${'<div class="pane-pad">' + R.loading('이전 기록을 불러오는 중…') + '</div>'}<div class="room-scroll" aria-hidden="true"><div class="staff-panel-log">
          <div class="hstack"><span class="sk av"></span><span class="sk" style="width:55%;height:44px"></span></div><div class="hstack" style="justify-content:flex-end"><span class="sk" style="width:40%;height:36px"></span></div><div class="hstack"><span class="sk av"></span><span class="sk" style="width:65%;height:66px"></span></div></div></div>
          <div class="room-foot staff-panel-foot">${R.roomInput({ ph: '기록을 불러오면 보낼 수 있어요', mode: false, disabled: true })}</div>`), `<div class="aside"><div class="card"><span class="sk l"></span><span class="sk s" style="margin-top:10px"></span></div></div>`)
    }),
    progress: () => page('ryu', {
      body: split('ryu', panel('ryu', 'chat', chatTab(`${meBub('주간 매출 요약해 주세요. 지난주와 비교도요.', '13:53')}
          ${staffBub('ryu', '매출 표 7개를 읽었어요. 지금 지난주와 비교하는 중이에요.', '14:05')}
          <div class="chat-line small muted" style="align-self:center">${face('ryu', 20)} 류데이터가 보고 쓰는 중…</div>`, {
          top: `<div class="staff-panel-run">${badge('info', '▶ 진행 중')}<span class="grow">주간 매출 요약 · 12분째 · 최근 14:05</span>${btn('멈추기', 'ghost', { icon: 'pause' })}<div style="flex:1 0 100%">${helpers(true)}</div></div>`,
          hint: true,
          foot: `<div class="hstack small muted"><span>일하는 중이에요. 보낼 때:</span>${R.chip('끝나면 보내기', true)}${R.chip('지금 끼어들기')}</div>` })), aside('ryu'))
    }),
    waiting: () => page('pyo', {
      body: split('pyo', panel('pyo', 'approve', approveTab({ waitN: 2, waitBody: `<div class="staff-panel-sub wait">처리 대기 2 · 오래된 순</div><div style="padding-top:12px">${approveCard()}${approveCard({ badge: badge('wait', '? 질문'), title: '테스트 범위', wait: '8분 기다림', desc: '“결제 취소 흐름까지 테스트할까요?”', impact: false, auto: false, act: `${btn('답변 보내기', 'primary')}${btn('알아서 판단', 'ghost')}` })}</div>` }), { status: '⏳ 확인 필요', waitN: 2 }),
        aside('pyo', { now: '⏳ 결제 기능에 필요한 도구 설치 승인 기다림 · 1시간 12분째', pct: 40, step: '출시 준비 기획 · 2/3단계에서 멈춤' })),
    }),
    done: () => page('pyo', {
      body: split('pyo', panel('pyo', 'approve', `<div class="pane-pad" style="padding-bottom:0"><div class="donebox"><div class="dh">✓ 승인했어요</div><div class="dd">결제 기능에 필요한 도구 설치 · 14:22 · 표테스트가 이어서 하고 있어요. 이 결재는 아래 기록과 결재함 완료·보관에 남아요.</div></div></div>` +
          approveTab({ hist: true, waitN: 0, histN: 24, rows: [{ f: 'pyo', t: '결제 기능에 필요한 도구 설치', k: '승인함', b: ['ok', '✓ 승인'], m: '오늘 14:22 · 방금', sel: true }, ...HIST] }), { status: '▶ 일하는 중', waitN: 0 }),
        aside('pyo', { now: '▶ 결제 기능에 필요한 도구 설치 중 · 1분째', pct: 55, step: '출시 준비 기획 · 2/3단계' })),
      overlay: toast({ title: '승인했어요', desc: '결제 기능에 필요한 도구 설치 · 표테스트가 이어서 해요', actions: btn('결과 보기', 'ghost') })
    }),
    error: () => page('ryu', {
      body: split('ryu', panel('ryu', 'chat', `<div class="pane-pad" style="padding-bottom:0">${R.banner('err', '! 어제 이전 기록을 못 불러왔어요', '', btn('다시 불러오기', 'ghost', { icon: 'retry' }))}</div>` + chatTab(`
          ${staffBub('ryu', '고객 안내 메일 120통 보냈어요.', '13:52')}
          ${meBub('남은 180통도 보내 주세요.', '14:10', `<div class="failbox" style="margin-top:8px"><b>! 보내지 못했어요</b><div class="small">류데이터의 AI 계정 연결이 끊겼어요. 적은 글은 그대로 있어요.</div><div class="hstack" style="margin-top:8px">${btn('다시 보내기', 'primary', { icon: 'retry' })}${btn('계정 연결 확인', 'ghost')}</div></div>`)}`), { status: '! 문제 생김' }),
        aside('ryu', { now: '! 고객 안내 메일 발송 멈춤', pct: 40, step: '300통 중 120통' }))
    }),
    long: () => page('ryu', {
      body: split('ryu', panel('ryu', 'chat', chatTab(`${meBub('상담 기록 정리해서 자주 묻는 질문 답변 초안 만들어 주세요.', '12:10')}
          ${staffBub('ryu', `<b style="display:block;margin-bottom:6px">보고 · ${R.LONG_TITLE}</b><div class="clamp3">${R.LONG_TEXT}</div><button class="more-link">더 보기 (전체 8줄)</button>`, '14:32',
            `<div class="att"><span class="chip-file">${ic('file', 16)}상담 기록 분류표_2027년1분기_최종_검토본_v3.xlsx</span><span class="chip-file">${ic('file', 16)}자주 묻는 질문 답변 초안(법무 확인 필요 3건 표시).docx</span></div>`)}`, {
          top: `<div class="staff-panel-strip">${badge('wait', '⏳ 결재 1')}<span class="grow">결재 1건이 기다려요 · 환불 문구 법무 확인</span>${btn('결재 보기')}</div>`,
          foot: `<div class="hstack">${btn('검토 완료', 'primary', { icon: 'check' })}${btn('다시 요청')}</div>` }), { waitN: 1 }), aside('ryu', { now: `<span class="clamp2">✓ ${R.LONG_TITLE}</span>`, pct: 100, step: '보고 올림 · 검토 대기' }))
    }),
    // ⋯ 메뉴 열림. PC·태블릿은 ⋯ 아래 떠 있는 메뉴, 폰은 아래에서 올라오는 시트
    menu: () => page('ryu', {
      body: split('ryu', panel('ryu', 'chat', chatTab(`${meBub('주간 매출 요약해 주세요. 지난주와 비교도요.', '13:53')}
          ${staffBub('ryu', '매출 표 7개를 읽었어요. 지금 지난주와 비교하는 중이에요.', '14:05')}`, { hint: true }), { menu: true }), aside('ryu')),
      overlay: menuSheet('ryu')
    }),
    // 업무 모드(설정 › 일반)에서 ⋯ 메뉴: '생김새 바꾸기'만 빠지고 메뉴 아래에 안내 한 줄
    'menu-work': () => page('ryu', {
      body: split('ryu', panel('ryu', 'chat', chatTab(`${staffBub('ryu', '주간 매출 요약 끝냈어요. 지난주보다 8% 늘었어요.', '14:30')}`, { hint: true }), { menu: true, work: true, status: '– 쉬는 중' }), aside('ryu')),
      overlay: menuSheet('ryu', { work: true })
    }),
    many: () => page('pyo', {
      body: split('pyo', panel('pyo', 'approve', approveTab({ hist: true, waitN: 12, histN: 240,
          histBody: `<div class="pane-pad" style="padding-top:0"><div class="inp" style="height:40px">${ic('search', 16)}<span class="ph">결재 기록 찾기</span></div></div><div class="staff-panel-sub">오늘 · 14건</div>${R.rows(HIST.concat([{ f: 'pyo', t: '패키지 목록 갱신', k: '자동 승인', b: ['ok', '✓ 자동'], m: '오늘 09:02' }, { f: 'pyo', t: '테스트 결과 올리기', k: '답변함', b: ['ok', '✓ 답변'], m: '오늘 08:40 · “요약만”' }]))}`,
          more: '이전 기록 더 보기 (240건 중 5건 표시) ›' }), { status: '⏳ 확인 필요 12', waitN: 12 }), aside('pyo', { now: '⏳ 결재 12건 기다림 · 가장 오래된 것 3시간', pct: 40, fin: 9, rep: 6 }))
    })
  });
})();
