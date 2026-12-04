// A · 창: 직원 추가(3단계)·연결 확인·직원 마켓·직원 내보내기. 뒤에는 여는 화면(직원·조직)을 간단히 깐다.
// 창 폭: 기본 560(직원 추가·마켓·내보내기). 폰은 아래 시트. 실패는 OS 경고창 대신 창 안 상자 + 알림.
// 처음 쓰는 사람 기준(directions §0): 폴더·결재 방식은 기본값 + '자세히', 파일 가져오기·내보내기(.json)는 '고급'.
// 폰 아래 줄(D17): 주 행동과 이전·취소를 한 줄에, 닫기는 제목 옆 ×.
(() => {
  const { ic, face, badge, btn, toast, NAME, ROLE } = R;
  // 창이 열리면 뒤 화면은 누를 수 없음(inert) — 폰 검사에서 뒤 화면 줄과 창 버튼을 같은 흐름으로 세지 않게
  const modal = (h) => h.replace('<div class="app', '<div inert aria-hidden="true" class="app');

  const CSS = `<style>
  .dlg-hire-win .da>.actbar{display:contents}
  .dlg-hire-win details:not([open])>.adv-b{display:none}
  .dlg-hire-win .db>*{flex-shrink:0}
  .dlg-hire-th{display:flex;align-items:flex-start;gap:4px}
  .dlg-hire-th h2{flex:1;min-width:0}
  .dlg-hire-th .iconbtn{margin:-10px -12px 0 0}
  @media (max-width:767px){ .dlg-hire-win .da .sp{display:none} .dlg-hire-win .da{padding-top:8px} }
  .dlg-hire-jobs{display:grid;grid-template-columns:minmax(0,1fr);gap:8px}
  @media (min-width:768px){ .dlg-hire-jobs{grid-template-columns:repeat(2,minmax(0,1fr))} }
  .dlg-hire-opt{display:flex;gap:10px;align-items:flex-start;padding:12px;border:0;border-radius:var(--r-in);background:var(--fill);min-width:0;flex-wrap:wrap}
  .dlg-hire-opt.on{box-shadow:inset 0 0 0 2px var(--primary);background:var(--surface)}
  .dlg-hire-opt .mk{flex:none;width:20px;height:20px;border-radius:50%;border:2px solid var(--input);display:flex;align-items:center;justify-content:center;font-size:max(var(--fs-min),12px);font-weight:800;margin-top:1px}
  .dlg-hire-opt.on .mk{border-color:var(--primary);background:var(--primary);color:#fff}
  .dlg-hire-opt .om{flex:1 1 160px;min-width:0}
  .dlg-hire-opt .om b{display:block;font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px);overflow-wrap:anywhere}
  .dlg-hire-opt .om span{display:block;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
  .dlg-hire-opt.err{box-shadow:inset 0 0 0 2px var(--err);background:#FFF5F4}
  .dlg-hire-fix{border-left:3px solid var(--err);background:var(--errbg);border-radius:0 var(--r-in) var(--r-in) 0;padding:10px 12px;margin:-2px 0 0 12px;display:flex;flex-direction:column;gap:8px;min-width:0}
  .dlg-hire-fix b{color:var(--err);font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px)}
  .dlg-hire-other{display:flex;gap:8px;flex-wrap:wrap}
  .dlg-hire-faces{display:flex;gap:8px;flex-wrap:wrap}
  .dlg-hire-faces .fc{padding:4px;border:2px solid transparent;border-radius:var(--r-in);display:flex;flex-direction:column;align-items:center;gap:2px;font-size:max(var(--fs-min),11px);line-height:max(var(--lh-min),16px);color:var(--muted)}
  .dlg-hire-faces .fc.on{border-color:var(--primary);color:var(--press);font-weight:700}
  .dlg-hire-picked{display:flex;align-items:center;gap:10px;padding:8px 12px;border:0;border-radius:var(--r-in);min-width:0;flex-wrap:wrap;background:var(--surface2)}
  .dlg-hire-picked .mm{flex:1 1 140px;min-width:0}
  .dlg-hire-picked .mm b{display:block;font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px)}
  .dlg-hire-picked .mm span{display:block;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
  .dlg-hire-kvlink{padding:0;min-height:0}
  .dlg-hire-check{cursor:pointer;display:flex;gap:10px;align-items:center;min-height:56px;padding:8px 12px;border-top:1px solid var(--line);min-width:0}
  .dlg-hire-check:first-child{border-top:0}
  .dlg-hire-check .cb{flex:none;width:22px;height:22px;border-radius:6px;border:2px solid var(--input);display:flex;align-items:center;justify-content:center;font-size:max(var(--fs-min),13px);font-weight:800;color:#fff}
  .dlg-hire-check .cb.on{background:var(--primary);border-color:var(--primary)}
  .dlg-hire-check .mm{flex:1;min-width:0}
  .dlg-hire-check .mm b{display:block;font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px);overflow-wrap:anywhere}
  .dlg-hire-check .mm span{display:block;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
  .dlg-hire-box{border:0;border-radius:var(--r-in);min-width:0;background:var(--surface2);overflow:hidden}
  .dlg-hire-checking{display:flex;align-items:center;gap:8px;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);color:var(--press);font-weight:600}
  .dlg-hire-checking::before{content:"";width:14px;height:14px;border-radius:50%;border:2px solid var(--line);border-top-color:var(--primary);flex:none}
  .dlg-hire-mi{display:flex;gap:12px;align-items:center;padding:12px;border-top:1px solid var(--line);flex-wrap:wrap}
  .dlg-hire-mi:first-child{border-top:0}
  .dlg-hire-mi .ico{width:40px;height:40px;border-radius:10px;background:var(--surface);display:flex;align-items:center;justify-content:center;color:var(--primary);flex:none}
  .dlg-hire-mi .mm{flex:1 1 160px;min-width:0}
  .dlg-hire-mi .mm b{display:block;font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px)}
  .dlg-hire-mi .mm span{display:block;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
  .dlg-hire-mi .ctl{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
  .dlg-hire-mi.fail{background:#FFF5F4}
  .dlg-hire-sel{display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:0 10px;border:1px solid var(--input);border-radius:var(--r-in);font-size:max(var(--fs-min),13px);font-weight:600;background:var(--surface)}
  .dlg-hire-folders{display:flex;gap:8px;flex-wrap:wrap}
  .dlg-hire-folders .f{display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:0 14px;border:0;border-radius:999px;font-size:max(var(--fs-min),13px);font-weight:600;background:var(--fill)}
  .dlg-hire-folders .f.on{background:var(--surface);color:var(--press);box-shadow:inset 0 0 0 2px var(--primary)}
  .dlg-hire-who{display:flex;align-items:center;gap:10px;min-width:0}
  .dlg-hire-who b{font-size:max(var(--fs-min),15px);line-height:max(var(--lh-min),22px)}
  .dlg-hire-who span{font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);color:var(--muted)}
  .dlg-hire-fx{display:flex;flex-direction:column;gap:12px}
  .dlg-hire-fx h3{margin:0 0 2px;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);color:var(--muted);font-weight:700}
  .dlg-hire-fx h3.stop{color:var(--err)}
  .dlg-hire-fx ul{margin:0;padding-left:20px;font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),22px)}
  .dlg-hire-jobsbox{background:var(--surface2);border-radius:var(--r-in);padding:10px 12px;font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),22px);margin-top:8px}
  .dlg-hire-jobsbox ul{list-style:none;padding:0;margin:0 0 4px}
  .dlg-hire-jobsbox li{overflow-wrap:anywhere}
  .dlg-hire-jobsbox .n{color:var(--muted);font-size:max(var(--fs-min),13px)}
  .dlg-hire-look{display:grid;grid-template-columns:minmax(0,1fr);gap:16px}
  @media (min-width:768px){ .dlg-hire-look{grid-template-columns:220px minmax(0,1fr)} }
  .dlg-hire-pv{display:flex;flex-direction:column;align-items:center;gap:12px;padding:16px;background:var(--surface2);border-radius:var(--r-card)}
  .dlg-hire-pv .av{border-radius:16px}
  .dlg-hire-pv b{font-size:max(var(--fs-min),15px);line-height:max(var(--lh-min),22px)}
  .dlg-hire-parts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
  .dlg-hire-part{display:flex;align-items:center;justify-content:center;gap:4px;min-height:48px;padding:4px 8px;border:0;border-radius:var(--r-in);font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),18px);font-weight:600;text-align:center;background:var(--fill)}
  .dlg-hire-part.on{background:var(--surface);color:var(--press);box-shadow:inset 0 0 0 2px var(--primary)}
  .dlg-hire-cl{display:flex;align-items:center;gap:8px 12px;flex-wrap:wrap;padding:8px 0;border-top:1px solid var(--line)}
  .dlg-hire-cl .cn{flex:0 0 64px;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);font-weight:600}
  .dlg-hire-cl .cn .picked{display:none;font-weight:400;color:var(--muted)}
  .dlg-hire-cl .cn .picked b{color:var(--text);font-weight:700}
  .dlg-hire-cl .sws{display:flex;gap:6px;flex-wrap:wrap}
  .dlg-hire-sw{display:inline-flex;flex-direction:column;align-items:center;gap:2px;cursor:pointer}
  .dlg-hire-cl i{width:32px;height:32px;border-radius:50%;border:1px solid var(--line);display:inline-flex;align-items:center;justify-content:center;color:#fff;font-style:normal;font-size:max(var(--fs-min),13px);font-weight:800;text-shadow:0 0 2px rgba(0,0,0,.6)}
  .dlg-hire-sw.on i{outline:2px solid var(--primary);outline-offset:2px}
  .dlg-hire-saved{font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);color:var(--muted);align-self:center}
  .dlg-hire-look .tabs{min-width:max-content}
  @media (max-width:767px){
    .dlg-hire-who b,.dlg-hire-fx ul,.dlg-hire-jobsbox,.dlg-hire-pv b,.dlg-hire-saved{font-size:16px;line-height:24px}
    .dlg-hire-fx h3,.dlg-hire-jobsbox .n,.dlg-hire-who span,.dlg-hire-cl .cn{font-size:16px;line-height:24px}
    .dlg-hire-part{font-size:16px;line-height:max(var(--lh-min),22px)}
    .dlg-hire-parts{grid-template-columns:repeat(2,minmax(0,1fr))}
    .dlg-hire-cl .cn{flex:1 0 100%}
    .dlg-hire-cl .cn .picked{display:inline}
    .dlg-hire-cl .sws{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px;width:100%}
    .dlg-hire-sw{min-width:48px;min-height:48px;padding:4px 0;border-radius:var(--r-in)}
    .dlg-hire-sw.on{background:var(--fill)}
    .dlg-hire-sw .nm{font-size:16px;line-height:max(var(--lh-min),20px);text-align:center;word-break:keep-all;overflow-wrap:anywhere;color:var(--muted)}
    .dlg-hire-sw.on .nm{color:var(--press);font-weight:700}
    .dlg-hire-cl i{width:40px;height:40px;font-size:16px}
    .dlg-hire-saved{flex:1 0 100%;text-align:center}
    .dlg-hire-kvlink{min-height:48px;padding:0 4px}
  }
  @media (max-width:767px){
    .dlg-hire-opt .om b,.dlg-hire-check .mm b,.dlg-hire-mi .mm b,.dlg-hire-picked .mm b,.dlg-hire-fix b{font-size:16px;line-height:24px}
    .dlg-hire-opt .om span,.dlg-hire-check .mm span,.dlg-hire-mi .mm span,.dlg-hire-picked .mm span{font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),22px)}
    .dlg-hire-sel,.dlg-hire-folders .f{min-height:48px;font-size:max(var(--fs-min),14px)}
    .dlg-hire-faces .fc{font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),18px)}
    /* 긴 창 스크롤 단서: 본문 아래에 붙는 흐림 + 글. 끝까지 내리면 사라짐(지원 브라우저) */
    .dlg-hire-cue{position:sticky;bottom:-16px;margin:-16px -16px -16px;padding:28px 16px 8px;background:linear-gradient(to bottom,rgba(255,255,255,0),var(--surface) 45%);text-align:center;font-size:16px;line-height:24px;color:var(--muted);font-weight:600;pointer-events:none;animation:dlg-hire-cue linear both;animation-timeline:scroll(nearest block)}
  }
  @keyframes dlg-hire-cue{0%,92%{opacity:1}100%{opacity:0}}
  </style>`;

  // 창: R.win + 페이지 표시(폰 아래 줄 한 줄) + 제목 옆 닫기(o.x)
  // 폰에서 아래로 이어지는 긴 창 본문 끝 '더 있어요' 단서(o.cue, PC는 숨김)
  const CUE = '<div class="dlg-hire-cue ph-only" aria-hidden="true">↓ 아래로 더 있어요</div>';
  const win = (o) => {
    if (o.cue) o = Object.assign({}, o, { body: `${o.body || ''}${CUE}` });
    let h = R.win(o).replace('class="dlg', 'class="dlg dlg-hire-win');
    // 아래 행동 줄은 본문 스크롤과 따로 고정된 층(폰 검사에서 .actbar 층으로 셈). 감싼 상자는 display:contents라 모양은 그대로
    h = h.replace(/<div class="da">([\s\S]*)<\/div><\/div><\/div>$/, '<div class="da"><div class="actbar">$1</div></div></div></div>');
    if (o.x) h = h.replace(/<h2>([\s\S]*?)<\/h2>/, `<div class="dlg-hire-th"><h2>$1</h2><button class="iconbtn" aria-label="닫기">${ic('close')}</button></div>`);
    return h;
  };

  // 뒤 화면: 직원·조직 목록 몇 줄
  const back = (o = {}) => modal(R.shell({
    active: 'staff', title: '직원·조직', sub: '직원 4명 · 예시 자료',
    actions: `${btn('직원 마켓')}${btn('＋ 새 직원', 'primary')}`,
    body: `${CSS}${R.rows(R.STAFF.map((k, i) => ({ f: k, t: NAME[k], k: ROLE[k], b: i === 0 ? ['info', '▶ 일하는 중'] : ['neutral', '쉬는 중'], m: i === 0 ? '주간 매출 요약 · 12분째' : '최근 보고 어제' })))}`,
    overlay: o.overlay
  }));

  const opt = (title, desc, on, o = {}) => `<div class="dlg-hire-opt${on ? ' on' : ''}${o.err ? ' err' : ''}" role="radio" aria-checked="${on}">
      <span class="mk">${on ? '✓' : ''}</span><div class="om"><b>${title}</b><span>${desc}</span>${o.extra || ''}</div>${o.right || ''}</div>`;

  const JOBS = [['서버·기능 개발', '앱·홈페이지 기능을 만들고 고쳐요'], ['디자인', '화면 시안과 그림을 만들어요'], ['데이터 분석', '숫자를 모아 표와 요약을 만들어요'], ['검수', '잘못된 곳을 찾고 확인 목록을 써요'], ['기획', '할 일을 나누고 일정을 짜요'], ['글쓰기·마케팅', '안내문·소개글을 써요']];
  const step1 = () => `<div class="dlg-hire-jobs" role="radiogroup" aria-label="직무">${JOBS.map(([t, d], i) => opt(t, d, i === 1)).join('')}</div>
      <div><div class="lbl-s">다른 방법</div><div class="dlg-hire-other">${btn('직접 입력', 'secondary', { icon: 'edit' })}${btn('직원 마켓에서 데려오기', 'secondary', { icon: 'people' })}</div></div>
      ${R.adv(`<div class="small">다른 PC에서 ‘직원 내보내기’로 저장한 직원 파일을 불러와요.</div><div>${btn('파일에서 가져오기', 'secondary', { icon: 'file' })}</div>`, '다른 PC의 직원 파일 불러오기')}`;

  // 2단계: 이름·얼굴 + 쓸 AI. ai: 'ok' | 'checking' | 'fail'
  // 연결 실패(D15): 이름·얼굴은 한 줄로 접고, 복구 조작을 고른 AI 바로 아래에 붙인다
  const step2 = (ai = 'ok') => {
    const gpt = ai === 'checking' ? '<div class="dlg-hire-checking" role="status" style="margin-top:6px">연결 상태를 확인하는 중…</div>' : '';
    const who = ai === 'fail'
      ? `<div class="dlg-hire-picked">${face('chae', 40)}<div class="mm"><b>채디자인</b><span>이름·얼굴 정함</span></div>${btn('고치기', 'ghost', { icon: 'edit' })}</div>`
      : `${R.field('이름', '채디자인', { req: true })}
      <div><div class="lbl-s">얼굴</div><div class="dlg-hire-faces" role="radiogroup">${R.STAFF.map((k) => `<span class="fc${k === 'chae' ? ' on' : ''}">${face(k, 48)}${k === 'chae' ? '✓ 고름' : '고르기'}</span>`).join('')}</div></div>`;
    const fix = ai === 'fail' ? `<div class="dlg-hire-fix" role="alert"><b>! GPT는 아직 연결되지 않았어요</b><div class="small">이 PC에서 GPT에 로그인한 적이 없어요. ‘로그인 방법 보기’를 따라 로그인한 뒤 아래 ‘다시 확인’을 누르거나, 지금은 Claude로 시작할 수 있어요.</div>
        <div class="hstack">${btn('로그인 방법 보기', 'secondary')}${btn('Claude로 바꾸기', 'ghost')}</div></div>` : '';
    return `${who}
      <div><div class="lbl-s">어떤 AI로 일할까요?</div><div class="stack" style="gap:8px" role="radiogroup">
        ${opt('GPT', 'OpenAI 계정으로 일해요', ai !== 'ok', { extra: gpt, err: ai === 'fail', right: ai === 'checking' ? badge('info', '… 확인 중') : ai === 'fail' ? badge('err', '! 연결 안 됨') : badge('neutral', '○ 확인 전') })}
        ${fix}
        ${opt('Claude', '로그인됨 · 직원 3명이 쓰는 중', ai === 'ok', { right: badge('ok', '✓ 연결됨') })}
      </div></div>`;
  };

  // 3단계: 첫 일만 기본. 폴더·결재 방식은 기본값을 보여 주고 '자세히'에서 바꾼다
  const step3 = () => `${R.field('첫 일 (선택)', '랜딩 페이지 시안 3종의 색과 글자 크기를 맞춰 주세요.', { area: true, help: '비워 두면 직원만 추가하고 일은 나중에 맡겨요.' })}
      <div class="hint"><b>기본으로 이렇게 일해요</b><ul class="tl" style="margin-top:4px"><li>✓ landing 폴더 안에서만 파일을 읽고 고쳐요</li><li>✓ 폴더 밖 일·설치·외부로 보내는 일은 결재함에 먼저 물어봐요</li></ul></div>
      ${R.adv(`<div><div class="lbl-s">어디서 일할까요?</div><div class="stack" style="gap:8px" role="radiogroup">
          ${opt('맡긴 일에 맞는 폴더', '일마다 알맞은 폴더를 직원이 골라요', false)}
          ${opt('landing 폴더', '사무실 맥북 › projects › landing', true, { right: btn('폴더 고르기', 'ghost', { icon: 'results' }) })}</div></div>
        <div><div class="lbl-s">결재 방식</div><div class="stack" style="gap:8px" role="radiogroup">
          ${opt('모두 결재', '파일을 고치기 전마다 결재함에 물어봐요', false)}
          ${opt('폴더 안 파일 고치기는 결재 없이', '폴더 밖 일·설치·외부로 보내는 일만 물어봐요', true)}</div></div>`, 'landing 폴더 · 폴더 안 고치기는 묻지 않음', '자세히')}
      ${R.adv(`<dl class="kv"><dt>팀</dt><dd>무소속 · <button class="more-link dlg-hire-kvlink">팀 고르기</button></dd><dt>쓸 AI</dt><dd>GPT (2단계에서 고름)</dd><dt>업무 지침</dt><dd>없음 · <button class="more-link dlg-hire-kvlink">지침 쓰기</button></dd></dl>`, '팀·쓸 AI·업무 지침')}`;

  const hire = (n, body, o = {}) => win({
    title: '직원 추가', desc: ['어떤 일을 맡길까요?', '이름과 쓸 AI를 정해 주세요', '무슨 일부터 할까요?'][n - 1],
    steps: [n, 3, ['직무', '쓸 AI', '첫 일'][n - 1]], body, cue: o.cue,
    left: o.left || (n === 1 ? btn('취소') : btn('‹ 이전')),
    actions: o.actions || (n === 3 ? btn('일 시작하기', 'primary') : btn('다음 ›', 'primary'))
  });

  const MARKET = [['people', '마케팅 기획자', '소개글·광고 문구 · 별점 4.8', 'Claude'], ['edit', '문서 정리 담당', '회의록·보고서 정리 · 별점 4.6', 'Claude'], ['board', '일정 관리자', '할 일 나누기·마감 챙기기 · 별점 4.5', 'GPT'], ['eye', '화면 검수원', '폰·PC 화면 깨짐 찾기 · 별점 4.7', 'Claude']];
  const market = (o = {}) => `<div class="hstack"><div class="inp grow">${ic('search', 16)}<span class="ph">직원 찾기</span></div></div>
      <div class="dlg-hire-box">${MARKET.map(([i, t, d, e], k) => {
        const fail = o.fail && k === 0;
        const added = o.added && k === 1;
        return `<div class="dlg-hire-mi${fail ? ' fail' : ''}"><span class="ico">${ic(i)}</span><div class="mm"><b>${t}</b><span>${d}</span>${fail ? '<span style="color:var(--err);font-weight:600">! 추가하지 못했어요</span>' : ''}</div>
          <div class="ctl"><span class="dlg-hire-sel" aria-label="쓸 AI">${e}${ic('down', 14)}</span>${added ? badge('ok', '✓ 추가함') : fail ? btn('다시 시도', 'primary', { icon: 'retry' }) : btn('추가')}</div></div>`;
      }).join('')}</div>`;

  // 퇴사 확인(fill-spec B1②): 멈추는 것 / 남는 것 / 되돌릴 수 없음. 첫 초점은 [취소], 닫으면 패널 ⋯로 돌아감
  // 끝나면 알림(이 칸에는 그리지 않음): "류데이터가 퇴사했어요" / "멈춘 일 2건은 업무 보드에 있어요" / [업무 보드 보기]
  const retire = () => win({
    title: `${NAME.ryu}를 퇴사시킬까요?`,
    body: `<div class="dlg-hire-who">${face('ryu', 40)}<div><b>${NAME.ryu}</b> <span>· ${ROLE.ryu} · 분석팀</span></div></div>
      <div class="dlg-hire-fx">
        <div><h3 class="stop">멈추는 것</h3><ul><li>지금 하던 일 2건이 멈춰요. 기다리던 결재 1건은 ‘퇴사로 취소됨’이 돼요.</li></ul>
          <div class="dlg-hire-jobsbox"><ul><li>▶ 주간 매출 요약 · 12분째</li><li>▶ 고객 문의 분류표 정리 · 3분째</li></ul><span class="n">업무 보드에서 다른 직원에게 맡길 수 있어요</span></div></div>${'' /* 확인 필요: 멈춘 업무가 보드에 남는지 */}
        <div><h3>남는 것</h3><ul><li>대화 기록·보고·결과물은 그대로 남아요. 기록에는 ‘퇴사자’로 보여요.</li></ul></div>
        <div><h3>되돌릴 수 없음</h3><ul><li>되돌릴 수 없어요. 같은 일을 하려면 새 직원을 데려와야 해요.</li></ul></div>${'' /* 확인 필요: 같은 직원을 다시 들이는 기능이 있는지 */}
      </div>`,
    actions: `${btn('취소')}${btn('퇴사시키기', 'danger')}`
  });

  // 생김새 바꾸기(fill-spec B3③): 지금 앱(1.10.1) 부품 고르기 기준. 부품은 글 칸으로만 표시(새 그림 없음), 얼굴은 지금 앱 그림
  // 업무 모드에서는 '생김새 바꾸기' 버튼 자체를 숨김
  // 색 원 아래에 색 이름(폰), 줄 제목 옆에 "고른 색: ○○"(모든 폭) — 색만으로 고르지 않게
  const COLORS = [
    ['머리색', [['#2B2118', '검정'], ['#6B4A2B', '갈색'], ['#C99A5B', '밝은 갈색'], ['#8A8F99', '회색'], ['#B5473A', '빨강']], 1],
    ['피부', [['#F6D7BD', '밝은 살구'], ['#E9BE97', '살구'], ['#C98F64', '황갈'], ['#8D5A3B', '갈색']], 1],
    ['옷 색', [['#3156C8', '파랑'], ['#2F7D4B', '초록'], ['#C2577A', '분홍'], ['#E0A526', '노랑'], ['#4A4F5C', '짙은 회색']], 0],
    ['바지 색', [['#26324A', '남색'], ['#5B6578', '회색'], ['#7A5A3A', '갈색'], ['#1F1F1F', '검정']], 1]
  ];
  const swatch = (n, [c, name], on) => `<span class="dlg-hire-sw${on ? ' on' : ''}" role="radio" aria-checked="${on}" aria-label="${n} ${name}" tabindex="0"><i style="background:${c}" aria-hidden="true">${on ? '✓' : ''}</i><span class="nm ph-only">${name}</span></span>`;
  const look = () => win({
    cue: true, wide: true, title: `${NAME.ryu} 생김새 바꾸기`,
    body: `<div class="dlg-hire-look">
        <div class="dlg-hire-pv">${face('ryu', 128)}<b>${NAME.ryu}</b>${btn('아무거나 골라 보기', 'secondary', { icon: 'retry' })}</div>
        <div class="stack" style="gap:12px"><div class="hscroll">${R.tabs([['머리 모양', null, true], ['옷', null], ['얼굴 소품', null], ['머리 소품', null]])}</div>
          <div class="dlg-hire-parts" role="radiogroup" aria-label="머리 모양">${['짧은 머리', '단발', '긴 머리', '묶은 머리', '곱슬 머리', '올린 머리'].map((t, i) => `<span class="dlg-hire-part${i === 0 ? ' on' : ''}" role="radio" aria-checked="${i === 0}">${i === 0 ? '✓ ' : ''}${t}</span>`).join('')}</div>
          <div>${COLORS.map(([n, cs, pick]) => `<div class="dlg-hire-cl"><span class="cn">${n}<span class="picked"> · 고른 색: <b>${cs[pick][1]}</b></span></span><span class="sws" role="radiogroup" aria-label="${n}">${cs.map((c, i) => swatch(n, c, i === pick)).join('')}</span></div>`).join('')}</div>
        </div></div>`,
    left: '<div class="dlg-hire-saved" role="status">✓ 고르면 바로 저장돼요</div>',
    actions: btn('닫기')
  });

  R.page('dlg-hire', {
    retire: () => back({ overlay: retire() }),
    look: () => back({ overlay: look() }),
    step1: () => back({ overlay: hire(1, step1(), { cue: true }) }),
    step2: () => back({ overlay: hire(2, step2('ok')) }),
    step3: () => back({ overlay: hire(3, step3()) }),
    checking: () => back({ overlay: hire(2, step2('checking'), { actions: btn('확인 중…', 'primary', { busy: true, disabled: true }) }) }),
    // D15: 아래 주 행동도 복구(다시 확인). 연결되면 '다음 ›'으로 바뀐다
    notlinked: () => back({ overlay: hire(2, `${step2('fail')}<div class="why">GPT가 연결되거나 Claude로 바꾸면 ‘다음 ›’으로 넘어가요.</div>`, { actions: btn('다시 확인', 'primary', { icon: 'retry' }) }) }),
    market: () => back({
      overlay: `${toast({ title: '문서 정리 담당을 데려왔어요', desc: '직원·조직에 추가했어요', actions: btn('직원 보기', 'ghost') })}${win({ cue: true, x: true, title: '직원 마켓', desc: '만들어 둔 직원을 골라 바로 데려와요. 쓸 AI는 데려온 뒤에도 바꿀 수 있어요.', body: market({ added: true }) })}`
    }),
    'market-fail': () => back({
      overlay: `${toast({ kind: 'err', title: '데려오지 못했어요', desc: '마케팅 기획자 · 인터넷 연결 끊김 · 닫을 때까지 보여요', actions: btn('다시 시도', 'ghost') })}${win({
        cue: true, x: true, title: '직원 마켓', desc: '만들어 둔 직원을 골라 바로 데려와요.',
        body: `<div class="failbox" role="alert"><b>! ‘마케팅 기획자’를 데려오지 못했어요</b><div class="small">마켓에서 직원 정보를 받다가 인터넷이 끊겼어요. 직원은 추가되지 않았어요. 연결을 확인하고 다시 시도해 주세요.</div></div>${market({ fail: true })}`
      })}`
    }),
    // D23: 저장할 곳은 폴더 고르기·최근 폴더가 기본, 파일 이름·직접 경로는 고급
    export: () => back({
      overlay: win({
        cue: true, x: true, title: '직원 내보내기', desc: '다른 PC로 직원을 옮길 때 써요. 고른 직원을 파일 하나로 저장하면, 다른 PC에서 ‘다른 PC의 직원 파일 불러오기’로 데려올 수 있어요.',
        body: `<div class="between"><span class="small"><b>3명</b> 고름 · 4명 중</span>${btn('모두 선택', 'ghost')}</div>
          <div class="dlg-hire-box">${R.STAFF.map((k, i) => `<div class="dlg-hire-check" role="checkbox" aria-checked="${i < 3}" tabindex="0"><span class="cb${i < 3 ? ' on' : ''}" aria-hidden="true">${i < 3 ? '✓' : ''}</span>${face(k, 32)}<div class="mm"><b>${NAME[k]}</b><span>${ROLE[k]} · ${['데이터팀', '개발팀', '디자인팀', '무소속'][i]}</span></div></div>`).join('')}</div>
          <div><div class="lbl-s">저장할 곳</div><div class="dlg-hire-folders" role="radiogroup">
            <span class="f on" role="radio" aria-checked="true">${ic('results', 16)}바탕화면 ✓</span><span class="f" role="radio" aria-checked="false">${ic('results', 16)}문서</span><span class="f" role="radio" aria-checked="false">${ic('results', 16)}다운로드</span></div>
            <div class="hstack" style="margin-top:8px">${btn('다른 폴더 고르기', 'secondary', { icon: 'results' })}<span class="small muted">대화 기록과 비밀번호는 담지 않아요.</span></div></div>
          ${R.adv(R.field('파일 이름·경로 직접 쓰기', '~/Desktop/ai-office-직원-3명.json', { help: '직원 설정 파일(.json)로 저장돼요.' }), '파일 이름·경로 직접 쓰기')}
          <div class="hint">저장이 끝나면 경고창 대신 앱 알림으로 알려 드려요.</div>`,
        left: btn('취소'), actions: btn('바탕화면에 저장', 'primary', { icon: 'download' })
      })
    })
  });
})();
