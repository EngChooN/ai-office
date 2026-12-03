// A · 창: 직원 추가(3단계)·연결 확인·직원 마켓·직원 내보내기. 뒤에는 여는 화면(직원·조직)을 간단히 깐다.
// 창 폭: 기본 560(직원 추가·마켓·내보내기). 폰은 아래 시트. 실패는 OS 경고창 대신 창 안 상자 + 알림.
// 처음 쓰는 사람 기준(directions §0): 폴더·결재 방식은 기본값 + '자세히', 파일 가져오기·내보내기(.json)는 '고급'.
// 폰 아래 줄(D17): 주 행동과 이전·취소를 한 줄에, 닫기는 제목 옆 ×.
(() => {
  const { ic, face, badge, btn, toast, NAME, ROLE } = R;

  const CSS = `<style>
  .dlg-hire-win .db>*{flex-shrink:0}
  .dlg-hire-th{display:flex;align-items:flex-start;gap:4px}
  .dlg-hire-th h2{flex:1;min-width:0}
  .dlg-hire-th .iconbtn{margin:-10px -12px 0 0}
  @media (max-width:767px){ .dlg-hire-win .da .sp{display:none} .dlg-hire-win .da{padding-top:8px} }
  .dlg-hire-jobs{display:grid;grid-template-columns:minmax(0,1fr);gap:8px}
  @media (min-width:768px){ .dlg-hire-jobs{grid-template-columns:repeat(2,minmax(0,1fr))} }
  .dlg-hire-opt{display:flex;gap:10px;align-items:flex-start;padding:12px;border:1px solid var(--input);border-radius:8px;background:var(--surface);min-width:0;flex-wrap:wrap}
  .dlg-hire-opt.on{border-color:var(--primary);box-shadow:inset 0 0 0 1px var(--primary);background:var(--sel)}
  .dlg-hire-opt .mk{flex:none;width:20px;height:20px;border-radius:50%;border:2px solid var(--input);display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:800;margin-top:1px}
  .dlg-hire-opt.on .mk{border-color:var(--primary);background:var(--primary);color:#fff}
  .dlg-hire-opt .om{flex:1 1 160px;min-width:0}
  .dlg-hire-opt .om b{display:block;font-size:14px;line-height:20px;overflow-wrap:anywhere}
  .dlg-hire-opt .om span{display:block;font-size:12px;line-height:18px;color:var(--muted)}
  .dlg-hire-opt.err{border-color:var(--err);box-shadow:inset 0 0 0 1px var(--err);background:#FFF5F4}
  .dlg-hire-fix{border-left:3px solid var(--err);background:var(--errbg);border-radius:0 8px 8px 0;padding:10px 12px;margin:-2px 0 0 12px;display:flex;flex-direction:column;gap:8px;min-width:0}
  .dlg-hire-fix b{color:var(--err);font-size:14px;line-height:20px}
  .dlg-hire-other{display:flex;gap:8px;flex-wrap:wrap}
  .dlg-hire-faces{display:flex;gap:8px;flex-wrap:wrap}
  .dlg-hire-faces .fc{padding:4px;border:2px solid transparent;border-radius:12px;display:flex;flex-direction:column;align-items:center;gap:2px;font-size:11px;line-height:16px;color:var(--muted)}
  .dlg-hire-faces .fc.on{border-color:var(--primary);color:var(--press);font-weight:700}
  .dlg-hire-picked{display:flex;align-items:center;gap:10px;padding:8px 12px;border:1px solid var(--line);border-radius:8px;min-width:0;flex-wrap:wrap}
  .dlg-hire-picked .mm{flex:1 1 140px;min-width:0}
  .dlg-hire-picked .mm b{display:block;font-size:14px;line-height:20px}
  .dlg-hire-picked .mm span{display:block;font-size:12px;line-height:18px;color:var(--muted)}
  .dlg-hire-check{display:flex;gap:10px;align-items:center;min-height:56px;padding:8px 12px;border-top:1px solid var(--line);min-width:0}
  .dlg-hire-check:first-child{border-top:0}
  .dlg-hire-check .cb{flex:none;width:22px;height:22px;border-radius:6px;border:2px solid var(--input);display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:800;color:#fff}
  .dlg-hire-check .cb.on{background:var(--primary);border-color:var(--primary)}
  .dlg-hire-check .mm{flex:1;min-width:0}
  .dlg-hire-check .mm b{display:block;font-size:14px;line-height:20px;overflow-wrap:anywhere}
  .dlg-hire-check .mm span{display:block;font-size:12px;line-height:18px;color:var(--muted)}
  .dlg-hire-box{border:1px solid var(--line);border-radius:8px;min-width:0}
  .dlg-hire-checking{display:flex;align-items:center;gap:8px;font-size:13px;line-height:20px;color:var(--press);font-weight:600}
  .dlg-hire-checking::before{content:"";width:14px;height:14px;border-radius:50%;border:2px solid var(--line);border-top-color:var(--primary);flex:none}
  .dlg-hire-mi{display:flex;gap:12px;align-items:center;padding:12px;border-top:1px solid var(--line);flex-wrap:wrap}
  .dlg-hire-mi:first-child{border-top:0}
  .dlg-hire-mi .ico{width:40px;height:40px;border-radius:8px;background:var(--surface2);display:flex;align-items:center;justify-content:center;color:var(--primary);flex:none}
  .dlg-hire-mi .mm{flex:1 1 160px;min-width:0}
  .dlg-hire-mi .mm b{display:block;font-size:14px;line-height:20px}
  .dlg-hire-mi .mm span{display:block;font-size:12px;line-height:18px;color:var(--muted)}
  .dlg-hire-mi .ctl{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
  .dlg-hire-mi.fail{background:#FFF5F4}
  .dlg-hire-sel{display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:0 10px;border:1px solid var(--input);border-radius:8px;font-size:13px;font-weight:600;background:var(--surface)}
  .dlg-hire-folders{display:flex;gap:8px;flex-wrap:wrap}
  .dlg-hire-folders .f{display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:0 12px;border:1px solid var(--input);border-radius:8px;font-size:13px;font-weight:600;background:var(--surface)}
  .dlg-hire-folders .f.on{border-color:var(--primary);background:var(--sel);color:var(--press)}
  @media (max-width:767px){
    .dlg-hire-opt .om b,.dlg-hire-check .mm b,.dlg-hire-mi .mm b,.dlg-hire-picked .mm b,.dlg-hire-fix b{font-size:16px;line-height:24px}
    .dlg-hire-opt .om span,.dlg-hire-check .mm span,.dlg-hire-mi .mm span,.dlg-hire-picked .mm span{font-size:14px;line-height:22px}
    .dlg-hire-sel,.dlg-hire-folders .f{min-height:48px;font-size:14px}
    .dlg-hire-faces .fc{font-size:13px;line-height:18px}
  }
  </style>`;

  // 창: R.win + 페이지 표시(폰 아래 줄 한 줄) + 제목 옆 닫기(o.x)
  const win = (o) => {
    let h = R.win(o).replace('class="dlg', 'class="dlg dlg-hire-win');
    if (o.x) h = h.replace(/<h2>([\s\S]*?)<\/h2>/, `<div class="dlg-hire-th"><h2>$1</h2><button class="iconbtn" aria-label="닫기">${ic('close')}</button></div>`);
    return h;
  };

  // 뒤 화면: 직원·조직 목록 몇 줄
  const back = (o = {}) => R.shell({
    active: 'staff', title: '직원·조직', sub: '직원 4명 · 예시 자료',
    actions: `${btn('직원 마켓')}${btn('＋ 새 직원', 'primary')}`,
    body: `${CSS}${R.rows(R.STAFF.map((k, i) => ({ f: k, t: NAME[k], k: ROLE[k], b: i === 0 ? ['info', '▶ 일하는 중'] : ['neutral', '쉬는 중'], m: i === 0 ? '주간 매출 요약 · 12분째' : '최근 보고 어제' })))}`,
    overlay: o.overlay
  });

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
      ${R.adv(`<dl class="kv"><dt>팀</dt><dd>무소속 · <button class="more-link" style="padding:0;min-height:0">팀 고르기</button></dd><dt>쓸 AI</dt><dd>GPT (2단계에서 고름)</dd><dt>업무 지침</dt><dd>없음 · <button class="more-link" style="padding:0;min-height:0">지침 쓰기</button></dd></dl>`, '팀·쓸 AI·업무 지침')}`;

  const hire = (n, body, o = {}) => win({
    title: '직원 추가', desc: ['어떤 일을 맡길까요?', '이름과 쓸 AI를 정해 주세요', '무슨 일부터 할까요?'][n - 1],
    steps: [n, 3, ['직무', '쓸 AI', '첫 일'][n - 1]], body,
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

  R.page('dlg-hire', {
    step1: () => back({ overlay: hire(1, step1()) }),
    step2: () => back({ overlay: hire(2, step2('ok')) }),
    step3: () => back({ overlay: hire(3, step3()) }),
    checking: () => back({ overlay: hire(2, step2('checking'), { actions: btn('확인 중…', 'primary', { busy: true, disabled: true }) }) }),
    // D15: 아래 주 행동도 복구(다시 확인). 연결되면 '다음 ›'으로 바뀐다
    notlinked: () => back({ overlay: hire(2, `${step2('fail')}<div class="why">GPT가 연결되거나 Claude로 바꾸면 ‘다음 ›’으로 넘어가요.</div>`, { actions: btn('다시 확인', 'primary', { icon: 'retry' }) }) }),
    market: () => back({
      overlay: `${win({ x: true, title: '직원 마켓', desc: '만들어 둔 직원을 골라 바로 데려와요. 쓸 AI는 데려온 뒤에도 바꿀 수 있어요.', body: market({ added: true }) })}
        ${toast({ title: '문서 정리 담당을 데려왔어요', desc: '직원·조직에 추가했어요', actions: btn('직원 보기', 'ghost') })}`
    }),
    'market-fail': () => back({
      overlay: `${win({
        x: true, title: '직원 마켓', desc: '만들어 둔 직원을 골라 바로 데려와요.',
        body: `<div class="failbox" role="alert"><b>! ‘마케팅 기획자’를 데려오지 못했어요</b><div class="small">마켓에서 직원 정보를 받다가 인터넷이 끊겼어요. 직원은 추가되지 않았어요. 연결을 확인하고 다시 시도해 주세요.</div></div>${market({ fail: true })}`
      })}${toast({ kind: 'err', title: '데려오지 못했어요', desc: '마케팅 기획자 · 인터넷 연결 끊김 · 닫을 때까지 보여요', actions: btn('다시 시도', 'ghost') })}`
    }),
    // D23: 저장할 곳은 폴더 고르기·최근 폴더가 기본, 파일 이름·직접 경로는 고급
    export: () => back({
      overlay: win({
        x: true, title: '직원 내보내기', desc: '다른 PC로 직원을 옮길 때 써요. 고른 직원을 파일 하나로 저장하면, 다른 PC에서 ‘다른 PC의 직원 파일 불러오기’로 데려올 수 있어요.',
        body: `<div class="between"><span class="small"><b>3명</b> 고름 · 4명 중</span>${btn('모두 선택', 'ghost')}</div>
          <div class="dlg-hire-box">${R.STAFF.map((k, i) => `<div class="dlg-hire-check"><span class="cb${i < 3 ? ' on' : ''}" role="checkbox" aria-checked="${i < 3}">${i < 3 ? '✓' : ''}</span>${face(k, 32)}<div class="mm"><b>${NAME[k]}</b><span>${ROLE[k]} · ${['데이터팀', '개발팀', '디자인팀', '무소속'][i]}</span></div></div>`).join('')}</div>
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
