// A · 설정. 분류 5개(일반 / AI·업무 / 사무실 / 연결 / 고급 설정, fill-spec §3-4). 바꾸면 그 줄 옆에 "✓ 저장했어요"를 새로 보여 준다.
// 첫 화면은 화면·AI 계정·휴대폰·비서처럼 처음 쓰는 사람에게 필요한 것만. 자동 승인 같은 '앞으로의 규칙', 아껴 쓰기 모드,
// 여러 PC 연결, 앱 밖에서 일하는 직원은 각 분류 아래 '고급 설정' 접기(그리고 '고급 설정' 분류)로 모은다.
// '앱 정보'(버전·새 버전 확인·처음 안내·피드백·후원)는 따로 분류를 두지 않고 '일반' 안의 카드(B6-①).
// '앱 밖에서 일하는 직원' = 이 PC의 다른 프로그램(창)에서 일하는 AI. 다른 PC 직원은 '여러 PC 연결'로 따로(§3-6).
// 폰: 분류는 가로 칩(.hscroll) + 본문 제목에 분류 이름, 묶음 카드 1칸 / 태블릿: 분류 칩 + 카드 1칸 / PC: 왼쪽 분류 200 + 카드 2칸(넓은 폭을 채움)
(() => {
  const { ic, badge, btn, toast } = R;

  const CSS = `<style>
  .settings-wrap{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;align-items:start}
  .settings-nav{display:none}
  .settings-navph{display:flex}
  @media (min-width:1024px){
    .settings-wrap{grid-template-columns:200px minmax(0,1fr);gap:24px}
    .settings-nav{display:flex;flex-direction:column;gap:4px;background:var(--surface);border:0;border-radius:var(--r-card);padding:8px;position:sticky;top:24px;box-shadow:var(--shadow-card)}
    .settings-navph{display:none}
  }
  .settings-nav button{display:flex;align-items:center;gap:8px;min-height:44px;padding:0 12px;border:0;border-radius:var(--r-in);background:none;font:inherit;font-size:max(var(--fs-min),14px);font-weight:600;color:var(--text);text-align:left}
  .settings-nav button.on{background:var(--fill);color:var(--text);font-weight:700}
  .settings-navph .chips{flex-wrap:nowrap}
  .settings-cath{font-size:18px;line-height:26px;font-weight:700;margin:0}
  .settings-cards{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;align-items:start}
  @media (min-width:1024px){ .settings-cards{grid-template-columns:repeat(auto-fill,minmax(min(100%,380px),1fr))} }
  .settings-full{grid-column:1/-1;min-width:0}
  .settings-card{background:var(--surface);border:0;border-radius:var(--r-card);min-width:0;box-shadow:var(--shadow-card);overflow:hidden}
  .settings-card>h3{font-size:max(var(--fs-min),15px);line-height:max(var(--lh-min),22px);margin:0;padding:16px 16px 4px}
  .settings-card>p{margin:0;padding:0 16px 8px;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
  .settings-row{display:flex;gap:12px;align-items:center;padding:12px 16px;border-top:1px solid var(--line);flex-wrap:wrap;min-width:0}
  .settings-row .lm{flex:1 1 200px;min-width:0}
  .settings-row .lm b{display:block;font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px);font-weight:600}
  .settings-row .lm span{display:block;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
  .settings-row .ctl{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}
  .settings-row.changed{background:#F3FBF5;box-shadow:inset 3px 0 0 var(--ok)}
  .settings-row.failed{background:#FFF5F4;box-shadow:inset 3px 0 0 var(--err)}
  .settings-row .note{flex:1 0 100%;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);font-weight:600}
  .settings-row .note.ok{color:var(--ok)}
  .settings-row .note.err{color:var(--err)}
  .settings-row .note .btn{margin-top:4px}
  .settings-row.foot{gap:8px}
  .settings-sw{display:inline-flex;align-items:center;gap:8px;min-height:40px;font-size:max(var(--fs-min),13px);font-weight:600;color:var(--muted)}
  .settings-sw i{width:44px;height:24px;border-radius:12px;background:#C5CEDC;position:relative;flex:none}
  .settings-sw i::after{content:"";position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.2)}
  .settings-sw.on{color:var(--press)}
  .settings-sw.on i{background:var(--primary)}
  .settings-sw.on i::after{left:23px}
  .settings-sw.off-dis i{background:var(--surface2)}
  .settings-swrow{cursor:pointer}
  .settings-swrow:focus-visible{outline:2px solid var(--focus);outline-offset:-2px}
  .settings-seg{display:inline-flex;border:0;border-radius:999px;flex-wrap:wrap;background:var(--fill);padding:3px}
  .settings-seg span{min-height:38px;padding:0 12px;display:flex;align-items:center;font-size:max(var(--fs-min),13px);font-weight:600;background:none;border:0;border-radius:999px}
  .settings-seg span.on{background:var(--surface);color:var(--text);font-weight:600;box-shadow:0 3px 8px rgba(0,0,0,.12),0 0 0 .5px rgba(0,0,0,.04)}
  .settings-sel{display:inline-flex;align-items:center;gap:8px;min-height:40px;padding:0 10px 0 12px;border:1px solid var(--input);border-radius:var(--r-in);font-size:max(var(--fs-min),13px);font-weight:600;background:var(--surface)}
  .settings-dis{opacity:.55}
  .settings-red{color:var(--err)!important}
  /* 특별 테마 카드: 이름·색 견본·쓰기(색만으로 고르지 않게 이름을 함께) */
  .settings-themes{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,140px),1fr));gap:8px;padding:0 16px 12px}
  .settings-theme{border:0;border-radius:var(--r-in);padding:10px;display:flex;flex-direction:column;gap:8px;min-width:0;background:var(--surface2)}
  .settings-theme.on{background:var(--surface);box-shadow:inset 0 0 0 2px var(--primary)}
  .settings-theme b{font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px)}
  .settings-theme .badge{align-self:flex-start}
  .settings-theme .sw8{height:24px;border-radius:999px;border:1px solid var(--line)}
  /* 화분 개수 슬라이더: 손잡이 누름 칸 40(PC)·48(폰) */
  .settings-range{display:flex;align-items:center;gap:12px;width:260px;max-width:100%}
  .settings-range .tr{position:relative;flex:1;height:40px;min-width:0;display:block}
  .settings-range .rail{position:absolute;left:0;right:0;top:50%;height:6px;margin-top:-3px;border-radius:3px;background:var(--surface2)}
  .settings-range .rail i{position:absolute;left:0;top:0;bottom:0;border-radius:3px;background:var(--primary)}
  .settings-range .th{position:absolute;top:50%;width:40px;height:40px;margin:-20px 0 0 -20px;display:flex;align-items:center;justify-content:center}
  .settings-range .th::after{content:"";width:20px;height:20px;border-radius:50%;background:#fff;border:2px solid var(--primary);box-shadow:0 1px 3px rgba(0,0,0,.2)}
  .settings-range output{min-width:40px;font-size:max(var(--fs-min),14px);font-weight:700;text-align:right}
  /* AI 종류 고르기: 이름·한 줄 설명·사용량(막대 + 글자) */
  .settings-pick{display:flex;flex-direction:column;gap:8px;padding:0 16px 12px}
  .settings-opt{display:flex;gap:12px;align-items:center;border:0;border-radius:var(--r-in);padding:10px 12px;min-height:48px;flex-wrap:wrap;min-width:0;background:var(--surface2)}
  .settings-opt.on{background:var(--surface);box-shadow:inset 0 0 0 2px var(--primary)}
  .settings-opt .om{flex:1 1 180px;min-width:0}
  .settings-opt .om b{display:block;font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px)}
  .settings-opt .om span{display:block;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
  .settings-opt .use{display:flex;align-items:center;gap:8px;width:150px;max-width:100%;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
  .settings-opt .use .progress{flex:1}
  .settings-memo{font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);color:var(--muted);border:0;border-radius:var(--r-in);padding:10px 12px;background:var(--surface2)}
  .settings-memo b{color:var(--text)}
  .settings-memo ul{margin:4px 0 0;padding-left:18px}
  .settings-steps{margin:0;padding-left:20px;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px)}
  /* 일반(아래쪽): 지금 위치 표시 */
  .settings-where{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);color:var(--muted)}
  .settings-where b{color:var(--text)}
  .settings-row.settings-hl{background:var(--sel);box-shadow:inset 3px 0 0 var(--primary)}
  /* 확인 창 안 목록 */
  .settings-dl{margin:0;padding-left:20px;font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),22px)}
  .settings-dl li+li{margin-top:4px}
  .settings-dlh{font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),22px);font-weight:700;margin:0 0 4px}
  /* 폰: 글자 16px 이상, 누르는 칸 48px (처음 쓰는 사람 기준) */
  @media (max-width:767px){
    .settings-card>h3{font-size:18px;line-height:26px}
    .settings-card>p,.settings-row .lm span,.settings-row .note,.settings-opt .om span,.settings-opt .use,.settings-memo,.settings-steps{font-size:16px;line-height:24px}
    .settings-row .lm b,.settings-theme b,.settings-opt .om b,.settings-range output{font-size:16px;line-height:24px}
    .settings-sw,.settings-sel{min-height:48px;font-size:16px}
    .settings-seg span{min-height:48px;font-size:16px}
    .settings-range .tr{height:48px}
    .settings-range .th{width:48px;height:48px;margin:-24px 0 0 -24px}
    .settings-range .th::after{width:24px;height:24px}
    .settings-wrap .small,.settings-wrap .hint,.settings-wrap .dev,.settings-wrap .badge,.settings-wrap .fchip,.settings-wrap .adv>summary,.settings-wrap .adv .al,.settings-wrap .banner span,.settings-wrap .loading-note{font-size:16px;line-height:24px}
    .settings-wrap .badge,.settings-wrap .adv .al{height:auto;min-height:28px}
    .settings-wrap .more-link{font-size:16px}
    .settings-where,.settings-dl,.settings-dlh{font-size:16px;line-height:24px}
    .settings-wrap .banner{flex-direction:column;align-items:stretch;gap:12px}
    .settings-wrap .banner .ba .btn{flex:1 1 auto}
    /* 긴 분류 스크롤 단서: 아래 메뉴(98px) 바로 위에 붙는 흐림 + 무엇이 더 있는지. 끝까지 내리면 사라짐(지원 브라우저) */
    .settings-cue{position:sticky;bottom:98px;margin:-16px -16px 0;padding:28px 16px 8px;background:linear-gradient(to bottom,rgba(244,246,250,0),var(--page) 45%);text-align:center;font-size:16px;line-height:24px;color:var(--muted);font-weight:600;pointer-events:none;animation:settings-cue linear both;animation-timeline:scroll(nearest block)}
  }
  @keyframes settings-cue{0%,92%{opacity:1}100%{opacity:0}}
  </style>`;

  const CATS = [['general', '일반', 'gear'], ['ai', 'AI·업무', 'sparkle'], ['office', '사무실', 'office'], ['link', '연결', 'link'], ['adv', '고급 설정', 'lock']];
  const catName = (k) => (CATS.find(([c]) => c === k) || [])[1];
  const nav = (on) => `<nav class="settings-nav" aria-label="설정 분류">${CATS.map(([k, l, i]) => `<button class="${k === on ? 'on' : ''}">${ic(i, 18)}${l}</button>`).join('')}</nav>`;
  const navPh = (on) => `<div class="settings-navph hscroll"><div class="chips">${CATS.map(([k, l]) => R.chip(l, k === on)).join('')}</div></div>`;

  const sw = (on, o = {}) => `<span class="settings-sw${on ? ' on' : ''}${o.dis ? ' off-dis' : ''}" role="switch" aria-checked="${on}"><i></i>${on ? '켜짐' : '꺼짐'}</span>`;
  // 분절 고르기: 붙은 한 덩어리(.seg) · 칸마다 role=radio
  const seg = (opts, on) => `<span class="settings-seg seg" role="radiogroup">${opts.map((x) => `<span class="${x === on ? 'on' : ''}" role="radio" aria-checked="${x === on}">${x === on ? '● ' : ''}${x}</span>`).join('')}</span>`;
  const sel = (v) => `<span class="settings-sel">${v}${ic('down', 16)}</span>`;
  const redBtn = (t) => btn(t, 'ghost').replace('class="btn ghost"', 'class="btn ghost settings-red"');
  // o: { changed:'14:20', failed:'이유'(저장 실패), err:'문구 전체'(그 밖의 실패), errAct, dis }
  // 조작이 스위치 하나뿐이면 줄 전체가 스위치(이름·설명까지 눌러도 켜고 끔). 다른 버튼과 같이 있으면 스위치만 따로 이름을 단다
  const SW_ONLY = /^<span class="settings-sw[^"]*" role="switch" aria-checked="(true|false)">(?:(?!<span).)*<\/span>$/;
  const row = (label, desc, ctl, o = {}) => {
    const m = ctl.match(SW_ONLY);
    const swAttr = m ? ` settings-swrow" role="switch" tabindex="0" aria-checked="${m[1]}" aria-label="${label}` : '';
    if (m) ctl = ctl.replace(' role="switch" aria-checked="' + m[1] + '"', ' aria-hidden="true"');
    else ctl = ctl.replace(/role="switch" aria-checked="(true|false)">/g, `role="switch" aria-checked="$1" aria-label="${label}">`);
    return rowHtml(label, desc, ctl, o, swAttr);
  };
  const rowHtml = (label, desc, ctl, o, swAttr) => `<div class="settings-row${o.changed ? ' changed' : ''}${o.failed || o.err ? ' failed' : ''}${o.dis ? ' settings-dis' : ''}${swAttr}">
      <div class="lm"><b>${label}</b>${desc ? `<span>${desc}</span>` : ''}</div><div class="ctl">${ctl}</div>
      ${o.changed ? `<div class="note ok" role="status">✓ 저장했어요 · ${o.changed}</div>` : ''}
      ${o.failed ? `<div class="note err" role="alert">! 저장하지 못했어요 · ${o.failed}</div>` : ''}
      ${o.err ? `<div class="note err" role="alert">! ${o.err}${o.errAct ? `<div class="hstack">${o.errAct}</div>` : ''}</div>` : ''}</div>`;
  const foot = (inner) => `<div class="settings-row foot">${inner}</div>`;
  const card = (title, desc, rows) => `<section class="settings-card"><h3>${title}</h3>${desc ? `<p>${desc}</p>` : ''}${rows}</section>`;
  const full = (inner) => `<div class="settings-full">${inner}</div>`;
  // 시안 메모(실제 화면에는 없음): 다른 상태 문구·확인 창 문구를 같은 칸에 적어 둔다
  const memo = (title, items) => full(`<div class="settings-memo"><b>시안 메모 · ${title}</b><ul>${items.map((t) => `<li>${t}</li>`).join('')}</ul></div>`);
  // 고급 설정 접기: 카드 격자 아래 전체 폭. open=true면 펼친 채로(오류가 그 안에 있을 때·보여 줄 때)
  const advBox = (cards, note, open) => {
    const h = R.adv(`<div class="settings-cards">${cards}</div>`, note, '고급 설정');
    return full(open ? h.replace('<details class="adv">', '<details class="adv" open>') : h);
  };

  const head = (state) => ({
    active: 'settings', title: '설정', sub: '바꾸면 바로 저장돼요 · 예시 자료',
    actions: state === 'done' ? `<span class="saved">✓ 모든 변경 저장됨 · 14:20</span>`
      : state === 'error' ? `<span class="saved fail">! 집 PC에 못 보낸 설정 1건</span>`
      : state === 'loading' ? `<span class="saved busy">불러오는 중…</span>`
      : `<span class="saved">✓ 모든 변경 저장됨 · 14:20</span>`
  });
  const page = (state, cat, cards, o = {}) => R.shell({
    ...head(state), ...o,
    body: `${CSS}<div class="settings-wrap">${nav(cat)}<div class="stack">${navPh(cat)}<h2 class="settings-cath">${catName(cat)}</h2>${o.top || ''}<div class="settings-cards">${cards}</div>${o.cue ? `<div class="settings-cue ph-only" aria-hidden="true">↓ 아래로 더 있어요 · ${o.cue}</div>` : ''}</div></div>`
  });

  const skCard = (n) => `<section class="settings-card" aria-hidden="true"><div style="padding:16px 16px 8px"><span class="sk t"></span></div>${Array.from({ length: n }, () => `<div class="settings-row"><div class="lm" style="display:flex;flex-direction:column;gap:8px"><span class="sk l"></span><span class="sk s"></span></div><span class="sk" style="width:88px;height:32px"></span></div>`).join('')}</section>`;

  // AI·업무 › 고급 설정의 기존 카드(자동 승인·아껴 쓰기·빠른 대화). done 칸과 cat-ai 칸이 같이 쓴다
  const autoCards = (justChanged) => `
          ${card('자리 비울 때 자동 승인', '앞으로의 규칙이에요. 결재 한 건을 이번에만 승인하는 것과 달라요.', `
            ${row('자동 승인', '근무시간 밖에는 안전한 일(파일 읽기·검색)만 대신 승인해요. 설치·돈·외부 보내기는 늘 물어봐요.', sw(true), justChanged ? { changed: '14:20 · 방금 켰어요' } : {})}
            ${row('근무시간', '이 시간 밖에서만 자동 승인해요', `${sel('09:00')}<span class="muted">~</span>${sel('18:00')}`)}
            ${row('자동 승인 규칙', '누가·어떤 일: 모든 직원의 파일 읽기·검색 · 언제까지: 끌 때까지', btn('규칙 보기 3개', 'ghost'))}`)}
          ${card('AI 사용량', '', `${row('아껴 쓰기 모드', '쉬운 일은 값싼 AI로 처리해요', sw(false))}`)}
          ${card('빠른 대화', '', `${row('파일 고칠 때', '빠른 대화 직원이 파일을 고치기 전에', seg(['매번 묻기', '자동 승인'], '매번 묻기'))}`)}`;

  // 특별 테마 카드 3개(이름·색 견본·쓰기). 색 견본은 지금 앱 uiTheme.ts 값
  const THEMES = [['레트로', 'linear-gradient(90deg,#8F80E6,#E8C79A)', '도트 글꼴·각진 버튼', true], ['크리스마스', 'linear-gradient(90deg,#B81D35,#F6EBD3,#1C5636)', '겨울 장식·빨강과 초록'], ['오로라', 'linear-gradient(90deg,#7C6CFF,#14B8A6)', '보라에서 청록으로']];
  const themeCards = `<div class="settings-themes">${THEMES.map(([n, bg, d, on]) => `<div class="settings-theme${on ? ' on' : ''}"><b>${n}</b><span class="sw8" style="background:${bg}" aria-hidden="true"></span><span class="small muted">${d}</span>${on ? badge('ok', '✓ 쓰는 중') : btn('쓰기')}</div>`).join('')}</div>`;

  // 직원 기본 AI 종류: 쉬운 설명 먼저, 실제 모델 이름은 '자세히' 안
  const AI_KINDS = [['기본 (추천)', '대부분의 일', '보통', 50, true], ['빠른 AI', '짧은 일, 사용량 적음', '적음', 20], ['깊게 생각하는 AI', '어려운 일, 사용량 많음', '많음', 90]];
  const aiKinds = `<div class="settings-pick" role="radiogroup" aria-label="직원 기본 AI 종류">${AI_KINDS.map(([n, d, u, p, on]) => `<div class="settings-opt${on ? ' on' : ''}" role="radio" aria-checked="${!!on}"><div class="om"><b>${on ? '● ' : ''}${n}</b><span>${d}</span></div><div class="use"><div class="progress" aria-hidden="true"><i style="width:${p}%"></i></div><span>사용량 ${u}</span></div></div>`).join('')}
      ${R.more('<div class="small muted">기본 = Claude Sonnet · 빠른 AI = Claude Haiku · 깊게 생각하는 AI = Claude Opus (GPT·Gemini 직원은 각 서비스의 같은 등급)</div>')}</div>`;

  // 화분 개수 슬라이더(0~10)
  const range = (v) => `<span class="settings-range"><span class="tr" role="slider" tabindex="0" aria-label="화분 개수" aria-valuemin="0" aria-valuemax="10" aria-valuenow="${v}" aria-valuetext="${v}개"><span class="rail"><i style="width:${v * 10}%"></i></span><span class="th" style="left:${v * 10}%"></span></span><output>${v}개</output></span>`;

  // 일반의 아래쪽 카드(컴퓨터에서 · 앱 정보). hl=true면 '컴퓨터를 켜면 켜기' 줄을 표시
  const generalLower = (hl) => `
        ${card('컴퓨터에서', '앱 창을 닫거나 컴퓨터를 다시 켰을 때 어떻게 할지 정해요', `
          ${row('컴퓨터를 켜면 AI Office도 켜기', '컴퓨터를 켜거나 다시 시작하면 AI Office가 저절로 열려요. 직원이 밤사이 끝낸 일과 결재를 바로 볼 수 있어요. 끄면 직접 열 때까지 직원도 쉬어요.', sw(true)).replace('class="settings-row', hl ? 'class="settings-row settings-hl' : 'class="settings-row')}
          ${row('메뉴바에 아이콘 두기', '앱 창을 닫아도 메뉴바에서 결재를 볼 수 있어요 · 윈도우에서는 ‘알림 영역에 아이콘 두기’', sw(true))}
          ${row('바탕화면 비서', '앱 창을 닫아도 바탕화면에 비서가 떠 있어요', `${sw(false)}${btn('미리 보기', 'ghost', { icon: 'eye' })}`)}`)}
        ${card('앱 정보', '', `
          ${row('버전', '1.10.1', btn('새 버전 확인', 'secondary', { icon: 'retry' }), { err: '새 버전을 확인하지 못했어요. 인터넷 연결을 확인해 주세요.' })}
          ${foot(`${btn('처음 안내 다시 보기')}${btn('피드백 보내기')}`)}
          ${foot(btn('후원하기', 'ghost'))}`)}`;

  // 사무실 분류 카드(cat-office · layout-reset 뒤 화면)
  const officeCards = (withMemo) => `
        ${card('사무실 모습', '', `
          ${row('사무실 색', '', seg(['기본', '민트', '파스텔', '야근'], '기본'))}
          ${row('낮과 밤', '', sel('시간 따라 바뀜'))}
          ${row('화분 개수', '', range(4))}
          ${row('직원 수다', '쉬는 직원끼리 말풍선으로 이야기해요', sw(true))}`)}
        ${card('배치', '', `
          ${row('배치 처음으로', '가구·소품을 모두 처음 자리로 돌려요. 산 물건은 서랍에 들어가요.', redBtn('배치 처음으로…'))}`)}
        ${card('데모데이', '직원들이 끝낸 결과물을 발표하는 행사예요', `
          ${row('매주 열기', '', sw(true))}
          ${row('요일·시각', '', `${sel('금요일')}${sel('17:00')}`)}
          ${row('AI가 발표 글 쓰기', '끄면 결과물 제목만 보여요', sw(true))}`)}
        ${withMemo ? memo('확인 창·선택지', ['‘배치 처음으로…’ 확인 창은 settings · layout-reset', '낮과 밤 선택지 5개는 지금 앱 그대로']) : ''}`;

  // 연결 분류의 휴대폰 카드(cat-link · link-off 뒤 화면)
  const phoneCard = () => card('휴대폰', '밖에서도 결재·보고를 볼 수 있어요', `
          ${row('휴대폰 연결', '켜짐 · 같은 와이파이에서 들어올 수 있어요', sw(true))}
          ${row('갤럭시 폴드', '마지막 연결 14:02', `<span class="dev off">들어오지 못함</span>${btn('끊기', 'ghost')}`)}
          ${foot(btn('＋ 휴대폰 연결'))}
          ${foot(redBtn('휴대폰 모두 끊기…'))}`);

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
        ${advBox(autoCards(true), '방금 바꿈: 자리 비울 때 자동 승인 켬 · 아껴 쓰기 모드 · 빠른 대화 파일 허락')}`, {
      overlay: toast({ title: '저장했어요', desc: '자리 비울 때 자동 승인을 켰어요 · 18:00~09:00', actions: btn('되돌리기', 'ghost') })
    }),

    // §3-6: 실패는 '여러 PC 연결 › 집 PC' 줄에. '앱 밖에서 일하는 직원'은 이 PC의 다른 프로그램 이야기라 실패와 상관없음
    error: () => page('error', 'link', `
        ${card('휴대폰', '밖에서도 결재·보고를 볼 수 있어요', `
          ${row('갤럭시 폴드', 'QR로 연결됨', `<span class="dev">연결됨</span>${btn('끊기', 'ghost')}`)}`)}
        ${advBox(`
          ${card('여러 PC 연결', '이 PC 말고 다른 PC에서도 직원이 일하게 해요', `
            ${row('이 PC (사무실 맥북)', '지금 쓰는 기기', `<span class="dev">연결됨</span>`)}
            ${row('집 PC', '마지막 연결 12월 2일 22:10', `<span class="dev off">! 끊김</span>${btn('다시 연결', 'ghost', { icon: 'retry' })}`, {
              err: '집 PC에 설정을 보내지 못했어요 · 방금 바꾼 ‘보고 말투’가 집 PC에는 아직 그대로예요. 집 PC가 꺼져 있거나 인터넷이 끊겼어요.', // 확인 필요: 어떤 설정이 다른 PC로 가는지
              errAct: btn('다시 보내기', 'secondary', { icon: 'retry' })
            })}
            ${foot(btn('＋ 새 PC 연결'))}`)}
          ${card('앱 밖에서 일하는 직원', '이 PC의 다른 프로그램(창)에서 일하는 AI예요. 다른 PC와는 상관없어요. 다른 PC 직원은 ‘여러 PC 연결’에서 봐요.', `
            ${row('일 끝나면 알림', '다른 프로그램의 AI가 일을 끝내면 알려 줘요', sw(true))}
            ${row('질문을 사무실에서 받기', '다른 프로그램의 AI가 묻는 것을 결재함으로 모아요', sw(true))}
            ${foot(R.more('<div class="small muted">연결 기록 파일: ~/.ai-office/outside-staff.json · 마지막 받은 알림 12월 2일 22:08</div>', '자세히 (파일 이름 등)'))}`)}`,
          '여러 PC 연결 · 앱 밖에서 일하는 직원 · 집 PC에 못 보낸 설정 1개', true)}`, {
      top: R.banner('err', '! 집 PC에 설정을 보내지 못했어요', '이 PC에는 저장됐어요. 집 PC가 꺼져 있거나 인터넷이 끊겼어요. 집 PC를 다시 연결한 뒤 ‘다시 보내기’를 눌러 주세요.', btn('다시 보내기', 'secondary', { icon: 'retry' }))
    }),

    // B6-① 일반: 화면 → 일하는 화면 → 컴퓨터에서 → 앱 정보
    'cat-general': () => page('cat', 'general', `
        ${card('화면', '', `
          ${row('언어', '', sel('한국어'))}
          ${row('화면 모드', '', seg(['기기 설정 따르기', '라이트', '다크'], '기기 설정 따르기'))}
          ${row('색 테마', '특별 테마를 고르면 앱 색이 바뀌어요', sel('레트로 (특별 테마)'))}
          ${themeCards}
          ${foot(btn('기본 테마로 돌아가기'))}`)}
        ${card('일하는 화면', '', `
          ${row('업무 모드', '사무실 그림·상점·레벨 같은 꾸밈을 숨기고 일 목록만 보여 줘요', sw(false))}
          ${foot('<span class="small muted">PC에서는 왼쪽 메뉴 맨 아래에서도 켜고 끌 수 있어요</span>')}`)}
        ${generalLower()}`, { cue: '자동 실행·앱 정보' }),

    // 일반을 아래로 내린 모습: '컴퓨터를 켜면 AI Office도 켜기'와 설명이 화면 안에 보이게. 위쪽(화면·일하는 화면)은 접힌 줄로 위치만 알림
    'cat-general-bottom': () => page('cat', 'general', `
        ${full(`<div class="settings-where" role="note">${ic('gear', 16)}<span>설정 › <b>일반</b> › 아래쪽</span><span>(위로 올리면 화면·일하는 화면 설정이 있어요)</span></div>`)}
        ${generalLower(true)}`),

    // B6-② AI·업무: AI 계정(상태 여러 개) → 보고와 비서 → 연결한 서비스 → 고급(펼침)
    // 나머지 AI 계정 상태 문구(시안 메모): "! 프로그램이 설치되지 않았어요 · [설치 방법 보기]",
    //   "! 프로그램을 열지 못했어요 · [다시 확인]", "? 상태를 확인하지 못했어요 · [다시 확인]"
    'cat-ai': () => page('cat', 'ai', `
        ${card('AI 계정', '직원이 쓰는 AI 서비스예요', `
          ${row('Claude', '직원 3명이 사용 중', `${badge('ok', '✓ 연결됨')}${btn('바꾸기', 'ghost')}`)}
          ${row('GPT', '연결 상태를 보고 있어요', `${badge('info', '◎ 확인 중…')}${btn('다시 확인', 'ghost', { disabled: true })}`)}
          ${row('Gemini', '로그인하면 Gemini 직원을 쓸 수 있어요', `${badge('err', '! 로그인이 필요해요')}${btn('로그인 방법 보기')}${btn('다시 확인', 'ghost', { icon: 'retry' })}`)}`)}
        ${card('보고와 비서', '', `
          ${row('보고 말투', '', seg(['짧게', '보통', '자세히'], '보통'))}
          ${row('비서 아침 요약', '매일 9시에 오늘 할 일을 알려 줘요', sw(true))}
          ${row('비서가 인터넷에서 찾아보기', '모르는 것을 물으면 비서가 검색해서 답해요', sw(true))}`)}
        ${card('연결한 서비스', '직원이 쓰는 바깥 서비스예요', `
          ${row('노션·슬랙 2개 연결됨', '', btn('관리'))}`)}
        ${advBox(`
          ${card('쓸 AI 고르기', '잘 모르겠으면 추천 그대로 두세요', `
            ${row('비서·요약에 쓸 AI', '', sel('Claude (추천)'))}
            <div class="settings-row" style="border-bottom:0"><div class="lm"><b>직원 기본 AI 종류</b><span>새 직원이 처음 쓰는 AI예요. 직원마다 따로 바꿀 수도 있어요.</span></div></div>
            ${aiKinds}`)}
          ${card('직원 화면 찍기', '', `
            ${row('직원이 앱 화면을 찍어 확인하게 하기', '찍은 사진은 이 PC에만 남아요', sw(false))}`)}
          ${autoCards(false)}`, '쓸 AI 고르기 · 직원 화면 찍기 · 자동 승인 · 아껴 쓰기 · 빠른 대화', true)}
        ${memo('AI 계정의 다른 상태 문구', ['! 프로그램이 설치되지 않았어요 · [설치 방법 보기]', '! 프로그램을 열지 못했어요 · [다시 확인]', '? 상태를 확인하지 못했어요 · [다시 확인]', '자동 승인이 켜져 있으면 위 막대에 “🤖 자동 승인 켜짐 · 18:00까지” 배지(shell · auto-on)'])}`),
    // '직원 화면 찍기'의 실제 뜻·동작은 확인 필요(fill-spec §7-4)

    // B6-③ 사무실: 사무실 모습 → 배치 → 데모데이. 업무 모드에서는 분류 전체를 숨김
    'cat-office': () => page('cat', 'office', officeCards(true), {
      top: `<div class="hint">업무 모드에서는 이 분류가 숨겨져요</div>`
    }),
    // '배치 처음으로'가 산 물건을 어떻게 하는지 확인 필요(fill-spec §7-4). 시안은 '서랍으로 들어가고 없어지지 않음'으로 그림
    'layout-reset': () => page('cat', 'office', officeCards(false), {
      top: `<div class="hint">업무 모드에서는 이 분류가 숨겨져요</div>`,
      overlay: R.win({
        title: '물건을 모두 처음 자리로 돌릴까요?',
        desc: '산 물건은 서랍에 들어가요.',
        body: `<div><p class="settings-dlh">이렇게 바뀌어요</p><ul class="settings-dl">
            <li>처음부터 있던 책상·의자·화분은 처음 자리로 돌아가요.</li>
            <li>상점에서 산 가구·소품은 사무실에서 빠져 서랍에 들어가요. 없어지지 않아서 꾸미기 화면에서 다시 놓을 수 있어요.</li>
            <li>코인·직원 자리·벽지는 그대로예요.</li></ul></div>
          ${R.impact(['지금 배치는 되돌릴 수 없어요', '코인은 돌려받지 않아요'])}`,
        actions: `${btn('취소')}${btn('처음으로 돌리기', 'danger')}`
      })
    }),

    // B7-① 연결: 문제 띠 → 휴대폰 → 밖에서 연결 안내 → 고급(여러 PC·연결 방식)
    'cat-link': () => page('cat', 'link', `
        ${phoneCard()}
        ${full(R.banner('info', '밖에서도 연결하려면 Tailscale을 써 보세요', '집·카페에서도 휴대폰으로 볼 수 있어요', `${btn('그대로 쓰기', 'ghost')}${btn('방법 보기')}<button class="iconbtn" aria-label="안내 닫기">${ic('close')}</button>`))}
        ${advBox(`
          ${card('여러 PC 연결', '이 PC 말고 다른 PC에서도 직원이 일하게 해요', `
            ${row('이 PC (사무실 맥북)', '지금 쓰는 기기', `<span class="dev">연결됨</span>`)}
            ${row('집 PC', '마지막 연결 오늘 09:40', `<span class="dev">연결됨</span>${btn('열기', 'ghost')}`)}
            ${foot(`${btn('＋ 새 PC 연결')}${btn('＋ 목록에 추가', 'ghost')}`)}`)}
          ${card('연결 방식', '', `
            ${row('연결 방식', '', sel('같은 와이파이'))}
            ${row('연결 통로 번호', '잘 모르겠으면 자동으로 두세요', sel('자동'))}
            ${foot(R.more(`<ol class="settings-steps"><li>공유기 관리 화면을 열어요.</li><li>이 PC로 들어오는 통로를 열어요.</li><li>휴대폰으로 QR을 다시 찍어요.</li></ol><div class="hstack">${btn('공유기 설정 시도')}${btn('연결 열기')}${btn('QR 다시 만들기')}</div>`, '공유기 설정 안내'))}`)}`,
          '여러 PC 연결 · 연결 방식', true)}
        ${memo('다른 문제 띠·빈 상태·확인 창', ['“연결을 열지 못했어요” · [다시 시도]', '“보안 잠금이 걸렸어요” · [연결 열쇠 새로 만들기]', '기기 없음은 settings · link-empty', '끊기 확인 창은 settings · link-off. ‘휴대폰 연결’을 끌 때도 같은 모양: “휴대폰 연결을 끌까요? 연결한 휴대폰이 모두 들어오지 못해요.” [취소] [끄기]', '다시 붙으면 알림 “다시 연결됐어요”(shell · done)'])}`, {
      top: R.banner('err', '! 휴대폰이 이 PC에 들어오지 못하고 있어요', '다른 프로그램이 같은 연결 통로를 쓰고 있어요.', `${btn('자동으로 고치기', 'primary')}${btn('자세히')}`)
    }),

    // 연결한 기기 없음: 왜 연결하는지·무엇을 할 수 있는지 + 연결 버튼. 모양은 cat-link를 따름
    'link-empty': () => page('cat', 'link', `
        ${card('휴대폰', '밖에서도 결재·보고를 볼 수 있어요', `
          ${R.empty({ title: '아직 연결된 기기가 없어요', desc: '휴대폰을 연결하면 자리를 비워도 결재를 누르고, 직원 보고를 읽고, 일이 끝나면 알림을 받을 수 있어요. 휴대폰 카메라로 QR을 한 번 찍으면 끝나요(1분쯤).', action: `<div class="hstack" style="justify-content:center;margin-top:16px">${btn('＋ 휴대폰 연결', 'primary')}${btn('＋ 기기 추가')}</div>` })}
          ${foot('<span class="small muted">‘기기 추가’는 휴대폰 말고 태블릿이나 다른 PC를 연결할 때 눌러요</span>')}`)}
        ${advBox(`
          ${card('여러 PC 연결', '이 PC 말고 다른 PC에서도 직원이 일하게 해요', `
            ${row('이 PC (사무실 맥북)', '지금 쓰는 기기 · 다른 PC는 아직 없어요', `<span class="dev">연결됨</span>`)}
            ${foot(btn('＋ 새 PC 연결'))}`)}`,
          '여러 PC 연결 · 연결 방식', false)}`),

    // 기기 끊기 확인 창(지금 앱은 OS 확인창). 끊으면 못 하는 것 · 다시 연결하는 법 · 취소 / 빨강 '끊기'
    'link-off': () => page('cat', 'link', `${phoneCard()}`, {
      overlay: R.win({
        title: '갤럭시 폴드 연결을 끊을까요?',
        desc: '끊어도 이 PC의 직원·일·결재는 그대로예요.',
        body: `<div><p class="settings-dlh">끊으면 이 휴대폰에서는</p><ul class="settings-dl">
            <li>결재를 누르거나 직원 보고를 볼 수 없어요.</li>
            <li>일이 끝났다는 알림이 오지 않아요.</li></ul></div>
          <div><p class="settings-dlh">다시 쓰려면</p><ul class="settings-dl">
            <li>설정 › 연결 › ‘＋ 휴대폰 연결’을 누르고 휴대폰으로 QR을 새로 찍어요(1분쯤).</li></ul></div>`,
        actions: `${btn('취소')}${btn('끊기', 'danger')}`
      })
    })
  });
})();
