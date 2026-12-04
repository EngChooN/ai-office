// A · 직원 목록(직원·조직 > 직원 목록). 목록 + 프로필.
// 폰: 목록 1칸(승인 대기는 프로필 상세 + 아래 고정 승인/반려) / 태블릿: 목록 42% + 프로필 / PC: 목록 320 + 프로필 (+ 넓은 PC 오늘 요약 240)
// 처리 대기 = '대표 확인 필요' 구역(목록 맨 위), 완료 = 프로필의 '오늘 끝낸 일'과 보고·결과물 연결.
(() => {
  const { ic, face, badge, btn, empty, toast, NAME, ROLE } = R;

  const CSS = `<style>
    .staff-ph{display:flex;gap:16px;align-items:flex-start;min-width:0;flex-wrap:wrap}
    .staff-ph .av{border-radius:12px}
    .staff-ph .pm{flex:1;min-width:200px}
    .staff-ph .dt{margin:0 0 4px}
    .staff-sum{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);color:var(--muted);padding:0 16px 12px}
    .staff-sum b{color:var(--text)}
    .staff-tools{display:flex;gap:8px;flex-wrap:wrap;padding:0 16px 12px}
    .staff-tools .inp{flex:1 1 180px;height:40px}
    .staff-grp{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);font-weight:700;color:var(--muted);padding:10px 16px 6px;border-top:1px solid var(--line);background:var(--surface2)}
    .staff-grp.wait{color:var(--wait);background:var(--waitbg)}
    .staff-ask{border:0;background:var(--waitbg);border-radius:var(--r-card);padding:12px 16px}
    .staff-ask b{color:var(--wait)}
    .staff-help{display:inline-block;vertical-align:middle}
    .staff-help>summary{list-style:none;display:inline-flex;align-items:center;gap:4px;min-height:28px;padding:0 10px;border-radius:999px;background:var(--fill);color:var(--text);font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);font-weight:650;cursor:pointer}
    .staff-help>summary::-webkit-details-marker{display:none}
    .staff-help ul{margin:6px 0 0;padding:8px 12px;list-style:none;background:var(--surface2);border-radius:var(--r-in);font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);color:var(--text)}
    .staff-help ul span{color:var(--muted)}
    @media (max-width:767px){
      .staff-help>summary{min-height:48px;font-size:16px;line-height:24px;padding:0 14px;border-radius:999px}
      .staff-help ul{font-size:16px;line-height:24px}
    }
  </style>`;
  // 도우미 칩(fill-spec §4-4): 직원 목록 줄·프로필 지금 하는 일. 누르면 '도우미가 하는 일' 2줄
  const helpers = (open) => `<details class="staff-help"${open ? ' open' : ''}><summary>${R.ic('people', 14)}도우미 2명 ${R.ic('down', 12)}</summary><ul><li>• 시안 3종 색 맞추기 <span>· 2분째</span></li><li>• 글자 크기 표 만들기 <span>· 1분째</span></li></ul></details>`;

  const ST = {
    wait: ['wait', '⏳ 확인 기다림'], err: ['err', '! 문제 생김'], work: ['info', '▶ 일하는 중'], rest: ['neutral', '– 쉬는 중'], lead: ['info', '▶ 팀원 일 기다림']
  };
  const TEAM = { ryu: '분석팀', baek: '개발팀', chae: '디자인팀', pyo: '개발팀' };

  const BASE = {
    ryu: { s: 'work', m: '주간 매출 요약 · 12분째' },
    baek: { s: 'work', m: '서버 로그 정리 · 3분째' },
    chae: { s: 'rest', m: '최근: 로그인 화면 수정 · 어제 17:20' },
    pyo: { s: 'wait', m: '결제 기능에 필요한 도구 설치 승인 요청 · 1시간 12분째' }
  };

  // 목록: groups = [[이름, kind, [{key,s,m,sel,name,role}]]]
  const sRow = (p) => R.row({ f: p.key, t: p.name || NAME[p.key], k: p.role || `${ROLE[p.key]} · ${TEAM[p.key]}`, b: ST[p.s], m: p.m, sel: p.sel });
  const list = (groups, o = {}) => `<section class="pane">
      <div class="sh"><h2>직원 <span class="n">${o.total ?? 4}</span></h2><button class="more-link">오늘 끝낸 일 ${o.doneToday ?? 7}건 ›</button></div>
      <div class="staff-sum">${o.summary || '<span>⏳ 확인 기다림 <b>1</b></span><span>▶ 일하는 중 <b>2</b></span><span>– 쉬는 중 <b>1</b></span>'}</div>
      <div class="staff-tools"><div class="inp">${ic('search', 16)}<span class="ph">이름·직무 찾기</span></div>${R.chip(`${ic('filter', 16)} ${o.filter || '상태: 전체'}`, !!o.filter)}</div>
      ${groups.map(([title, kind, rows]) => `<div class="staff-grp ${kind || ''}">${title}</div><div class="rows">${rows.map(sRow).join('')}</div>`).join('')}
      ${o.more ? `<div class="pane-pad" style="border-top:1px solid var(--line);padding-top:8px;padding-bottom:8px"><button class="more-link">${o.more}</button></div>` : ''}
    </section>`;

  const groupsOf = (over = {}, sel) => {
    const all = R.STAFF.map((k) => ({ key: k, ...BASE[k], ...(over[k] || {}), sel: k === sel }));
    const need = all.filter((p) => p.s === 'wait' || p.s === 'err');
    const rest = all.filter((p) => !(p.s === 'wait' || p.s === 'err'));
    return [need.length ? ['처리 대기 · 대표 확인 필요', 'wait', need] : null, ['그 밖의 직원 · 급한 순', '', rest]].filter(Boolean);
  };

  const doneList = (items) => items.map(([t, k, w]) => `<div class="mrow">${R.ic('check', 16)}<div class="mm"><b>${t}</b><span>${k} · ${w}</span></div>${btn('결과 보기', 'ghost')}</div>`).join('');
  const DONE = { ryu: [['주간 매출 요약', '보고', '오늘 11:40'], ['고객 문의 분류표', '파일 1', '어제 16:10']], baek: [['홈페이지 검토', '화면 2 · 문서 1', '오늘 14:32']], chae: [['로그인 화면 수정', '화면 2', '어제 17:20']], pyo: [['결제 화면 점검표', '문서 1', '오늘 10:05']] };
  const CAN = { ryu: ['매출 표 요약해 줘', '문의 기록 분류해 줘'], baek: ['서버 로그 정리해 줘', '기능 안내 문서 갱신해 줘'], chae: ['배너 3종 만들어 줘', '화면 색 맞춰 줘'], pyo: ['결제 화면 점검해 줘', '출시 전 확인 목록 만들어 줘'] };

  // 프로필 상세
  const profile = (k, o = {}) => `<section class="pane det">
      <div><div class="crumb">직원·조직 ${ic('chev', 12)} 직원 목록</div>
        <div class="staff-ph" style="margin-top:8px">${face(k, 64)}<div class="pm"><h2 class="dt">${o.name || NAME[k]}</h2>
          <div class="dmeta">${badge(...ST[o.s || BASE[k].s])}<b>${o.role || ROLE[k]}</b><span>· ${o.team || TEAM[k]}</span>${k === 'baek' ? '<span>· ★ 리더</span>' : ''}</div></div></div>
        <div class="dact pc-only">${o.actions || `${btn('일 시키기', 'primary', { icon: 'send' })}${btn('대화')}${btn('소개', 'ghost')}`}</div></div>
      ${o.top || ''}
      <div class="dsec"><h3>지금 하는 일</h3>${o.now || `<div class="quote">${BASE[k].m}</div>`}</div>
      <div class="dsec"><h3>오늘 끝낸 일 · 완료·보관 <button class="more-link">보고·결과물 ›</button></h3>${doneList(o.done || DONE[k])}</div>
      <div class="dsec"><h3>이런 일을 시킬 수 있어요</h3><div class="chiprow">${(CAN[k] || []).map((c) => R.chip(c)).join('')}</div><div class="why">누르면 지시 칸에 채워져요. 보내기는 직접 눌러요.</div></div>
    </section>`;

  const aside = (o = {}) => `<div class="aside"><div class="card"><h3 class="ctitle" style="font-size:max(var(--fs-min),15px);line-height:max(var(--lh-min),22px);margin-bottom:8px">오늘 요약</h3>
      <div class="stats" style="grid-template-columns:repeat(2,minmax(0,1fr))"><div class="stat"><span>끝낸 일</span><b class="big-num">${o.done ?? 7}</b></div><div class="stat"><span>확인 필요</span><b class="big-num">${o.wait ?? 1}</b></div></div>
      <button class="more-link">보고·결과물에서 보기 ›</button></div>
      <div class="card"><div class="between" style="margin-bottom:8px"><h3 class="ctitle" style="font-size:max(var(--fs-min),15px);line-height:max(var(--lh-min),22px)">사무실</h3><button class="more-link">사무실 보기 ›</button></div>${R.map()}</div></div>`;

  const subtabs = (n = 4) => R.tabs([['직원 목록', n, true], ['팀 구성', 3]]);
  const head = {
    active: 'staff', title: '직원·조직', sub: '직원 4명 · 예시 자료',
    actions: btn('직원 추가', 'primary', { icon: 'plus' }),
    phoneActions: `<button class="iconbtn" aria-label="찾기">${ic('search')}</button><button class="iconbtn" aria-label="직원 추가">${ic('plus')}</button>`
  };
  const page = (o) => R.shell({ ...head, ...o, body: CSS + o.body });

  const pyoAsk = `<div class="staff-ask"><b>⏳ 승인 대기 · 결제 기능에 필요한 도구 설치</b><div class="small" style="margin-top:4px">표테스트가 <b style="color:var(--text)">사무실 맥북</b>에서 설치 명령을 실행하려고 해요. 프로젝트 폴더에 파일이 추가되고 설치 파일 약 12MB를 받아요. 돈이 나가는 일은 없어요.</div>
      <div style="margin-top:8px">${R.impact(['폴더에 파일 추가 · 약 12MB', '돈·외부 전송 없음'])}</div>
      <div class="dact"><span class="pc-only hstack">${btn('승인', 'primary')}${btn('반려')}</span>${btn('결재함에서 보기', 'ghost')}</div></div>`;

  R.page('staff', {
    empty: () => page({
      sub: '직원 0명 · 예시 자료', counts: { today: 0, inbox: 0 },
      body: `${subtabs(0)}<div class="split has-aside"><div class="list">${empty({ f: 'ryu', title: '아직 직원이 없어요', desc: '직무만 고르면 첫 직원을 바로 추가할 수 있어요. 추가한 직원은 여기에 급한 순으로 모여요.', action: btn('직원 추가', 'primary', { icon: 'plus' }) })}</div>
        <div class="detail pc-only"><section class="pane det"><h2 class="ctitle">직원을 고르면 여기에 프로필이 보여요</h2><p class="muted" style="margin:0">지금 하는 일, 확인 기다리는 일, 오늘 끝낸 일을 한곳에서 볼 수 있어요.</p>
          <div class="chiprow">${R.chip('데이터 분석')}${R.chip('서버·기능 개발')}${R.chip('디자이너')}${R.chip('검수 담당')}</div><div class="why">자주 고르는 직무예요. 누르면 직원 추가 창이 그 직무로 열려요.</div></section></div>
        ${aside({ done: 0, wait: 0 })}</div>`
    }),
    loading: () => page({
      body: `${subtabs('–')}${R.loading('직원 목록을 불러오는 중…')}<div class="split has-aside"><div class="list"><section class="pane"><div class="sh"><h2>직원</h2></div>${R.skRows(4)}</section></div>
        <div class="detail"><section class="pane det" aria-hidden="true"><div class="hstack"><span class="sk" style="width:64px;height:64px;border-radius:12px"></span><span class="sk t" style="flex:1"></span></div><span class="sk l"></span><span class="sk s"></span><span class="sk" style="height:96px"></span></section></div>
        <div class="aside"><div class="card"><span class="sk" style="height:160px"></span></div></div></div>`
    }),
    progress: () => page({
      body: `${subtabs()}<div class="split has-aside"><div class="list">${list(groupsOf({ chae: { s: 'work', m: `랜딩 시안 정리 · 2/3단계 · 12분째 ${helpers(false)}` }, baek: { s: 'lead', m: '팀원 2명의 일을 기다리는 중' } }, 'chae'), { summary: '<span>⏳ 확인 기다림 <b>1</b></span><span>▶ 일하는 중 <b>3</b></span>' })}</div>
        <div class="detail">${profile('chae', {
          s: 'work', actions: `${btn('대화 보기', 'primary')}${btn('멈추기', 'ghost', { icon: 'pause' })}`,
          now: `<div class="quote">랜딩 페이지 시안 3종의 색과 글자 크기를 맞추는 중이에요.</div><div class="progress" style="margin-top:8px"><i style="width:66%"></i></div><div class="small muted" style="margin-top:4px">▶ 진행 중 · 2/3단계 · 12분째 · 최근 활동 14:05</div><div style="margin-top:8px">${helpers(true)}</div>`
        })}</div>${aside({ wait: 1 })}</div>`
    }),
    waiting: () => page({
      back: '직원', phoneTitle: '표테스트', phoneActions: '',
      actbar: `${btn('반려', 'secondary', { lg: true })}${btn('설치 승인', 'primary', { lg: true })}`,
      body: `<div class="pc-only">${subtabs()}</div><div class="split has-aside show-detail"><div class="list">${list(groupsOf({}, 'pyo'))}</div>
        <div class="detail">${profile('pyo', { s: 'wait', top: pyoAsk, now: '<div class="quote">결제 기능에 필요한 도구 설치 승인을 기다리며 멈춰 있어요. 승인하면 바로 이어서 해요.</div>' })}</div>${aside()}</div>`
    }),
    done: () => page({
      body: `${subtabs()}<div class="split has-aside"><div class="list">${list(groupsOf({ pyo: { s: 'work', m: '결제 기능에 필요한 도구 설치 · 방금 시작' }, chae: { s: 'rest', m: '최근: 배너 3종 · 방금 끝냄' } }, 'chae'), { summary: '<span>▶ 일하는 중 <b>3</b></span><span>– 쉬는 중 <b>1</b></span>', doneToday: 8 })}</div>
        <div class="detail">${profile('chae', {
          s: 'rest',
          top: `<div class="donebox"><div class="dh">✓ 배너 3종을 끝냈어요</div><div class="dd">14:40 완료 · 결과 3개를 보고·결과물에 모았어요. 채컬러는 지금 쉬는 중이에요.</div><div class="dact">${btn('결과 보기', 'primary')}${btn('일 시키기', 'secondary', { icon: 'send' })}</div></div>`,
          now: '<div class="quote">맡은 일이 없어요. 새 일을 시키면 바로 시작해요.</div>',
          done: [['배너 3종', '화면 3', '방금 14:40'], ...DONE.chae]
        })}</div>${aside({ done: 8, wait: 0 })}</div>`,
      overlay: toast({ title: '채컬러가 배너 3종을 끝냈어요', desc: '보고·결과물에 3개 모음', actions: btn('결과 보기', 'ghost') })
    }),
    error: () => page({
      body: `${subtabs()}${R.banner('err', '! 류데이터 님이 문제로 멈췄어요', '고객 안내 메일 발송 중 메일 서비스 로그인이 만료됐어요. 다시 시도하면 남은 180통만 보내요.', btn('다시 시도', 'secondary', { icon: 'retry' }))}
        <div class="split has-aside"><div class="list">${list(groupsOf({ ryu: { s: 'err', m: '고객 안내 메일 발송 · 25분 전 멈춤' } }, 'ryu'), { summary: '<span>! 문제 생김 <b>1</b></span><span>⏳ 확인 기다림 <b>1</b></span><span>▶ 일하는 중 <b>1</b></span>' })}</div>
        <div class="detail">${profile('ryu', {
          s: 'err', actions: `${btn('다시 시도', 'secondary', { icon: 'retry' })}${btn('대화')}${btn('이 일 멈추기', 'ghost')}`,
          top: `<div class="failbox"><b>! 메일을 보내지 못했어요</b><div class="small">메일 서비스 로그인이 만료됐어요(사무실 맥북). 이미 보낸 120통은 다시 보내지 않아요.</div><div class="dact">${btn('다시 시도', 'primary', { icon: 'retry' })}</div></div>`,
          now: '<div class="progress"><i style="width:40%"></i></div><div class="small muted" style="margin-top:4px">300통 중 120통 보냄 · 13:53에 멈춤</div>'
        })}</div>${aside()}</div>`,
      overlay: toast({ kind: 'err', title: '류데이터의 일이 멈췄어요', desc: '로그인 만료 · 닫을 때까지 보여요', actions: btn('다시 시도', 'ghost') })
    }),
    long: () => page({
      back: '직원', phoneTitle: '류데이터', phoneActions: '',
      actbar: btn('일 시키기', 'primary', { lg: true, icon: 'send' }),
      body: `<div class="pc-only">${subtabs()}</div><div class="split has-aside show-detail"><div class="list">${list([['그 밖의 직원 · 급한 순', '', [
          { key: 'ryu', s: 'work', sel: true, role: '데이터 분석 · 고객경험 개선 태스크포스(2027 상반기)', m: `<span class="clamp2">${R.LONG_TITLE}</span>` },
          { key: 'baek', ...BASE.baek }, { key: 'chae', ...BASE.chae }, { key: 'pyo', s: 'work', m: '결제 기능에 필요한 도구 설치 · 5분째' }
        ]]], { summary: '<span>▶ 일하는 중 <b>3</b></span><span>– 쉬는 중 <b>1</b></span>' })}</div>
        <div class="detail">${profile('ryu', {
          s: 'work', team: '고객경험 개선 태스크포스(2027 상반기) · 분석팀 겸임',
          now: `<div class="quote read"><b>${R.LONG_TITLE}</b><div class="clamp3" style="margin-top:6px">${R.LONG_TEXT}</div><button class="more-link">더 보기 (전체 8줄)</button></div><div class="small muted" style="margin-top:4px">▶ 진행 중 · 1시간 4분째 · 최근 활동 14:20</div>`,
          done: [['상담 기록 분류표_2027년1분기_최종_검토본_v3.xlsx 정리와 근거 상담 번호 목록 붙이기', '파일 2', '오늘 11:40'], ...DONE.ryu.slice(1)]
        })}</div>${aside({ wait: 0 })}</div>`
    }),
    many: () => {
      const names = [['ryu', '김분석', '데이터 분석 · 분석팀'], ['baek', '오서버', '서버·기능 개발 · 개발팀'], ['chae', '한색감', '디자이너 · 디자인팀'], ['pyo', '정점검', '검수 담당 · 개발팀']];
      const extra = names.map(([k, n, r], i) => ({ key: k, name: n, role: r, s: ['work', 'work', 'rest', 'work'][i], m: ['문의 기록 분류 · 30분째', '서버 응답 속도 점검 · 8분째', '최근: 아이콘 정리 · 어제', '회원가입 점검 · 2분째'][i] }));
      return page({
        sub: '직원 48명 · 예시 자료', counts: { inbox: 12 },
        body: `${subtabs(48)}<div class="split has-aside"><div class="list">${list([
            ['처리 대기 · 대표 확인 필요 6', 'wait', [{ key: 'pyo', ...BASE.pyo, sel: true }, { key: 'ryu', s: 'err', m: '고객 안내 메일 발송 · 25분 전 멈춤' }, { key: 'chae', name: '윤화면', role: '디자이너 · 디자인팀', s: 'wait', m: '배너 색 확인 질문 · 40분째' }]],
            ['그 밖의 직원 · 급한 순 42', '', [{ key: 'baek', ...BASE.baek }, ...extra]]
          ], { total: 48, doneToday: 63, filter: '팀: 전체', summary: '<span>⏳ 확인 6</span><span>! 문제 1</span><span>▶ 일하는 중 <b>29</b></span><span>– 쉬는 중 <b>12</b></span>', more: '모두 보기 48명 · 다음 38명 ›' })}</div>
          <div class="detail">${profile('pyo', { s: 'wait', top: pyoAsk, now: '<div class="quote">결제 기능에 필요한 도구 설치 승인을 기다리며 멈춰 있어요.</div>' })}</div>${aside({ done: 63, wait: 6 })}</div>`
      });
    }
  });
})();
