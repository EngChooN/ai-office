// B · (A안과 같은 칸 구성, 모양은 b/kit.js·theme.css) 일정(예약 업무). 예약 목록(다음 실행 순) + 선택한 예약 상세·고치기 + (넓은 PC) 오늘 예정 시간표.
// 폰: 예약 목록 1칸(고치기·긴 지시는 상세 화면 + 아래 고정 저장) / 태블릿: 목록 42% + 상세 / PC: 목록 320 + 상세 (+ 넓은 PC 오늘 예정 240)
(() => {
  const { ic, face, badge, btn, tabs, empty, toast, NAME } = R;

  const CSS = `<style>
    .schedule-days{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px;max-width:420px}
    .schedule-days span{display:flex;align-items:center;justify-content:center;height:40px;border:1px solid var(--input);border-radius:8px;font-size:13px;font-weight:600;background:var(--surface);color:var(--muted)}
    .schedule-days span.on{background:var(--sel);border-color:var(--primary);color:var(--press)}
    .schedule-form{display:grid;grid-template-columns:minmax(0,1fr);gap:16px}
    @media (min-width:1024px){ .schedule-form{grid-template-columns:repeat(2,minmax(0,1fr))} .schedule-form .full{grid-column:1/-1} }
    .schedule-time{font-size:15px;line-height:22px;font-weight:700;width:48px;flex:none;padding-top:5px}
    .schedule-row.off{background:var(--page)}
    .schedule-row.off .rt b{color:var(--muted)}
    .schedule-sw{display:inline-flex;align-items:center;gap:6px;font-size:12px;line-height:18px;font-weight:600;color:var(--ok);flex:none;margin-top:6px}
    .schedule-sw i{width:32px;height:18px;border-radius:9px;background:var(--ok);position:relative}
    .schedule-sw i::after{content:"";position:absolute;top:2px;right:2px;width:14px;height:14px;border-radius:50%;background:#fff}
    .schedule-sw.off{color:var(--muted)}
    .schedule-sw.off i{background:var(--input)}
    .schedule-sw.off i::after{right:auto;left:2px}
    .schedule-tpl{display:flex;gap:8px;flex-wrap:wrap}
  </style>`;

  // { id, time, t, f, days, next, last, off, st:[kind,text] }
  const ITEMS = [
    { id: 'brief', time: '09:00', t: '출근 브리핑', f: 'ryu', days: '월–금', next: '내일 09:00', last: '오늘 09:00 ✓' },
    { id: 'log', time: '13:00', t: '서버 로그 점검', f: 'baek', days: '매일', next: '내일 13:00', last: '오늘 13:00 ✓' },
    { id: 'end', time: '18:00', t: '퇴근 보고', f: 'pyo', days: '월–금', next: '오늘 18:00', last: '어제 18:00 ✓' },
    { id: 'week', time: '17:00', t: '주간 정리', f: 'chae', days: '금', next: '12월 4일(금) 17:00', last: '11월 27일 ✓' },
    { id: 'sns', time: '10:00', t: '인스타 게시물 초안', f: 'chae', days: '화·목', next: '꺼짐', last: '11월 20일', off: true }
  ];
  const sw = (off) => `<span class="schedule-sw${off ? ' off' : ''}"><i></i>${off ? '꺼짐' : '켜짐'}</span>`;
  const item = (p, sel) => `<div class="row schedule-row${sel ? ' sel' : ''}${p.off ? ' off' : ''}" role="button" tabindex="0"><span class="schedule-time">${p.time}</span>
      <div class="rm"><div class="rt${p.clamp ? ' clamp2' : ''}"><b>${p.t}</b></div>
        <div class="rmeta">${p.st ? badge(...p.st) : ''}${face(p.f, 20)}<span>${NAME[p.f]} · ${p.days}</span></div>
        <div class="rmeta" style="margin-top:2px"><span>${p.off ? '실행 안 함' : `다음 ${p.next}`}</span><span>마지막 ${p.last}</span></div></div>${sw(p.off)}</div>`;
  const list = (items, sel, o = {}) => `<section class="pane">
      ${tabs([['예약', o.n ?? items.length, true], ['실행 기록', o.logs ?? 86]])}
      <div class="sh"><h2>예약 업무 <span class="n">${o.n ?? items.length}</span></h2><span class="note">${o.note || '다음 실행 순 · 켜짐 4 · 꺼짐 1'}</span></div>
      <div class="rows" style="border-top:1px solid var(--line)">${items.map((p) => item(p, p.id === sel)).join('')}</div>
      ${o.more ? `<div class="pane-pad" style="border-top:1px solid var(--line);padding-top:8px;padding-bottom:8px"><button class="more-link">${o.more}</button></div>` : ''}</section>`;

  const days = (on) => `<div class="schedule-days">${['일', '월', '화', '수', '목', '금', '토'].map((d, i) => `<span class="${on.includes(i) ? 'on' : ''}">${d}</span>`).join('')}</div>`;
  const form = (o = {}) => `<div class="schedule-form">
      ${R.field('이름', o.name || '출근 브리핑', { req: true })}
      ${R.field('담당 직원', `${face(o.f || 'ryu', 20)}${NAME[o.f || 'ryu']}`)}
      ${R.field('시각', o.time || '09:00')}
      <div class="field"><label>요일</label>${days(o.days || [1, 2, 3, 4, 5])}</div>
      <div class="full">${o.instr || R.field('보낼 지시', '어제 끝난 일과 오늘 할 일을 세 줄로 정리해서 보고해 주세요.', { area: true, help: '정해진 시각에 이 글이 직원에게 그대로 가요. 앱이 켜져 있을 때만 실행돼요.' })}</div></div>`;

  const detail = (o) => `<section class="pane det">
      <div><div class="crumb">일정 ${ic('chev', 12)} ${o.crumb || '예약 업무'}</div><h2 class="dt">${o.title}</h2>
        <div class="dmeta">${o.badge}${face(o.f, 20)}<b>${NAME[o.f]}</b><span>· ${o.meta}</span>${o.saved || ''}</div>
        ${o.actions ? `<div class="dact pc-only">${o.actions}</div>` : ''}</div>${o.body}</section>`;
  const history = (extra = '') => `<div class="dsec"><h3>최근 실행</h3><ul class="tl">${extra}<li><time>09:00</time>✓ 오늘 · 보고 받음 → 결과 보기</li><li><time>09:00</time>✓ 어제 · 보고 받음</li><li><time>09:00</time>✓ 12월 1일 · 보고 받음</li></ul></div>`;
  const briefDetail = (o = {}) => detail({
    f: 'ryu', title: '출근 브리핑', badge: o.badge || badge('ok', '✓ 켜짐'), meta: o.meta || '월–금 09:00 · 다음 내일 09:00', saved: o.saved,
    actions: o.actions || `${btn('저장', 'primary')}${btn('지금 실행', 'secondary', { icon: 'play' })}${btn('끄기', 'ghost')}${btn('지우기', 'ghost', { icon: 'trash' })}`,
    body: `${o.top || ''}<div class="dsec"><h3>예약 내용</h3>${form()}</div>${history(o.hist || '')}`
  });

  const today = (o = {}) => `<div class="aside"><div class="card"><div class="lbl-s">오늘 예정 · 12월 3일</div>
      <ul class="tl">${o.items || '<li><time>09:00</time>✓ 출근 브리핑</li><li><time>13:00</time>✓ 서버 로그 점검</li><li style="color:var(--primary);font-weight:650"><time>18:00</time>○ 퇴근 보고</li>'}</ul></div>
      <div class="card"><div class="lbl-s">실행 조건</div><div class="small muted">앱이 켜진 PC에서만 실행돼요.</div><div class="dev" style="margin-top:6px">사무실 맥북 · 켜짐</div></div></div>`;

  const head = { active: 'schedule', title: '일정', sub: '예약 업무 · 정해진 시각에 직원에게 지시를 보내요 · 예시 자료', actions: btn('＋ 새 예약', 'primary') };
  const page = (o) => CSS + R.shell({ ...head, ...o });

  R.page('schedule', {
    empty: () => page({
      body: `<div class="split has-aside"><div class="list">
          ${empty({ f: 'ryu', title: '예약된 업무가 없어요', desc: '매일 같은 시각에 시킬 일을 예약하면 직원이 알아서 시작해요. 앱이 켜져 있을 때 실행돼요.', action: btn('＋ 새 예약', 'primary') })}
          <div class="card"><div class="lbl-s">자주 쓰는 예약으로 시작하기</div><div class="schedule-tpl">${R.chip('출근 브리핑 · 평일 09:00')}${R.chip('퇴근 보고 · 평일 18:00')}${R.chip('주간 정리 · 금 17:00')}</div></div></div>
        <div class="detail pc-only"><section class="pane det"><h2 class="ctitle">예약을 고르면 여기에서 고쳐요</h2><p class="muted" style="margin:0">담당 직원·시각·요일·보낼 지시를 정하고 저장하면, 다음 실행 시각이 목록에 보여요.</p></section></div>
        ${today({ items: '<li class="muted">오늘 예정된 예약이 없어요.</li>' })}</div>`
    }),

    loading: () => page({
      body: `${R.loading('예약 업무를 불러오는 중…')}<div class="split has-aside"><div class="list"><section class="pane">${tabs([['예약', '–', true], ['실행 기록', '–']])}<div class="sh"><h2>예약 업무</h2></div>${R.skRows(4)}</section></div>
        <div class="detail"><section class="pane det" aria-hidden="true"><span class="sk t"></span><span class="sk l"></span><span class="sk" style="height:44px"></span><span class="sk" style="height:44px"></span><span class="sk" style="height:96px"></span></section></div>
        <div class="aside"><div class="card"><span class="sk" style="height:120px"></span></div></div></div>`
    }),

    progress: () => page({
      body: `${R.banner('info', '▶ 지금 실행 중 · 출근 브리핑', '류데이터에게 지시를 보냈어요 · 1분째 · 최근 14:21', btn('대화 보기'))}
        <div class="split has-aside"><div class="list">${list([{ ...ITEMS[0], st: ['info', '▶ 실행 중'] }, ...ITEMS.slice(1)], 'brief')}</div>
        <div class="detail">${briefDetail({ badge: badge('info', '▶ 실행 중'), meta: '지금 실행 · 1분째',
          actions: `${btn('대화 보기', 'primary')}${btn('멈추기', 'secondary', { icon: 'pause' })}`,
          top: `<div class="dsec"><h3>지금 하는 일</h3><div class="quote">류데이터가 어제 끝난 일을 모으는 중이에요. 끝나면 보고가 오늘의 업무와 보고·결과물에 올라와요.</div><div class="small muted" style="margin-top:6px">▶ 진행 중 · 1분째 · 최근 14:21 (단계 수를 알 수 없어 시간만 보여 드려요)</div></div>`,
          hist: '<li class="now" style="color:var(--primary)"><time>14:20</time>▶ 지금 실행 (대표가 누름)</li>' })}</div>${today()}</div>`
    }),

    done: () => page({
      body: `<div class="split has-aside"><div class="list">${list([ITEMS[0], ITEMS[1], { ...ITEMS[2], st: ['ok', '✓ 방금 저장'] }, ...ITEMS.slice(3)], 'end')}</div>
        <div class="detail">${detail({ f: 'pyo', title: '퇴근 보고', badge: badge('ok', '✓ 켜짐'), meta: '월–금 18:00 · 다음 오늘 18:00', saved: '<span class="saved">✓ 저장했어요 · 14:20</span>',
          actions: `${btn('저장', 'primary')}${btn('지금 실행', 'secondary', { icon: 'play' })}${btn('끄기', 'ghost')}`,
          body: `<div class="donebox"><div class="dh">✓ 예약을 저장했어요</div><div class="dd">오늘 18:00에 표테스트에게 ‘퇴근 보고’ 지시가 가요. 결과는 보고·결과물에 모여요.</div></div>
            <div class="dsec"><h3>예약 내용</h3>${form({ name: '퇴근 보고', f: 'pyo', time: '18:00', instr: R.field('보낼 지시', '오늘 끝낸 일, 막힌 일, 내일 할 일을 정리해 주세요.', { area: true }) })}</div>` })}</div>${today()}</div>`,
      overlay: toast({ title: '예약을 저장했어요', desc: '퇴근 보고 · 다음 실행 오늘 18:00', actions: btn('닫기', 'ghost') })
    }),

    error: () => page({
      counts: { today: 4 },
      body: `${R.banner('err', '! 예약 1건이 실행되지 못했어요', '13:00 서버 로그 점검 · 사무실 맥북이 잠자기 상태였어요.', btn('다시 시도'))}
        <div class="split has-aside"><div class="list">${list([ITEMS[0], { ...ITEMS[1], st: ['err', '! 실패'], last: '오늘 13:00 ! 실패' }, ...ITEMS.slice(2)], 'log')}</div>
        <div class="detail">${detail({ f: 'baek', title: '서버 로그 점검', badge: badge('err', '! 실행 실패'), meta: '매일 13:00 · 다음 내일 13:00',
          actions: `${btn('다시 시도', 'primary', { icon: 'retry' })}${btn('저장')}${btn('끄기', 'ghost')}`,
          body: `<div class="failbox"><b>! 13:00 예약을 보내지 못했어요</b><div class="small">그 시각에 사무실 맥북이 잠자기 상태라 백서버에게 지시가 가지 않았어요. 지금 다시 시도하면 바로 보내요. 다음 예약(내일 13:00)은 그대로예요.</div></div>
            <div class="dsec"><h3>예약 내용</h3>${form({ name: '서버 로그 점검', f: 'baek', time: '13:00', days: [0, 1, 2, 3, 4, 5, 6], instr: R.field('보낼 지시', '어제부터 쌓인 서버 오류 로그를 종류별로 세고 새로 생긴 오류만 알려 주세요.', { area: true }) })}</div>
            <div class="dsec"><h3>최근 실행</h3><ul class="tl"><li style="color:var(--err);font-weight:650"><time>13:00</time>! 오늘 · 맥북 잠자기로 못 보냄</li><li><time>13:00</time>✓ 어제 · 보고 받음</li></ul></div>` })}</div>
        ${today({ items: '<li><time>09:00</time>✓ 출근 브리핑</li><li style="color:var(--err);font-weight:650"><time>13:00</time>! 서버 로그 점검</li><li><time>18:00</time>○ 퇴근 보고</li>' })}</div>`,
      overlay: toast({ kind: 'err', title: '예약을 보내지 못했어요', desc: '서버 로그 점검 · 맥북 잠자기 · 닫을 때까지 보여요', actions: btn('다시 시도', 'ghost') })
    }),

    long: () => {
      const longName = '매주 금요일 고객 문의 응답 품질 점검 및 자주 묻는 질문 답변 초안 갱신';
      return page({
        back: '일정', phoneTitle: '예약 고치기',
        actbar: `${btn('지금 실행', 'secondary', { lg: true })}${btn('저장', 'primary', { lg: true })}`,
        body: `<div class="split has-aside show-detail"><div class="list">${list([ITEMS[0], { id: 'l', time: '16:00', t: longName, f: 'ryu', days: '금', next: '12월 4일(금) 16:00', last: '11월 27일 ✓', clamp: true }, ...ITEMS.slice(1, 3)], 'l')}</div>
          <div class="detail">${detail({ f: 'ryu', title: longName, badge: badge('ok', '✓ 켜짐'), meta: '금 16:00 · 다음 12월 4일(금) 16:00', saved: R.saved('ok'),
            actions: `${btn('저장', 'primary')}${btn('지금 실행', 'secondary', { icon: 'play' })}${btn('끄기', 'ghost')}`,
            body: `<div class="dsec"><h3>예약 내용</h3>${form({ name: longName, time: '16:00', days: [5], instr: `<div class="field"><label>보낼 지시 <span class="small muted">· 612자</span></label><div class="quote read" style="max-width:none;background:var(--surface);border:1px solid var(--input)"><div class="clamp3">${R.LONG_TEXT}</div><button class="more-link">더 보기 (전체 8줄)</button></div></div>` })}</div>${history()}` })}</div>${today()}</div>`
      });
    },

    many: () => {
      const more = [
        { id: 'm1', time: '08:30', t: '뉴스 요약', f: 'ryu', days: '매일', next: '내일 08:30', last: '오늘 08:30 ✓' },
        { id: 'm2', time: '11:00', t: '광고 성과 확인', f: 'chae', days: '월·수·금', next: '12월 4일 11:00', last: '오늘 11:00 ✓' },
        { id: 'm3', time: '15:00', t: '결제 오류 점검', f: 'pyo', days: '매일', next: '오늘 15:00', last: '어제 15:00 ✓' }
      ];
      return page({
        body: `<div class="hstack"><div class="inp" style="flex:1 1 200px;max-width:320px">${ic('search', 16)}<span class="ph">예약 이름·지시 찾기</span></div>${R.chip('전체 38', true)}${R.chip('켜짐 30')}${R.chip('꺼짐 8')}${R.chip('! 실패 1')}${R.chip(`${ic('people', 16)} 담당: 전체`)}${R.chip('정렬: 다음 실행 순')}</div>
          <div class="split has-aside"><div class="list">${list([more[0], ITEMS[0], ITEMS[3], more[1], ITEMS[1], more[2], ITEMS[4]], 'brief', { n: 38, logs: 1240, note: '다음 실행 순 · 7건 보는 중', more: '모두 보기 38건 (31건 더) ›' })}</div>
          <div class="detail">${briefDetail()}</div>${today({ items: '<li><time>08:30</time>✓ 뉴스 요약</li><li><time>09:00</time>✓ 출근 브리핑 외 3</li><li><time>11:00</time>✓ 광고 성과 확인</li><li><time>13:00</time>✓ 서버 로그 점검 외 2</li><li style="color:var(--primary);font-weight:650"><time>15:00</time>○ 결제 오류 점검</li><li><time>18:00</time>○ 퇴근 보고 외 4</li>' })}</div>`
      });
    }
  });
})();
