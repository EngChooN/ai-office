// A · 보고·결과물 = 결과 한곳 보기. 업무별로 결과·보고·첨부·관련 대화를 한 묶음으로 본다.
// 폰: 결과 목록 1칸(상세가 핵심인 상황은 상세 화면 + 아래 고정 행동) / 태블릿: 목록 42% + 상세 / PC: 목록 320 + 상세 (+ 넓은 PC 요약 240)
(() => {
  const { ic, face, badge, btn, sec, tabs, empty, toast, NAME } = R;

  const CSS = `<style>
    .results-filter{display:flex;flex-wrap:wrap;gap:8px;align-items:center;min-width:0}
    .results-filter .inp{flex:1 1 220px;max-width:360px}
    .results-type{display:inline-flex;align-items:center;gap:4px;height:24px;padding:0 10px;border-radius:999px;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);font-weight:600;background:var(--surface2);color:var(--text);white-space:nowrap}
    .results-day{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);font-weight:700;color:var(--muted);padding:10px 16px 6px;border-top:1px solid var(--line);background:var(--page)}
    .results-links{display:grid;grid-template-columns:minmax(0,1fr);gap:8px}
    @media (min-width:1024px){ .results-links{grid-template-columns:repeat(2,minmax(0,1fr))} }
    .results-link{display:flex;align-items:center;gap:10px;padding:10px 12px;border:0;border-radius:var(--r-in);min-width:0;background:var(--surface2)}
    .results-link .lm{flex:1;min-width:0}
    .results-link .lm b{display:block;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);overflow-wrap:anywhere}
    .results-link .lm span{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
    .results-site{flex:1;display:flex;flex-direction:column;gap:4px;background:#fff;border-radius:3px;overflow:hidden;font-size:max(var(--fs-min),8px);line-height:max(var(--lh-min),11px);color:#172033;min-height:0}
    .results-site .rs-nav{display:flex;justify-content:space-between;align-items:center;padding:3px 6px;background:#172033;color:#fff}
    .results-site .rs-nav span{opacity:.8}
    .results-site .rs-hero{flex:1;display:flex;flex-direction:column;justify-content:center;gap:3px;padding:4px 8px;background:linear-gradient(120deg,#E8EEFF,#C9D6FB)}
    .results-site .rs-hero b{font-size:max(var(--fs-min),11px);line-height:max(var(--lh-min),14px)}
    .results-site .rs-hero i{align-self:flex-start;font-style:normal;background:#3156C8;color:#fff;border-radius:3px;padding:2px 6px;font-weight:700}
    .results-site .rs-cards{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;padding:0 6px 5px}
    .results-site .rs-cards span{border:1px solid #DCE2EC;border-radius:3px;padding:2px 3px;text-align:center}
    .results-site.m{font-size:max(var(--fs-min),6px);line-height:max(var(--lh-min),9px)}
    .results-site.m .rs-hero{padding:3px 4px}
    .results-site.m .rs-hero b{font-size:max(var(--fs-min),8px);line-height:max(var(--lh-min),10px)}
    .results-site.m .rs-nav{padding:2px 4px}
    .results-veil{position:fixed;inset:0;z-index:29;background:rgba(0,0,0,.36)}
    .results-sheet{position:fixed;left:0;right:0;bottom:0;z-index:30;background:var(--surface);border-radius:var(--r-card) var(--r-card) 0 0;box-shadow:var(--shadow-win);padding:8px 16px 34px;display:flex;flex-direction:column}
    .results-sheet h2{font-size:20px;line-height:28px;margin:0 0 4px}
    .results-mi{display:flex;align-items:center;gap:10px;min-height:48px;padding:0 8px;border:0;background:none;border-radius:var(--r-pill);font:inherit;font-size:16px;line-height:24px;color:var(--text);text-align:left;width:100%}
    .results-proposal{display:inline-flex;align-items:center;gap:4px;font-size:max(var(--fs-min),11px);line-height:max(var(--lh-min),16px);color:var(--press);background:var(--sel);border-radius:999px;padding:1px 8px;font-weight:600}
  </style>`;

  const TYPE = { doc: '문서', screen: '화면', file: '파일', report: '보고' };
  const tchip = (t, n) => `<span class="results-type">${TYPE[t]}${n ? ` ${n}` : ''}</span>`;

  // 결과 한 건: { id, f, t, types:[[종류,수]], when, dev, proj }
  const RES = [
    { id: 'home', f: 'baek', t: '홈페이지 검토', types: [['screen', 2], ['doc', 1]], when: '오늘 14:40', dev: '사무실 맥북', proj: '홈페이지' },
    { id: 'sales', f: 'ryu', t: '주간 매출 요약', types: [['report']], when: '오늘 11:40', dev: '사무실 맥북', proj: '경영' },
    { id: 'login', f: 'chae', t: '로그인 화면 수정', types: [['screen', 2]], when: '어제 17:20', dev: '집 PC', proj: '앱' },
    { id: 'qa', f: 'pyo', t: '결제 흐름 테스트 결과', types: [['doc', 1], ['file', 3]], when: '어제 15:02', dev: '사무실 맥북', proj: '앱' },
    { id: 'api', f: 'baek', t: '기능 안내 문서 갱신', types: [['doc', 2]], when: '12월 1일 18:10', dev: '사무실 맥북', proj: '앱' }
  ];

  const resRow = (r, sel) => `<div class="row${sel ? ' sel' : ''}" role="button" tabindex="0">${face(r.f, 32)}
      <div class="rm"><div class="rt"><b>${r.t}</b></div>
        <div class="rmeta">${badge('ok', '✓ 완료')}${r.types.map(([t, n]) => tchip(t, n)).join('')}<span>${NAME[r.f]} · ${r.when}</span></div>
        <div class="rmeta" style="margin-top:2px"><span class="dev${r.off ? ' off' : ''}">${r.dev}${r.off ? ' · 연결 끊김' : ''}</span>${r.nofile ? '<span>· 첨부 없음</span>' : ''}</div></div>
      <span class="go">${ic('chev', 16)}</span></div>`;

  const day = (label, list, sel) => `<div class="results-day">${label}</div><div class="rows">${list.map((r) => resRow(r, r.id === sel)).join('')}</div>`;

  const filters = (o = {}) => `<div class="results-filter${o.hidePhone ? ' pc-only' : ''}">
      <div class="inp">${ic('search', 16)}${o.q ? `<span>${o.q}</span>` : '<span class="ph">제목·담당으로 찾기</span>'}</div>
      ${R.chip('최근 7일', o.period === 7)}${R.chip('최근 30일', (o.period || 30) === 30)}${R.chip('전체', o.period === 'all')}
      ${R.chip(`${ic('filter', 16)} 종류: ${o.type || '전체'}`, !!o.type)}${R.chip(`프로젝트: ${o.proj || '전체'}`, !!o.proj)}
    </div>`;

  const list = (inner, o = {}) => `<section class="pane">
      ${tabs([['업무별 결과', o.count ?? 48, true], ['하루 기록', null]])}
      <div class="sh"><h2>완료·보관 <span class="n">${o.count ?? 48}</span></h2><span class="note">${o.note || '최근 30일 · 완료 시각 순'}</span></div>
      ${inner}
      ${o.more ? `<div class="pane-pad" style="border-top:1px solid var(--line);padding-top:8px;padding-bottom:8px"><button class="more-link">${o.more}</button></div>` : ''}
    </section>`;

  const defaultList = (sel, o = {}) => list(`${day('오늘', RES.slice(0, 2), sel)}${day('어제', RES.slice(2, 4), sel)}${day('12월 1일', RES.slice(4), sel)}`, o);

  // 결과 미리보기: 회색 막대 대신 실제 결과(바뀐 홈페이지 첫 화면) 예시 (D26)
  const site = (o = {}) => `<div class="results-site${o.m ? ' m' : ''}"><div class="rs-nav"><b>우리 가게</b>${o.m ? '<span>☰</span>' : '<span>메뉴 · 가격 · 문의</span>'}</div>
      <div class="rs-hero"><b>주문부터 배송까지<br>한 화면에서 쉽게</b><span>오늘 주문하면 내일 도착해요</span><i>지금 주문하기</i></div>
      ${o.m ? '' : '<div class="rs-cards"><span>무료 배송</span><span>30일 환불</span><span>1:1 상담</span></div>'}</div>`;
  const previews = () => `<div class="pvs">
      <div class="pv"><div class="pv-shot">${site()}</div><div class="pv-cap"><b>home-1440.png</b><span>화면 · PC · 바뀐 첫 화면</span></div></div>
      <div class="pv"><div class="pv-shot m"><div class="frame">${site({ m: true })}</div></div><div class="pv-cap"><b>home-390.png</b><span>화면 · 폰 · 바뀐 첫 화면</span></div></div>
    </div>`;
  const fileLine = (name, kind, dev, o = {}) => `<div class="fileline" style="margin-top:8px">${ic('file')}<div class="fm"><b>${name}</b><span>${kind} · <span class="dev${o.off ? ' off' : ''}">${dev}${o.off ? ' · 연결 끊김' : ''}</span></span></div>${btn(o.btn || '결과 보기', 'ghost')}</div>`;
  const links = (task, talk) => `<div class="results-links">
      <div class="results-link">${ic('board')}<div class="lm"><b>관련 업무 · ${task}</b><span>업무 보드에서 원래 업무 열기</span></div>${ic('chev', 16)}</div>
      <div class="results-link">${ic('chat')}<div class="lm"><b>관련 대화 · ${talk}</b><span>보고가 올라온 대화 자리로 가기</span></div>${ic('chev', 16)}</div>
    </div>`;

  const detail = (o) => `<section class="pane det">
      <div><div class="crumb">보고·결과물 ${ic('chev', 12)} ${o.crumb || '오늘'}</div>
        <h2 class="dt">${o.title}</h2>
        <div class="dmeta">${o.badge || badge('ok', '✓ 완료')}${face(o.f, 20)}<b>${NAME[o.f]}</b><span>· ${o.meta}</span></div>
        ${o.actions ? `<div class="dact pc-only">${o.actions}</div>` : ''}</div>
      ${o.body}
    </section>`;

  const homeDetail = (o = {}) => detail({
    f: 'baek', title: '홈페이지 검토', meta: '오늘 14:40 완료 · 프로젝트 홈페이지',
    actions: `${btn('결과 보기', 'primary', { icon: 'eye' })}${btn('관련 업무')}${btn('관련 대화')}`,
    body: `${o.top || ''}
      <div class="dsec"><h3>보고 <span class="small">14:32</span></h3><div class="quote">첫 화면 문구를 바꾸고 폰·PC 화면에서 확인했어요. 바뀐 화면 2장과 정리 문서를 첨부합니다.</div></div>
      <div class="dsec"><h3>첨부 3 <span class="small">출처: 사무실 맥북</span></h3>${previews()}${fileLine('바뀐 문구 정리.md', '문서', '사무실 맥북')}</div>
      <div class="dsec"><h3>연결 <span class="results-proposal">제안 · 업무별 묶음</span></h3>${links('홈페이지 검토', '백서버와 대화')}</div>
      <div class="dsec"><h3>처리 이력</h3><ul class="tl"><li><time>13:10</time>업무 시작</li><li><time>14:32</time>보고 올림</li><li class="now"><time>14:40</time>✓ 대표 검토 완료</li></ul></div>`
  });

  const aside = (o = {}) => `<div class="aside">
      <div class="card"><div class="lbl-s">최근 30일</div>
        <div class="stats" style="grid-template-columns:repeat(2,minmax(0,1fr))">
          <div class="stat"><span>결과</span><b class="big-num">${o.total ?? 48}</b></div><div class="stat"><span>보고</span><b class="big-num">${o.report ?? 10}</b></div>
          <div class="stat"><span>화면</span><b class="big-num">${o.screen ?? 18}</b></div><div class="stat"><span>문서·파일</span><b class="big-num">${o.doc ?? 20}</b></div>
        </div></div>
      <div class="card"><div class="lbl-s">결과가 있는 기기</div>
        <div class="mrow"><div class="mm"><b>사무실 맥북</b><span class="dev">연결됨</span></div></div>
        <div class="mrow"><div class="mm"><b>집 PC</b><span class="dev${o.homeOff ? ' off' : ''}">${o.homeOff ? '연결 끊김 · 3시간 전' : '연결됨'}</span></div></div></div>
      <div class="card"><div class="between"><b>하루 기록</b><button class="more-link">오늘 기록 ›</button></div><div class="small muted">끝낸 일·지시·결재를 날짜별로 봐요.</div></div>
    </div>`;

  const head = {
    active: 'results', title: '보고·결과물', sub: '끝난 업무의 결과·보고·첨부·관련 대화를 한곳에 · 예시 자료',
    // B8: 데모데이 여는 곳 — 머리 맨 왼쪽 보조 버튼, 폰은 머리 ⋯ 메뉴 안 "데모데이 열기". 업무 모드에서는 숨김
    actions: `${btn('🎤 데모데이 열기')}${btn('하루 기록 보기', 'secondary', { icon: 'calendar' })}`,
    phoneActions: `<button class="iconbtn" aria-label="찾기">${ic('search')}</button><button class="iconbtn" aria-label="더 할 일: 데모데이 열기·하루 기록" aria-haspopup="menu">${ic('more')}</button>`
  };
  const page = (o) => CSS + R.shell({ ...head, ...o });
  const phoneSheetOpen = (h) => (window.matchMedia('(max-width:767px)').matches ? h.replace('<div class="app', '<div aria-hidden="true" class="app') : h);
  // 폰 머리 ⋯ 메뉴(열린 모습): 데모데이 열기 · 하루 기록 보기
  const phoneMore = `<div class="ph-only"><div class="results-veil"></div><div class="results-sheet" role="menu" aria-label="더 할 일"><div class="grab"></div><h2>더 할 일</h2>
      <button class="results-mi" role="menuitem">🎤 데모데이 열기</button><button class="results-mi" role="menuitem">${ic('calendar')}하루 기록 보기</button>${btn('닫기', 'secondary', { block: true })}</div></div>`;

  R.page('results', {
    // 빈 화면: 0인 요약 칸은 빼고 새 업무 하나 먼저 (D27과 같은 원칙)
    empty: () => page({
      body: `${filters()}
        <div class="split"><div class="list">
          ${empty({ f: 'baek', title: '아직 끝난 업무가 없어요', desc: '업무가 끝나면 결과·보고·첨부가 업무별로 여기에 모여요. 먼저 직원에게 일을 맡겨 보세요.', action: btn('＋ 새 업무', 'primary') })}
          <div class="card"><div class="lbl-s">필터 때문에 안 보일 수도 있어요</div><div class="small muted">기간을 ‘전체’로 바꾸면 예전 결과도 함께 찾아요.</div><div class="act">${btn('필터 지우기')}</div></div>
        </div>
        <div class="detail pc-only"><section class="pane det"><h2 class="ctitle">결과를 고르면 여기에 보여요</h2><p class="muted" style="margin:0">보고 본문, 첨부 미리보기, 원래 업무와 관련 대화를 한 화면에서 봐요.</p></section></div></div>`
    }),

    loading: () => page({
      body: `${filters()}${R.loading('결과를 불러오는 중…')}
        <div class="split has-aside"><div class="list"><section class="pane">${tabs([['업무별 결과', '–', true], ['하루 기록', null]])}<div class="sh"><h2>완료·보관</h2></div>${R.skRows(4)}</section></div>
        <div class="detail"><section class="pane det" aria-hidden="true"><span class="sk t"></span><span class="sk l"></span><span class="sk s"></span><span class="sk" style="height:180px"></span></section></div>
        <div class="aside"><div class="card"><span class="sk" style="height:120px"></span></div></div></div>`
    }),

    done: () => page({
      back: '결과', phoneTitle: '결과 상세',
      actbar: `${btn('관련 대화', 'secondary', { lg: true })}${btn('결과 보기', 'primary', { lg: true })}`,
      body: `${filters({ hidePhone: true })}
        <div class="split has-aside show-detail"><div class="list">${defaultList('home', { count: 49 })}</div>
        <div class="detail">${homeDetail({ top: `<div class="donebox"><div class="dh">✓ 검토를 끝내고 결과에 모았어요</div><div class="dd">오늘의 업무 → 완료·보관으로 옮겼고, 보고·첨부 3개·관련 대화를 이 묶음에 넣었어요.</div></div>` })}</div>
        ${aside({ total: 49 })}</div>`,
      overlay: toast({ title: '결과에 모았어요', desc: '홈페이지 검토 · 첨부 3개', actions: btn('관련 업무', 'ghost') })
    }),

    error: () => page({
      back: '결과', phoneTitle: '결과 상세',
      actbar: `${btn('관련 대화', 'secondary', { lg: true })}${btn('다시 시도', 'primary', { lg: true, icon: 'retry' })}`,
      body: `${filters({ hidePhone: true })}
        <div class="split has-aside show-detail"><div class="list">${list(`${day('어제', [{ ...RES[2], off: true }, RES[3]], 'login')}${day('12월 1일', [RES[4], { id: 'memo', f: 'ryu', t: '회의 메모 정리', types: [['report']], when: '12월 1일 10:20', dev: '사무실 맥북', nofile: true }], 'login')}`)}</div>
        <div class="detail">${detail({
          f: 'chae', title: '로그인 화면 수정', crumb: '어제', meta: '어제 17:20 완료 · 프로젝트 앱',
          actions: `${btn('다시 시도', 'primary', { icon: 'retry' })}${btn('관련 업무')}${btn('관련 대화')}`,
          body: `<div class="failbox"><b>! 결과를 열지 못했어요</b><div class="small">결과 파일이 있는 <span style="font-weight:700">집 PC</span>와 연결이 끊겼어요(3시간 전 마지막 연결). 집 PC를 켜고 AI Office를 열면 다시 시도할 수 있어요. 업무는 완료 상태 그대로예요.</div><div class="dact">${btn('다시 시도', 'secondary', { icon: 'retry' })}${btn('기기 연결 보기', 'ghost')}</div></div>
            <div class="dsec"><h3>보고 <span class="small">어제 17:12</span></h3><div class="quote">로그인 버튼 색과 오류 문구를 고쳤어요. 폰·PC 화면 2장을 첨부했어요.</div></div>
            <div class="dsec"><h3>첨부 2 <span class="small">출처: 집 PC</span></h3>${fileLine('login-390.png', '화면 · 폰', '집 PC', { off: true, btn: '다시 시도' })}${fileLine('login-1440.png', '화면 · PC', '집 PC', { off: true, btn: '다시 시도' })}</div>
            <div class="dsec"><h3>연결</h3>${links('로그인 화면 수정', '채컬러와 대화')}</div>
            <div class="hint">참고: 첨부 없이 보고만 있는 결과(예: 회의 메모 정리)는 ‘첨부 파일이 없어요’와 보고 본문만 보여 드려요.</div>`
        })}</div>
        ${aside({ homeOff: true })}</div>`,
      overlay: toast({ kind: 'err', title: '결과를 열지 못했어요', desc: '집 PC 연결 끊김 · 닫을 때까지 보여요', actions: btn('다시 시도', 'ghost') })
    }),

    long: () => page({
      back: '결과', phoneTitle: '결과 상세',
      actbar: `${btn('관련 대화', 'secondary', { lg: true })}${btn('결과 보기', 'primary', { lg: true })}`,
      body: `${filters({ hidePhone: true })}
        <div class="split has-aside show-detail"><div class="list">${list(`<div class="results-day">오늘</div><div class="rows"><div class="row sel" role="button" tabindex="0">${face('ryu', 32)}<div class="rm"><div class="rt clamp2"><b>${R.LONG_TITLE}</b></div><div class="rmeta">${badge('ok', '✓ 완료')}${tchip('doc', 2)}${tchip('file', 2)}<span>류데이터 · 오늘 15:10</span></div></div><span class="go">${ic('chev', 16)}</span></div>${resRow(RES[0])}</div>${day('어제', RES.slice(2, 4))}`)}</div>
        <div class="detail">${detail({
          f: 'ryu', title: R.LONG_TITLE, meta: '오늘 15:10 완료 · 프로젝트 고객 상담',
          actions: `${btn('결과 보기', 'primary', { icon: 'eye' })}${btn('관련 업무')}${btn('관련 대화')}${btn('보고 복사', 'ghost')}`,
          body: `<div class="dsec"><h3>보고 <span class="small">15:02</span></h3><div class="quote read"><div class="clamp3">${R.LONG_TEXT}</div><button class="more-link">더 보기 (전체 8줄)</button></div></div>
            <div class="dsec"><h3>첨부 4 <span class="small">출처: 사무실 맥북</span></h3>${['상담 기록 분류표_2027년1분기_최종_검토본_v3.xlsx', '자주 묻는 질문 답변 초안(법무 확인 필요 3건 표시).docx', '고객 안내 메일 짧은 판.md', '근거 상담 번호 목록.csv'].map((n, i) => fileLine(n, i < 2 ? '문서' : '파일', '사무실 맥북')).join('')}</div>
            <div class="dsec"><h3>연결</h3>${links('고객 문의 응답 품질 개선…', '류데이터와 대화')}</div>`
        })}</div>${aside()}</div>`
    }),

    // 폰은 머리 ⋯ 메뉴(아래 시트)가 열린 모습 → 폰에서만 뒤 화면을 보조기술에서 숨김(PC는 메뉴 없음)
    many: () => phoneSheetOpen(page({
      counts: { today: 3, inbox: 128 },
      overlay: phoneMore,
      body: `${filters({ q: '검토', period: 'all', type: '화면', proj: '앱' })}
        <div class="hstack small muted"><b style="color:var(--text)">342건 중 61건</b><span>· 조건: ‘검토’ · 화면 · 앱 · 전체 기간</span><button class="more-link">필터 지우기</button></div>
        <div class="split has-aside"><div class="list">${list(`${day('오늘 · 4건', [RES[0], { ...RES[2], id: 'b1', t: '배너 3종 색 검토', when: '오늘 10:02' }], 'home')}${day('이번 주 · 18건', [RES[2], { ...RES[3], id: 'b2', t: '결제 화면 검토', types: [['screen', 4]] }, { ...RES[0], id: 'b3', t: '설정 화면 검토', f: 'chae', when: '11월 30일 16:40' }])}${day('지난달 · 39건', [{ ...RES[2], id: 'b4', t: '온보딩 화면 검토', when: '11월 12일' }])}`, { count: 61, note: '‘검토’ 검색 · 완료 시각 순', more: '50건 더 보기 (남은 55건) ›' })}</div>
        <div class="detail">${homeDetail()}</div>${aside({ total: 342, report: 64, screen: 131, doc: 147 })}</div>`
    }))
  });
})();
