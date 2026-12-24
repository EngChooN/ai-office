// A · 비서 화면 + 빠른 비서(⌘K) 창 + 확인 카드.
// 폰: 대화 1칸(확인 대기는 위 접힌 줄로) / 태블릿: 대화 + 오른쪽 카드 모음 280 / PC: 대화 + 카드 모음 320(넓은 PC 360)
// 처리 대기 = 오른쪽 '확인 대기' 탭(대화 속 카드와 같은 항목), 완료·보관 = 같은 칸의 '완료·보관' 탭. 대화 안에 섞어 두지 않는다.
(() => {
  const { ic, face, badge, btn, toast, NAME } = R;

  const CSS = `<style>
    .secretary-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;align-items:start}
    @media (min-width:768px){.secretary-grid{grid-template-columns:minmax(0,1fr) 280px}}
    @media (min-width:1024px){.secretary-grid{grid-template-columns:minmax(0,1fr) 320px;gap:24px}}
    @media (min-width:1400px){.secretary-grid{grid-template-columns:minmax(0,1fr) 360px}}
    @media (max-width:767px){.secretary-side{display:none!important}}
    .secretary-conv{display:flex;flex-direction:column;gap:16px;padding:16px;min-width:0}
    .secretary-pane{display:flex;flex-direction:column;min-height:0}
    @media (max-width:767px){
      .secretary-main{gap:0}
      .secretary-main>:not(.secretary-pane){flex:none;margin:8px 16px 0}
      .secretary-main>.secretary-pane{flex:1 1 auto;border-radius:0;box-shadow:none}
      .secretary-main.room{bottom:calc(16px + 62px + 12px)} .secretary-main .room-foot{padding-bottom:12px} /* 비서는 최상위 화면이라 아래 메뉴를 숨기지 않음(애플 HIG 탭 막대) */
    }
    @media (min-width:768px){ .secretary-main.room{display:flex;flex-direction:column;gap:16px;background:none} .secretary-pane{height:calc(100vh - 152px)} }
    .secretary-av{width:24px;height:24px;border-radius:50%;background:var(--primary);color:#fff;display:inline-flex;align-items:center;justify-content:center;flex:none}
    .secretary-cc{background:var(--surface);box-shadow:inset 0 0 0 1px var(--line);border:0;border-radius:var(--r-card);padding:16px;display:flex;flex-direction:column;gap:12px;min-width:0}
    .secretary-cc.wait{box-shadow:inset 4px 0 0 var(--wait),inset 0 0 0 1px var(--line)}
    .secretary-cc.ok{box-shadow:inset 4px 0 0 var(--ok),inset 0 0 0 1px var(--line)}
    .secretary-cc.err{box-shadow:inset 4px 0 0 var(--err),inset 0 0 0 1px var(--line)}
    .secretary-cc.old{background:var(--surface2)}
    .secretary-cc h3{font-size:16px;line-height:24px;margin:0;overflow-wrap:anywhere}
    .secretary-steps{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}
    .secretary-steps li{display:flex;gap:10px;align-items:flex-start;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);min-width:0}
    .secretary-steps .no{width:22px;height:22px;border-radius:50%;background:var(--surface2);display:inline-flex;align-items:center;justify-content:center;font-size:max(var(--fs-min),12px);font-weight:700;flex:none}
    .secretary-steps li.ok .no{background:var(--okbg);color:var(--ok)}
    .secretary-steps li.err .no{background:var(--errbg);color:var(--err)}
    .secretary-steps li.run .no{background:var(--sel);color:var(--press)}
    .secretary-steps li.skip{color:var(--muted)}
    .secretary-steps .sm{flex:1;min-width:0;overflow-wrap:anywhere}
    .secretary-steps .sm span{display:block;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
    .secretary-cmp{display:grid;grid-template-columns:minmax(0,1fr);gap:8px}
    @media (min-width:1024px){.secretary-cmp{grid-template-columns:repeat(2,minmax(0,1fr))}}
    .secretary-cmp div{border:0;border-radius:var(--r-in);padding:8px 10px;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);min-width:0;background:var(--surface)}
    .secretary-cmp b{display:block;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
    .secretary-foot{display:flex;gap:8px;align-items:center;flex-wrap:wrap;border-top:1px solid var(--line);padding-top:12px}
    .secretary-foot .why{flex:1 1 200px;margin:0}
    .secretary-queue{display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted);justify-content:flex-end}
    .secretary-sum{border:0;border-radius:var(--r-card);padding:10px 12px;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);color:var(--muted);display:flex;gap:8px;align-items:center;flex-wrap:wrap;background:var(--surface2)}
    /* 검색: 폰은 입력 한 줄 + (건수·이전·다음) 한 줄, 넓으면 한 줄 */
    .secretary-find{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
    .secretary-find .inp{flex:1 1 100%;height:48px}
    .secretary-find .nav{flex:1 1 100%;display:flex;gap:8px;align-items:center;min-width:0}
    .secretary-find .nav .cnt{flex:1;min-width:0}
    @media (max-width:767px){.secretary-find .nav .cnt{font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),22px)}}
    @media (min-width:768px){.secretary-find .inp{flex:1 1 200px;height:40px}.secretary-find .nav{flex:0 0 auto}}
    .secretary-ask{display:flex;flex-direction:column;gap:8px;margin-top:8px;border:0;border-radius:var(--r-in);padding:12px 12px 12px 16px;background:var(--surface2);min-width:0;box-shadow:inset 4px 0 0 var(--wait)}
    .secretary-qk{display:flex;flex-direction:column;gap:12px}
    .secretary-kbd{display:inline-flex;align-items:center;height:22px;padding:0 8px;border:0;border-radius:999px;font-size:max(var(--fs-min),12px);font-weight:700;color:var(--muted);background:var(--fill)}
    /* 빠른 비서(⌘K): 위 = 맞는 업무·직원 3줄, 아래 = 비서에게 시키기 (fill-spec §3-1) */
    .secretary-qh{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);font-weight:700;color:var(--muted);margin:0 0 -4px}
    .secretary-hits{border:0;border-radius:var(--r-in);overflow:hidden;min-width:0;background:var(--surface2)}
    .secretary-hits .rows{border-top:0!important}
    .secretary-hits .row{background:var(--surface2)}
    .secretary-tell{display:flex;align-items:center;gap:10px;min-height:56px;padding:8px 12px;border:0;border-radius:var(--r-in);background:var(--fill);color:var(--text);width:100%;font:inherit;text-align:left;min-width:0}
    .secretary-tell .tm{flex:1;min-width:0}
    .secretary-tell .tm b{display:block;font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px)}
    .secretary-tell .tm span{display:block;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--text)}
    .secretary-qdiv{display:flex;align-items:center;gap:8px;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
    .secretary-qdiv::before,.secretary-qdiv::after{content:"";flex:1;height:1px;background:var(--line)}
    @media (max-width:767px){
      .secretary-qh,.secretary-qdiv,.secretary-tell .tm b,.secretary-tell .tm span,.secretary-qk .small,.secretary-queue,.secretary-kbd,.secretary-qk .badge,.dlg .da .small,.secretary-hits .rmeta,.secretary-hits .rt .k{font-size:16px;line-height:24px}
      .secretary-kbd,.secretary-qk .badge{height:auto}
      /* 긴 창 스크롤 단서: 본문 아래에 붙는 흐림 + 글. 끝까지 내리면 사라짐(지원 브라우저) */
      .secretary-cue{position:sticky;bottom:-16px;margin:-16px -16px -16px;padding:28px 16px 8px;background:linear-gradient(to bottom,rgba(255,255,255,0),var(--surface) 45%);text-align:center;font-size:16px;line-height:24px;color:var(--muted);font-weight:600;pointer-events:none;animation:secretary-cue linear both;animation-timeline:scroll(nearest block)}
    }
    @keyframes secretary-cue{0%,92%{opacity:1}100%{opacity:0}}
  </style>`;

  const me = (t, time = '14:20', extra = '') => `<div class="bub me"><div class="who"><span>${time}</span><b>나</b></div><div class="body">${t}</div>${extra}</div>`;
  const sec = (t, time = '14:20', o = {}) => `<div class="bub staff"${o.style ? ` style="${o.style}"` : ''}><div class="who"><span class="secretary-av">${ic('sparkle', 14)}</span><b>비서</b><span>${time}</span></div><div class="body"${o.err ? ' style="background:var(--errbg);border-color:#F5B5AE"' : ''}>${t}</div>${o.after || ''}</div>`;

  // 확인 카드: { state: wait|run|ok|err|old, title, steps:[[상태, 글, 설명]], impact, cmp, foot }
  const STEP_MARK = { ok: '✓', err: '!', run: '▶', skip: '–', '': '' };
  const confirmCard = (c) => {
    const stateBadge = { wait: badge('wait', '⏳ 확인 대기'), run: badge('info', '▶ 실행 중'), ok: badge('ok', '✓ 모두 했어요'), err: badge('err', '! 중간에 멈춤'), old: badge('neutral', '– 오래된 제안') }[c.state];
    return `<article class="secretary-cc ${c.state}" aria-label="확인 카드 ${c.title}">
      <div class="between"><div class="hstack">${stateBadge}<span class="small muted">확인 카드 · ${c.steps.length}단계</span></div><span class="small muted">${c.time || '14:21'}</span></div>
      <h3${c.clamp ? ' class="clamp2"' : ''}>${c.title}</h3>
      ${c.warn ? `<div class="failbox"><b>! ${c.warn}</b></div>` : ''}
      <ol class="secretary-steps">${c.steps.map(([s, t, d], i) => `<li class="${s}"><span class="no">${STEP_MARK[s] || i + 1}</span><div class="sm">${t}${d ? `<span>${d}</span>` : ''}</div></li>`).join('')}</ol>
      ${c.impact ? `<div class="stack" style="gap:6px"><b class="small" style="color:var(--text)">바뀌는 것</b>${R.impact(c.impact)}</div>` : ''}
      ${c.cmp ? `<div class="secretary-cmp"><div><b>지금</b>${c.cmp[0]}</div><div><b>바꿀 내용</b>${c.cmp[1]}</div></div>` : ''}
      ${c.body || ''}
      ${c.foot ? `<div class="secretary-foot">${c.foot}</div>` : ''}
    </article>`;
  };

  const TEAM_STEPS = (s = ['', '', '']) => [
    [s[0], '디자인팀 만들기', '하는 일: 화면 시안과 배너 담당'],
    [s[1], '채컬러를 디자인팀으로 옮기기', '지금 무소속 → 디자인팀 리더'],
    [s[2], '디자인팀에 첫 일 맡기기', '“배너 3종 만들기”를 업무 보드 할 일에 추가']
  ];
  const waitFoot = `<p class="why">10분 안에 승인하지 않으면 다시 확인해요.</p>${btn('반려')}${btn('고치기', 'ghost', { icon: 'edit' })}${btn('승인', 'primary')}`;

  // 오른쪽 카드 모음(처리 대기 / 완료·보관)
  const side = (o = {}) => `<aside class="secretary-side stack"><section class="pane">
      ${R.tabs([['확인 대기', o.waitN ?? 0, !o.doneTab], ['완료·보관', o.doneN ?? 6, !!o.doneTab]])}
      ${o.rows ? R.rows(o.rows) : `<div class="pane-pad small muted">${o.emptyText || '✓ 지금 확인할 카드가 없어요.'}</div>`}
      ${o.more ? `<div class="pane-pad" style="border-top:1px solid var(--line);padding-top:8px;padding-bottom:8px"><button class="more-link">${o.more}</button></div>` : ''}
    </section>
    <div class="card"><div class="lbl-s">비서가 할 수 있는 일</div><ul class="tl"><li>• 사무실 현황·사용법 답하기</li><li>• 팀·직원·매뉴얼 바꾸기 (승인 후 실행)</li><li>• 결재 기다리는 일 모아 보여 주기</li></ul></div></aside>`;

  const chips = (list = ['지금 다들 뭐 해?', '결재 기다리는 거 있어?', '밤사이 뭐 했어?', '직원은 어떻게 뽑아?']) => `<div class="chiprow" aria-label="예시 질문">${list.map((c) => R.chip(c)).join('')}</div>`;
  const conv = (inner, o = {}) => `<section class="pane secretary-pane"><div class="room-scroll"><div class="secretary-conv">${inner}</div></div>
      <div class="room-foot">${o.notice || ''}${o.noChips ? '' : chips(o.chips)}${R.roomInput({ ph: o.ph || '비서에게 묻거나 시켜 보세요', mode: false, disabled: o.disabled })}</div></section>`;
  const phonePending = (n) => `<div class="ph-only collapse"><span class="badge wait">⏳ ${n}</span><div class="cm"><b>확인 기다리는 카드 ${n}건</b><span>누르면 카드 모음이 열려요</span></div>${ic('chev', 16)}</div>`;

  const head = {
    active: 'secretary', title: '비서', sub: '말로 묻고 시켜요 · 바꾸는 일은 확인 카드에서 승인해야 실행돼요 · 예시 자료',
    actions: `<span class="small muted">오늘 비서 AI 사용량 · 적음</span>${btn('대화 찾기', 'secondary', { icon: 'search' })}${btn('대화 지우기', 'ghost', { icon: 'trash' })}`,
    phoneActions: `<button class="iconbtn" aria-label="대화 찾기">${ic('search')}</button><button class="iconbtn" aria-label="대화 지우기">${ic('trash')}</button>`
  };
  const page = (o) => R.shell({ ...head, ...o, body: CSS + o.body });
  // 대화 칸은 대화방 틀(.room): 폰은 제목 막대 아래 화면 전체·입력 줄 맨 아래(대표 12-04)
  const grid = (main, aside) => `<div class="secretary-grid"><div class="stack room secretary-main">${main}</div>${aside}</div>`;

  const statusAnswer = `지금 사무실 상황이에요.<ul class="tl" style="margin-top:6px"><li>▶ 채컬러 · 랜딩 시안 정리 (12분째)</li><li>▶ 백서버 · 서버 로그 정리 (3분째)</li><li>⏳ 표테스트 · 결제 기능에 필요한 도구 설치 승인 기다림</li><li>– 류데이터 · 쉬는 중</li></ul>`;

  // ⌘K 창 밑에 까는 화면(오늘의 업무 요약)
  const todayUnder = () => R.shell({
    active: 'today', title: '오늘의 업무', sub: '12월 3일 목요일 · 예시 자료',
    actions: `${btn('찾기·비서에게 묻기', 'secondary', { icon: 'search' })}<span class="secretary-kbd">⌘K</span>${btn('새 업무', 'primary', { icon: 'plus' })}`,
    body: `${R.sec('처리 대기', 3, '내가 할 일', R.rows([
      { f: 'ryu', t: '고객 안내 메일 발송', k: '다시 시도', b: ['err', '! 실패'], m: '류데이터 · 25분 전 실패' },
      { f: 'pyo', t: '결제 기능에 필요한 도구 설치', k: '허락 요청', b: ['wait', '⏳ 승인 대기'], m: '표테스트 · 1시간 12분 기다림' },
      { f: 'baek', t: '홈페이지 검토', k: '결과 검토', b: ['info', '◎ 검토 대기'], m: '백서버 · 마감 오늘 18:00' }
    ]))}`
  }).replace('<div class="app', '<div aria-hidden="true" class="app'); // 빠른 비서 창(모달) 뒤 화면: 누를 수 없음

  R.page('secretary', {
    empty: () => page({
      body: grid(`<section class="pane secretary-pane"><div class="room-scroll" style="justify-content:center"><div class="empty" style="border:0">
          <span class="secretary-av" style="width:48px;height:48px">${ic('sparkle', 28)}</span>
          <h4>무엇을 도와드릴까요?</h4><p>사용법을 묻거나, 사무실 현황을 물어보거나, “팀 만들고 직원 뽑아 줘”처럼 시켜 보세요. 무언가를 바꾸는 일은 확인 카드로 먼저 보여 드려요.</p>
          <div class="chiprow" style="justify-content:center;margin-top:16px">${['지금 다들 뭐 해?', '결재 기다리는 거 있어?', '밤사이 뭐 했어?', '직원은 어떻게 뽑아?'].map((c) => R.chip(c)).join('')}</div></div>
          </div><div class="room-foot">${R.roomInput({ ph: '비서에게 묻거나 시켜 보세요', mode: false })}</div></section>
          <div class="hint pc-only">어느 화면에서나 <span class="secretary-kbd">⌘K</span>를 누르면 빠른 비서 창이 열려요.</div>`,
        side({ waitN: 0, doneN: 0, emptyText: '아직 확인 카드가 없어요. 비서에게 무언가를 시키면 여기에 모여요.' }))
    }),
    loading: () => page({
      body: grid(`${R.loading('비서 대화를 불러오는 중…')}<section class="pane secretary-pane"><div class="room-scroll" aria-hidden="true"><div class="secretary-conv">
          <div class="hstack"><span class="sk av"></span><span class="sk" style="width:55%;height:44px"></span></div>
          <div class="hstack" style="justify-content:flex-end"><span class="sk" style="width:40%;height:36px"></span></div>
          <div class="hstack"><span class="sk av"></span><span class="sk" style="width:70%;height:88px"></span></div></div>
          </div><div class="room-foot">${R.roomInput({ ph: '대화를 불러오면 보낼 수 있어요', mode: false, disabled: true })}</div></section>`,
        `<aside class="secretary-side stack"><section class="pane">${R.tabs([['확인 대기', '–', true], ['완료·보관', '–']])}${R.skRows(3)}</section></aside>`)
    }),
    // ⌘K = 빠른 비서 하나(fill-spec §3-1, 추천안). 글을 치면 맨 위에 맞는 업무·직원 3줄, 그 아래 '비서에게 시키기'.
    // 페이지 안의 찾기 칸(업무·담당 찾기 등)은 단축키 없이 그대로
    progress: () => `${CSS}${todayUnder()}${R.win({
      title: '빠른 비서',
      desc: '업무·직원을 찾거나, 비서에게 짧게 묻고 시켜요. 바꾸는 일은 확인 카드로 만들어 비서 화면에 모아요.',
      body: `<div class="secretary-qk">
          <div class="inp is-focus" role="combobox" aria-expanded="true" aria-label="찾기·비서에게 묻기">${ic('search', 16)}<span style="flex:1;min-width:0">배너</span><span class="secretary-kbd">⌘K</span></div>
          <div class="secretary-qh" id="secretary-hits-h">맞는 업무·직원 3</div>
          <div class="secretary-hits" role="listbox" aria-labelledby="secretary-hits-h">${R.rows([
            { f: 'chae', t: '<span class="mark">배너</span> 3종 만들기', k: '업무', b: ['info', '▶ 진행 중'], m: `${NAME.chae} · 업무 보드 진행 중 칸` },
            { f: 'chae', t: '<span class="mark">배너</span> 3종 색 확인', k: '업무', b: ['wait', '⏳ 질문'], m: `${NAME.chae} · 답을 기다려요` },
            { f: 'chae', t: NAME.chae, k: '직원', m: `${R.ROLE.chae} · <span class="mark">배너</span> 담당` }
          ])}</div>
          <button class="secretary-tell"><span class="secretary-av" style="width:32px;height:32px">${ic('sparkle', 18)}</span><span class="tm"><b>비서에게 시키기</b><span>“배너”를 비서에게 묻거나 시켜요</span></span><span class="secretary-kbd">Enter</span></button>
          <div class="secretary-qdiv">이번에 연 뒤의 대화</div>
          ${me('지금 다들 뭐 해?', '14:18')}${sec(statusAnswer, '14:18')}
          ${me('채컬러에게 배너 3종 맡겨 줘', '14:20')}
          ${sec('<span class="loading-note">생각하는 중… 확인 카드를 만들고 있어요</span>', '14:20')}
          <div class="secretary-queue"><span class="badge neutral">⏸ 차례 기다림 · 1번째</span><span>“결재 기다리는 거 있어?”</span>${btn('빼기', 'ghost')}</div>
        </div><div class="secretary-cue ph-only" aria-hidden="true">↓ 아래로 더 있어요</div>`,
      left: `<span class="small muted">이번에 연 뒤의 대화만 보여요</span>`,
      actions: `${btn('닫기')}${btn('비서 화면에서 이어 보기', 'primary')}`
    })}`,
    waiting: () => page({
      counts: { inbox: 5 },
      body: grid(`${phonePending(2)}${conv(`
          ${me('디자인팀 만들고 채컬러를 리더로 넣어 줘. 첫 일로 배너 3종도 맡겨 줘.', '14:20')}
          ${sec('세 가지를 차례로 할게요. 아래 카드를 확인하고 승인해 주세요. 승인하기 전에는 아무것도 바뀌지 않아요.', '14:21')}
          ${confirmCard({ state: 'wait', title: '디자인팀 만들고 첫 일 맡기기', steps: TEAM_STEPS(), impact: ['팀 1개 추가', '채컬러 소속 변경', '업무 보드에 할 일 1건', '돈·외부 전송 없음'], cmp: ['채컬러: 무소속', '채컬러: 디자인팀 · ★ 리더'], foot: waitFoot })}
          ${sec(`표테스트의 결재도 기다리고 있어요.<div class="secretary-ask"><div class="hstack">${face('pyo', 20)}<b>결제 기능에 필요한 도구 설치 · 허락 요청</b></div><span class="small muted">사무실 맥북 · 1시간 12분째</span>
            <div class="small" style="color:var(--text)">표테스트가 결제 기능에 필요한 도구를 설치하려고 해요.</div>
            ${R.impact(['폴더에 결제 기능 파일 추가', '설치 파일 받기 약 12MB', '돈·외부 전송 없음'])}
            <div class="hstack">${btn('승인', 'primary')}${btn('반려')}${btn('결재함에서 열어 보기', 'ghost')}</div></div>`, '14:21')}`)}`,
        side({ waitN: 2, doneN: 6, rows: [
          { t: '디자인팀 만들고 첫 일 맡기기', k: '확인 카드', b: ['wait', '⏳ 확인 대기'], m: '3단계 · 10분 안에 승인', sel: true },
          { f: 'pyo', t: '결제 기능에 필요한 도구 설치', k: '허락 요청', b: ['wait', '⏳ 승인 대기'], m: '표테스트 · 1시간 12분째' }
        ] }))
    }),
    done: () => page({
      body: grid(conv(`
          ${me('디자인팀 만들고 채컬러를 리더로 넣어 줘. 첫 일로 배너 3종도 맡겨 줘.', '14:20')}
          ${confirmCard({ state: 'ok', time: '14:23 완료', title: '디자인팀 만들고 첫 일 맡기기', steps: TEAM_STEPS(['ok', 'ok', 'ok']),
            body: `<div class="donebox"><div class="dh">✓ 실행 결과 · 3단계 모두 했어요</div><div class="dd">디자인팀이 생겼고, 채컬러가 리더가 됐어요. 배너 3종은 업무 보드 진행 중 칸에 있어요.</div><div class="dact">${btn('결과 보기', 'primary')}${btn('업무 보드에서 보기')}</div></div>` })}
          ${sec('다 했어요. 채컬러가 배너 3종을 시작했어요. 끝나면 오늘의 업무 처리 대기에 검토로 올라와요.', '14:23')}`, { chips: ['배너 진행 상황 알려 줘', '디자인팀에 한 명 더 넣어 줘'] }),
        side({ waitN: 0, doneN: 7, doneTab: true, rows: [
          { t: '디자인팀 만들고 첫 일 맡기기', k: '확인 카드', b: ['ok', '✓ 모두 했어요'], m: '오늘 14:23', sel: true },
          { f: 'pyo', t: '결제 기능에 필요한 도구 설치', k: '결재', b: ['ok', '✓ 승인함'], m: '오늘 14:22' },
          { t: '매뉴얼 “출시 점검” 다듬기', k: '첨삭', b: ['ok', '✓ 적용함'], m: '어제 17:02' }
        ], more: '완료·보관 모두 보기 7건 ›' })),
      overlay: toast({ title: '확인 카드를 실행했어요', desc: '디자인팀 만들고 첫 일 맡기기 · 3단계 완료', actions: btn('결과 보기', 'ghost') })
    }),
    error: () => page({
      body: grid(`${phonePending(1)}${conv(`
          ${me('개발팀 이름을 플랫폼팀으로 바꾸고, 표테스트를 플랫폼팀으로 옮겨 줘. 옛 대화방도 정리해 줘.', '14:10')}
          ${confirmCard({ state: 'err', time: '14:12', title: '개발팀 정리하기', steps: [['ok', '개발팀 이름을 플랫폼팀으로 바꾸기', '완료 14:12'], ['ok', '표테스트를 플랫폼팀으로 옮기기', '완료 14:12'], ['err', '옛 개발팀 대화방 지우기', '대화방이 다른 PC(집 아이맥)에서 열려 있어 지우지 못했어요'], ['skip', '플랫폼팀 대화방 만들기', '앞 단계가 안 돼서 건너뛰었어요']],
            body: `<div class="failbox"><b>! 2번까지는 됐고 3번에서 멈췄어요</b><div class="small">이미 된 1~2번은 그대로 둬요. 집 아이맥에서 대화방을 닫은 뒤 이어서 하면 3번부터 해요.</div></div>`,
            foot: `${btn('취소')}${btn('3번부터 이어서 하기', 'primary', { icon: 'retry' })}` })}
          ${me('지금 다들 뭐 해?', '14:15')}
          ${sec(`! 답을 받지 못했어요. 인터넷 연결이 잠시 끊겼어요(사무실 맥북). 보낸 질문은 그대로 남아 있어요.<div class="dact">${btn('다시 시도', 'secondary', { icon: 'retry' })}</div>`, '14:15', { err: true })}`,
          { notice: R.banner('wait', '기다리는 질문이 3개라 지금은 못 보내요', '앞 질문의 답을 받은 뒤 보내 주세요. 쓴 글은 그대로 둘게요.') })}`,
        side({ waitN: 1, doneN: 6, rows: [{ t: '개발팀 정리하기', k: '확인 카드', b: ['err', '! 3번에서 멈춤'], m: '2/4단계 완료 · 이어서 하기', sel: true }] })),
      overlay: toast({ kind: 'err', title: '3번 단계에서 멈췄어요', desc: '옛 개발팀 대화방 지우기 · 닫을 때까지 보여요', actions: btn('이어서 하기', 'ghost') })
    }),
    long: () => page({
      body: grid(`${phonePending(1)}${conv(`
          ${me('지난 분기 고객 문의를 정리해서 자주 묻는 질문 답변 초안까지 만들 수 있게 팀을 꾸려 줘. 법무 확인이 필요한 문구는 따로 표시해 주고, 결과는 다음 주 월요일까지 상담 화면에 넣을 수 있게 해 줘.', '14:20')}
          ${sec(`<div class="clamp3">${R.LONG_TEXT} 이 일은 분석·작성·검토 세 갈래로 나눠야 해서 고객경험 태스크포스를 새로 만들고, 류데이터를 리더로, 표테스트를 검토 담당으로 넣는 것을 제안해요.</div><button class="more-link">더 보기 (전체 12줄)</button>`, '14:21')}
          ${confirmCard({ state: 'wait', title: R.LONG_TITLE + '를 위한 고객경험 개선 태스크포스(2027 상반기) 만들기', clamp: true,
            steps: [['', '고객경험 개선 태스크포스(2027 상반기) 프로젝트 만들기', '목표: 2027년 1분기 상담 기록 4,812건을 분류하고 자주 묻는 질문 12개의 답변 초안과 고객 안내 메일 짧은 판을 만든다'], ['', '류데이터를 리더로, 표테스트를 검토 담당으로 넣기', ''], ['', '먼저 읽을 문서 3개 연결', '상담 기록 분류표_2027년1분기_최종_검토본_v3.xlsx 외 2개']],
            impact: ['프로젝트 1개 추가', '직원 2명 소속 추가(기존 팀은 그대로)', '돈·외부 전송 없음'], foot: waitFoot })}`)}`,
        side({ waitN: 1, rows: [{ t: R.LONG_TITLE, k: '확인 카드', b: ['wait', '⏳ 확인 대기'], m: '3단계', sel: true }] }))
    }),
    many: () => page({
      counts: { inbox: 32 },
      body: grid(`${phonePending(14)}<div class="secretary-find"><div class="inp is-focus">${ic('search', 16)}<span>배너</span></div><div class="nav"><span class="cnt small muted">12개 중 3번째</span>${btn('이전', 'ghost')}${btn('다음', 'ghost')}</div></div>
        ${conv(`<div class="secretary-sum">${ic('down', 16)}<span><b style="color:var(--text)">앞 대화 요약</b> · 11월 28일 ~ 12월 2일 · 대화 214개</span><button class="more-link">펼치기</button></div>
          ${me('<span class="mark">배너</span> 진행 상황 알려 줘', '13:50')}
          ${sec(`채컬러가 <span class="mark">배너</span> 3종 중 2종을 끝냈어요. 하나는 색 확인 질문을 기다리고 있어요.`, '13:50')}
          ${me('결재 기다리는 거 있어?', '14:05')}
          ${sec(`승인 대기 9건, 결과 검토 5건이 있어요. 오래된 순으로 3건만 보여 드려요.<ul class="tl" style="margin-top:6px"><li>⏳ 결제 기능에 필요한 도구 설치 · 표테스트 · 1시간 12분</li><li>⏳ 로그 정리 도구 설치 · 백서버 · 1시간 3분</li><li>◎ 홈페이지 검토 · 백서버 · 마감 18:00</li></ul><div class="dact">${btn('결재함에서 모두 보기 14건', 'secondary')}</div>`, '14:05')}`)}`,
        side({ waitN: 14, doneN: 312, rows: [
          { t: '디자인팀 만들고 첫 일 맡기기', k: '확인 카드', b: ['wait', '⏳ 확인 대기'], m: '3단계 · 8분 남음', sel: true },
          { f: 'pyo', t: '결제 기능에 필요한 도구 설치', k: '허락 요청', b: ['wait', '⏳ 승인 대기'], m: '1시간 12분째' },
          { f: 'baek', t: '로그 정리 도구 설치', k: '허락 요청', b: ['wait', '⏳ 승인 대기'], m: '1시간 3분째' },
          { t: '매뉴얼 “출시 점검” 다듬기', k: '첨삭', b: ['wait', '⏳ 확인 대기'], m: '바뀐 곳 6군데' },
          { t: '직원 3명 도구 바꾸기', k: '확인 카드', b: ['neutral', '– 오래된 제안'], m: '다시 확인할까요?' }
        ], more: '확인 대기 모두 보기 14건 ›' }))
    })
  });
})();
