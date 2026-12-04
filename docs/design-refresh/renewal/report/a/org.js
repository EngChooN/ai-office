// A · 직원·조직 > 팀 구성. 팀·프로젝트 목록 + 선택한 팀 상세 (+ 넓은 PC 무소속·끝낸 프로젝트 240).
// 폰: 목록 1칸(오류·긴 글은 팀 상세 + 아래 고정 행동) / 태블릿: 목록 42% + 상세 / PC: 목록 320 + 상세
// 처리 대기 = 상세의 '확인 기다림' 구역(승인·검토 버튼까지), 완료·보관 = '끝낸 프로젝트' 탭(지금 앱은 지움 → 보관으로 제안).
(() => {
  const { ic, face, faces, badge, btn, empty, toast, NAME, ROLE } = R;

  const CSS = `<style>
    .org-mem{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,200px),1fr));gap:8px}
    .org-mem .m{display:flex;gap:10px;align-items:center;border:0;border-radius:var(--r-in);padding:8px 10px;min-width:0;background:var(--surface2)}
    .org-mem .m .mm{flex:1;min-width:0;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px)}
    .org-mem .m .mm b{display:block;font-weight:650;overflow-wrap:anywhere}
    .org-mem .m .mm span{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
    .org-kind{display:inline-flex;align-items:center;font-size:max(var(--fs-min),11px);line-height:max(var(--lh-min),16px);font-weight:700;border-radius:999px;padding:1px 8px;background:var(--fill);color:var(--muted)}
    .org-kind.lab{background:#EDE9FE;color:#5B21B6}
    .org-ask{border:0;background:var(--waitbg);border-radius:var(--r-card);padding:4px 12px}
    .org-q{display:flex;flex-direction:column;gap:8px;padding:12px 0;border-top:1px solid #F3D58A;min-width:0}
    .org-q:first-child{border-top:0}
    .org-q .qh{display:flex;gap:10px;align-items:center;min-width:0}
    .org-q .qh .mm{flex:1;min-width:0}
    .org-q .qh b{display:block;font-weight:650;font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px);overflow-wrap:anywhere}
    .org-q .qh span{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
    .org-q .qa{display:flex;gap:8px;flex-wrap:wrap}
    .org-q .qp{display:flex;gap:8px;flex-wrap:wrap}
    .org-q .qp span{border:0;background:var(--surface);border-radius:var(--r-in);padding:6px 10px;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);min-width:0;overflow-wrap:anywhere}
    @media (max-width:767px){.org-q .qh b{font-size:16px;line-height:24px}.org-q .qp span{font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),22px)}}
    @media (min-width:768px){.split>.aside.org-aside{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,240px),1fr));align-items:start}}
    .org-new{display:flex;gap:12px;align-items:center;border:0;border-radius:var(--r-card);padding:12px 16px;background:var(--fill);min-width:0}
    .org-new .cm{flex:1;min-width:0}
    .org-new .cm b{display:block;font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px)}
    .org-new .cm span{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
  </style>`;

  // 팀 목록 줄
  const T = {
    dev: { t: '개발팀', kind: '팀', f: 'baek', st: ['info', '▶ 2명 일하는 중'], m: '백서버 ★ · 표테스트 · 2명' },
    design: { t: '디자인팀', kind: '팀', f: 'chae', st: ['neutral', '– 모두 쉬는 중'], m: '채컬러 ★ · 1명' },
    data: { t: '분석팀', kind: '팀', f: 'ryu', st: ['info', '▶ 1명 일하는 중'], m: '류데이터 ★ · 1명' },
    launch: { t: '출시 준비', kind: '프로젝트', f: 'pyo', st: ['wait', '⏳ 확인 기다림 2'], m: '표테스트 ★ 외 2명 · 마감 12월 12일' }
  };
  const tRow = (key, o = {}) => {
    const x = { ...T[key], ...o };
    return R.row({ f: x.f, t: x.t, b: x.st, m: `<span class="org-kind${x.kind === '프로젝트' ? ' lab' : ''}">${x.kind}</span> ${x.m}`, sel: o.sel });
  };
  const list = (o = {}) => `<section class="pane">
      ${R.tabs([['운영 중', o.liveN ?? 4, !o.archive], ['끝낸 프로젝트', o.archN ?? 2, !!o.archive]])}
      ${o.tools ? `<div class="pane-pad" style="padding-bottom:8px;display:flex;flex-direction:column;gap:8px">${o.tools}</div>` : ''}
      ${(o.groups || [['팀', 3, ['dev', 'design', 'data']], ['프로젝트', 1, ['launch']]]).map(([g, n, keys]) => `<div class="sh" style="padding-top:12px"><h2>${g} <span class="n">${n}</span></h2></div>
        <div class="rows" style="border-top:1px solid var(--line)">${keys.map((k) => (typeof k === 'string' ? tRow(k, { sel: k === o.sel, ...(o.over && o.over[k]) }) : R.row(k))).join('')}</div>`).join('')}
      ${o.more ? `<div class="pane-pad" style="border-top:1px solid var(--line);padding-top:8px;padding-bottom:8px"><button class="more-link">${o.more}</button></div>` : ''}
    </section>
    <div class="org-new">${R.ic('plus')}<div class="cm"><b>＋ 새 팀·프로젝트</b><span>3단계로 만들어요: 무엇을 → 이름과 하는 일 → 누가 함께</span></div></div>`;

  const member = (k, st, role) => `<div class="m">${face(k, 32)}<div class="mm"><b>${NAME[k]}${role ? ` · ${role}` : ''}</b><span>${st}</span></div></div>`;

  // 팀 상세
  const detail = (o) => `<section class="pane det">
      <div><div class="crumb">직원·조직 ${ic('chev', 12)} 팀 구성 ${ic('chev', 12)} ${o.kind || '팀'}</div>
        <h2 class="dt${o.clamp ? ' clamp2' : ''}">${o.title}</h2>
        <div class="dmeta">${badge(...o.st)}<span class="org-kind${o.kind === '프로젝트' ? ' lab' : ''}">${o.kind || '팀'}</span>${o.f ? `${face(o.f, 20)}<b>리더 ${NAME[o.f]}</b>` : '<b>리더 없음</b>'}<span>· ${o.meta}</span></div>
        <div class="dact pc-only">${o.actions || `${btn('일 시키기', 'primary', { icon: 'send' })}${btn('대화방')}${btn('이름·사람 바꾸기', 'ghost', { icon: 'edit' })}`}</div></div>
      ${o.top || ''}
      <div class="dsec"><h3>${o.kind === '프로젝트' ? '목표' : '하는 일'}</h3>${o.goal}</div>
      <div class="dsec"><h3>사람 ${o.memN ?? ''}<button class="more-link">사람 바꾸기</button></h3><div class="org-mem">${o.members}</div></div>
      ${o.extra || ''}
    </section>`;

  const aside = (o = {}) => `<div class="aside org-aside">
      <div class="card"><div class="between" style="margin-bottom:4px"><h3 class="ctitle" style="font-size:max(var(--fs-min),15px);line-height:max(var(--lh-min),22px)">무소속</h3><span class="small muted">${o.free ?? 0}명</span></div>
        ${o.free ? `<div class="mrow">${faces(['chae'], 28)}<div class="mm"><b>채컬러</b><span>팀에 넣으면 리더가 일을 나눠요</span></div></div>` : '<div class="small muted">모든 직원이 팀에 있어요.</div>'}</div>
      <div class="card"><div class="lbl-s">끝낸 프로젝트 · 보관</div>
        <div class="mrow"><div class="mm"><b>11월 이벤트 페이지</b><span>✓ 11월 28일 끝냄 · 결과 6</span></div></div>
        <div class="mrow"><div class="mm"><b>로그인 개편</b><span>✓ 11월 14일 끝냄 · 결과 3</span></div></div>
        <button class="more-link">끝낸 프로젝트 모두 보기 ›</button></div>
      ${R.adv('<div class="small muted">이 PC의 다른 프로그램에서 일하는 직원 2명이에요. 여기서는 보기만 해요. 답은 그 프로그램에서 해 주세요.</div>', '앱 밖에서 일하는 직원 2명')}</div>`;

  const DEV = {
    title: '개발팀', st: ['info', '▶ 2명 일하는 중'], f: 'baek', meta: '팀원 2명 · 1층',
    goal: '<div class="quote">서버와 결제 기능을 만들고 출시 전에 점검해요.</div>',
    members: member('baek', '▶ 서버 로그 정리 · 3분째', '★ 리더') + member('pyo', '▶ 결제 화면 점검 · 8분째'), memN: 2
  };
  const LAUNCH = {
    title: '출시 준비', kind: '프로젝트', st: ['wait', '⏳ 확인 기다림 2'], f: 'pyo', meta: '마감 12월 12일 · 3명',
    goal: '<div class="quote">12월 12일 새 버전 출시. 결제·문구·화면 점검을 끝내고 안내 메일을 보낸다.</div>',
    members: member('pyo', '⏳ 승인 기다림', '★ 리더') + member('baek', '▶ 서버 로그 정리') + member('chae', '◎ 검토 기다림'), memN: 3
  };

  const subtabs = (n = 3) => R.tabs([['직원 목록', 4], ['팀 구성', n, true]]);
  const head = {
    active: 'org', title: '직원·조직', sub: '팀 3 · 프로젝트 1 · 예시 자료',
    actions: btn('＋ 새 팀·프로젝트', 'primary'),
    phoneActions: `<button class="iconbtn" aria-label="찾기">${ic('search')}</button><button class="iconbtn" aria-label="새 팀·프로젝트">${ic('plus')}</button>`
  };
  const page = (o) => R.shell({ ...head, ...o, body: CSS + o.body });
  const layout = (l, d, a = aside()) => `<div class="split has-aside"><div class="list">${l}</div><div class="detail">${d}</div>${a}</div>`;

  R.page('org', {
    empty: () => page({
      sub: '팀 0 · 프로젝트 0 · 예시 자료',
      body: `${subtabs(0)}<div class="split has-aside"><div class="list">${empty({ f: 'baek', title: '아직 팀이 없어요', desc: '팀은 늘 함께 일하는 부서, 프로젝트는 끝이 있는 일이에요. 팀을 만들고 리더를 정하면 일을 한 번에 맡길 수 있어요.', action: btn('＋ 새 팀·프로젝트', 'primary') })}</div>
        <div class="detail pc-only"><section class="pane det"><h2 class="ctitle">지금은 직원 4명이 모두 무소속이에요</h2><p class="muted" style="margin:0">팀이 없어도 직원에게 한 명씩 일을 시킬 수 있어요.</p>
          <div class="org-mem">${R.STAFF.map((k) => member(k, `${ROLE[k]} · 무소속`)).join('')}</div></section></div>
        ${aside({ free: 4 })}</div>`
    }),
    loading: () => page({
      body: `${subtabs('–')}${R.loading('팀과 프로젝트를 불러오는 중…')}<div class="split has-aside"><div class="list"><section class="pane">${R.tabs([['운영 중', '–', true], ['끝낸 프로젝트', '–']])}${R.skRows(4)}</section></div>
        <div class="detail"><section class="pane det" aria-hidden="true"><span class="sk t"></span><span class="sk l"></span><span class="sk" style="height:64px"></span><span class="sk s"></span></section></div>
        <div class="aside"><div class="card"><span class="sk l"></span><span class="sk s" style="margin-top:8px"></span></div></div></div>`
    }),
    progress: () => page({
      body: `${subtabs()}${layout(list({ sel: 'dev' }), detail({
        ...DEV,
        actions: `${btn('일 시키기', 'primary', { icon: 'send' })}${btn('대화방')}${btn('멈추기', 'ghost', { icon: 'pause' })}`,
        extra: `<div class="dsec"><h3>진행 중인 일 2</h3>
          <div class="mrow">${face('baek', 28)}<div class="mm"><b>서버 로그 정리</b><span>▶ 진행 중 · 3분째 · 최근 14:18</span></div></div>
          <div class="mrow">${face('pyo', 28)}<div class="mm"><b>결제 화면 점검 (매뉴얼 단계 3/5)</b><span>▶ 진행 중 · 8분째</span><div class="progress" style="margin-top:4px"><i style="width:60%"></i></div></div></div></div>`
      }), aside({ free: 1 }))}`
    }),
    waiting: () => page({
      counts: { inbox: 5 },
      body: `${subtabs()}${layout(list({ sel: 'launch' }), detail({
        ...LAUNCH,
        top: `<div class="dsec"><h3>처리 대기 · 확인 기다림 2</h3><div class="org-ask">
          <div class="org-q"><div class="qh">${face('pyo', 28)}<div class="mm"><b>결제 기능에 필요한 도구 설치 · 허락 요청</b><span>⏳ 승인 대기 · 사무실 맥북 · 1시간 12분째</span></div></div>
            ${R.impact(['폴더에 결제 기능 파일 추가', '설치 파일 받기 약 12MB', '돈·외부 전송 없음'])}
            <div class="qa">${btn('승인', 'secondary')}${btn('반려')}${btn('열어서 확인', 'ghost', { icon: 'eye' })}</div></div>
          <div class="org-q"><div class="qh">${face('chae', 28)}<div class="mm"><b>배너 문구 3안 · 결과 검토</b><span>◎ 검토 대기 · 20분 전 보고</span></div></div>
            <div class="qp"><span>① 겨울 할인 시작</span><span>② 새해 준비 특가</span><span>③ 이번 주만 20%</span></div>
            <div class="qa">${btn('결과 열기', 'secondary', { icon: 'eye' })}${btn('검토 완료', 'secondary')}${btn('다시 요청', 'ghost')}</div></div>
        </div></div>`
      }), aside({ free: 0 }))}`
    }),
    done: () => page({
      sub: '팀 4 · 프로젝트 1 · 예시 자료',
      body: `${subtabs(4)}${layout(list({ sel: 'design', liveN: 5, groups: [['팀', 4, ['design', 'dev', 'data', { f: 'ryu', t: '고객지원팀', b: ['neutral', '– 모두 쉬는 중'], m: '<span class="org-kind">팀</span> 류데이터 ★ · 1명' }]], ['프로젝트', 1, ['launch']]], over: { design: { st: ['ok', '✓ 방금 만듦'] } } }), detail({
        title: '디자인팀', st: ['ok', '✓ 방금 만듦'], f: 'chae', meta: '팀원 1명 · 1층', actions: `${btn('일 시키기', 'secondary', { icon: 'send' })}${btn('대화방')}${btn('이름·사람 바꾸기', 'ghost', { icon: 'edit' })}`,
        top: `<div class="donebox"><div class="dh">✓ 디자인팀을 만들었어요</div><div class="dd">채컬러가 리더예요. 리더에게 첫 일을 시키면 업무 보드에 카드가 생겨요.</div><div class="dact">${btn('리더에게 첫 일 시키기', 'primary', { icon: 'send' })}${btn('대화방 열기')}</div></div>`,
        goal: '<div class="quote">화면 시안과 배너, 아이콘을 맡아요.</div>',
        members: member('chae', '– 쉬는 중', '★ 리더'), memN: 1
      }), aside({ free: 0 }))}`,
      overlay: toast({ title: '디자인팀을 만들었어요', desc: '팀 4 · 리더 채컬러', actions: btn('첫 일 시키기', 'ghost') })
    }),
    error: () => page({
      back: '팀 구성', phoneTitle: '고객지원팀', phoneActions: '',
      actbar: `${btn('닫기', 'secondary', { lg: true })}${btn('다시 시도', 'primary', { lg: true })}`,
      body: `<div class="pc-only">${subtabs()}</div><div class="split has-aside show-detail">
        <div class="list">${list({ sel: 'cs', groups: [['팀', 4, ['dev', 'design', 'data', { f: 'ryu', t: '고객지원팀', b: ['err', '! 일부 저장 실패'], m: '<span class="org-kind">팀</span> 리더 없음 · 1명', sel: true }]], ['프로젝트', 1, ['launch']]] })}</div>
        <div class="detail">${detail({
          title: '고객지원팀', st: ['err', '! 일부 저장 실패'], meta: '팀원 1명',
          actions: `${btn('다시 시도', 'primary', { icon: 'retry' })}${btn('일 시키기', 'secondary', { disabled: true })}`,
          top: `<div class="failbox"><b>! 팀은 만들었지만 일부를 저장하지 못했어요</b><div class="small">표테스트를 팀에 넣는 중 사무실 맥북과 연결이 끊겼어요. 다시 시도하면 남은 사람만 이어서 넣어요.</div></div>
            <div class="hint">리더가 없어서 <b>일 시키기</b>를 쓸 수 없어요. 아래 사람 중 한 명을 리더로 정해 주세요.</div>`,
          goal: '<div class="quote">고객 문의를 분류하고 자주 묻는 질문 답변을 만들어요.</div>',
          members: `${member('ryu', '✓ 넣음 · 리더 아님')}<div class="m" style="border-color:#F5B5AE;background:var(--errbg)">${face('pyo', 32)}<div class="mm"><b>표테스트</b><span style="color:var(--err)">! 넣지 못함</span></div></div>`, memN: '1/2'
        })}</div>${aside({ free: 1 })}</div>`,
      overlay: toast({ kind: 'err', title: '고객지원팀을 다 저장하지 못했어요', desc: '1명 넣지 못함 · 닫을 때까지 보여요', actions: btn('다시 시도', 'ghost') })
    }),
    long: () => page({
      back: '팀 구성', phoneTitle: '프로젝트 상세', phoneActions: '',
      actbar: btn('일 시키기', 'primary', { lg: true, icon: 'send' }),
      body: `<div class="pc-only">${subtabs()}</div><div class="split has-aside show-detail">
        <div class="list">${list({ groups: [['팀', 3, ['dev', 'design', 'data']], ['프로젝트', 2, ['launch', { f: 'ryu', t: '<span class="clamp2">고객경험 개선 태스크포스(2027 상반기) — 상담 기록 분류와 자주 묻는 질문 답변 정리</span>', b: ['info', '▶ 1명 일하는 중'], m: '<span class="org-kind lab">프로젝트</span> 류데이터 ★ 외 1명 · 마감 2027년 1월 31일', sel: true }]]] })}</div>
        <div class="detail">${detail({
          title: '고객경험 개선 태스크포스(2027 상반기) — 상담 기록 분류와 자주 묻는 질문 답변 정리', kind: '프로젝트', st: ['info', '▶ 1명 일하는 중'], f: 'ryu', meta: '마감 2027년 1월 31일 · 2명',
          goal: `<div class="quote read"><div class="clamp3">${R.LONG_TITLE}. ${R.LONG_TEXT}</div><button class="more-link">더 보기 (전체 9줄)</button></div>`,
          members: member('ryu', '▶ 상담 기록 분류 · 1시간 4분째', '★ 리더') + member('pyo', '– 검토 담당 · 쉬는 중'), memN: 2,
          extra: `<div class="dsec"><h3>먼저 읽을 문서 3</h3>${['상담 기록 분류표_2027년1분기_최종_검토본_v3.xlsx', '자주 묻는 질문 답변 초안(법무 확인 필요 3건 표시).docx', '고객 안내 메일 짧은 판.md'].map((n) => `<div class="fileline" style="margin-top:8px">${ic('file')}<div class="fm"><b>${n}</b><span>사무실 맥북</span></div></div>`).join('')}</div>`
        })}</div>${aside()}</div>`
    }),
    many: () => {
      const extra = [['ryu', '데이터 품질팀', '▶ 3명 일하는 중', '팀'], ['baek', '인프라팀', '– 모두 쉬는 중', '팀'], ['chae', '브랜드팀', '⏳ 확인 기다림 1', '팀'], ['pyo', '앱 점검 주간', '▶ 2명 일하는 중', '프로젝트']];
      const toRow = ([f, t, s, kind]) => ({ f, t, b: [s.startsWith('⏳') ? 'wait' : s.startsWith('▶') ? 'info' : 'neutral', s], m: `<span class="org-kind${kind === '프로젝트' ? ' lab' : ''}">${kind}</span> ${NAME[f]} ★ 외 ${3 + t.length % 4}명` });
      return page({
        sub: '팀 14 · 프로젝트 10 · 직원 48명 · 예시 자료',
        body: `${subtabs(24)}${layout(list({
          sel: 'launch', liveN: 24, archN: 37,
          tools: `<div class="inp" style="height:40px">${ic('search', 16)}<span class="ph">팀·프로젝트·리더 찾기</span></div><div class="hstack">${R.chip('전체 24', true)}${R.chip('⏳ 확인 기다림 5')}${R.chip('리더 없음 2')}</div>`,
          groups: [['팀', 14, ['dev', ...extra.slice(0, 3).map(toRow)]], ['프로젝트', 10, ['launch', toRow(extra[3])]]],
          more: '모두 보기 24개 · 다음 18개 ›'
        }), detail({ ...LAUNCH, top: `<div class="banner wait"><div class="bm"><b>⏳ 확인 기다림 2</b><span>결제 기능에 필요한 도구 설치 허락 · 배너 문구 검토</span></div><div class="ba">${btn('결재함에서 보기', 'secondary')}</div></div>` }), aside({ free: 3 }))}`
      });
    }
  });
})();
