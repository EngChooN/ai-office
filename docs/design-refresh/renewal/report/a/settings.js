// A · 설정. 분류 5개(일반 / AI·업무 / 사무실 / 연결 / 고급 설정). 바꾸면 그 줄 옆에 "✓ 저장했어요"를 새로 보여 준다.
// 첫 화면은 화면·AI 계정·휴대폰·비서처럼 처음 쓰는 사람에게 필요한 것만. 자동 승인 같은 '앞으로의 규칙', 아껴 쓰기 모드,
// 여러 PC 연결, 앱 밖에서 일하는 직원은 각 분류 아래 '고급 설정' 접기(그리고 '고급 설정' 분류)로 모은다.
// 폰: 분류는 가로 칩(.hscroll), 묶음 카드 1칸 / 태블릿: 분류 칩 + 카드 1칸 / PC: 왼쪽 분류 200 + 카드 2칸(넓은 폭을 채움)
(() => {
  const { ic, badge, btn, toast } = R;

  const CSS = `<style>
  .settings-wrap{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;align-items:start}
  .settings-nav{display:none}
  .settings-navph{display:flex}
  @media (min-width:1024px){
    .settings-wrap{grid-template-columns:200px minmax(0,1fr);gap:24px}
    .settings-nav{display:flex;flex-direction:column;gap:4px;background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:8px;position:sticky;top:24px}
    .settings-navph{display:none}
  }
  .settings-nav button{display:flex;align-items:center;gap:8px;min-height:44px;padding:0 12px;border:0;border-radius:8px;background:none;font:inherit;font-size:14px;font-weight:600;color:var(--text);text-align:left}
  .settings-nav button.on{background:var(--sel);color:var(--press);box-shadow:inset 3px 0 0 var(--primary)}
  .settings-navph .chips{flex-wrap:nowrap}
  .settings-cards{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;align-items:start}
  @media (min-width:1024px){ .settings-cards{grid-template-columns:repeat(auto-fill,minmax(min(100%,380px),1fr))} }
  .settings-card{background:var(--surface);border:1px solid var(--line);border-radius:12px;min-width:0}
  .settings-card>h3{font-size:15px;line-height:22px;margin:0;padding:16px 16px 4px}
  .settings-card>p{margin:0;padding:0 16px 8px;font-size:12px;line-height:18px;color:var(--muted)}
  .settings-row{display:flex;gap:12px;align-items:center;padding:12px 16px;border-top:1px solid var(--line);flex-wrap:wrap;min-width:0}
  .settings-row .lm{flex:1 1 200px;min-width:0}
  .settings-row .lm b{display:block;font-size:14px;line-height:20px;font-weight:600}
  .settings-row .lm span{display:block;font-size:12px;line-height:18px;color:var(--muted)}
  .settings-row .ctl{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}
  .settings-row.changed{background:#F3FBF5;box-shadow:inset 3px 0 0 var(--ok)}
  .settings-row.failed{background:#FFF5F4;box-shadow:inset 3px 0 0 var(--err)}
  .settings-row .note{flex:1 0 100%;font-size:12px;line-height:18px;font-weight:600}
  .settings-row .note.ok{color:var(--ok)}
  .settings-row .note.err{color:var(--err)}
  .settings-sw{display:inline-flex;align-items:center;gap:8px;min-height:40px;font-size:13px;font-weight:600;color:var(--muted)}
  .settings-sw i{width:44px;height:24px;border-radius:12px;background:#C5CEDC;position:relative;flex:none}
  .settings-sw i::after{content:"";position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.2)}
  .settings-sw.on{color:var(--press)}
  .settings-sw.on i{background:var(--primary)}
  .settings-sw.on i::after{left:23px}
  .settings-sw.off-dis i{background:var(--surface2)}
  .settings-seg{display:inline-flex;border:1px solid var(--input);border-radius:8px;overflow:hidden;flex-wrap:wrap}
  .settings-seg span{min-height:38px;padding:0 12px;display:flex;align-items:center;font-size:13px;font-weight:600;border-left:1px solid var(--line);background:var(--surface)}
  .settings-seg span:first-child{border-left:0}
  .settings-seg span.on{background:var(--sel);color:var(--press)}
  .settings-sel{display:inline-flex;align-items:center;gap:8px;min-height:40px;padding:0 10px 0 12px;border:1px solid var(--input);border-radius:8px;font-size:13px;font-weight:600;background:var(--surface)}
  .settings-dis{opacity:.55}
  /* 폰: 보조 설명 14px 이상, 누르는 칸 48px (처음 쓰는 사람 기준) */
  @media (max-width:767px){
    .settings-card>h3{font-size:17px;line-height:24px}
    .settings-card>p,.settings-row .lm span,.settings-row .note{font-size:14px;line-height:20px}
    .settings-row .lm b{font-size:16px;line-height:24px}
    .settings-sw,.settings-sel{min-height:48px;font-size:15px}
    .settings-seg span{min-height:46px;font-size:15px}
  }
  </style>`;

  const CATS = [['general', '일반', 'gear'], ['ai', 'AI·업무', 'sparkle'], ['office', '사무실', 'office'], ['link', '연결', 'link'], ['adv', '고급 설정', 'lock']];
  const nav = (on) => `<nav class="settings-nav" aria-label="설정 분류">${CATS.map(([k, l, i]) => `<button class="${k === on ? 'on' : ''}">${ic(i, 18)}${l}</button>`).join('')}</nav>`;
  const navPh = (on) => `<div class="settings-navph hscroll"><div class="chips">${CATS.map(([k, l]) => R.chip(l, k === on)).join('')}</div></div>`;

  const sw = (on, o = {}) => `<span class="settings-sw${on ? ' on' : ''}${o.dis ? ' off-dis' : ''}" role="switch" aria-checked="${on}"><i></i>${on ? '켜짐' : '꺼짐'}</span>`;
  const seg = (opts, on) => `<span class="settings-seg" role="radiogroup">${opts.map((x) => `<span class="${x === on ? 'on' : ''}">${x === on ? '● ' : ''}${x}</span>`).join('')}</span>`;
  const sel = (v) => `<span class="settings-sel">${v}${ic('down', 16)}</span>`;
  // o: { changed:'14:20', failed:'이유', dis }
  const row = (label, desc, ctl, o = {}) => `<div class="settings-row${o.changed ? ' changed' : ''}${o.failed ? ' failed' : ''}${o.dis ? ' settings-dis' : ''}">
      <div class="lm"><b>${label}</b>${desc ? `<span>${desc}</span>` : ''}</div><div class="ctl">${ctl}</div>
      ${o.changed ? `<div class="note ok" role="status">✓ 저장했어요 · ${o.changed}</div>` : ''}
      ${o.failed ? `<div class="note err" role="alert">! 저장하지 못했어요 · ${o.failed}</div>` : ''}</div>`;
  const card = (title, desc, rows) => `<section class="settings-card"><h3>${title}</h3>${desc ? `<p>${desc}</p>` : ''}${rows}</section>`;
  // 고급 설정 접기: 카드 격자 아래 전체 폭. open=true면 펼친 채로(오류가 그 안에 있을 때)
  const advBox = (cards, note, open) => {
    const h = R.adv(`<div class="settings-cards">${cards}</div>`, note, '고급 설정');
    return `<div style="grid-column:1/-1">${open ? h.replace('<details class="adv">', '<details class="adv" open>') : h}</div>`;
  };

  const head = (state) => ({
    active: 'settings', title: '설정', sub: '바꾸면 바로 저장돼요 · 예시 자료',
    actions: state === 'done' ? `<span class="saved">✓ 모든 변경 저장됨 · 14:20</span>${btn('처음 안내 다시 보기', 'ghost')}`
      : state === 'error' ? `<span class="saved fail">! 저장 안 된 변경 1건</span>`
      : `<span class="saved busy">불러오는 중…</span>`
  });
  const page = (state, cat, cards, o = {}) => R.shell({
    ...head(state), ...o,
    body: `${CSS}<div class="settings-wrap">${nav(cat)}<div class="stack">${navPh(cat)}${o.top || ''}<div class="settings-cards">${cards}</div></div></div>`
  });

  const skCard = (n) => `<section class="settings-card" aria-hidden="true"><div style="padding:16px 16px 8px"><span class="sk t"></span></div>${Array.from({ length: n }, () => `<div class="settings-row"><div class="lm" style="display:flex;flex-direction:column;gap:8px"><span class="sk l"></span><span class="sk s"></span></div><span class="sk" style="width:88px;height:32px"></span></div>`).join('')}</section>`;

  R.page('settings', {
    loading: () => page('loading', 'general', `
        ${card('화면', '불러온 뒤에 바꿀 수 있어요', `${row('언어', '', sel('한국어'), { dis: true })}${row('화면 모드', '', seg(['기기 설정 따르기', '라이트', '다크'], '기기 설정 따르기'), { dis: true })}`)}
        ${skCard(3)}${skCard(2)}`, {
      top: `${R.loading('설정을 불러오는 중… 잠깐이면 돼요')}<div class="hint">불러오는 동안은 바꿀 수 없어요. 회색으로 보이는 칸은 다 불러오면 바로 쓸 수 있어요.</div>`
    }),

    done: () => page('done', 'ai', `
        ${card('AI 계정', '직원이 쓰는 AI 서비스예요', `
          ${row('Claude', '로그인됨 · 직원 3명이 사용 중', `${badge('ok', '✓ 연결됨')}${btn('바꾸기', 'ghost')}`)}
          ${row('GPT', '로그인하면 GPT 직원을 쓸 수 있어요', `${badge('neutral', '○ 연결 안 됨')}${btn('연결하기')}`)}`)}
        ${card('보고와 비서', '', `
          ${row('보고 말투', '', seg(['짧게', '보통', '자세히'], '보통'))}
          ${row('비서 아침 요약', '매일 9시에 오늘 할 일을 알려 줘요', sw(true))}`)}
        ${advBox(`
          ${card('자리 비울 때 자동 승인', '앞으로의 규칙이에요. 결재 한 건을 이번에만 승인하는 것과 달라요.', `
            ${row('자동 승인', '근무시간 밖에는 안전한 일(파일 읽기·검색)만 대신 승인해요. 설치·돈·외부 보내기는 늘 물어봐요.', sw(true), { changed: '14:20 · 방금 켰어요' })}
            ${row('근무시간', '이 시간 밖에서만 자동 승인해요', `${sel('09:00')}<span class="muted">~</span>${sel('18:00')}`)}
            ${row('자동 승인 규칙', '누가·어떤 일: 모든 직원의 파일 읽기·검색 · 언제까지: 끌 때까지', btn('규칙 보기 3개', 'ghost'))}`)}
          ${card('AI 사용량', '', `${row('아껴 쓰기 모드', '쉬운 일은 값싼 AI로 처리해요', sw(false))}`)}
          ${card('빠른 대화', '', `${row('파일 고칠 때', '빠른 대화 직원이 파일을 고치기 전에', seg(['매번 묻기', '자동 승인'], '매번 묻기'))}`)}`,
          '방금 바꿈: 자리 비울 때 자동 승인 켬 · 아껴 쓰기 모드 · 빠른 대화 파일 허락')}`, {
      overlay: toast({ title: '저장했어요', desc: '자리 비울 때 자동 승인을 켰어요 · 18:00~09:00', actions: btn('되돌리기', 'ghost') })
    }),

    error: () => page('error', 'link', `
        ${card('휴대폰', '밖에서도 결재·보고를 볼 수 있어요', `
          ${row('갤럭시 폴드', 'QR로 연결됨', `<span class="dev">연결됨</span>${btn('끊기', 'ghost')}`)}`)}
        ${card('AI 계정', '직원이 쓰는 AI 서비스예요', `
          ${row('Claude', '로그인됨', badge('ok', '✓ 연결됨'))}
          ${row('GPT', '연결 안 됨', btn('연결하기'))}`)}
        ${advBox(`
          ${card('여러 PC 연결', '이 PC 말고 다른 PC에서도 직원이 일하게 해요', `
            ${row('이 PC (사무실 맥북)', '지금 쓰는 기기', `<span class="dev">연결됨</span>`)}
            ${row('집 PC', '마지막 연결 12월 2일 22:10', `<span class="dev off">! 끊김</span>${btn('다시 연결', 'ghost', { icon: 'retry' })}`)}
            <div class="settings-row">${btn('＋ 새 PC 연결')}</div>`)}
          ${card('앱 밖에서 일하는 직원', '이 앱이 아닌 다른 프로그램에서 일하는 AI 직원이에요', `
            ${row('일 끝나면 알림', '앱 밖에서 일하는 직원이 일을 끝내면 알려 줘요', `${sw(true)}${btn('다시 시도', 'secondary', { icon: 'retry' })}`, { failed: '집 PC와 연결이 끊겨서 바꾸지 못했어요. 켜짐으로 남겨 두었어요.' })}
            ${row('질문을 사무실에서 받기', '앱 밖에서 일하는 직원의 질문을 결재함으로 모아요', sw(true))}
            <div class="settings-row">${R.more('<div class="small muted">연결 기록 파일: ~/.ai-office/outside-staff.json · 마지막 받은 알림 12월 2일 22:08</div>', '자세히 (파일 이름 등)')}</div>`)}`,
          '여러 PC 연결 · 앱 밖에서 일하는 직원 · 저장 못 한 설정 1개', true)}`, {
      top: R.banner('err', '! 설정 1개를 저장하지 못했어요', '고급 설정의 ‘일 끝나면 알림 끄기’를 집 PC에 보내지 못했어요. 집 PC가 꺼져 있거나 인터넷이 끊겼어요. 다시 연결한 뒤 다시 시도해 주세요.', btn('다시 시도', 'secondary', { icon: 'retry' }))
    })
  });
})();
