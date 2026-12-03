// A · 하루 기록(보고). 날짜 줄 → 요약 4칸(누르면 그 종류만) → 직원별 묶음 목록 + 펼친 기록 + (넓은 PC) 오늘 보고서 미리보기.
// 폰: 묶음 목록 1칸(긴 글은 기록 상세 화면) / 태블릿: 목록 42% + 상세 / PC: 목록 320 + 상세 (+ 넓은 PC 보고서 240)
(() => {
  const { ic, face, badge, btn, empty, toast, NAME } = R;

  const CSS = `<style>
    .report-date{display:flex;align-items:center;gap:8px;min-width:0;flex-wrap:wrap}
    .report-date .dd{display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:0 12px;border:1px solid var(--input);border-radius:8px;background:var(--surface);font-weight:650}
    .report-date .nav{width:40px;height:40px;display:inline-flex;align-items:center;justify-content:center;border:1px solid var(--input);border-radius:8px;background:var(--surface);color:var(--text);flex:none}
    .report-date .nav.off{color:var(--line);border-color:var(--line)}
    @media (max-width:767px){.report-date .nav{width:48px;height:48px}.report-line{min-height:48px}}
    .report-stats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
    @media (min-width:768px){ .report-stats{grid-template-columns:repeat(4,minmax(0,1fr))} }
    .report-stat{background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:12px 16px;min-width:0;text-align:left}
    .report-stat.on{box-shadow:inset 0 0 0 2px var(--primary);border-color:var(--primary)}
    .report-stat span{display:block;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
    .report-stat b{display:block;font-size:24px;line-height:32px}
    .report-stat i{display:block;font-style:normal;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
    .report-stat.bad b{color:var(--err)}
    .report-grp{border-top:1px solid var(--line)}
    .report-grp .gh{display:flex;align-items:center;gap:10px;padding:12px 16px 4px}
    .report-grp .gh .gm{flex:1;min-width:0}
    .report-grp .gh b{display:block;font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px)}
    .report-grp .gh span{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
    .report-line{display:flex;gap:8px;align-items:flex-start;padding:8px 16px;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);min-width:0}
    .report-line.sel{background:var(--sel);box-shadow:inset 3px 0 0 var(--primary)}
    .report-line.new{background:#F2F6FF}
    .report-line time{width:40px;flex:none;color:var(--muted)}
    .report-line .lt{flex:1;min-width:0;overflow-wrap:anywhere}
    .report-copy{font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);white-space:pre-wrap;overflow-wrap:anywhere;background:var(--surface2);border-radius:8px;padding:10px 12px}
  </style>`;

  const K = { done: ['ok', '✓ 끝낸 일'], order: ['info', '→ 지시'], appr: ['neutral', '✓ 결재'], bad: ['err', '! 문제'], run: ['info', '▶ 진행 중'] };
  const line = (time, kind, text, o = {}) => `<div class="report-line${o.sel ? ' sel' : ''}${o.new ? ' new' : ''}" role="button" tabindex="0"><time>${time}</time>${badge(...K[kind])}<span class="lt${o.clamp ? ' clamp2' : ''}">${text}</span></div>`;
  const group = (f, counts, lines, more) => `<div class="report-grp"><div class="gh">${face(f, 32)}<div class="gm"><b>${NAME[f]}</b><span>${counts}</span></div></div>${lines.join('')}
      ${more ? `<div style="padding:8px 16px 8px"><button class="more-link">${more}</button></div>` : '<div style="height:8px"></div>'}</div>`;

  const dateBar = (o = {}) => `<div class="report-date"><button class="nav" aria-label="전날">${ic('back', 18)}</button><span class="dd">${ic('calendar', 16)}${o.label || '오늘 · 12월 3일(목)'}</span><button class="nav${o.today === false ? '' : ' off'}" aria-label="다음 날">${ic('chev', 18)}</button>
      <span class="grow"></span>${o.right || ''}</div>`;
  const stats = (v = {}) => `<div class="report-stats">
      <button class="report-stat${v.on === 'done' ? ' on' : ''}"><span>끝낸 일</span><b>${v.done ?? 9}</b><i>결과물 ${v.res ?? 6}개</i></button>
      <button class="report-stat${v.on === 'order' ? ' on' : ''}"><span>내린 지시</span><b>${v.order ?? 12}</b><i>대표·비서</i></button>
      <button class="report-stat${v.on === 'appr' ? ' on' : ''}"><span>결재</span><b>${v.appr ?? 7}</b><i>${v.apprSub || '승인 4 · 반려 1 · 자동 2'}</i></button>
      <button class="report-stat bad${v.on === 'bad' ? ' on' : ''}"><span>! 문제 생김</span><b>${v.bad ?? 1}</b><i>${v.badSub || '다시 시도 필요 1'}</i></button>
    </div>`;
  const chips = (o = {}) => `<div class="hstack">${R.chip(`전체 ${o.all ?? 29}`, !o.on)}${R.chip('끝낸 일', o.on === 'done')}${R.chip('지시')}${R.chip('결재')}${R.chip('문제', o.on === 'bad')}<span class="grow"></span>${R.chip(`${ic('people', 16)} 직원: ${o.who || '모두'}`, !!o.who)}${R.chip(o.time ? '시간순' : '직원별', true)}</div>`;

  const DEFAULT = () => [
    group('baek', '끝낸 일 3 · 지시 4 · 결재 2', [line('14:40', 'done', '홈페이지 검토 — 결과 3개', { sel: true }), line('13:52', 'appr', '서버 재시작 승인'), line('11:05', 'order', '기능 안내 문서 갱신 지시')], '4건 더 보기'),
    group('ryu', '끝낸 일 2 · 지시 3 · 결재 1', [line('13:53', 'bad', '고객 안내 메일 발송 멈춤 — 로그인 만료'), line('11:40', 'done', '주간 매출 요약 보고'), line('09:00', 'order', '출근 브리핑(예약)')], '3건 더 보기'),
    group('chae', '끝낸 일 2 · 지시 2', [line('12:30', 'done', '배너 3종 색 정리'), line('10:02', 'order', '랜딩 시안 정리 지시')])
  ];
  const listPane = (inner, o = {}) => `<section class="pane">${R.tabs([['업무별 결과', null], ['하루 기록', o.n ?? 29, true]])}
      <div class="sh"><h2>${o.title || '직원별 기록'} <span class="n">${o.n ?? 29}</span></h2><span class="note">${o.note || '완료·기록 · 최근 것이 위'}</span></div>${inner}</section>`;

  const detail = (o) => `<section class="pane det">
      <div><div class="crumb">하루 기록 ${ic('chev', 12)} ${o.crumb || '12월 3일'}</div><h2 class="dt">${o.title}</h2>
        <div class="dmeta">${o.badge}${face(o.f, 20)}<b>${NAME[o.f]}</b><span>· ${o.meta}</span></div>
        ${o.actions ? `<div class="dact pc-only">${o.actions}</div>` : ''}</div>${o.body}</section>`;
  const homeDetail = () => detail({
    f: 'baek', title: '홈페이지 검토', badge: badge('ok', '✓ 끝낸 일'), meta: '14:40 · 결과 3개',
    actions: `${btn('결과 보기', 'primary')}${btn('대화로 가기')}`,
    body: `<div class="dsec"><h3>기록 전체</h3><div class="quote read">첫 화면 문구를 바꾸고 폰·PC 화면에서 확인했어요. 바뀐 화면 2장과 정리 문서를 첨부합니다. 대표님이 14:40에 검토 완료했어요.</div></div>
      <div class="dsec"><h3>첨부 3</h3><div class="fileline">${ic('file')}<div class="fm"><b>home-1440.png 외 2개</b><span>화면 2 · 문서 1 · 사무실 맥북</span></div>${btn('결과 보기', 'ghost')}</div></div>`
  });

  const reportAside = (o = {}) => `<div class="aside"><div class="card"><div class="between" style="margin-bottom:8px"><b>오늘 보고서</b>${o.copied ? '<span class="saved">✓ 복사했어요</span>' : ''}</div>
      <div class="report-copy">12월 3일 보고
· 끝낸 일 9 (결과물 6)
· 내린 지시 12
· 결재 7 (승인 4·반려 1·자동 2)
· 문제 1: 고객 안내 메일 멈춤</div>
      <div class="act" style="margin-top:12px">${btn(o.copied ? '✓ 복사했어요' : '보고서 복사', o.copied ? 'secondary' : 'primary', { block: true })}</div></div></div>`;

  const head = { active: 'report', title: '하루 기록', sub: '보고·결과물 › 하루 기록 · 날짜별로 끝낸 일·지시·결재·문제 · 예시 자료', actions: btn('보고서 복사', 'secondary', { icon: 'file' }) };
  const page = (o) => CSS + R.shell({ ...head, ...o });

  R.page('report', {
    empty: () => page({
      // 빈 화면: 0인 수치 칸은 빼고 다음 행동 하나 먼저 (D27)
      actions: '',
      body: `${dateBar({ label: '12월 1일(화)', today: false })}
        <div class="split"><div class="list">${empty({ f: 'ryu', title: '이날은 기록이 없어요', desc: '12월 1일에는 직원이 일한 기록이 없어요. 직원에게 일을 맡기면 끝낸 일·지시·결재가 날짜별로 여기에 쌓여요.', action: `${btn('＋ 새 업무 맡기기', 'primary', { lg: true })}<button class="more-link" style="margin-top:8px">기록 있는 날 보기 (11월 30일) ›</button>` })}</div>
        <div class="detail pc-only"><section class="pane det"><h2 class="ctitle">기록을 고르면 여기에 전체 글이 보여요</h2><p class="muted" style="margin:0">끝낸 일·지시·결재·문제를 직원별로 모아 보여 드려요. 결과물은 보고·결과물에서 함께 볼 수 있어요.</p></section></div></div>`
    }),

    loading: () => page({
      body: `${dateBar()}${R.loading('12월 3일 기록을 불러오는 중…')}
        <div class="report-stats" aria-hidden="true">${'<div class="report-stat"><span class="sk s"></span><span class="sk t" style="margin-top:8px;width:40%"></span></div>'.repeat(4)}</div>
        <div class="split has-aside"><div class="list">${listPane(R.skRows(4), { n: '–', note: '' })}</div>
        <div class="detail"><section class="pane det" aria-hidden="true"><span class="sk t"></span><span class="sk l"></span><span class="sk" style="height:140px"></span></section></div>
        <div class="aside"><div class="card"><span class="sk" style="height:160px"></span></div></div></div>`
    }),

    progress: () => page({
      body: `${dateBar()}${R.banner('info', '▶ 기록이 이어서 붙는 중이에요', '2명이 일하는 중 · 새 기록 2건이 방금 위에 붙었어요 · 최근 14:52', btn('새 기록 보기'))}${stats({ done: 9, order: 13 })}
        <div class="split has-aside"><div class="list">${listPane(`${group('chae', '진행 중 1 · 끝낸 일 2 · 지시 2', [line('14:52', 'run', '랜딩 시안 정리 · 12분째', { new: true, sel: true }), line('12:30', 'done', '배너 3종 색 정리')])}${group('pyo', '진행 중 1 · 끝낸 일 1', [line('14:50', 'run', '출시 준비 기획 · 2/3단계', { new: true }), line('10:20', 'done', '결제 흐름 테스트')])}${DEFAULT()[0]}`, { n: 31 })}</div>
        <div class="detail">${detail({ f: 'chae', title: '랜딩 시안 정리', badge: badge('info', '▶ 진행 중'), meta: '12분째 · 최근 14:52', actions: `${btn('대화로 가기')}${btn('업무 보기', 'ghost')}`,
          body: `<div class="dsec"><h3>지금까지 기록</h3><ul class="tl"><li><time>14:40</time>업무 시작</li><li><time>14:46</time>시안 1·2 색 맞춤</li><li class="now" style="color:var(--primary)"><time>14:52</time>▶ 시안 3 정리 중</li></ul></div>
            <div class="hint">끝나면 ‘끝낸 일’로 바뀌고 결과는 보고·결과물에 모여요. 진행률을 알 수 없는 일은 시간만 보여 드려요.</div>` })}</div>${reportAside()}</div>`
    }),

    done: () => page({
      body: `${dateBar({ right: btn('복사했어요', 'secondary', { icon: 'check' }) })}${stats()}
        <div class="split has-aside"><div class="list">${listPane(DEFAULT().join(''))}</div>
        <div class="detail">${homeDetail()}</div>${reportAside({ copied: true })}</div>`,
      overlay: toast({ title: '보고서를 복사했어요', desc: '12월 3일 · 메일이나 메신저에 붙여 넣으세요', actions: btn('다시 복사', 'ghost') })
    }),

    error: () => page({
      body: `${dateBar({ label: '어제 · 12월 2일(수)', today: false })}
        <div class="split"><div class="list"><div class="failbox"><b>! 이날 기록을 불러오지 못했어요</b><div class="small">사무실 맥북에서 기록 파일을 읽는 중에 연결이 끊겼어요. 기록은 지워지지 않았어요. 연결을 확인한 뒤 다시 시도해 주세요.</div>
            <div class="dact">${btn('다시 시도', 'primary', { icon: 'retry' })}${btn('오늘 기록 보기')}</div></div>
          <div class="card"><div class="lbl-s">기록이 있는 기기</div><div class="mrow"><div class="mm"><b>사무실 맥북</b><span class="dev off">연결 끊김 · 2분 전</span></div></div><div class="mrow"><div class="mm"><b>집 PC</b><span class="dev">연결됨</span></div></div></div></div>
        <div class="detail pc-only"><section class="pane det"><h2 class="ctitle">12월 2일 기록</h2><div class="report-stats" style="grid-template-columns:repeat(2,minmax(0,1fr))">${['끝낸 일', '내린 지시', '결재', '문제 생김'].map((t) => `<div class="report-stat"><span>${t}</span><b>–</b><i>불러오지 못함</i></div>`).join('')}</div><p class="muted" style="margin:0">다시 시도하면 숫자와 기록이 여기에 채워져요.</p></section></div></div>`,
      overlay: toast({ kind: 'err', title: '기록을 불러오지 못했어요', desc: '사무실 맥북 연결 끊김 · 닫을 때까지 보여요', actions: btn('다시 시도', 'ghost') })
    }),

    long: () => page({
      back: '하루 기록', phoneTitle: '기록 상세',
      actbar: `${btn('대화로 가기', 'secondary', { lg: true })}${btn('결과 보기', 'primary', { lg: true })}`,
      body: `<div class="pc-only">${dateBar()}</div>
        <div class="split has-aside show-detail"><div class="list">${listPane(`${group('ryu', '끝낸 일 2 · 지시 3', [line('15:10', 'done', R.LONG_TITLE, { sel: true, clamp: true }), line('11:40', 'done', '주간 매출 요약 보고')], '3건 더 보기')}${DEFAULT()[0]}`)}</div>
        <div class="detail">${detail({ f: 'ryu', title: R.LONG_TITLE, badge: badge('ok', '✓ 끝낸 일'), meta: '15:10 · 첨부 4개', actions: `${btn('결과 보기', 'primary')}${btn('대화로 가기')}${btn('원문 복사', 'ghost')}`,
          body: `<div class="dsec"><h3>기록 전체 <span class="small">8줄</span></h3><div class="quote read"><div class="clamp3">${R.LONG_TEXT}</div><button class="more-link">더 보기 (전체 8줄)</button></div></div>
            <div class="dsec"><h3>첨부 4</h3><div class="fileline">${ic('file')}<div class="fm"><b>상담 기록 분류표_2027년1분기_최종_검토본_v3.xlsx 외 3개</b><span>문서 2 · 파일 2 · 사무실 맥북</span></div>${btn('결과 보기', 'ghost')}</div></div>` })}</div>${reportAside()}</div>`
    }),

    many: () => page({
      body: `${dateBar()}${stats({ done: 48, res: 31, order: 76, appr: 92, apprSub: '승인 40 · 반려 6 · 자동 46', bad: 5, badSub: '다시 시도 필요 5' })}${chips({ all: 221 })}
        <div class="split has-aside"><div class="list">${listPane(`${group('baek', '끝낸 일 14 · 지시 22 · 결재 31', [line('14:40', 'done', '홈페이지 검토 — 결과 3개', { sel: true }), line('14:12', 'appr', '서버 재시작 승인'), line('13:30', 'order', '로그 정리 지시')], '64건 더 보기')}${group('ryu', '끝낸 일 12 · 지시 20 · 결재 24', [line('13:53', 'bad', '고객 안내 메일 발송 멈춤'), line('11:40', 'done', '주간 매출 요약 보고'), line('10:15', 'appr', '자동 승인 · 표 읽기')], '53건 더 보기')}${group('chae', '끝낸 일 11 · 지시 18 · 결재 20', [line('12:30', 'done', '배너 3종 색 정리')], '48건 더 보기')}
            <div class="pane-pad" style="border-top:1px solid var(--line);padding-top:8px;padding-bottom:8px"><button class="more-link">직원 1명 더 · 모두 보기 221건 ›</button></div>`, { n: 221, note: '직원별 3건씩 · 시간순은 50건씩' })}</div>
        <div class="detail">${homeDetail()}</div>${reportAside()}</div>`
    })
  });
})();
