// A · 결재함. 처리 대기(종류별 묶음) / 완료·보관(내가 내린 결재 + 자동 처리)을 탭으로 나눈다.
// 폰: 목록 1칸(판단이 핵심인 상황은 상세 + 아래 고정 승인/반려) / 태블릿: 목록 42% + 판단 상세 / PC: 목록 320 + 상세 (+ 넓은 PC 자동 승인 규칙·오늘 처리 240)
// 버튼: 권한 판단은 승인/반려, 결과 판단은 검토 완료/다시 요청, 질문은 답변 보내기. 처리하면 카드가 사라지지 않고 완료·보관으로 옮겨 간다.
(() => {
  const { ic, face, badge, btn, empty, toast, NAME } = R;

  const CSS = `<style>
    .inbox-grp{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);font-weight:700;color:var(--muted);padding:8px 16px 6px;border-top:1px solid var(--line);background:var(--surface2);display:flex;justify-content:space-between;gap:8px}
    .inbox-tools{display:flex;gap:8px;flex-wrap:wrap;padding:12px 16px}
    .inbox-tools .inp{flex:1 1 180px;height:40px}
    .inbox-impact{border:0;border-radius:var(--r-in);overflow:hidden;background:var(--surface2)}
    .inbox-impact div{display:flex;gap:10px;padding:10px 12px;border-top:1px solid var(--line);font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);min-width:0}
    .inbox-impact div:first-child{border-top:0}
    .inbox-impact dt{width:72px;flex:none;color:var(--muted);font-weight:600}
    .inbox-impact dd{margin:0;flex:1;min-width:0;overflow-wrap:anywhere}
    .inbox-plan{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}
    .inbox-plan li{display:flex;gap:10px;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);min-width:0}
    .inbox-plan .no{width:22px;height:22px;border-radius:50%;background:var(--surface2);display:inline-flex;align-items:center;justify-content:center;font-size:max(var(--fs-min),12px);font-weight:700;flex:none}
    .inbox-plan .sm{flex:1;min-width:0;overflow-wrap:anywhere}
    .inbox-rule{display:flex;align-items:center;gap:10px;padding:10px 0;border-top:1px solid var(--line);font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);min-width:0}
    .inbox-rule:first-of-type{border-top:0}
    .inbox-rule .rm{flex:1;min-width:0}
    .inbox-rule .rm span{display:block;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
    .inbox-decide{display:flex;flex-direction:column;gap:10px;border-top:1px solid var(--line);padding-top:16px}
  </style>`;

  const P = {
    pay: { id: 'pay', f: 'pyo', t: '결제 기능에 필요한 도구 설치', k: '허락 요청', b: ['wait', '⏳ 승인 대기'], m: '표테스트 · 1시간 12분 기다림' },
    plan: { id: 'plan', f: 'chae', t: '랜딩 개편 기획안', k: '기획 확인', b: ['wait', '⏳ 기획 확인'], m: '채컬러 · 3단계 · 40분 기다림' },
    ask: { id: 'ask', f: 'baek', t: '기능 안내 문서 갱신', k: '답변 보내기', b: ['wait', '? 질문'], m: '백서버 · 48분 기다림' },
    home: { id: 'home', f: 'baek', t: '홈페이지 검토', k: '결과 검토', b: ['info', '◎ 검토 대기'], m: '백서버 · 마감 오늘 18:00' },
    // 매뉴얼 단계 확인(fill-spec B5-①): 영향 한 줄을 보조 줄에
    manual: { id: 'manual', f: 'chae', t: '신규 기능 출시 · 2/4단계 ‘디자인’ 끝', b: ['wait', '📘 매뉴얼 단계 확인'], m: '확인하면 3단계 ‘개발’을 백서버가 시작해요 · 돈·외부 전송 없음' },
    meet: { id: 'meet', f: 'ryu', t: '주간 회의 결정 · 출시일', k: '결정', b: ['wait', '? 결정 대기'], m: '회의 · 류데이터 외 2명 · 20분 기다림' }
  };
  // 앱 밖에서 일하는 직원 = 이 PC의 다른 프로그램(창)에서 일하는 AI (fill-spec §3-6). 다른 PC와 상관없음. 여기서는 보기만, 답은 그 프로그램에서
  // [어디서 답하나요?]는 보조 줄 끝에(제목을 좁히지 않게), 이 줄은 여기서 열리는 상세가 없으므로 › 없음
  const where = btn('어디서 답하나요?', 'ghost', { icon: 'help' });
  const OUTSIDE = [
    { id: 'o1', t: '결제 폴더 파일 고치기', k: '허락 요청', b: ['neutral', '앱 밖 직원'], m: `Claude 프로그램 창 1 · 이 PC · 12분 기다림</span>${where}<span>`, right: ' ' },
    { id: 'o2', t: '테스트 다시 돌릴까요?', k: '질문', b: ['neutral', '앱 밖 직원'], m: `Claude 프로그램 창 2 · 이 PC · 4분 기다림</span>${where}<span>`, right: ' ' }
  ];
  const DONE = [
    { id: 'd1', f: 'pyo', t: '결제 기능에 필요한 도구 설치', k: '승인함', b: ['ok', '✓ 승인'], m: '오늘 14:22 · 내가 결정' },
    { id: 'd2', f: 'chae', t: '배너 색 바꾸기', k: '반려함', b: ['neutral', '↩ 반려'], m: '오늘 11:05 · “파랑 계열로 다시”' },
    { id: 'd3', f: 'baek', t: '서버 재시작', k: '자동 승인', b: ['ok', '✓ 자동'], m: '오늘 09:40 · 규칙: 사무실 맥북 재시작' },
    { id: 'd4', f: 'ryu', t: '데이터 폴더 읽기', k: '답변함', b: ['ok', '✓ 답변'], m: '어제 17:12 · “2026년 폴더만”' }
  ];

  const list = (groups, o = {}) => `<section class="pane">
      ${R.tabs([['처리 대기', o.pendN ?? 4, !o.doneTab], ['완료·보관', o.doneN ?? 18, !!o.doneTab]])}
      ${o.tools || ''}
      ${groups.length ? groups.map(([t, rows, n]) => `<div class="inbox-grp"><span>${t}</span><span>${n ?? rows.length}건</span></div>${R.rows(rows.map((r) => ({ ...r, sel: r.id === o.sel })))}`).join('') : (o.emptyHtml || '')}
      ${o.more ? `<div class="pane-pad" style="border-top:1px solid var(--line);padding-top:8px;padding-bottom:8px"><button class="more-link">${o.more}</button></div>` : ''}
    </section>`;
  const PEND_GROUPS = (sel) => [['허락 요청', [P.pay]], ['기획 확인', [P.plan]], ['질문·결정', [P.ask, P.meet]], ['결과 검토', [P.home]]];

  const detail = (o) => `<section class="pane det">
      <div><div class="crumb">결재함 ${ic('chev', 12)} ${o.crumb || '처리 대기'} ${ic('chev', 12)} ${o.kind || '허락 요청'}</div>
        <h2 class="dt">${o.title}</h2>
        <div class="dmeta">${o.badge}${face(o.f, 20)}<b>${NAME[o.f]}</b><span>· ${o.meta}</span></div>
        ${o.actions && !o.below ? `<div class="dact pc-only">${o.actions}</div>` : ''}</div>
      ${o.body}
      ${o.actions && o.below ? `<div class="inbox-decide">${o.below}<div class="dact pc-only" style="margin-top:0">${o.actions}</div></div>` : ''}
      ${o.after || ''}
    </section>`;
  const impact = (rows) => `<dl class="inbox-impact">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
  // 승인 상세 순서: 무엇을 허락하나요 → 바뀌는 것 → 영향 한 줄 + 이번 승인·반려 → 자세히(명령 원문) → 고급(앞으로 자동 승인)
  const PAY_BODY = `<div class="dsec"><h3>무엇을 허락하나요</h3><div class="quote">표테스트가 <b>사무실 맥북</b>에 결제 기능에 필요한 도구를 설치하려고 해요.</div></div>
      <div class="dsec"><h3>실행하면 바뀌는 것</h3>${impact([['대상 기기', '사무실 맥북 · 연결됨'], ['바뀌는 것', '프로젝트 폴더에 결제 기능 파일 추가 (약 12MB)'], ['돈·외부', '돈이 나가거나 외부로 보내는 일은 없어요'], ['관련 업무', '출시 준비 기획 › 2단계']])}</div>`;
  const PAY_IMPACT = R.impact(['폴더에 결제 기능 파일 추가', '설치 파일 받기 약 12MB', '돈·외부 전송 없음']);
  const PAY_MORE = R.more('<div class="small muted">표테스트가 실행할 명령 원문이에요.</div><div class="hint">npm install @pay/checkout</div><div>' + R.btn('명령 복사', 'ghost') + '</div>', '자세히 · 실행할 명령');
  const payDetail = (o = {}) => detail({
    f: 'pyo', title: '결제 기능에 필요한 도구 설치', badge: o.badge || badge('wait', '⏳ 승인 대기'), meta: o.meta || '1시간 12분 기다림',
    actions: o.actions ?? `${btn('승인', 'primary')}${btn('반려')}${btn('이 일 멈추기', 'ghost', { icon: 'pause' })}`,
    below: o.below ?? PAY_IMPACT,
    crumb: o.crumb, body: (o.top || '') + PAY_BODY,
    after: PAY_MORE + (o.noRule ? '' : R.autoRule('표테스트의 설치')) + (o.after || '')
  });

  const aside = (o = {}) => `<div class="aside">${R.adv(`<div><div class="inbox-rule">${ic('check', 16)}<div class="rm"><b>사무실 맥북 재시작</b><span>항상 · 백서버</span></div></div>
      <div class="inbox-rule">${ic('check', 16)}<div class="rm"><b>읽기만 하는 파일 열기</b><span>평일 9~18시 · 모든 직원</span></div></div></div>
      <div class="small muted">자동 처리한 일도 완료·보관에 남아요.</div><div>${btn('규칙 바꾸기', 'ghost', { icon: 'gear' })}</div>`, '자동 승인 규칙 2개')}
      <div class="card"><div class="lbl-s">오늘 처리</div><div class="small">✓ 승인 ${o.ok ?? 5} · ↩ 반려 ${o.no ?? 1} · ✓ 자동 ${o.auto ?? 3}</div><button class="more-link">완료·보관 보기 ›</button></div></div>`;

  const head = {
    active: 'inbox', title: '결재함', sub: '직원이 허락·답변·검토를 기다리는 일 · 예시 자료',
    actions: `<div class="inp" style="width:220px;height:40px">${ic('search', 16)}<span class="ph">결재 찾기</span></div>`
  };
  const page = (o) => R.shell({ ...head, ...o, body: CSS + o.body });

  R.page('inbox', {
    empty: () => page({
      counts: { today: 0, inbox: 0 },
      body: `<div class="split has-aside"><div class="list">${list([], { pendN: 0, emptyHtml: `<div style="padding:16px">${empty({ f: 'pyo', title: '결재할 일이 없어요', desc: '직원이 허락이나 답변을 구하면 여기에 모여요. 끝낸 결재는 완료·보관에 있어요.', action: btn('완료·보관 보기') })}</div>` })}</div>
        <div class="detail pc-only"><section class="pane det"><h2 class="ctitle">결재를 고르면 판단에 필요한 내용이 여기에 보여요</h2><p class="muted" style="margin:0">무엇을 하려는지, 어느 기기에서, 무엇이 바뀌는지 먼저 보여 드려요.</p></section></div>${aside({ ok: 5, no: 1, auto: 3 })}</div>`
    }),
    loading: () => page({
      body: `${R.loading('결재함을 불러오는 중…')}<div class="split has-aside"><div class="list"><section class="pane">${R.tabs([['처리 대기', '–', true], ['완료·보관', '–']])}${R.skRows(4)}</section></div>
        <div class="detail"><section class="pane det" aria-hidden="true"><span class="sk t"></span><span class="sk l"></span><span class="sk s"></span><span class="sk" style="height:140px"></span></section></div>
        <div class="aside"><div class="card"><span class="sk l"></span><span class="sk s" style="margin-top:10px"></span></div></div></div>`
    }),
    progress: () => page({
      back: '결재함', phoneTitle: '허락 요청',
      actbar: `${btn('반려', 'secondary', { lg: true, disabled: true })}${btn('처리 중…', 'primary', { lg: true, busy: true })}`,
      body: `<div class="split has-aside show-detail"><div class="list">${list([['허락 요청', [{ ...P.pay, b: ['info', '▶ 처리 중'], m: '표테스트 · 승인 보내는 중' }]], ['기획 확인', [P.plan]], ['질문·결정', [P.ask, P.meet]], ['결과 검토', [P.home]]], { sel: 'pay' })}</div>
        <div class="detail">${payDetail({ badge: badge('info', '▶ 처리 중'), meta: '승인을 보내는 중 · 사무실 맥북',
          actions: `${btn('처리 중…', 'primary', { busy: true })}${btn('반려', 'secondary', { disabled: true })}`, noRule: true,
          top: `<div class="dsec"><h3>처리 상황</h3><ul class="tl"><li><time>14:21</time>승인 누름</li><li class="now" style="color:var(--primary)"><time>14:21</time>▶ 표테스트에게 전하는 중… 끝나면 진행 중으로 옮겨요</li></ul></div>` })}</div>${aside()}</div>`
    }),
    waiting: () => page({
      counts: { inbox: 6 },
      body: `<div class="split has-aside"><div class="list">${list([...PEND_GROUPS().slice(0, 2), ['매뉴얼 단계 확인', [P.manual]], ...PEND_GROUPS().slice(2)], { sel: 'pay', pendN: 6 })}</div>
        <div class="detail">${payDetail()}</div>${aside()}</div>`
    }),
    done: () => page({
      counts: { inbox: 3 },
      back: '결재함', phoneTitle: '결재 기록',
      actbar: btn('관련 업무 보기', 'primary', { lg: true }),
      body: `<div class="split has-aside show-detail"><div class="list">${list([['오늘', DONE.slice(0, 3)], ['어제', DONE.slice(3)]], { doneTab: true, pendN: 3, doneN: 19, sel: 'd1',
          tools: `<div class="inbox-tools">${R.chip('전체', true)}${R.chip('승인')}${R.chip('반려')}${R.chip('답변')}${R.chip('자동')}</div>` })}</div>
        <div class="detail">${payDetail({ crumb: '완료·보관', badge: badge('ok', '✓ 승인함'), meta: '오늘 14:22 · 내가 결정',
          actions: `${btn('관련 업무 보기', 'primary')}${btn('관련 대화')}`, below: '', noRule: true,
          top: `<div class="donebox"><div class="dh">✓ 승인했어요</div><div class="dd">표테스트가 설치를 이어서 하고 있어요. 이 결재는 완료·보관에 남아요. 업무가 끝나면 보고·결과물에 모여요.</div></div>`,
          after: `<div class="dsec"><h3>처리 이력</h3><ul class="tl"><li><time>13:10</time>승인 요청</li><li class="now"><time>14:22</time>✓ 대표 승인</li><li><time>14:23</time>▶ 설치 시작 (진행 중)</li></ul></div>` })}</div>${aside({ ok: 6 })}</div>`,
      overlay: toast({ title: '승인했어요', desc: '결제 기능에 필요한 도구 설치 · 완료·보관으로 옮김', actions: btn('결과 보기', 'ghost') })
    }),
    error: () => page({
      back: '결재함', phoneTitle: '허락 요청',
      actbar: `${btn('반려', 'secondary', { lg: true })}${btn('다시 시도', 'primary', { lg: true })}`,
      body: `<div class="split has-aside show-detail"><div class="list">${list([['허락 요청', [{ ...P.pay, b: ['err', '! 처리 실패'], m: '표테스트 · 14:22 전하지 못함' }]], ['기획 확인', [P.plan]], ['질문·결정', [P.ask, P.meet]]], { sel: 'pay' })}</div>
        <div class="detail">${payDetail({ badge: badge('err', '! 처리 실패'), meta: '14:22 승인을 전하지 못함',
          actions: `${btn('다시 시도', 'primary', { icon: 'retry' })}${btn('반려')}${btn('관련 대화', 'ghost')}`, noRule: true,
          below: R.impact(['아직 아무것도 설치되지 않음', '돈·외부 전송 없음']),
          top: `<div class="failbox"><b>! 승인을 전하지 못했어요</b><div class="small">사무실 맥북과 연결이 끊겨 표테스트에게 승인이 닿지 않았어요. 아직 아무것도 설치되지 않았어요. 맥북이 다시 연결되면 ‘다시 시도’를 눌러 주세요.</div><div class="hstack" style="margin-top:8px"><span class="dev off">사무실 맥북 · 연결 끊김 3분째</span></div></div>` })}</div>${aside()}</div>`,
      overlay: toast({ kind: 'err', title: '승인을 전하지 못했어요', desc: '사무실 맥북 연결 끊김 · 닫을 때까지 보여요', actions: btn('다시 시도', 'ghost') })
    }),
    long: () => page({
      back: '결재함', phoneTitle: '기획 확인',
      actbar: `${btn('반려', 'secondary', { lg: true })}${btn('승인', 'primary', { lg: true })}`,
      body: `<div class="split has-aside show-detail"><div class="list">${list([['기획 확인', [{ ...P.plan, id: 'lp', f: 'ryu', t: `<span class="clamp2">${R.LONG_TITLE}</span>`, m: '류데이터 · 5단계 · 첨부 4개' }]], ['허락 요청', [P.pay]], ['질문·결정', [P.ask]]], { sel: 'lp' })}</div>
        <div class="detail">${detail({
          f: 'ryu', kind: '기획 확인', title: R.LONG_TITLE, badge: badge('wait', '⏳ 기획 확인'), meta: '40분 기다림 · 5단계',
          actions: `${btn('승인', 'primary')}${btn('반려')}${btn('이 일 멈추기', 'ghost', { icon: 'pause' })}`,
          below: R.impact(['단계 5개 · 약 2시간', 'AI 사용량 보통', '고객에게 보내는 일 없음']),
          body: `<div class="dsec"><h3>기획 요약</h3><div class="quote read"><div class="clamp3">${R.LONG_TEXT}</div><button class="more-link">더 보기 (전체 8줄)</button></div></div>
            <div class="dsec"><h3>단계 5 · 승인하면 1단계부터 시작해요</h3><ol class="inbox-plan">${['상담 기록 4,812건을 문의 종류별로 나누기', '자주 묻는 질문 12개 고르기', '답변 초안 쓰기 (근거 상담 번호 붙이기)', '법무 확인이 필요한 환불 문구 3개 따로 표시', '고객 안내 메일 짧은 판 만들기'].map((t, i) => `<li><span class="no">${i + 1}</span><span class="sm">${t}</span></li>`).join('')}</ol></div>
            <div class="dsec"><h3>실행하면 바뀌는 것</h3>${impact([['대상 기기', '사무실 맥북 · 연결됨'], ['예상 시간', '약 2시간 · AI 사용량 보통'], ['외부', '고객에게 보내는 일은 없어요(메일은 초안만)']])}</div>`
        })}</div>${aside()}</div>`
    }),
    many: () => page({
      counts: { inbox: 128 },
      body: `<div class="hstack">${R.chip('전체 128', true)}${R.chip('허락 요청 61')}${R.chip('기획 확인 9')}${R.chip('질문·결정 22')}${R.chip('결과 검토 36')}<span class="grow"></span>${R.chip(`${ic('filter', 16)} 직원: 전체`)}</div>
        <div class="split has-aside"><div class="list">${list([['허락 요청 · 모두 설치', [P.pay, { id: 'x1', f: 'baek', t: '로그 정리 도구 설치', k: '허락 요청', b: ['wait', '⏳ 승인 대기'], m: '백서버 · 1시간 3분 기다림' }, { id: 'x2', f: 'ryu', t: '표 계산 도구 설치', k: '허락 요청', b: ['wait', '⏳ 승인 대기'], m: '류데이터 · 58분 기다림' }], 61], ['질문·결정', [P.ask, P.meet], 22], ['앱 밖에서 일하는 직원 · 그 프로그램에서 확인해 주세요', OUTSIDE, 2]], {
          sel: 'pay', pendN: 128, doneN: 1204, more: '50건 더 보기 (128건 중 5건 표시) ›',
          tools: `<div class="inbox-tools"><div class="inp">${ic('search', 16)}<span class="ph">제목·직원 찾기</span></div>${btn('설치 승인 61건 한꺼번에…', 'secondary')}</div>` })}</div>
        <div class="detail">${payDetail({ top: R.banner('info', '설치 허락 요청 61건 중 1건', '하나씩 확인하는 것이 안전해요. ‘설치 승인 61건 한꺼번에’를 누르면 61건의 목록·직원·영향(돈·외부 전송 여부)을 보여 주는 확인 창이 한 번 더 떠요.') })}</div>${aside({ ok: 42, no: 6, auto: 71 })}</div>`
    })
  });
})();
