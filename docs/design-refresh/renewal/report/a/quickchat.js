// A · 빠른 대화 = 임시 직원과 1:1(fill-spec §3 #2). 대화 메뉴 안의 두 번째 탭. 정식 직원과 1:1은 직원 패널 '대화' 탭이 한다.
// 임시 직원은 얼굴 대신 공통 아이콘(sparkle), 이름 대신 쓰는 AI(Claude·GPT). 단체방에는 못 들어가므로 머리 버튼은 [업무로 만들기](추천안).
// 폰: 방 목록 1칸, 대화가 핵심인 상황은 대화 화면(뒤로=빠른 대화) / 태블릿: 목록 42% + 대화 / PC: 목록 320 + 대화 (+ 넓은 PC 이 대화로 할 수 있는 일 240)
// 처리 대기 = 목록 '답을 기다려요'(직원이 허락·답을 구함), 완료·보관 = '닫힌 대화' 탭. 닫힌 대화도 메시지를 보내면 다시 열린다.
(() => {
  const { ic, face, badge, btn, empty, toast, NAME } = R;

  const CSS = `<style>
    .quickchat-log{display:flex;flex-direction:column;gap:16px;padding:16px;min-width:0}
    @media (min-width:768px){ .detail>.quickchat-room{height:calc(100vh - 152px)} }
    .quickchat-rh{display:flex;align-items:center;gap:10px;padding:12px 16px;border-bottom:1px solid var(--line);min-width:0}
    @media (max-width:767px){.quickchat-rh{display:none}}
    .quickchat-rh .rm{flex:1;min-width:0}
    .quickchat-rh .rm b{display:block;font-size:16px;line-height:24px;overflow-wrap:anywhere}
    .quickchat-rh .rm span{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
    .quickchat-ask{margin-top:8px;border:0;border-radius:var(--r-card);padding:12px;background:var(--surface);display:flex;flex-direction:column;gap:8px;box-shadow:inset 0 0 0 2px #E7B949}
    .quickchat-ask .act{display:flex;gap:8px;flex-wrap:wrap}
    .quickchat-ask .path{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted);overflow-wrap:anywhere}
    .quickchat-line{align-self:center;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted);text-align:center;display:inline-flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:center}
    .quickchat-line.ok{color:var(--ok);font-weight:600}
    .quickchat-tabs{display:flex;gap:8px;flex-wrap:wrap}
    .quickchat-who{display:flex;gap:8px;flex-wrap:wrap}
    .quickchat-who .fchip{gap:6px;padding-left:6px}
    .quickchat-tools{display:flex;gap:8px;flex-wrap:wrap;padding:12px 16px}
    .quickchat-tools .inp{flex:1 1 180px;height:40px}
    .quickchat-ico{flex:none;display:inline-flex;align-items:center;justify-content:center;border-radius:50%;background:var(--sel);color:var(--primary)}
    .quickchat-rh .rm b .k{font-weight:400;color:var(--muted)}
    .quickchat-who .fchip .quickchat-ico{width:24px;height:24px}
    /* 접힌 '고급'의 안쪽은 접혀 있는 동안 자리를 차지하지 않음(누를 곳으로 세지 않게) */
    .quickchat-log details.adv:not([open])>.adv-b{display:none}
  </style>`;

  const Q = {
    pay: { id: 'pay', t: '결제 테스트 카드 번호?', b: ['wait', '⏳ 답을 기다려요'], m: 'Claude · 파일 읽기 허락 · 6분' },
    log: { id: 'log', t: '로그 보관 기간 얼마나?', b: ['info', '▶ 쓰는 중'], m: 'GPT · 14:05' },
    sale: { id: 'sale', t: '지난주 매출 합계', b: ['ok', '✓ 답변 받음'], m: 'Claude · 13:40' },
    color: { id: 'color', t: '파랑 계열 추천 색', b: ['neutral', '– 닫힘'], m: 'Claude · 어제' }
  };
  // 임시 직원 표시: 얼굴 자리에 sparkle 아이콘(새 그림 없음)
  const tmp = (s = 32) => `<span class="quickchat-ico" style="width:${s}px;height:${s}px" aria-hidden="true">${ic('sparkle', Math.round(s * 0.6))}</span>`;
  const qrows = (rows) => `<div class="rows" style="border-top:1px solid var(--line)">${rows.map((r) => R.row(r).replace('<div class="rm">', `${tmp(32)}<div class="rm">`)).join('')}</div>`;
  const list = (groups, o = {}) => `<section class="pane">
      ${R.tabs([['열린 대화', o.openN ?? 3, !o.closedTab], ['닫힌 대화', o.closedN ?? 14, !!o.closedTab]])}
      ${o.tools || ''}
      ${groups.map(([t, rows]) => `<div class="sh" style="padding-top:12px"><h2 style="font-size:max(var(--fs-min),13px)">${t}</h2></div>${qrows(rows.map((r) => ({ ...r, sel: r.id === o.sel })))}`).join('')}
      ${o.more ? `<div class="pane-pad" style="border-top:1px solid var(--line);padding-top:8px;padding-bottom:8px"><button class="more-link">${o.more}</button></div>` : ''}
    </section>`;
  const OPEN = (sel) => [['답을 기다려요', [Q.pay]], ['최근', [Q.log, Q.sale]]];

  const staffBub = (ai, t, time = '14:05', extra = '') => `<div class="bub staff"><div class="who">${tmp(24)}<b>${ai}</b><span>${time}</span></div><div class="body">${t}</div>${extra}</div>`;
  const meBub = (t, time = '14:00', extra = '') => `<div class="bub me"><div class="who"><span>${time}</span><b>나</b></div><div class="body">${t}</div>${extra}</div>`;
  const conv = (ai, title, log, o = {}) => `<section class="pane room quickchat-room">
      <div class="quickchat-rh">${tmp(32)}<div class="rm"><b>${title} <span class="k">· 빠른 대화 · ${ai}</span></b><span>임시 직원과 1:1 · ${o.sub || '열린 대화'}</span></div>${btn('업무로 만들기', 'ghost')}<button class="iconbtn" aria-label="대화 닫기">${ic('close')}</button></div>
      <div class="room-scroll"><div class="quickchat-log">${log}</div></div><div class="room-foot quickchat-foot">${o.foot || ''}${R.roomInput({ ph: o.ph || '편하게 물어보세요', mode: false, disabled: o.disabled, hint: o.hint })}</div></section>`;

  // 파일 읽기 허락: 쉬운 이름이 제목, 경로는 작게. 영향 한 줄 → 이번 승인·반려 → 고급(앞으로 자동 승인)
  const askCard = (o = {}) => `<div class="quickchat-ask"><div class="hstack">${badge('wait', '⏳ 승인 대기')}<span class="small muted">6분 기다림 · 사무실 맥북</span></div>
      <b>파일 읽기 · 결제 테스트 설정 파일</b><span class="path">tests/pay.config.json</span>
      ${R.impact(['읽기만 해요 · 파일은 그대로', '돈·외부 전송 없음'])}
      <div class="act${o.pc ? ' pc-only' : ''}">${btn('승인', 'primary')}${btn('반려')}</div>
      ${o.rule ? R.autoRule('이 빠른 대화의 파일 읽기') : ''}</div>`;

  const aside = (o = {}) => `<div class="aside wide-only"><div class="card"><div class="lbl-s">빠른 대화는</div><ul class="tl"><li>• 임시 직원과 1:1로 가볍게 묻는 곳이에요</li><li>• 일이 커지면 “업무로 만들기”</li><li>• 정식 직원과 이야기는 직원 패널 ‘대화’에서</li></ul></div>
      <div class="card"><div class="lbl-s">이 대화</div><div class="small">${o.info || '메시지 4 · 첨부 0 · AI 사용량 적음'}</div><button class="more-link">업무로 만들기 ›</button></div></div>`;

  const head = {
    active: 'quickchat', title: '빠른 대화', sub: '임시 직원과 1:1로 가볍게 묻기 · 예시 자료',
    actions: `${btn('단체방', 'secondary', { icon: 'chat' })}${btn('＋ 새 빠른 대화', 'primary')}`,
    phoneActions: `<button class="iconbtn" aria-label="새 빠른 대화">${ic('plus')}</button>`
  };
  const inConv = (t) => ({ back: '빠른 대화', phoneTitle: t, phoneActions: `<button class="iconbtn" aria-label="대화 닫기">${ic('close')}</button>` });
  const page = (o) => R.shell({ ...head, ...o, body: CSS + o.body });
  const split = (l, d, a = aside(), show = false) => `<div class="split has-aside${show ? ' show-detail' : ''}"><div class="list">${l}</div><div class="detail">${d}</div>${a}</div>`;
  const who = (on) => `<div class="quickchat-who">${['Claude', 'GPT'].map((k) => `<span class="fchip${k === on ? ' on' : ''}">${tmp(24)}${k}${k === on ? ' ✓' : ''}</span>`).join('')}</div>`;

  R.page('quickchat', {
    empty: () => page({
      body: split(`<section class="pane">${R.tabs([['열린 대화', 0, true], ['닫힌 대화', 0]])}<div style="padding:16px">${empty({ title: '무엇이든 물어보세요', desc: '임시 직원과 1:1로 짧게 묻고 답을 받아요. 업무 보드에 카드가 생기지 않아요.', action: btn('＋ 새 빠른 대화', 'primary') }).replace('<h4>', `${tmp(48)}<h4>`)}</div></section>`,
        `<section class="pane det"><h2 class="ctitle">어떤 AI와 이야기할까요?</h2>${who('Claude')}<div class="chiprow">${R.chip('지난주 매출 합계는?')}${R.chip('이 문장 더 쉽게 바꿔 줘')}${R.chip('이 오류 무슨 뜻이야?')}</div>${R.composer('Claude에게 물어보세요')}</section>`)
    }),
    loading: () => page({
      ...inConv('빠른 대화 시작'),
      body: split(list(OPEN(), {}), `<section class="pane room quickchat-room"><div class="pane-pad">${R.loading('임시 직원과 대화를 여는 중… AI 계정을 확인하고 있어요')}</div>
          <div class="room-scroll" aria-hidden="true"><div class="quickchat-log"><div class="hstack" style="justify-content:flex-end"><span class="sk" style="width:45%;height:36px"></span></div><div class="hstack"><span class="sk av"></span><span class="sk" style="width:60%;height:60px"></span></div></div></div>
          <div class="room-foot quickchat-foot">${R.roomInput({ ph: '대화가 열리면 보낼 수 있어요', mode: false, disabled: true })}</div></section>`, aside(), true)
    }),
    progress: () => page({
      ...inConv('로그 보관 기간'),
      body: split(list(OPEN(), { sel: 'log' }), conv('GPT', '로그 보관 기간 얼마나?', `${meBub('서버 로그는 보통 얼마나 보관해요?', '14:04')}
          ${staffBub('GPT', '지금 설정 파일을 확인하고 있어요…', '14:05', `<div class="hstack small" style="margin-top:6px;color:var(--press)">${badge('info', '▶ 쓰는 중')}<span>GPT · 40초째</span><button class="more-link" style="padding:0">멈추기</button></div>`)}`, { hint: true }), aside(), true)
    }),
    waiting: () => page({
      ...inConv('결제 테스트 카드 번호?'),
      actbar: `${btn('반려', 'secondary', { lg: true })}${btn('승인', 'primary', { lg: true })}`,
      body: split(list(OPEN(), { sel: 'pay' }), conv('Claude', '결제 테스트 카드 번호?', `${meBub('결제 테스트할 때 쓰는 카드 번호가 뭐였죠?', '14:10')}
          ${staffBub('Claude', '테스트 설정 파일을 열어 봐야 알 수 있어요. 읽어도 될까요?', '14:11', askCard({ pc: true, rule: true }))}`), aside(), true)
    }),
    done: () => page({
      ...inConv('지난주 매출 합계'),
      body: split(list([['최근', [{ ...Q.sale, b: ['neutral', '– 닫힘'], m: 'Claude · 방금 닫음' }, Q.color]]], { sel: 'sale', closedTab: true, openN: 2, closedN: 15 }),
        conv('Claude', '지난주 매출 합계', `${meBub('지난주 매출 합계 알려 주세요.', '13:38')}
          ${staffBub('Claude', '지난주(11월 24~30일) 매출 합계는 <b>4,218만 원</b>이에요. 그 전 주보다 6% 늘었어요.', '13:40')}
          <div class="quickchat-line ok">✓ 답변 받음 · 13:40</div><div class="quickchat-line">– 닫힘 · 메시지를 보내면 이어서 열어요</div>`, {
          sub: '닫힘', foot: `<div class="hstack">${btn('지식으로 남기기', 'secondary')}${btn('업무로 만들기', 'ghost')}</div>` }), aside(), true),
      overlay: toast({ title: '대화를 닫았어요', desc: '지난주 매출 합계 · 닫힌 대화에 보관', actions: btn('결과 보기', 'ghost') })
    }),
    error: () => page({
      ...inConv('빠른 대화 시작'),
      body: split(list(OPEN(), {}), `<section class="pane det"><div class="failbox"><b>! 빠른 대화를 시작하지 못했어요</b><div class="small">GPT 계정에 로그인이 필요해요. 적은 질문 “지난주 매출 합계는?”은 그대로 남아 있어요.</div>
          <div class="hstack" style="margin-top:8px">${btn('다시 시도', 'primary', { icon: 'retry' })}${btn('AI 계정 연결', 'secondary')}</div></div>
          <div><div class="lbl-s">다른 AI로 물어보기</div>${who('')}</div>${R.composer('지난주 매출 합계는?')}</section>`, aside(), true),
      overlay: toast({ kind: 'err', title: '시작하지 못했어요', desc: 'AI 계정 로그인 필요 · 닫을 때까지 보여요', actions: btn('다시 시도', 'ghost') })
    }),
    long: () => page({
      ...inConv('긴 질문'),
      body: split(list([['최근', [{ ...Q.sale, id: 'l', t: `<span class="clamp2">${R.LONG_TITLE}</span>` }, Q.log]]], { sel: 'l' }),
        conv('Claude', R.LONG_TITLE, `${meBub(`<div class="clamp3">${R.LONG_TITLE}. 상담 기록을 어떤 기준으로 나누면 좋을지, 예시와 함께 알려 주세요. ${R.LONG_TEXT}</div><button class="more-link">더 보기</button>`, '14:20')}
          ${staffBub('Claude', `<div class="clamp3">${R.LONG_TEXT}</div><button class="more-link">더 보기 (전체 8줄)</button>`, '14:24')}
          <div class="quickchat-line">답이 길어요 · 원문 복사 · 업무로 만들면 보고·결과물에 남아요</div>`, { foot: `<div class="hstack">${btn('업무로 만들기', 'secondary')}${btn('지식으로 남기기', 'ghost')}</div>` }), aside({ info: '메시지 2 · 글자 2,400자 · AI 사용량 보통' }), true)
    }),
    many: () => page({
      sub: '열린 대화 12 · 닫힌 대화 48 · 예시 자료',
      body: split(list([['답을 기다려요 3', [Q.pay, { ...Q.pay, id: 'p2', t: '배포 시간 정해도 돼?', m: 'GPT · 결정 · 20분' }]], ['최근', [Q.log, Q.sale, { ...Q.sale, id: 's2', t: '아이콘 크기 몇?', m: 'Claude · 12:10' }]]], {
          sel: 'pay', openN: 12, closedN: 48, more: '모두 보기 (60) ›',
          tools: `<div class="quickchat-tools"><div class="inp">${ic('search', 16)}<span class="ph">질문 찾기</span></div>${R.chip(`${ic('filter', 16)} AI: 전체`)}</div>` }),
        conv('Claude', '결제 테스트 카드 번호?', `${meBub('결제 테스트할 때 쓰는 카드 번호가 뭐였죠?', '14:10')}${staffBub('Claude', '테스트 설정 파일을 열어 봐야 알 수 있어요. 읽어도 될까요?', '14:11', askCard())}`),
        aside({ info: '오래 쓰지 않은 대화 31개는 7일 뒤 자동으로 닫혀요.' }))
    })
  });
})();
