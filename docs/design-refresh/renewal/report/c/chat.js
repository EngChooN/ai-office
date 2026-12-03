// C · (A안과 같은 칸 구성, 모양은 c/kit.js·theme.css) 대화(단체방). 방 목록 + 대화 + (넓은 PC) 이 방의 업무 요약.
// 폰: 방 목록 1칸, 대화가 핵심인 상황은 대화 화면(뒤로=대화) / 태블릿: 방 목록 42% + 대화 / PC: 방 목록 320 + 대화(말풍선 최대 560) (+ 넓은 PC 업무 요약 240)
// 처리 대기 = 입력창 바로 위 '이 방에서 기다리는 일' 고정 칸. 처리한 결재는 대화 속에 '✓ 승인함' 결과 줄로 남고, 보관은 오른쪽 요약의 '완료·보관' 탭.
(() => {
  const { ic, face, badge, btn, empty, toast, NAME } = R;

  const CSS = `<style>
    .chat-room{display:flex;flex-direction:column;min-width:0}
    .chat-rh{display:flex;align-items:center;gap:10px;padding:12px 16px;border-bottom:1px solid var(--line);min-width:0}
    @media (max-width:767px){.chat-rh{display:none}}
    .chat-rh .rm{flex:1;min-width:0}
    .chat-rh .rm b{display:block;font-size:16px;line-height:24px;overflow-wrap:anywhere}
    .chat-rh .rm span{font-size:12px;line-height:18px;color:var(--muted)}
    .chat-log{display:flex;flex-direction:column;gap:16px;padding:16px;min-width:0;background:var(--page)}
    .chat-day{align-self:center;font-size:12px;line-height:18px;color:var(--muted);background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:2px 10px}
    .chat-line{align-self:center;display:inline-flex;align-items:center;gap:6px;font-size:12px;line-height:18px;color:var(--muted);text-align:center;max-width:100%;flex-wrap:wrap;justify-content:center}
    .chat-line.ok{color:var(--ok);font-weight:600}
    .chat-line.err{color:var(--err);font-weight:600}
    .chat-ask{margin-top:8px;border:2px solid #E7B949;border-radius:12px;padding:12px;background:var(--surface);display:flex;flex-direction:column;gap:8px;max-width:560px}
    .chat-ask .act{display:flex;gap:8px;flex-wrap:wrap}
    .chat-run{display:flex;align-items:center;gap:8px;font-size:12px;line-height:18px;color:var(--press);margin-top:6px;flex-wrap:wrap}
    .chat-pin{border-top:1px solid var(--line);background:var(--waitbg);padding:10px 16px;display:flex;flex-direction:column;gap:6px}
    .chat-pin .pl{display:flex;align-items:center;gap:8px;font-size:13px;line-height:20px;min-width:0;flex-wrap:wrap}
    .chat-pin .pl .grow{min-width:120px}
    .chat-foot{padding:12px 16px 16px;display:flex;flex-direction:column;gap:8px;border-top:1px solid var(--line);background:var(--surface)}
    .chat-new{align-self:center;display:inline-flex;align-items:center;gap:6px;background:var(--primary);color:var(--on-primary);border-radius:16px;padding:6px 12px;font-size:12px;line-height:18px;font-weight:700}
    .chat-tools{display:flex;gap:8px;flex-wrap:wrap;padding:12px 16px}
    .chat-tools .inp{flex:1 1 180px;height:40px}
    .chat-unread{min-width:20px}
  </style>`;

  const ROOMS = [
    { id: 'dev', t: '개발팀 방', faces: ['baek', 'pyo'], m: '백서버: 서버 로그 정리 시작할게요 · 14:05', n: 2 },
    { id: 'design', t: '디자인 방', faces: ['chae'], m: '채컬러: 시안 3종 올렸어요 · 13:40' },
    { id: 'all', t: '전체 방', faces: ['ryu', 'baek', 'chae', 'pyo'], m: '류데이터: 주간 매출 요약 끝 · 11:40' }
  ];
  const roomRow = (r, sel) => `<div class="row${r.id === sel ? ' sel' : ''}" role="button" tabindex="0">${R.faces(r.faces.slice(0, 2), 28)}
      <div class="rm"><div class="rt"><b>${r.t}</b>${r.k ? `<span class="k"> · ${r.k}</span>` : ''}</div><div class="rmeta">${r.b ? badge(r.b[0], r.b[1]) : ''}<span class="clamp2">${r.m}</span></div></div>
      ${r.n ? R.count(r.n, '안 읽음') : `<span class="go">${ic('chev', 16)}</span>`}</div>`;
  const rooms = (list, o = {}) => `<section class="pane">
      <div class="sh"><h2>단체방 <span class="n">${o.total ?? list.length}</span></h2><button class="more-link">＋ 새 단체방</button></div>
      ${o.tools || ''}
      <div class="rows" style="border-top:1px solid var(--line)">${list.map((r) => roomRow(r, o.sel)).join('')}</div>
      ${o.more ? `<div class="pane-pad" style="border-top:1px solid var(--line);padding-top:8px;padding-bottom:8px"><button class="more-link">${o.more}</button></div>` : ''}
      <div class="pane-pad small muted" style="border-top:1px solid var(--line)">1:1 가벼운 질문은 <button class="more-link" style="padding:0">빠른 대화 ›</button></div>
    </section>`;

  const staffBub = (k, t, time = '14:05', extra = '') => `<div class="bub staff"><div class="who">${face(k, 24)}<b>${NAME[k]}</b><span>${time}</span></div><div class="body">${t}</div>${extra}</div>`;
  const meBub = (t, time = '14:00', extra = '') => `<div class="bub me"><div class="who"><span>${time}</span><b>나</b></div><div class="body">${t}</div>${extra}</div>`;
  const line = (t, kind = '') => `<div class="chat-line ${kind}">${t}</div>`;

  const roomHead = (o = {}) => `<div class="chat-rh">${R.faces(['baek', 'pyo'], 28)}<div class="rm"><b>${o.title || '개발팀 방'}</b><span>${o.sub || '백서버 · 표테스트 · 나 · 직원 2명'}</span></div>
      <button class="iconbtn" aria-label="이 방 찾기">${ic('search')}</button><button class="iconbtn" aria-label="방 설정">${ic('more')}</button></div>`;
  const pin = (items) => items.length ? `<div class="chat-pin" aria-label="이 방에서 기다리는 일"><div class="small" style="color:var(--wait);font-weight:700">⏳ 이 방에서 기다리는 일 ${items.length}</div>${items.map((t) => `<div class="pl">${t}</div>`).join('')}</div>` : '';
  const room = (log, o = {}) => `<section class="pane chat-room">${roomHead(o)}<div class="chat-log">${log}</div>${pin(o.pin || [])}
      <div class="chat-foot">${o.foot || ''}${R.composer(o.ph || '이 방에 지시나 질문을 적어 주세요 (@이름으로 한 명에게)', { disabled: o.disabled })}</div></section>`;

  const aside = (o = {}) => `<div class="aside wide-only"><section class="pane">${R.tabs([['기다리는 일', o.wait ?? 1, !o.doneTab], ['완료·보관', o.done ?? 9, !!o.doneTab]])}
      ${R.rows(o.rows || [{ f: 'pyo', t: '결제 모듈 설치', k: '권한 승인', b: ['wait', '⏳ 승인 대기'], m: '1시간 12분' }])}</section>
      <div class="card"><div class="lbl-s">이 방 업무</div><div class="small">▶ 진행 중 ${o.run ?? 1} · ✓ 오늘 끝냄 ${o.fin ?? 2}</div><button class="more-link">업무 보드에서 보기 ›</button></div></div>`;

  const BASE_LOG = `<div class="chat-day">오늘 12월 3일</div>
      ${meBub('@백서버 서버 로그 정리해 주세요. 오류만 모아서 알려 주세요.', '14:00')}
      ${staffBub('baek', '네, 지난 7일 로그부터 볼게요.', '14:01')}`;

  const head = {
    active: 'chat', title: '대화', sub: '단체방 3 · 안 읽음 2 · 예시 자료',
    actions: `<div class="inp" style="width:220px;height:40px">${ic('search', 16)}<span class="ph">모든 방에서 찾기</span></div>${btn('＋ 새 단체방', 'primary')}`
  };
  const page = (o) => R.shell({ ...head, counts: { chat: 2, ...(o.counts || {}) }, ...o, body: CSS + o.body });
  const inRoom = { back: '대화', phoneTitle: '개발팀 방', phoneActions: `<button class="iconbtn" aria-label="이 방 찾기">${ic('search')}</button>` };
  const split = (list, conv, side = aside(), o = {}) => `<div class="split has-aside${o.show ? ' show-detail' : ''}"><div class="list">${list}</div><div class="detail">${conv}</div>${side}</div>`;

  R.page('chat', {
    empty: () => page({
      sub: '단체방 0 · 예시 자료', counts: { chat: 0 },
      body: split(`<section class="pane"><div class="sh"><h2>단체방 <span class="n">0</span></h2></div><div style="padding:8px 16px 16px">${empty({ f: 'baek', title: '아직 단체방이 없어요', desc: '직원 여럿과 함께 이야기할 방을 만들어 보세요. 한 명에게만 물을 땐 빠른 대화가 편해요.', action: btn('＋ 새 단체방', 'primary') })}</div></section>`,
        `<section class="pane det pc-only"><h2 class="ctitle">방을 고르면 대화가 여기에 보여요</h2><p class="muted" style="margin:0">방에서 직원이 허락을 구하면 입력창 위에 따로 모아 보여 드려요.</p><div class="chiprow">${R.chip('개발팀 방 만들기')}${R.chip('전체 방 만들기')}</div></section>`, '')
    }),
    loading: () => page({
      body: `${R.loading('대화를 불러오는 중…')}` + split(`<section class="pane"><div class="sh"><h2>단체방</h2></div>${R.skRows(4)}</section>`,
        `<section class="pane chat-room" aria-hidden="true"><div class="chat-rh"><span class="sk av"></span><span class="sk" style="width:40%"></span></div><div class="chat-log">
          <div class="hstack"><span class="sk av"></span><span class="sk" style="width:55%;height:44px"></span></div><div class="hstack" style="justify-content:flex-end"><span class="sk" style="width:40%;height:36px"></span></div><div class="hstack"><span class="sk av"></span><span class="sk" style="width:65%;height:66px"></span></div></div>
          <div class="chat-foot">${R.composer('대화를 불러오면 보낼 수 있어요', { disabled: true })}</div></section>`, '<div class="aside wide-only"><div class="card"><span class="sk l"></span><span class="sk s" style="margin-top:10px"></span></div></div>')
    }),
    progress: () => page({
      ...inRoom,
      body: split(rooms(ROOMS, { sel: 'dev' }), room(`${BASE_LOG}
          ${staffBub('baek', '로그 7일치 중 4일치를 읽었어요. 지금까지 오류 23건이에요.', '14:05', `<div class="chat-run">${badge('info', '▶ 진행 중')}<span>백서버 · 5분째 · 최근 14:05</span><button class="more-link" style="padding:0">멈추기</button></div>`)}
          ${line(`${face('pyo', 20)} 표테스트가 쓰는 중…`)}`, {
          foot: `<div class="hstack small muted"><span>직원이 일하는 중이에요. 보낼 때:</span>${R.chip('끝나면 보내기', true)}${R.chip('지금 끼어들기')}</div>` }), aside({ wait: 0, run: 2, rows: [{ f: 'baek', t: '서버 로그 정리', b: ['info', '▶ 진행 중'], m: '5분째' }] }), { show: true })
    }),
    waiting: () => page({
      ...inRoom,
      body: split(rooms(ROOMS, { sel: 'dev' }), room(`${BASE_LOG}
          ${meBub('@표테스트 결제 모듈 붙여 주세요.', '13:08')}
          ${staffBub('pyo', '설치 명령을 실행해야 해요. 허락해 주시겠어요?', '13:10', `<div class="chat-ask"><div class="hstack">${badge('wait', '⏳ 승인 대기')}<span class="small muted">1시간 12분 기다림 · 사무실 맥북</span></div>
            <b>결제 모듈 설치</b><div class="small">프로젝트 폴더에 파일이 추가돼요(약 12MB). 돈이 나가거나 외부로 보내는 일은 없어요.</div>
            <div class="act">${btn('승인', 'primary')}${btn('반려')}${btn('앞으로 자동 승인', 'ghost')}</div></div>`)}`, {
          pin: [`${badge('wait', '⏳ 승인')}<span class="grow"><b>결제 모듈 설치</b> · 표테스트 · 1시간 12분</span>${btn('승인', 'primary')}`, `${badge('wait', '? 질문')}<span class="grow"><b>로그 보관 기간</b> · 백서버 · 8분</span>${btn('답변 보내기')}`] }),
        aside({ wait: 2, rows: [{ f: 'pyo', t: '결제 모듈 설치', k: '권한 승인', b: ['wait', '⏳ 승인 대기'], m: '1시간 12분' }, { f: 'baek', t: '로그 보관 기간', k: '질문', b: ['wait', '? 질문'], m: '8분' }] }), { show: true })
    }),
    done: () => page({
      ...inRoom,
      body: split(rooms(ROOMS, { sel: 'dev' }), room(`${BASE_LOG}
          ${staffBub('pyo', '설치 명령을 실행해야 해요. 허락해 주시겠어요?', '13:10')}
          ${line('✓ 내가 승인함 · 결제 모듈 설치 · 14:22', 'ok')}
          ${staffBub('baek', '서버 로그 정리 끝났어요. 오류 41건을 종류별로 묶었어요.', '14:32', `<div class="att"><span class="chip-file">${ic('file', 16)}오류 정리.md</span></div><div class="chat-run" style="color:var(--ok)">${badge('ok', '✓ 완료')}<span>14:32 · 보고·결과물에 모음</span></div>`)}
          ${line('✓ 검토 완료 · 서버 로그 정리 · 14:35', 'ok')}`, { foot: `<div class="hstack">${btn('결과 보기', 'secondary')}${btn('다시 요청', 'ghost')}</div>` }),
        aside({ wait: 0, done: 11, doneTab: true, rows: [{ f: 'baek', t: '서버 로그 정리', b: ['ok', '✓ 검토 완료'], m: '14:35' }, { f: 'pyo', t: '결제 모듈 설치', b: ['ok', '✓ 승인'], m: '14:22' }] }), { show: true }),
      overlay: toast({ title: '검토 완료했어요', desc: '서버 로그 정리 · 보고·결과물에 모았어요', actions: btn('결과 보기', 'ghost') })
    }),
    error: () => page({
      ...inRoom,
      body: split(rooms(ROOMS, { sel: 'dev' }), room(`${BASE_LOG}
          ${staffBub('baek', '로그 7일치 중 4일치를 읽었어요.', '14:05', `<div class="chat-run" style="color:var(--err)">${badge('err', '! 오류로 멈춤')}<span>14:09 · 사무실 맥북 연결 끊김</span></div>`)}
          ${meBub('남은 3일치도 이어서 봐 주세요. 첨부한 설정 파일도 같이요.', '14:10', `<div class="failbox" style="margin-top:8px"><b>! 보내지 못했어요</b><div class="small">사무실 맥북과 연결이 끊겼어요. 적은 글은 그대로 남아 있어요. 첨부 <b>server-config.zip (24MB)</b>은 20MB를 넘어 빠졌어요.</div><div class="hstack" style="margin-top:8px">${btn('다시 보내기', 'primary', { icon: 'retry' })}${btn('첨부 빼고 보내기', 'ghost')}</div></div>`)}`, {
          foot: R.banner('err', '! 사무실 맥북 연결 끊김 · 3분째', '연결되면 멈춘 일을 이어서 할 수 있어요.', btn('다시 연결', 'secondary')) }), aside(), { show: true }),
      overlay: toast({ kind: 'err', title: '메시지를 보내지 못했어요', desc: '연결 끊김 · 글은 입력창에 남아 있어요', actions: btn('다시 시도', 'ghost') })
    }),
    long: () => page({
      ...inRoom,
      body: split(rooms([{ ...ROOMS[0], m: `류데이터: ${R.LONG_TITLE}` }, ...ROOMS.slice(1)], { sel: 'dev' }), room(`${BASE_LOG}
          ${staffBub('ryu', `<b style="display:block;margin-bottom:6px">${R.LONG_TITLE}</b><div class="clamp3">${R.LONG_TEXT} ${R.LONG_TEXT}</div><button class="more-link">더 보기 (전체 16줄)</button>`, '14:32',
            `<div class="att"><span class="chip-file">${ic('file', 16)}상담 기록 분류표_2027년1분기_최종_검토본_v3.xlsx</span><span class="chip-file">${ic('file', 16)}자주 묻는 질문 답변 초안.docx</span></div>`)}
          ${line('원문 복사 · 업무 카드 열기 · 보고·결과물에서 보기')}`, { foot: `<div class="hstack">${btn('검토 완료', 'primary', { icon: 'check' })}${btn('다시 요청')}</div>` }), aside(), { show: true })
    }),
    many: () => {
      const more = [
        { id: 'r4', t: '출시 준비 방', faces: ['pyo', 'ryu'], m: '표테스트: 회귀 테스트 41/120 · 14:02', n: 12 },
        { id: 'r5', t: '고객 문의 방', faces: ['ryu'], m: '류데이터: 문의 분류 끝 · 13:20', n: 99 },
        { id: 'r6', t: '배너 작업 방', faces: ['chae', 'baek'], m: '채컬러: 색 확인 부탁해요 · 12:58' }
      ];
      return page({
        sub: '단체방 46 · 안 읽음 128 · 예시 자료', counts: { chat: 128 },
        body: split(rooms([...ROOMS, ...more], { sel: 'dev', total: 46, more: '모두 보기 46개 ›',
            tools: `<div class="chat-tools"><div class="inp">${ic('search', 16)}<span class="ph">방 이름·직원 찾기</span></div>${R.chip('안 읽음', true)}${R.chip('기다리는 일')}</div>` }),
          room(`<button class="more-link" style="align-self:center">이전 대화 더 보기 (1,240개)</button>${BASE_LOG}
            ${staffBub('pyo', '테스트 12개 실패 원인 정리했어요.', '14:06')}${staffBub('baek', '로그 7일치 끝, 오류 41건.', '14:07')}
            <span class="chat-new">${ic('down', 14)} 새 메시지 23 · 맨 아래로</span>`), aside({ wait: 6, done: 214 }))
      });
    }
  });
})();
