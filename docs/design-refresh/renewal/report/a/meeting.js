// A · 회의. 회의 목록 + 회의록/진행 화면 (+ 넓은 PC 참석자·결정 요약 240).
// 폰: 목록 1칸(진행 중·결정 요청·긴 글·오류는 회의 상세 + 아래 고정 행동) / 태블릿: 목록 42% + 상세 / PC: 목록 320 + 상세
// 처리 대기 = '지금' 탭의 결정 요청·결과 고르기, 진행 중 = 같은 탭 아래, 완료·보관 = '지난 회의' 탭(결과를 고른 회의만).
(() => {
  const { ic, face, faces, badge, btn, empty, toast, NAME } = R;

  const CSS = `<style>
    @media (min-width:768px){.split>.aside.meeting-aside{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,240px),1fr));align-items:start}}
    .meeting-who{display:flex;gap:8px;flex-wrap:wrap}
    .meeting-who .p{display:flex;align-items:center;gap:6px;border:0;border-radius:999px;padding:4px 12px 4px 4px;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);background:var(--fill)}
    .meeting-who .p.talk{background:var(--sel);font-weight:650;box-shadow:inset 0 0 0 2px var(--primary)}
    .meeting-log{display:flex;flex-direction:column;gap:12px;max-width:720px}
    .meeting-dec{border:0;background:var(--waitbg);border-radius:var(--r-card);padding:14px;display:flex;flex-direction:column;gap:10px}
    .meeting-dec h3{margin:0;font-size:max(var(--fs-min),15px);line-height:max(var(--lh-min),22px);color:var(--wait)}
    .meeting-opt{display:flex;flex-direction:column;gap:8px}
    .meeting-opt label{display:flex;gap:10px;align-items:flex-start;background:var(--surface);border:0;border-radius:var(--r-in);padding:10px 12px;font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px);min-width:0}
    .meeting-opt label.on{background:var(--sel);box-shadow:inset 0 0 0 2px var(--primary)}
    .meeting-opt .rd{width:18px;height:18px;border-radius:50%;border:2px solid var(--input);flex:none;margin-top:1px;background:#fff}
    .meeting-opt label.on .rd{border:5px solid var(--primary)}
    .meeting-round{display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
    .meeting-round .progress{flex:1 1 160px}
    .meeting-seg{display:inline-flex;border:0;border-radius:999px;overflow:hidden;background:var(--fill)}
    .meeting-seg span{min-height:40px;padding:0 16px;display:inline-flex;align-items:center;font-size:max(var(--fs-min),13px);font-weight:600;color:var(--muted);border-left:0;border-radius:999px}
    .meeting-seg span:first-child{border-left:0}
    .meeting-seg span.on{background:var(--surface);color:var(--text);box-shadow:0 3px 8px rgba(0,0,0,.12),0 0 0 .5px rgba(0,0,0,.04)}
    .meeting-todo{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px)}
    .meeting-todo li{display:flex;gap:8px;align-items:flex-start;min-width:0}
    .meeting-todo li .mm{flex:1;min-width:0;overflow-wrap:anywhere}
    .meeting-end{display:flex;align-items:center;gap:8px;flex-wrap:wrap;border-top:1px solid var(--line);padding-top:12px;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
    .meeting-dec .dh{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
    .meeting-room{margin-top:2px}
    @media (max-width:767px){
      .meeting-opt label,.meeting-todo{font-size:16px;line-height:24px}
      .meeting-seg span{min-height:48px;font-size:max(var(--fs-min),14px)}
      .meeting-who .p{font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),22px)}
      .meeting-room,.meeting-form .help{font-size:16px;line-height:24px}
    }
  </style>`;

  // 목록 줄
  const M = {
    live: { f: 'pyo', t: '출시 전 점검 우선순위', k: '2/3바퀴', b: ['info', '▶ 진행 중'], m: '참석 3명 · 18분째' },
    dec: { f: 'pyo', t: '출시 전 점검 우선순위', k: '답변 보내기', b: ['wait', '⏳ 결정 요청'], m: '표테스트가 물음 · 6분째' },
    pick: { f: 'baek', t: '서버 비용 줄이기', k: '결과 고르기', b: ['wait', '⏳ 결과 고르기'], m: '어제 17:40 끝남' },
    d1: { f: 'chae', t: '12월 배너 방향', k: '결재 올림', b: ['ok', '✓ 종료'], m: '오늘 11:20 · 회의록 · 결정 2' },
    d2: { f: 'ryu', t: '매출 보고 형식 정하기', k: '결과물 맡김', b: ['ok', '✓ 종료'], m: '12월 1일 · 할 일 3' },
    d3: { f: 'baek', t: '로그 보관 기간', k: '회의록만', b: ['ok', '✓ 종료'], m: '11월 29일' }
  };
  const rows = (keys, sel) => R.rows(keys.map((k) => (typeof k === 'string' ? { ...M[k], sel: k === sel } : k)));
  const list = (o = {}) => `<section class="pane">
      ${R.tabs([['지금', o.nowN ?? 2, !o.past], ['지난 회의', o.pastN ?? 3, !!o.past]])}
      ${o.tools ? `<div class="pane-pad" style="padding-bottom:8px;display:flex;flex-direction:column;gap:8px">${o.tools}</div>` : ''}
      ${o.past
        ? `<div class="sh"><h2>지난 회의 <span class="n">${o.pastN ?? 3}</span></h2><span class="note">결과를 고른 회의</span></div>${o.pastRows || rows(['d1', 'd2', 'd3'], o.sel)}`
        : `<div class="sh"><h2>처리 대기 <span class="n">${(o.wait || []).length}</span></h2><span class="note">내가 할 일</span></div>
           ${(o.wait || []).length ? rows(o.wait, o.sel) : '<div class="pane-pad small muted" style="border-top:1px solid var(--line)">✓ 답하거나 고를 회의가 없어요.</div>'}
           <div class="sh" style="padding-top:12px"><h2>진행 중 <span class="n">${(o.run || []).length}</span></h2><span class="note">한 번에 하나</span></div>
           ${(o.run || []).length ? rows(o.run, o.sel) : '<div class="pane-pad small muted" style="border-top:1px solid var(--line)">지금 열린 회의가 없어요.</div>'}`}
      ${o.more ? `<div class="pane-pad" style="border-top:1px solid var(--line);padding-top:8px;padding-bottom:8px"><button class="more-link">${o.more}</button></div>` : ''}
    </section>`;

  const who = (list, talk) => `<div class="meeting-who">${list.map((k) => `<span class="p${k === talk ? ' talk' : ''}">${face(k, 24)}${NAME[k]}${k === talk ? ' · ▶ 말하는 중' : ''}</span>`).join('')}</div>`;
  const say = (k, t, time) => `<div class="bub staff"><div class="who">${face(k, 20)}<b>${NAME[k]}</b><span>${time}</span></div><div class="body">${t}</div></div>`;

  const detail = (o) => `<section class="pane det">
      <div><div class="crumb">회의 ${ic('chev', 12)} ${o.crumb || '지금'}</div>
        <h2 class="dt">${o.title}</h2>
        <div class="dmeta">${o.badge}<span>· ${o.meta}</span></div>
        ${o.actions ? `<div class="dact pc-only">${o.actions}</div>` : ''}</div>
      ${o.body}
    </section>`;

  const LOG = `${say('baek', '결제 오류부터 막아야 해요. 지난주 실패 12건 중 9건이 결제 단계였어요.', '14:02')}
      ${say('chae', '첫 화면 문구는 이미 정리했으니 폰 화면 확인만 남았어요.', '14:05')}`;

  const liveDetail = (o = {}) => detail({
    title: '출시 전 점검 우선순위', badge: o.dec ? badge('wait', '⏳ 결정 요청') : badge('info', '▶ 진행 중'), meta: '참석 3명 · 14:00 시작 · 18분째',
    actions: o.dec ? '' : `${btn('여기까지 정리하고 끝내기', 'primary')}${btn('정리 없이 끝내기', 'ghost')}`,
    body: `${o.dec ? '' : `<div class="dsec"><h3>참석자</h3>${who(['pyo', 'baek', 'chae'], 'chae')}</div>
      <div class="meeting-round"><span>2/3바퀴 · 발언 7/9</span><div class="progress"><i style="width:66%"></i></div><span>최근 14:18</span></div>`}
      ${o.dec ? `<div class="meeting-dec" role="group" aria-label="결정 요청"><div class="dh"><h3>⏳ 지금 답해 주세요 · 표테스트의 결정 요청</h3><span class="small">6분째 기다림 · 회의 멈춤</span></div>
          <div style="font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),22px)">출시 전 점검을 어떤 순서로 할까요? 결정해 주시면 다음 바퀴에서 그 순서로 나눠요.</div>
          <div class="meeting-opt"><label class="on"><span class="rd"></span>결제 → 회원가입 → 문구 (결제 실패가 가장 많아요)</label><label><span class="rd"></span>문구 → 결제 → 회원가입 (출시 안내가 먼저예요)</label></div>
          ${R.field('직접 답하기 (선택)', '', { ph: '다른 순서나 조건을 적어 주세요' })}
          <div class="hstack pc-only">${btn('답변 보내기', 'primary')}${btn('직원에게 맡기기', 'ghost')}</div>
          <div class="why">직원에게 맡기면 표테스트가 정하고 회의록에 ‘위임’으로 남아요.</div></div>
      <div class="dsec"><h3>참석자</h3>${who(['pyo', 'baek', 'chae'], null)}</div>
      <div class="meeting-round"><span>2/3바퀴 · 발언 7/9</span><div class="progress"><i style="width:66%"></i></div><span>최근 14:12</span></div>` : ''}
      <div class="dsec"><h3>회의 내용</h3><div class="meeting-log">${LOG}${o.dec ? say('pyo', '순서를 대표님께 여쭤 볼게요.', '14:12') : `<div class="bub staff"><div class="who">${face('chae', 20)}<b>채컬러</b><span>14:18</span></div><div class="body"><span class="loading-note">말하는 중…</span></div></div>`}</div></div>
      ${o.dec ? `<div class="meeting-end pc-only"><span>답하지 않고 회의를 끝낼 수도 있어요</span>${btn('여기까지 정리하고 끝내기', 'ghost')}${btn('정리 없이 끝내기', 'ghost')}</div>` : ''}`
  });

  const minutes = (o = {}) => detail({
    crumb: '지난 회의', title: o.title || '12월 배너 방향', badge: o.badge || badge('ok', '✓ 종료'), meta: o.meta || '오늘 10:40~11:20 · 참석 3명 · 3바퀴',
    actions: o.actions || `${btn('결과 보기', 'primary')}${btn('회의록 복사', 'ghost')}`,
    body: `${o.top || ''}
      <div class="dsec"><h3>참석자</h3>${who(o.who || ['chae', 'ryu', 'pyo'])}</div>
      ${o.dec || `<div class="dsec"><h3>결정 2</h3><ul class="meeting-todo"><li>✓<div class="mm">배너는 파랑 계열 하나로 통일 · <span class="muted">대표 직접 결정</span></div></li><li>✓<div class="mm">문구는 짧은 판 2개 시험 · <span class="muted">위임 · 채컬러</span></div></li></ul></div>`}
      ${o.res || `<div class="dsec"><h3>회의 결과 · 할 일</h3><ul class="meeting-todo"><li>${badge('ok', '✓ 결재 올림')}<div class="mm">배너 3종 만들기 → 결재함에서 승인됨 · 업무 보드 진행 중</div></li></ul></div>`}
      <div class="dsec"><h3>회의록 요약</h3><div class="quote read">${o.log || '파랑 계열 배너 3종을 다음 주 수요일까지 만들고, 문구 두 가지를 나눠 시험해 보기로 했어요.'}</div></div>`
  });

  // o.full: 직원이 많을 때 — 회의실 자리(Lv.4 '원목 테이블' 10명, 지금 앱 MEETING_ROOMS)가 다 찬 모습 + 회의실 크기 안내(fill-spec B4-⑤, 업무 모드에서 숨김)
  const newForm = (o = {}) => `<section class="pane det meeting-form"><div><div class="crumb">회의 ${ic('chev', 12)} 새 회의</div><h2 class="dt">＋ 새 회의</h2><div class="dmeta"><span>직원 2명 이상이 돌아가며 말하고, 끝나면 결과를 골라요. 발언할 때마다 AI 사용량이 조금씩 들어요.</span></div></div>
      ${R.field('회의 주제', '', { req: true, ph: '예: 다음 주 할 일 우선순위' })}
      <div class="field"><label>팀·프로젝트</label><div class="chiprow">${R.chip('개발팀 2/2', true)}${R.chip('디자인팀')}${R.chip('출시 준비')}</div></div>
      <div class="field"><label>직원</label><div class="chiprow">${R.chip(`${face('baek', 20)} 백서버`, true)}${R.chip(`${face('pyo', 20)} 표테스트`, true)}${R.chip(`${face('chae', 20)} 채컬러`, !!o.full)}${R.chip(`${face('ryu', 20)} 류데이터`, !!o.full)}${o.full ? `${R.chip('디자인팀 6명', true)}${R.chip('＋ 다른 직원 2명')}` : ''}</div>
        <div class="help">${o.full ? '참석 10/10명 · 회의실이 꽉 찼어요' : '참석 2/10명 · 최소 2명'}</div><div class="help meeting-room">회사 Lv.5가 되면 회의실이 12명으로 커져요</div></div>
      <div class="field"><label>발언 바퀴</label><div class="meeting-seg"><span>1바퀴</span><span class="on">2바퀴</span><span>3바퀴</span></div></div>
      <div class="dact">${btn('회의 시작', 'primary', { icon: 'play' })}</div></section>`;

  const aside = (o = {}) => `<div class="aside meeting-aside">
      <div class="card"><div class="lbl-s">${o.title || '이번 회의'}</div>${(o.who || ['pyo', 'baek', 'chae']).map((k) => `<div class="mrow">${face(k, 28)}<div class="mm"><b>${NAME[k]}</b><span>${o.st ? o.st[k] : '발언 3번'}</span></div></div>`).join('')}</div>
      <div class="card"><div class="lbl-s">회의가 끝나면</div><ul class="tl"><li>• 결재함에 올리기</li><li>• 결과물 만들기 시작</li><li>• 회의록만 남기기</li></ul><div class="why">셋 중 하나를 고르면 지난 회의로 옮겨요.</div></div></div>`;

  const head = {
    active: 'meeting', title: '회의', sub: '직원이 돌아가며 말하고 결정을 남겨요 · 예시 자료',
    actions: btn('＋ 새 회의', 'primary'),
    phoneActions: `<button class="iconbtn" aria-label="찾기">${ic('search')}</button><button class="iconbtn" aria-label="새 회의">${ic('plus')}</button>`
  };
  const page = (o) => R.shell({ ...head, ...o, body: CSS + o.body });
  const layout = (l, d, a = aside(), show = false) => `<div class="split has-aside${show ? ' show-detail' : ''}"><div class="list">${l}</div><div class="detail">${d}</div>${a}</div>`;

  R.page('meeting', {
    empty: () => page({
      body: layout(`${list({ wait: [], run: [], nowN: 0, pastN: 0 })}${empty({ f: 'pyo', title: '지난 회의가 아직 없어요', desc: '주제와 참석 직원을 고르면 회의를 열 수 있어요. 직원이 2명 이상 있어야 해요.', action: btn('＋ 새 회의', 'primary') })}`,
        newForm(), aside({ title: '이렇게 열어 보세요', who: ['baek', 'pyo'], st: { baek: R.ROLE.baek, pyo: R.ROLE.pyo } }))
    }),
    loading: () => page({
      body: `${R.loading('회의 목록을 불러오는 중…')}${layout(`<section class="pane">${R.tabs([['지금', '–', true], ['지난 회의', '–']])}<div class="sh"><h2>처리 대기</h2></div>${R.skRows(2)}<div class="sh"><h2>진행 중</h2></div>${R.skRows(1)}</section>`,
        `<section class="pane det" aria-hidden="true"><span class="sk t"></span><span class="sk s"></span><span class="sk" style="height:40px"></span><span class="sk" style="height:140px"></span></section>`,
        `<div class="aside"><div class="card"><span class="sk l"></span><span class="sk s" style="margin-top:8px"></span></div></div>`)}`
    }),
    progress: () => page({
      back: '회의', phoneTitle: '진행 중인 회의', phoneActions: '',
      actbar: `${btn('정리 없이 끝내기', 'secondary', { lg: true })}${btn('정리하고 끝내기', 'primary', { lg: true })}`,
      body: layout(list({ wait: ['pick'], run: ['live'], sel: 'live' }), liveDetail(), aside({ st: { pyo: '발언 2번 · 진행 맡음', baek: '발언 3번', chae: '▶ 말하는 중' } }), true)
    }),
    waiting: () => page({
      back: '회의', phoneTitle: '결정 요청', phoneActions: '',
      actbar: `${btn('직원에게 맡기기', 'secondary', { lg: true })}${btn('답변 보내기', 'primary', { lg: true })}`,
      body: layout(list({ wait: ['dec', 'pick'], run: [{ ...M.live, b: ['wait', '⏸ 답 기다리며 멈춤'], sel: true }], sel: 'dec', nowN: 3 }), liveDetail({ dec: true }), aside({ st: { pyo: '⏳ 대표 답을 기다림', baek: '발언 3번', chae: '발언 2번' } }), true)
    }),
    done: () => page({
      body: layout(list({ past: true, pastN: 4, nowN: 0, pastRows: rows([{ ...M.d1, sel: true, m: '방금 11:20 · 결재 올림 · 결정 2' }, 'd2', 'd3'], 'd1') }),
        minutes({ top: `<div class="donebox"><div class="dh">✓ 회의를 끝내고 결재함에 올렸어요</div><div class="dd">‘배너 3종 만들기’를 결재함에 올렸어요. 승인하면 업무 보드에 카드가 생겨요.</div><div class="dact">${btn('결재함에서 보기', 'primary')}${btn('결과 보기')}</div></div>` }),
        aside({ title: '참석자', who: ['chae', 'ryu', 'pyo'] })),
      overlay: toast({ title: '회의 결과를 결재함에 올렸어요', desc: '12월 배너 방향 · 지난 회의로 옮김', actions: btn('결과 보기', 'ghost') })
    }),
    error: () => page({
      back: '회의', phoneTitle: '회의 상세', phoneActions: '',
      actbar: `${btn('회의록만 남기기', 'secondary', { lg: true })}${btn('다시 시도', 'primary', { lg: true })}`,
      body: layout(list({ wait: [{ ...M.pick, b: ['err', '! 결과 처리 실패'], k: '다시 시도', sel: true }], run: [] }),
        minutes({
          title: '서버 비용 줄이기', badge: badge('err', '! 중단'), meta: '어제 17:10~17:40 · 참석 2명 · 2/3바퀴에서 멈춤', who: ['baek', 'ryu'],
          actions: `${btn('다시 시도', 'primary', { icon: 'retry' })}${btn('회의록만 남기기', 'ghost')}`,
          top: `<div class="failbox"><b>! 회의 결과를 처리하지 못했어요</b><div class="small">‘결과물 만들기 시작’을 골랐지만 백서버가 쓰는 사무실 맥북과 연결이 끊겨 업무를 만들지 못했어요. 회의록은 저장돼 있어요. 다시 시도하거나 다른 결과를 골라 주세요.</div></div>`,
          dec: `<div class="dsec"><h3>결정 0</h3><div class="small muted">두 번째 바퀴에서 멈춰 아직 정한 것이 없어요.</div></div>`,
          res: `<div class="dsec"><h3>회의 결과 · 할 일</h3><ul class="meeting-todo"><li>${badge('err', '! 처리 실패')}<div class="mm">결과물 만들기 시작 → 업무를 만들지 못함 · 14:02 시도</div></li></ul></div>`,
          log: '서버 3대 중 1대를 밤에 끄는 안과 로그 보관 기간을 30일로 줄이는 안을 이야기했어요. 두 번째 바퀴 중 연결이 끊겨 회의가 멈췄어요.'
        }), aside({ title: '참석자', who: ['baek', 'ryu'], st: { baek: '! 연결 끊김 · 사무실 맥북', ryu: '발언 2번' } }), true),
      overlay: toast({ kind: 'err', title: '처리하지 못했어요. 다시 골라 주세요', desc: '서버 비용 줄이기 · 닫을 때까지 보여요', actions: btn('다시 시도', 'ghost') })
    }),
    long: () => page({
      back: '회의', phoneTitle: '회의록', phoneActions: '',
      actbar: `${btn('회의록 복사', 'secondary', { lg: true })}${btn('결과 보기', 'primary', { lg: true })}`,
      body: layout(list({ past: true, pastRows: rows([{ f: 'ryu', t: `<span class="clamp2">${R.LONG_TITLE}</span>`, k: '결과물 맡김', b: ['ok', '✓ 종료'], m: '오늘 13:00 · 3바퀴 · 결정 4', sel: true }, 'd1', 'd2']) }),
        minutes({
          title: R.LONG_TITLE, meta: '오늘 12:10~13:00 · 참석 4명 · 3바퀴', who: ['ryu', 'pyo', 'baek', 'chae'],
          dec: `<div class="dsec"><h3>결정 4</h3><ul class="meeting-todo"><li>✓<div class="mm">법무 확인이 필요한 환불 문구 3개(부분 환불·해외 결제 환불·정기 결제 해지 후 환불)를 먼저 고친다 · <span class="muted">대표 직접 결정</span></div></li><li>✓<div class="mm">자주 묻는 질문 12개 중 9개는 상담 화면에 바로 넣는다 · <span class="muted">위임 · 류데이터</span></div></li><li>✓<div class="mm">일주일 뒤 문의 수 변화를 다시 본다 · <span class="muted">위임 · 표테스트</span></div></li><li>✓<div class="mm">고객 안내 메일은 짧은 판으로 보낸다 · <span class="muted">대표 직접 결정</span></div></li></ul></div>`,
          res: `<div class="dsec"><h3>회의 결과 · 할 일</h3><ul class="meeting-todo"><li>${badge('ok', '✓ 결과물 맡김')}<div class="mm">자주 묻는 질문 답변 최종본과 상담 화면 반영 → 류데이터 · 업무 보드 진행 중</div></li></ul></div>`,
          log: `<div class="clamp3">${R.LONG_TEXT} 회의에서는 법무 확인이 필요한 환불 문구 3개를 먼저 고치고, 나머지 답변은 상담 화면에 넣은 뒤 일주일 동안 문의 수 변화를 보기로 했어요.</div><button class="more-link">더 보기 (전체 24줄)</button>`
        }), aside({ title: '참석자', who: ['ryu', 'pyo', 'baek', 'chae'] }), true)
    }),
    many: () => page({
      counts: { inbox: 12 },
      body: layout(list({
        past: true, pastN: 86, nowN: 2,
        tools: `<div class="inp" style="height:40px">${ic('search', 16)}<span class="ph">주제·참석자 찾기</span></div><div class="hstack">${R.chip('기간: 이번 달', true)}${R.chip('결과: 전체')}${R.chip('팀: 전체')}</div>`,
        pastRows: rows(['d1', 'd2', 'd3', { f: 'pyo', t: '회원가입 점검 범위', k: '결재 올림', b: ['ok', '✓ 종료'], m: '11월 28일 · 결정 1' }, { f: 'chae', t: '아이콘 스타일 정하기', k: '회의록만', b: ['ok', '✓ 종료'], m: '11월 27일' }]),
        more: '더 보기 50건 · 86건 중 5건 표시 ›'
      }), newForm({ full: true }), aside({ title: '이번 회의', who: ['baek', 'pyo', 'chae', 'ryu'], st: { baek: '참석', pyo: '참석', chae: '참석', ryu: '참석' } }))
    })
  });
})();
