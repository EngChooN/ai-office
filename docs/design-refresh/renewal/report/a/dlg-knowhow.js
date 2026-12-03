// A · 창: 매뉴얼·지식·연결 도구. 매뉴얼·지식 화면과 직원 도구 탭에서 여는 창.
// 기본 창 560 / 긴 편집(새 매뉴얼·편집기) 800 / 폰은 아래 시트. 안 저장 닫기는 OS 확인창 대신 앱 안 작은 창.
(() => {
  const { ic, face, badge, btn, NAME } = R;

  const wb = (...a) => R.banner(...a).replace('class="banner ', 'class="banner dlg-knowhow-wrap ');
  const CSS = `<style>
  .dlg-knowhow-ck{display:flex;gap:10px;align-items:flex-start;min-height:40px;padding:8px 0;font-size:14px;line-height:20px;min-width:0}
  .dlg-knowhow-ck .box{width:20px;height:20px;border:1.5px solid var(--input);border-radius:4px;flex:none;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:800;color:#fff;background:var(--surface)}
  .dlg-knowhow-ck.on .box{background:var(--primary);border-color:var(--primary)}
  .dlg-knowhow-ck .ckm{flex:1;min-width:0}
  .dlg-knowhow-ck small{display:block;color:var(--muted);font-size:12px;line-height:18px}
  .dlg-knowhow-opts{display:grid;grid-template-columns:minmax(0,1fr);gap:8px}
  @media (min-width:768px){.dlg-knowhow-opts{grid-template-columns:repeat(3,minmax(0,1fr))}}
  .dlg-knowhow-opt{border:1px solid var(--input);border-radius:12px;padding:12px;display:flex;gap:10px;align-items:flex-start;min-width:0;background:var(--surface)}
  .dlg-knowhow-opt.sel{border-color:var(--primary);box-shadow:inset 0 0 0 1px var(--primary);background:var(--sel)}
  .dlg-knowhow-opt .om{flex:1;min-width:0}
  .dlg-knowhow-opt b{display:block;font-size:14px;line-height:20px}
  .dlg-knowhow-opt span{font-size:12px;line-height:18px;color:var(--muted)}
  .dlg-knowhow-dot{width:20px;height:20px;border-radius:50%;border:1.5px solid var(--input);flex:none;margin-top:1px;background:var(--surface)}
  .dlg-knowhow-opt.sel .dlg-knowhow-dot,.dlg-knowhow-dot.on{border:6px solid var(--primary)}
  .dlg-knowhow-step{border:1px solid var(--line);border-radius:12px;padding:12px;display:flex;flex-direction:column;gap:12px;min-width:0}
  .dlg-knowhow-step.is-err{border:2px solid var(--err);padding:11px}
  .dlg-knowhow-num{display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:12px;background:var(--surface2);font-size:12px;font-weight:700;flex:none}
  .dlg-knowhow-ib{width:40px;height:40px;display:inline-flex;align-items:center;justify-content:center;border:1px solid var(--line);border-radius:8px;background:var(--surface);color:var(--text);flex:none}
  .dlg-knowhow-ib.is-disabled{color:var(--input);background:var(--surface2)}
  .dlg-knowhow-who{display:flex;flex-direction:column;min-width:0}
  .dlg-knowhow-who .mrow{padding:8px 0}
  .dlg-knowhow-draft{display:flex;flex-direction:column;gap:8px;background:var(--surface2);border-radius:12px;padding:12px}
  .dlg-knowhow-draft ol{margin:0;padding-left:20px;font-size:13px;line-height:20px}
  .dlg-knowhow-tabs{display:flex;gap:8px;flex-wrap:wrap}
  .dlg-knowhow-wrap.banner{flex-wrap:wrap}
  .dlg-knowhow-wrap.banner .bm{flex:1 1 240px}
  .dlg-knowhow-svc{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
  @media (min-width:768px){.dlg-knowhow-svc{grid-template-columns:repeat(3,minmax(0,1fr))}}
  .dlg-knowhow-svc .dlg-knowhow-opt{align-items:center;min-height:56px}
  .dlg-knowhow-linked{display:flex;flex-direction:column}
  .dlg-knowhow-linked .mrow{padding:8px 0}
  </style>`;

  const ck = (on, label, sub = '') => `<div class="dlg-knowhow-ck${on ? ' on' : ''}" role="checkbox" aria-checked="${on}"><span class="box">${on ? '✓' : ''}</span><div class="ckm">${label}${sub ? `<small>${sub}</small>` : ''}</div></div>`;
  const opt = (sel, title, sub) => `<div class="dlg-knowhow-opt${sel ? ' sel' : ''}" role="radio" aria-checked="${sel}"><span class="dlg-knowhow-dot"></span><div class="om"><b>${title}</b><span>${sub}</span></div></div>`;
  const ib = (name, label, dis) => `<button class="dlg-knowhow-ib${dis ? ' is-disabled' : ''}" aria-label="${label}"${dis ? ' disabled' : ''}>${name === 'up' ? `<span style="display:inline-flex;transform:rotate(180deg)">${ic('down', 18)}</span>` : ic(name, 18)}</button>`;
  const pick = (k) => `${face(k, 24)}<span>${NAME[k]}</span><span class="grow"></span>${ic('down', 16)}`;

  /* ---------- 뒤 화면 ---------- */
  const MANUALS = [
    ['고객 문의 답변', '류데이터 → 표테스트 · 3단계', ['ok', '✓ 쓰는 곳 2']],
    ['주간 매출 보고', '류데이터 혼자 · 절차 5줄', ['ok', '✓ 쓰는 곳 1']],
    ['배너 시안 만들기', '채컬러 → 백서버 · 2단계', ['wait', '⏳ 쓰는 사람 없음']]
  ];
  const KNOW = [
    ['결정', '환불 문구는 법무 확인 뒤 보내기', '대표 · 12월 1일'],
    ['배운 점', '배너 글자는 18px 아래로 줄이지 않기', '채컬러 · 11월 28일'],
    ['피드백', '보고는 결론을 첫 줄에', '대표 · 11월 25일']
  ];
  const libBg = (tab, overlay) => R.shell({
    active: tab === 'know' ? 'knowledge' : 'manuals', title: '매뉴얼·지식', sub: '반복 업무 순서와 회사 지식 · 예시 자료',
    actions: tab === 'know' ? btn('새 지식', 'primary', { icon: 'plus' }) : btn('새 매뉴얼', 'primary', { icon: 'plus' }),
    body: `<section class="pane">${R.tabs([['매뉴얼', 6, tab !== 'know'], ['지식', 14, tab === 'know']])}
      <div class="pane-pad"><div class="cards">${tab === 'know'
        ? KNOW.map(([k, t, m]) => `<div class="card"><div class="lbl-s">${k}</div><h4>${t}</h4><div class="small muted">${m}</div></div>`).join('')
        : MANUALS.map(([t, m, b]) => `<div class="card"><h4>${t}</h4><div class="small muted">${m}</div><div style="margin-top:8px">${badge(b[0], b[1])}</div></div>`).join('')}</div></div></section>`,
    overlay
  });
  const toolBg = (overlay) => R.shell({
    active: 'staff-tools', title: '백서버 · 도구', sub: '직원·조직 › 백서버 · 예시 자료', back: '직원', phoneTitle: '백서버 · 도구',
    actions: btn('서비스 연결하기', 'primary', { icon: 'plus' }),
    body: `<section class="pane"><div class="pane-pad hstack">${face('baek', 40)}<div class="grow"><b>백서버</b><div class="small muted">${R.ROLE.baek} · 사무실 맥북</div></div></div>
      ${R.tabs([['대화'], ['결재'], ['소개'], ['고급 · 도구', 3, true]])}
      ${R.rows([
        { t: '깃허브', k: '코드 보관함 읽기·쓰기', b: ['ok', '✓ 사용 가능'], m: '오늘 09:12 확인', right: '<span class="small muted">켜짐</span>' },
        { t: '사내 위키', k: '문서 읽기', b: ['err', '! 로그인 필요'], m: '어제 18:40', right: '<span class="small muted">켜짐</span>' },
        { t: '데이터베이스 보기', k: '조회만', b: ['neutral', '꺼 둠'], m: '직접 연결', right: '<span class="small muted">꺼짐</span>' }
      ])}</section>`,
    overlay
  });

  /* ---------- 매뉴얼 편집기 ---------- */
  const step = (n, who, text, o = {}) => `<div class="dlg-knowhow-step${o.err ? ' is-err' : ''}">
      <div class="between"><span class="hstack"><span class="dlg-knowhow-num">${n}</span><b>${n}단계</b>${o.err ? badge('err', '! 빈칸') : ''}</span>
        <span class="hstack">${ib('up', `${n}단계 위로`, o.first)}${ib('down', `${n}단계 아래로`, o.last)}${ib('trash', `${n}단계 빼기`)}</span></div>
      <div class="cols2"><div class="field"><label>맡을 사람</label><div class="inp">${pick(who)}</div></div>
        ${R.field('할 일', text, { ph: '예: 상담 기록을 종류별로 나누기', error: o.err ? '이 단계에서 할 일을 적어 주세요' : '' })}</div>
      ${ck(!!o.check, '끝나면 내 확인 받기', o.check ? '확인 전에는 다음 단계로 넘어가지 않아요' : '')}
    </div>`;

  const editor = (o = {}) => R.win({
    wide: true,
    title: '매뉴얼 고치기 · 고객 문의 답변',
    desc: '위 단계부터 차례로 진행해요. 고친 내용은 잠깐씩 임시 저장돼요.',
    body: `${o.err ? wb('err', '! 아직 채우지 않은 곳이 2곳 있어요', '언제 쓰나요? · 2단계 할 일 — 채워야 저장할 수 있어요.', btn('첫 빈칸으로 가기', 'secondary')) : ''}
      <div class="cols2">${R.field('매뉴얼 이름', '고객 문의 답변', { req: true })}
        ${R.field('언제 쓰나요?', o.err ? '' : '고객 문의가 10건 넘게 쌓였을 때', { req: true, ph: '예: 고객 문의가 쌓였을 때', error: o.err ? '이 매뉴얼을 언제 쓰는지 적어 주세요' : '' })}</div>
      <div class="dsec"><h3>단계 3 <span class="small">위에서부터 차례로 해요</span></h3>
        <div class="stack" style="gap:12px">
          ${step(1, 'ryu', '상담 기록을 문의 종류별로 나누기', { first: true })}
          ${step(2, 'ryu', o.err ? '' : '자주 묻는 질문 답변 초안 쓰기', { err: o.err, check: true })}
          ${step(3, 'pyo', '답변 문구 검토하고 틀린 곳 고치기', { last: true })}
          <div>${btn('단계 추가', 'secondary', { icon: 'plus' })}</div>
        </div></div>
      <div class="collapse"><div class="cm"><b>더 보기 · 어디서 쓰나요 · 파일 이름 · 공통 안내</b><span>내 계정 전체 · customer-reply.md</span></div>${ic('down')}</div>`,
    left: o.err ? R.saved('fail') : R.saved('ok', '14:20'),
    actions: `${btn('닫기')}${btn('저장', 'primary')}`
  });

  /* ---------- 연결 도구: 연결된 서비스 목록 + 연결하기가 먼저, 연결 방법(주소·프로그램 실행·JSON)과 앞으로의 규칙은 고급 ---------- */
  const linked = (wikiErr) => `<div class="dlg-knowhow-linked" aria-label="연결된 서비스"><div class="lbl-s" style="margin:0">연결된 서비스 2</div>
      <div class="mrow">${ic('link', 20)}<div class="mm"><b>깃허브</b><span>코드 보관함 읽기·쓰기 · 오늘 09:12 확인</span></div>${badge('ok', '✓ 연결됨')}</div>
      <div class="mrow">${ic('link', 20)}<div class="mm"><b>사내 위키</b><span>문서 읽기 · ${wikiErr ? '방금 연결 실패' : '어제 18:40'}</span></div>${badge('err', wikiErr ? '! 연결 안 됨' : '! 로그인 필요')}</div></div>`;
  const svc = (on) => `<div><div class="lbl-s">새로 연결할 서비스</div><div class="dlg-knowhow-svc" role="radiogroup" aria-label="연결할 서비스">
      ${[['노션', '문서 읽기'], ['구글 드라이브', '파일 읽기'], ['슬랙', '메시지 읽기'], ['사내 위키', '다시 연결'], ['지라', '할 일 읽기'], ['목록에 없음', '고급에서 직접']].map(([t, d]) => opt(t === on, t, d)).join('')}</div></div>`;
  const howAdv = (o = {}) => {
    const h = R.adv(`<div class="small muted">목록에 없는 서비스는 연결 방법을 직접 골라요. 서비스가 알려 준 설정이 필요해요.</div>
        <div class="dlg-knowhow-tabs" role="tablist" aria-label="연결 방법">${R.chip('✓ 주소(URL)', true)}${R.chip('프로그램 실행')}${R.chip('설정 붙여넣기(JSON)')}</div>
        ${R.field('이름', '사내 위키', { req: true })}
        ${R.field('주소', o.url || 'https://wiki.example.co.kr/mcp', { req: true, error: o.err, help: o.err ? '' : '서비스 설정 화면의 “연결 주소”를 붙여 넣어 주세요.' })}
        <div class="field"><label>앞으로의 규칙</label>${ck(true, '읽기만 하는 일은 승인 없이 쓰기', '백서버가 이 서비스를 읽을 때만 해당돼요. 쓰기·지우기는 늘 승인을 받아요.')}</div>`, o.note || '목록에 없는 서비스 직접 연결 · 앞으로의 규칙');
    return o.open ? h.replace('<details class="adv">', '<details class="adv" open>') : h;
  };

  R.page('dlg-knowhow', {
    'manual-new': () => CSS + libBg('manual', R.win({
      wide: true, steps: [1, 2, '시작 방법'],
      title: '새 매뉴얼', desc: '어떻게 시작할까요? 말로 설명하면 직원이 초안을 써 드려요.',
      body: `<div class="dlg-knowhow-opts" role="radiogroup" aria-label="시작 방법">
          ${opt(true, '말로 설명해서 만들기 · 추천', '하고 싶은 일을 적으면 초안을 써요')}
          ${opt(false, '예시에서 고르기', '자주 쓰는 매뉴얼 12개')}
          ${opt(false, '직접 쓰기', '빈 편집기로 시작')}</div>
        <div class="field"><label>어떤 일을 정리할까요? (필수)</label><div class="inp" style="height:auto;min-height:96px;align-items:flex-start;padding-top:10px;padding-bottom:10px">고객 문의가 쌓이면 류데이터가 종류별로 나누고 답변 초안을 쓰고, 표테스트가 문구를 검토하게 해 주세요.</div></div>
        <div class="field"><label>업무 종류</label><div class="chips">${R.chip('여러 명이 이어서 하는 일', true)}${R.chip('한 명이 하는 일')}</div></div>
        <div class="dlg-knowhow-draft" role="status">${R.loading('류데이터가 초안을 쓰는 중… 약 20초')}
          <div class="progress"><i style="width:55%"></i></div>
          <ol><li>✓ 할 일 나누기</li><li>▶ 단계별 담당 정하기</li><li class="muted">확인할 곳 표시하기</li></ol></div>`,
      left: btn('닫기', 'ghost'),
      actions: btn('초안을 쓰는 중…', 'primary', { busy: true, disabled: true })
    })),

    'manual-edit': () => CSS + libBg('manual', editor()),

    'manual-warn': () => CSS + libBg('manual', editor({ err: true }) + R.win({
      title: '저장하지 않고 닫을까요?',
      desc: '빈칸 2곳 때문에 아직 저장하지 못했어요.',
      body: `<div class="hint">닫으면 14:20 이후 고친 내용(2단계 담당·확인 받기)이 사라져요. 마지막 임시 저장본은 남아 있어요.</div>`,
      actions: `${btn('저장하지 않고 닫기', 'danger')}${btn('계속 고치기', 'primary')}`
    })),

    'manual-who': () => CSS + libBg('manual', R.win({
      title: '누가 쓰나요? · 고객 문의 답변',
      desc: '고른 직원과 팀만 이 매뉴얼을 쓸 수 있어요.',
      body: `${wb('ok', '✓ 저장했어요', '이제 쓸 사람을 골라 주세요. 지금은 아무도 쓰지 않아요.')}
        <div class="between"><span class="lbl-s" style="margin:0">직원 4명 중 2명 고름</span>${btn('모두 선택', 'ghost')}</div>
        <div class="dlg-knowhow-who" role="group" aria-label="쓸 직원">
          ${[['ryu', true, '1·2단계 담당'], ['pyo', true, '3단계 담당'], ['baek', false, ''], ['chae', false, '']].map(([k, on, why]) => `<div class="mrow" role="checkbox" aria-checked="${on}"><span class="dlg-knowhow-ck${on ? ' on' : ''}" style="padding:0;min-height:0;flex:none"><span class="box">${on ? '✓' : ''}</span></span>${face(k, 32)}<div class="mm"><b>${NAME[k]}</b><span>${R.ROLE[k]}${why ? ` · ${why}` : ''}</span></div>${on ? badge('ok', '✓ 쓸 수 있음') : badge('neutral', '안 씀')}</div>`).join('')}
        </div>
        <div class="field"><label>팀·프로젝트</label><div class="chips">${R.chip('고객지원팀 ✓', true)}${R.chip('홈페이지 개편')}${R.chip('출시 준비')}</div></div>`,
      actions: `${btn('닫기')}${btn('저장 · 2명과 1팀', 'primary')}`
    })),

    'knowledge-edit': () => CSS + libBg('know', R.win({
      title: '새 지식 남기기',
      desc: '직원이 일할 때 참고해요. 배운 점·피드백·결정을 짧게 적어 주세요.',
      body: `<div class="field"><label>종류</label><div class="chips">${R.chip('배운 점')}${R.chip('피드백')}${R.chip('✓ 결정', true)}</div></div>
        ${R.field('제목', '환불 문구는 법무 확인 뒤 보내기', { req: true })}
        ${R.field('내용', '환불·보상 금액이 들어간 안내 문구는 법무 담당 확인을 받은 뒤 고객에게 보내요. 확인 전에는 “확인 후 다시 안내드릴게요”로 답해요.', { area: true, req: true })}
        <div class="field"><label>태그</label><div class="chips">${R.chip('#환불', true)}${R.chip('#고객문의', true)}${R.chip('＋ 태그')}</div></div>
        <div class="field"><label>연결할 참고 문서 (선택)</label><div class="fileline">${ic('file')}<div class="fm"><b>환불 정책 2026.pdf</b><span>사무실 맥북 · 문서</span></div>${btn('빼기', 'ghost')}</div></div>`,
      left: R.saved('ok', '14:22'),
      actions: `${btn('닫기')}${btn('저장', 'primary')}`
    })),

    'knowledge-fail': () => CSS + libBg('know', R.win({
      title: '새 지식 남기기',
      desc: '직원이 일할 때 참고해요. 배운 점·피드백·결정을 짧게 적어 주세요.',
      body: `<div class="failbox" role="alert"><b>! 지식을 저장하지 못했어요</b><div class="small">사무실 맥북과 연결이 끊겨 지식 파일을 쓰지 못했어요(14:23). 적은 내용은 이 창에 그대로 남아 있어요. 맥북이 켜져 있는지 확인한 뒤 다시 시도해 주세요.</div>
          <div class="dact">${btn('다시 시도', 'secondary', { icon: 'retry' })}${btn('연결 상태 보기', 'ghost')}</div></div>
        <div class="field"><label>종류</label><div class="chips">${R.chip('배운 점')}${R.chip('피드백')}${R.chip('✓ 결정', true)}</div></div>
        ${R.field('제목', '환불 문구는 법무 확인 뒤 보내기', { req: true })}
        ${R.field('내용', '환불·보상 금액이 들어간 안내 문구는 법무 담당 확인을 받은 뒤 고객에게 보내요.', { area: true, req: true })}`,
      left: R.saved('fail'),
      actions: `${btn('닫기')}${btn('다시 시도', 'primary', { icon: 'retry' })}`
    })),

    'tool-add': () => CSS + toolBg(R.win({
      title: '서비스 연결하기 · 백서버',
      desc: '백서버가 일할 때 쓸 바깥 서비스를 골라요. 연결하기를 누르면 그 서비스 로그인 창이 열려요.',
      body: `${linked()}${svc('노션')}
        ${R.impact(['백서버가 노션 문서를 읽어요', '쓰기·지우기는 늘 승인 받음', '추가 요금 없음(노션 요금제 따름)'])}
        ${howAdv()}`,
      actions: `${btn('닫기')}${btn('노션 연결하기', 'primary', { icon: 'link' })}`
    })),

    'tool-error': () => CSS + toolBg(R.win({
      title: '서비스 연결하기 · 백서버',
      desc: '백서버가 일할 때 쓸 바깥 서비스를 골라요.',
      body: `<div class="failbox" role="alert"><b>! 사내 위키에 연결하지 못했어요</b><div class="small">30초 동안 사내 위키가 답하지 않았어요(14:31, 사무실 맥북에서 시도). 사내 위키에 먼저 로그인했는지 확인한 뒤 다시 시도해 주세요. 지금은 저장하지 않았어요.</div></div>
        ${linked(true)}${svc('사내 위키')}
        ${howAdv({ open: true, url: 'https://wiki.example.co.kr/mpc', err: '이 주소에서 답이 없어요. 주소 끝이 /mcp 인지 확인해 주세요', note: '직접 연결 설정 · 주소를 확인해 주세요' })}`,
      left: btn('저장만 하고 나중에 확인', 'ghost'),
      actions: `${btn('닫기')}${btn('다시 시도', 'primary', { icon: 'retry' })}`
    }))
  });
})();
