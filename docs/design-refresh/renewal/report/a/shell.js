// A · 공통 틀(메뉴·머리 막대·알림·연결 끊김·더보기 시트). 본문은 '오늘의 업무' 요약을 깔고 틀 요소만 상황별로 바꾼다.
// 폰: 위 막대 56(제목 한 번만) + 아래 메뉴 5칸(오늘·대화·업무·결재·더보기) / 태블릿: 왼쪽 메뉴 72(아이콘+짧은 이름) / PC: 글자 메뉴 176·208 + 머리 오른쪽 연결 기기·알림
// 메뉴 숫자 = 미처리 건수(결재함 4 = 알림 '확인 필요 4건'과 같은 숫자). 알림은 폰에서도 뜨고, 성공 4초·오류는 닫을 때까지.
(() => {
  const { ic, face, badge, btn, toast } = R;

  const CSS = `<style>
    .shell-bell{position:relative}
    .shell-dev{display:inline-flex;align-items:center;gap:6px;height:40px;padding:0 14px;border:0;border-radius:999px;background:var(--fill);font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);font-weight:600;white-space:nowrap}
    .shell-dev.off{color:var(--err);background:rgba(192,35,27,.12)}
    .glass .shell-dev.off{color:#6E120C}
    .glass .shell-auto{color:#5C3200}
    .shell-run{display:inline-flex;align-items:center;gap:6px;height:40px;padding:0 14px;border-radius:999px;background:rgba(10,100,214,.12);color:var(--press);font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);font-weight:700;white-space:nowrap}
    .shell-dim{opacity:.45;pointer-events:none}
    .shell-veil{position:fixed;inset:0;z-index:29;background:rgba(0,0,0,.2)}
    .shell-drawer h2{font-size:18px;line-height:26px;margin:0}
    .shell-ngrp{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);font-weight:700;color:var(--muted);margin:4px 0 -4px}
    .shell-ngrp.wait{color:var(--wait)}
    .shell-note{display:flex;gap:10px;align-items:flex-start;padding:10px 0;border-top:1px solid var(--line);min-width:0}
    .shell-note .nm{flex:1;min-width:0;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px)}
    .shell-note .nm b{display:block;font-size:max(var(--fs-min),14px);overflow-wrap:anywhere}
    .shell-note .nm span{display:block;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
    .shell-note .na{display:flex;flex-direction:column;align-items:flex-start;gap:8px;margin-top:6px}
    .shell-note .na .hstack{flex-wrap:wrap}
    .shell-note .nm .impact span{display:inline-flex;font-size:inherit;line-height:inherit;color:var(--text)}
    .shell-more{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
    .shell-more div{display:flex;flex-direction:column;align-items:center;gap:6px;padding:12px 4px;border:0;border-radius:var(--r-in);background:var(--surface2);font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),16px);font-weight:600;text-align:center;position:relative;min-width:0}
    .shell-more div.first{grid-column:1/-1;flex-direction:row;justify-content:flex-start;gap:10px;padding:12px;font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px);background:var(--sel);color:var(--press)}
    .shell-more .count{position:absolute;top:6px;right:6px}
    .shell-parts{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,220px),1fr));gap:8px}
    .shell-parts div{border:0;border-radius:var(--r-in);background:var(--surface2);padding:8px 10px;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted);min-width:0}
    .shell-parts b{display:block;color:var(--text);font-size:max(var(--fs-min),13px)}
    /* 빈 사무실·연결 오류 띠: 설명은 전체 폭, 버튼은 그 아래(복구 행동 하나를 먼저) */
    .shell-ban .banner{flex-direction:column;align-items:stretch;gap:12px}
    .shell-ban .banner .ba{flex-wrap:wrap}
    @media (max-width:767px){.shell-ban .banner .ba{flex-direction:column}.shell-ban .banner .ba .btn{width:100%}}
    /* 메뉴 맨 아래 업무 모드 스위치(PC만, 폰·태블릿은 설정 › 일반) */
    .shell-wm{display:flex;align-items:center;gap:8px;min-height:40px;padding:0 6px;border:0;background:none;font:inherit;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),18px);font-weight:600;color:var(--text);width:100%;text-align:left;border-radius:var(--r-pill)}
    .shell-wm .wl{flex:1;min-width:0}
    .shell-wm i{width:36px;height:20px;border-radius:10px;background:#C5CEDC;position:relative;flex:none}
    .shell-wm i::after{content:"";position:absolute;top:3px;left:3px;width:14px;height:14px;border-radius:50%;background:#fff}
    .shell-wm.on i{background:var(--primary)}
    .shell-wm.on i::after{left:19px}
    .shell-wm em{font-style:normal;font-size:max(var(--fs-min),12px);color:var(--muted)}
    /* 자동 승인 켜짐 배지(위 막대, 누르면 설정으로) */
    .shell-auto{display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:0 14px;border:0;border-radius:999px;background:rgba(255,149,0,.16);color:var(--wait);font:inherit;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);font-weight:700;white-space:nowrap}
    .shell-auto-ph{display:flex;align-items:center;gap:10px;min-height:56px;padding:8px 16px;border:0;border-radius:var(--r-card);background:var(--waitbg);color:var(--wait);min-width:0}
    .shell-auto-ph .cm{flex:1;min-width:0}
    .shell-auto-ph .cm b{display:block}
    .shell-auto-ph .cm span{display:block;color:var(--text)}
    .shell-msw{display:flex;align-items:center;gap:12px;min-height:56px;padding:8px 12px;border:0;border-radius:var(--r-in);background:var(--surface2);min-width:0}
    .shell-msw .cm{flex:1;min-width:0}
    .shell-msw .cm b{display:block}
    .shell-msw .cm span{display:block;color:var(--muted)}
    .shell-msw i{width:44px;height:24px;border-radius:12px;background:#C5CEDC;position:relative;flex:none}
    .shell-msw i::after{content:"";position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff}
    /* 폰: 글자 16px 이상, 누르는 칸 48px */
    @media (max-width:767px){
      .shell-drawer h2{font-size:20px;line-height:28px}
      .shell-ngrp,.shell-note .nm,.shell-note .nm b,.shell-note .nm span,.shell-more div,.shell-parts div,.shell-parts b,.shell-auto-ph .cm b,.shell-auto-ph .cm span,.shell-msw .cm b,.shell-msw .cm span{font-size:16px;line-height:24px}
      .shell-more div.first{font-size:16px;line-height:24px}
      .main .small,.main .hint,.main .rmeta,.main .sh .note,.main .lbl-s,.main .badge,.drawer .hint,.drawer .badge,.collapse .cm span{font-size:16px;line-height:24px}
      .main .badge,.drawer .badge{height:auto;min-height:28px}
      .shell-more div{min-height:88px;justify-content:center}
      .drawer .more-link{font-size:16px}
      /* 긴 서랍 스크롤 단서: 아래에 붙는 흐림 + 글. 끝까지 내리면 사라짐(지원 브라우저) */
      .shell-cue{position:sticky;bottom:-34px;margin:-12px -16px -34px;padding:28px 16px 8px;background:linear-gradient(to bottom,rgba(255,255,255,0),var(--surface) 45%);text-align:center;font-size:16px;line-height:24px;color:var(--muted);font-weight:600;pointer-events:none;animation:shell-cue linear both;animation-timeline:scroll(nearest block)}
    }
    @keyframes shell-cue{0%,92%{opacity:1}100%{opacity:0}}
  </style>`;

  const PEND = [
    { f: 'ryu', t: '고객 안내 메일 발송', k: '다시 시도', b: ['err', '! 실패'], m: '류데이터 · 25분 전 실패' },
    { f: 'pyo', t: '결제 기능에 필요한 도구 설치', k: '허락 요청', b: ['wait', '⏳ 승인 대기'], m: '표테스트 · 1시간 12분 기다림' },
    { f: 'baek', t: '홈페이지 검토', k: '결과 검토', b: ['info', '◎ 검토 대기'], m: '백서버 · 마감 오늘 18:00' }
  ];
  const RUN = [
    { f: 'chae', t: '랜딩 시안 정리', b: ['info', '▶ 진행 중'], m: '채컬러 · 12분째' },
    { f: 'baek', t: '서버 로그 정리', b: ['info', '▶ 진행 중'], m: '백서버 · 3분째' }
  ];
  const parts = (list) => `<div class="card"><div class="lbl-s">이 칸에서 보는 틀 요소</div><div class="shell-parts">${list.map(([t, d]) => `<div><b>${t}</b>${d}</div>`).join('')}</div></div>`;
  const body = (o = {}) => `${o.top || ''}<div class="${o.dim ? 'shell-dim stack' : 'stack'}"><div class="cols2">
      ${R.sec('처리 대기', o.pendN ?? 3, '내가 할 일', o.pend ?? R.rows(PEND))}
      ${R.sec('진행 중', o.runN ?? 2, 'AI가 하는 일', o.run ?? R.rows(RUN))}</div></div>${o.parts ? parts(o.parts) : ''}`;

  const bell = (n = 4) => `<button class="iconbtn shell-bell" aria-label="알림 · 확인 필요 ${n}건">${ic('bell')}${R.count(n)}</button>`;
  const actions = (o = {}) => `${o.run || ''}${o.auto ? autoBadge : ''}<span class="shell-dev${o.off ? ' off' : ''}"><span class="dev${o.off ? ' off' : ''}"></span>${o.off ? '사무실 맥북 · 끊김' : '사무실 맥북'}</span>
      <div class="inp pc-wide-only" style="width:248px;height:40px" role="button" aria-label="찾기·비서에게 묻기 (⌘K)">${ic('search', 16)}<span class="ph">찾기·비서에게 묻기 ⌘K</span></div>${bell(o.n)}<button class="iconbtn" aria-label="도움말">${ic('help')}</button>${btn('새 업무', 'primary', { icon: 'plus' })}`;
  const phoneActions = (n = 4) => `${bell(n)}<button class="iconbtn" aria-label="찾기·비서에게 묻기">${ic('search')}</button>`;
  // 자동 승인 켜짐 배지: 누르면 설정 › AI·업무 › 고급 설정 '자리 비울 때 자동 승인'으로 (fill-spec B6-②)
  const autoBadge = `<button class="shell-auto" aria-label="자동 승인 켜짐 · 18:00까지 · 눌러서 설정 보기">🤖 자동 승인 켜짐 · 18:00까지</button>`;
  // 메뉴 맨 아래 업무 모드 스위치(o.sideFoot, PC만). 폰·태블릿은 설정 › 일반 '일하는 화면' 카드와 폰 더보기 시트
  const workMode = (on = false) => `<button class="shell-wm${on ? ' on' : ''}" role="switch" aria-checked="${on}"><span class="wl">업무 모드</span><em>${on ? '켜짐' : '꺼짐'}</em><i></i></button>`;

  const head = { active: 'today', title: '오늘의 업무', sub: '12월 3일 목요일 · 공통 틀 시연 · 예시 자료' };
  // o.modal: 서랍(뒤 막 포함)이 열려 있으면 뒤 화면은 누를 수 없으므로 보조기술에서도 숨김
  const page = (o) => { const h = R.shell({ ...head, actions: actions(o.a), phoneActions: phoneActions(o.a?.n), sideFoot: workMode(), ...o, body: CSS + o.body }); return o.modal ? h.replace('<div class="app', '<div aria-hidden="true" class="app') : h; };
  // 알림 여러 개를 한 자리에 쌓기
  // 넓은 PC 전용(폰·태블릿은 R.toast가 맡긴 본문 맨 위 띠로 대신 보임)
  const toasts = (...list) => `<div class="toast-host pc-wide-only">${list.map((h) => h.replace(/^<div class="toast-host[^"]*">/, '').replace(/<\/div>$/, '')).join('')}</div>`;

  const note = (f, t, d, a = '') => `<div class="shell-note">${f ? face(f, 28) : `<span style="width:28px;flex:none;text-align:center">${ic('bell', 20)}</span>`}<div class="nm"><b>${t}</b><span>${d}</span>${a ? `<div class="na">${a}</div>` : ''}</div></div>`;
  const drawer = (inner, cls = '') => `<div class="shell-veil${cls ? ' ' + cls : ''}"></div><aside class="drawer shell-drawer${cls ? ' ' + cls : ''}" role="dialog" aria-label="알림"><div class="grab ph-only"></div>${inner}</aside>`;

  R.page('shell', {
    empty: () => page({
      counts: { today: 0, inbox: 0 }, a: { n: 0 },
      body: body({
        top: `<div class="shell-ban">${R.banner('info', '아직 직원이 없어요', '첫 직원을 데려오면 일을 맡길 수 있고, 오늘의 업무와 사무실이 채워져요.', `${btn('첫 직원 데려오기', 'primary', { icon: 'plus' })}${btn('처음 안내 다시 보기', 'ghost')}`)}</div>`,
        pendN: 0, runN: 0, pend: `<div class="pane-pad small muted" style="border-top:1px solid var(--line)">✓ 처리할 일이 없어요.</div>`, run: `<div class="pane-pad small muted" style="border-top:1px solid var(--line)">일하는 직원이 없어요.</div>`,
        parts: [['빈 사무실 띠', '설명은 전체 폭, 버튼은 아래 · 주 행동은 ‘첫 직원 데려오기’ 하나 · 직원이 생기면 사라짐'], ['메뉴 숫자 없음', '미처리 0건이면 숫자를 숨김'], ['알림 0', '종 아이콘만 표시']]
      })
    }),
    loading: () => page({
      counts: { today: '–', inbox: '–' },
      body: `${R.loading('화면을 불러오는 중… 10초가 넘으면 연결 상태를 알려 드려요')}<div class="cols2">${R.sec('처리 대기', null, '', R.skRows(3))}${R.sec('진행 중', null, '', R.skRows(2))}</div>
        ${parts([['빈 칸 대신 회색 줄', '실제 줄과 같은 자리에 3줄'], ['메뉴 숫자 –', '숫자를 모를 땐 0이 아니라 –'], ['글자 안내', '“불러오는 중…”을 꼭 함께']])}`
    }),
    progress: () => page({
      a: { run: `<span class="shell-run">▶ 일하는 중 3</span>` },
      body: body({ runN: 3, run: R.rows([...RUN, { f: 'ryu', t: '주간 매출 요약', b: ['info', '▶ 진행 중'], m: '류데이터 · 1분째' }]),
        top: `<div class="ph-only collapse"><span class="badge info">▶ 3</span><div class="cm"><b>직원 3명이 일하는 중</b><span>끝나면 알림으로 알려 드려요</span></div>${ic('chev', 16)}</div>`,
        parts: [['일하는 중 표시', 'PC 머리 오른쪽 · 폰은 본문 첫 줄'], ['배지만 깜빡이지 않음', '글자 “일하는 중 3”으로'], ['연결 기기', '사무실 맥북 · 초록 점 = 연결됨']] })
    }),
    waiting: () => page({
      counts: { shop: 2 }, modal: true,
      body: body({ parts: [['상점 배지 2', '받을 보상이 있으면 메뉴 ‘꾸미기 상점’ 옆 숫자 · 묶음이 닫혀 있으면 ‘더보기’ 숫자에 더해 보여 줌 · 폰 더보기 시트의 같은 줄에도 · 업무 모드에선 숨김'], ['확인 필요 = 건수', '결재함 숫자 4와 같아요'], ['알림 서랍', 'PC 오른쪽 360 · 폰 아래 시트'], ['승인 전 영향 한 줄', '바로 승인하는 알림엔 무엇이 바뀌는지 · 더 볼 땐 ‘열어서 확인’']] }),
      overlay: drawer(`<div class="between"><h2>알림</h2><button class="iconbtn" aria-label="닫기">${ic('close')}</button></div>
          ${R.tabs([['확인 필요', 4, true], ['지난 알림', 12]])}
          <div class="shell-ngrp wait">⏳ 처리 대기 4건 · 오래된 순</div>
          <div>${note('pyo', '결제 기능에 필요한 도구 설치 · 허락 요청', '표테스트 · 1시간 12분 기다림', `${R.impact(['폴더에 결제 기능 파일 추가', '돈·외부 전송 없음'])}<div class="hstack">${btn('승인', 'primary')}${btn('반려')}${btn('열어서 확인', 'ghost')}</div>`)}
          ${note('baek', '기능 안내 문서 갱신 · 질문', '백서버 · 48분 기다림', btn('답변 보내기'))}
          ${note('baek', '홈페이지 검토 · 결과 검토', '백서버 · 마감 오늘 18:00', btn('결과 보기'))}
          ${note('ryu', '고객 안내 메일 발송 · 실패', '류데이터 · 25분 전', btn('다시 시도'))}</div>
          ${btn('결재함에서 모두 보기', 'secondary', { block: true })}
          <div class="shell-cue ph-only" aria-hidden="true">↓ 아래로 더 있어요</div>`)
    }),
    done: () => page({
      counts: { today: 2, inbox: 3 }, a: { n: 3 },
      body: body({ pendN: 2, pend: R.rows(PEND.slice(0, 2)), parts: [['완료 알림', '폰에서도 아래 메뉴 위 12에 4초'], ['다시 연결 알림', '끊겼던 기기가 다시 붙으면 “다시 연결됐어요” · PC·폰 공통'], ['기록 연결', '“결과 보기”로 보고·결과물 열기'], ['숫자 줄어듦', '오늘 3→2 · 결재 4→3']] }),
      overlay: toasts(
        toast({ title: '다시 연결됐어요', desc: '사무실 맥북 · 멈췄던 일을 이어서 해요' }),
        toast({ title: '검토 완료했어요', desc: '홈페이지 검토 · 완료·보관으로 옮김', actions: btn('결과 보기', 'ghost') }))
    }),
    error: () => page({
      a: { off: true },
      body: body({
        top: `<div class="shell-ban">${R.banner('err', '! 사무실 맥북과 연결이 끊겼어요 · 3분째', '직원들이 맥북에서 하던 일이 멈췄어요. 맥북이 켜져 있고 인터넷에 연결돼 있는지 확인한 뒤 ‘다시 연결’을 눌러 주세요. 보던 내용은 그대로 남아 있어요.', `${btn('다시 연결', 'primary', { icon: 'retry' })}${btn('연결 기기 보기', 'ghost')}`)}</div>`,
        dim: true, parts: [['연결 끊김 띠', '무엇이·어느 기기가·얼마나 · 복구 행동 ‘다시 연결’ 하나를 강조'], ['본문 흐리게', '누를 수 없다는 걸 함께 표시']]
      })
    }),
    long: () => page({
      back: '오늘', phoneTitle: `<span class="clamp2">${R.LONG_TITLE}</span>`,
      title: R.LONG_TITLE, sub: '오늘의 업무 › 처리 대기 · 긴 화면 이름 예시 · 예시 자료',
      body: body({
        top: R.banner('wait', `⏳ ${R.LONG_TITLE}`, '류데이터 · 검토 대기 · 마감 12월 5일(금) 18:00', btn('결과 보기')),
        pend: R.rows([{ ...PEND[2], f: 'ryu', t: `<span class="clamp2">${R.LONG_TITLE}</span>`, m: '류데이터 · 마감 12월 5일(금) 18:00' }, ...PEND.slice(0, 2)]),
        parts: [['긴 화면 이름', '폰 위 막대는 2줄까지, PC 제목은 줄바꿈'], ['제목은 한 번만', '폰은 위 막대, 태블릿·PC는 본문 머리'], ['띠도 줄바꿈', '말줄임으로 행동·마감을 숨기지 않음']]
      })
    }),
    // fill-spec B6-② · 대조 1321: 자동 승인이 켜져 있으면 위 막대에 배지. 폰은 본문 첫 줄
    'auto-on': () => page({
      a: { auto: true },
      body: body({
        top: `<button class="ph-only shell-auto-ph" aria-label="자동 승인 켜짐 · 18:00까지 · 눌러서 설정 보기"><span aria-hidden="true">🤖</span><div class="cm"><b>자동 승인 켜짐 · 18:00까지</b><span>안전한 일만 대신 승인해요 · 누르면 설정</span></div>${ic('chev', 16)}</button>`,
        parts: [['자동 승인 배지', 'PC 위 막대 오른쪽 · 폰 본문 첫 줄 · 누르면 설정 › AI·업무 › 고급 설정 ‘자리 비울 때 자동 승인’'], ['언제까지를 글로', '“18:00까지” · 끌 때까지면 “끌 때까지”'], ['색만으로 알리지 않음', '🤖 표시와 글자를 함께']]
      })
    }),
    // fill-spec B8-⑤ · 대조 1637·1638: 데모데이 진행 중 띠(위 막대 아래, 본문을 가리지 않고 자리를 차지)
    'demoday-live': () => page({
      body: body({
        top: `<div class="shell-ban">${R.banner('info', '🎤 데모데이 진행 중 · 2/5번째 발표', '', btn('발표장 가기', 'primary'))}</div>`,
        parts: [['데모데이 띠', '위 막대 바로 아래 · 발표가 끝나면 사라짐'], ['업무 모드', '데모데이가 저절로 열리지 않고 이 띠도 숨김(규칙)'], ['몇 번째 발표', '“2/5번째”처럼 글로']]
      })
    }),
    many: () => page({
      counts: { today: 27, inbox: 128, chat: 46, board: 12, shop: 2 }, a: { n: 128 }, modal: true,
      body: body({ pendN: 27, parts: [['99+ 숫자', '읽어 주는 이름은 “99건 이상”'], ['폰 더보기 시트', '보고·결과물을 첫 칸에'], ['PC 알림 서랍', '종류 필터 + 50건씩 더 보기']] }),
      overlay: drawer(`<div class="between"><h2>더보기</h2><button class="iconbtn" aria-label="닫기">${ic('close')}</button></div>
          <div class="shell-more"><div class="first">${ic('results')}보고·결과물 ${R.count(8, '새 결과')}</div>${[['office', '사무실 보기'], ['meeting', '회의'], ['people', '직원·조직'], ['calendar', '일정'], ['book', '매뉴얼·지식'], ['shop', '꾸미기 상점', 2], ['coin', 'AI 사용 비용'], ['sparkle', '비서'], ['gear', '설정'], ['help', '도움말']].map(([i, t, n]) => `<div>${ic(i, 22)}${t}${n ? R.count(n, '받을 보상') : ''}</div>`).join('')}</div>
          <div class="shell-msw" role="switch" aria-checked="false"><div class="cm"><b>업무 모드 · 꺼짐</b><span>켜면 상점·꾸미기·레벨을 숨겨요. 설정 › 일반에서도 바꿀 수 있어요.</span></div><i></i></div>`, 'ph-only') +
        drawer(`<div class="between"><h2>알림 <span class="count" aria-label="확인 필요 99건 이상">99+</span></h2><button class="iconbtn" aria-label="닫기">${ic('close')}</button></div>
          ${R.tabs([['확인 필요', 128, true], ['지난 알림', '1.2천']])}
          <div class="chiprow">${R.chip('전체', true)}${R.chip('허락 요청 61')}${R.chip('질문 22')}${R.chip('검토 36')}${R.chip('실패 9')}</div>
          <div>${note('ryu', '고객 안내 메일 발송 · 실패', '류데이터 · 25분 전', btn('다시 시도'))}${note('pyo', '결제 기능에 필요한 도구 설치 · 허락 요청', '표테스트 · 1시간 12분', btn('열어서 확인'))}${note('baek', '로그 정리 도구 설치 · 허락 요청', '백서버 · 1시간 3분', btn('열어서 확인'))}${note('chae', '배너 3종 색 확인 · 결과 검토', '채컬러 · 마감 내일')}</div>
          <button class="more-link">50건 더 보기 (128건 중 4건 표시) ›</button>`, 'pc-only')
    })
  });
})();
