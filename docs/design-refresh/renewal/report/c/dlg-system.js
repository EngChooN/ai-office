// C · (A안과 같은 칸 구성, 모양은 c/kit.js·theme.css) 창: 새 버전·폰 연결·기기·기타. 저절로 뜨거나 버튼으로 여는 창 모음.
// 기본 창 560 / 긴 글 800 / 폰 아래 시트. 메뉴·녹화 막대는 화면을 덮지 않는 작은 판, 데모데이는 본문 자리에만 그린다(위 막대·아래 메뉴와 안 겹침).
(() => {
  const { ic, face, badge, btn, NAME } = R;

  const CSS = `<style>
  .dlg-system-ck{display:flex;gap:10px;align-items:flex-start;min-height:40px;padding:8px 0;font-size:14px;line-height:20px;min-width:0}
  .dlg-system-ck .box{width:20px;height:20px;border:1.5px solid var(--input);border-radius:4px;flex:none;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:800;color:var(--on-primary)}
  .dlg-system-ck.on .box{background:var(--primary);border-color:var(--primary)}
  .dlg-system-ck .ckm{flex:1;min-width:0}
  .dlg-system-ck small{display:block;color:var(--muted);font-size:12px;line-height:18px}
  .dlg-system-list{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:8px;font-size:14px;line-height:22px}
  .dlg-system-list li{display:flex;gap:8px;min-width:0}
  .dlg-system-list li>span:first-child{flex:none;width:20px;text-align:center;font-weight:700;color:var(--primary)}
  .dlg-system-list li.ok>span:first-child{color:var(--ok)}
  .dlg-system-list li.dim{color:var(--muted)}
  .dlg-system-list li.dim>span:first-child{color:var(--muted)}
  .dlg-system-notes h3{font-size:15px;line-height:22px;margin:0 0 8px}
  .dlg-system-notes p{margin:0 0 4px;color:var(--muted)}
  .dlg-system-lv{display:flex;flex-direction:column;align-items:center;text-align:center;gap:8px;padding:8px 0}
  .dlg-system-lv .n{width:88px;height:88px;border-radius:44px;background:var(--sel);color:var(--press);display:flex;flex-direction:column;align-items:center;justify-content:center;font-weight:800;font-size:28px;line-height:32px;border:3px solid var(--primary)}
  .dlg-system-lv .n small{font-size:12px;line-height:16px;font-weight:700}
  .dlg-system-gift{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,150px),1fr));gap:8px}
  .dlg-system-gift .stat b{display:block;font-size:15px;line-height:22px}
  .dlg-system-qr{display:grid;grid-template-columns:repeat(21,1fr);width:132px;aspect-ratio:1;background:#fff;padding:6px;border:1px solid var(--line);border-radius:8px;flex:none}
  .dlg-system-qr i{display:block}
  .dlg-system-qr i.b{background:#172033}
  .dlg-system-qr.old{opacity:.35}
  .dlg-system-code{font-size:28px;line-height:36px;font-weight:800;letter-spacing:4px;font-variant-numeric:tabular-nums}
  .dlg-system-veil{position:fixed;inset:0;z-index:29;background:rgba(0,0,0,.2)}
  .dlg-system-pop{position:fixed;z-index:30;left:0;right:0;bottom:0;background:var(--surface);border-radius:12px 12px 0 0;box-shadow:var(--shadow-win);padding:8px 8px 34px;display:flex;flex-direction:column}
  @media (min-width:768px){.dlg-system-pop{left:auto;bottom:auto;top:76px;right:16px;width:340px;border-radius:12px;padding:8px;border:1px solid var(--line)}}
  @media (min-width:1024px){.dlg-system-pop{right:24px;top:84px}}
  .dlg-system-mi{display:flex;align-items:center;gap:10px;min-height:56px;padding:8px 10px;border-radius:8px;border:0;background:none;text-align:left;font:inherit;color:var(--text);width:100%;min-width:0}
  .dlg-system-mi.on{background:var(--sel);box-shadow:inset 3px 0 0 var(--primary)}
  .dlg-system-mi .mm{flex:1;min-width:0}
  .dlg-system-mi .mm b{display:block;font-size:14px;line-height:20px}
  .dlg-system-mi .mm span{font-size:12px;line-height:18px;color:var(--muted)}
  .dlg-system-mi.act{min-height:48px;color:var(--primary);font-weight:600}
  .dlg-system-kbd{font-size:12px;line-height:18px;color:var(--muted);border:1px solid var(--line);border-radius:4px;padding:0 6px;flex:none}
  .dlg-system-rec{position:fixed;z-index:30;left:16px;right:16px;bottom:calc(98px + 12px);background:var(--surface);border:1px solid var(--line);border-left:4px solid var(--err);border-radius:12px;box-shadow:var(--shadow-win);padding:12px;display:flex;flex-direction:column;gap:8px}
  @media (min-width:768px){.dlg-system-rec{left:auto;right:24px;bottom:24px;width:380px}}
  .dlg-system-recdot{color:var(--err);font-weight:700}
  .dlg-system-area{position:relative;border:2px dashed var(--err);border-radius:10px;padding:4px}
  .dlg-system-area .lab{position:absolute;top:10px;left:10px;background:var(--err);color:#fff;font-size:12px;line-height:18px;font-weight:700;border-radius:4px;padding:1px 8px}
  .dlg-system-stagewrap{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;align-items:start}
  @media (min-width:1024px){.dlg-system-stagewrap{grid-template-columns:minmax(0,1fr) 300px;gap:24px}}
  .dlg-system-stage{background:#172033;color:#fff;border-radius:12px;padding:16px;display:flex;flex-direction:column;gap:16px;min-width:0}
  .dlg-system-stage .muted2{color:var(--line);font-size:12px;line-height:18px}
  .dlg-system-screen{border-radius:8px;overflow:hidden;max-width:720px;width:100%;align-self:center}
  .dlg-system-screen .pv-shot{aspect-ratio:16/9;border:0}
  .dlg-system-say{display:flex;gap:12px;align-items:flex-start;min-width:0}
  .dlg-system-say .sb{flex:1;min-width:0;background:var(--surface2);color:var(--text);border-radius:12px;border-top-left-radius:4px;padding:12px;font-size:14px;line-height:22px}
  .dlg-system-stage .btn.secondary{background:transparent;color:#fff;border-color:#8B97AD}
  .dlg-system-order .mrow .mm span{display:block}
  .dlg-system-drawer h2{font-size:18px;line-height:26px;margin:0}
  .dlg-system-errs .mrow{align-items:flex-start}
  .dlg-system-errs time{flex:none;width:44px;font-size:12px;line-height:20px;color:var(--muted)}
  </style>`;

  const ck = (on, label, sub = '') => `<div class="dlg-system-ck${on ? ' on' : ''}" role="checkbox" aria-checked="${on}"><span class="box">${on ? '✓' : ''}</span><div class="ckm">${label}${sub ? `<small>${sub}</small>` : ''}</div></div>`;
  const li = (mark, text, cls = '') => `<li class="${cls}"><span aria-hidden="true">${mark}</span><span>${text}</span></li>`;
  const qr = (cls = '') => {
    const n = 21;
    const inFinder = (x, y) => [[0, 0], [0, n - 7], [n - 7, 0]].some(([fx, fy]) => x - fx >= -1 && y - fy >= -1 && x - fx <= 7 && y - fy <= 7);
    let s = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let on;
      if (inFinder(x, y)) {
        const f = [[0, 0], [0, n - 7], [n - 7, 0]].find(([fx, fy]) => x - fx >= 0 && y - fy >= 0 && x - fx <= 6 && y - fy <= 6);
        if (!f) on = false; else { const dx = x - f[0], dy = y - f[1]; on = dx === 0 || dy === 0 || dx === 6 || dy === 6 || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4); }
      } else on = ((x * 7 + y * 13 + x * y) % 5) < 2;
      s += `<i${on ? ' class="b"' : ''}></i>`;
    }
    return `<div class="dlg-system-qr ${cls}" role="img" aria-label="휴대폰 연결용 QR 코드(예시)">${s}</div>`;
  };

  /* ---------- 뒤 화면 ---------- */
  const PEND = [
    { f: 'pyo', t: '결제 모듈 설치', k: '권한 승인', b: ['wait', '⏳ 승인 대기'], m: '표테스트 · 1시간 12분 기다림' },
    { f: 'baek', t: '홈페이지 검토', k: '결과 검토', b: ['info', '◎ 검토 대기'], m: '백서버 · 마감 오늘 18:00' }
  ];
  const todayBody = `<div class="split"><div class="list">${R.sec('처리 대기', 2, '내가 할 일', R.rows(PEND))}${R.sec('진행 중', 1, 'AI가 하는 일', R.rows([{ f: 'chae', t: '랜딩 시안 정리', b: ['info', '▶ 진행 중'], m: '채컬러 · 12분째' }]))}</div>
    <div class="detail"><section class="pane det"><div><div class="crumb">오늘의 업무 ${ic('chev', 12)} 처리 대기</div><h2 class="dt">결제 모듈 설치</h2><div class="dmeta">${badge('wait', '⏳ 승인 대기')}${face('pyo', 20)}<b>표테스트</b><span>· 1시간 12분 기다림</span></div></div><div class="quote">표테스트가 사무실 맥북에서 결제 모듈 설치 명령을 실행하려고 해요.</div></section></div></div>`;
  const today = (o = {}) => R.shell({ active: 'today', title: '오늘의 업무', sub: '12월 3일 목요일 · 예시 자료', actions: btn('새 업무', 'primary', { icon: 'plus' }), body: todayBody, ...o });
  const settings = (overlay) => R.shell({
    active: 'settings', title: '설정', sub: '앱 정보·업데이트 · 예시 자료', overlay,
    body: `${R.tabs([['일반'], ['연결'], ['앱 정보', null, true]])}
      <section class="pane pane-pad read"><div class="between"><div><b>현재 버전 1.10.1</b><div class="small muted">마지막 확인 오늘 14:02</div></div>${badge('info', '▲ 새 버전 1.11.0')}</div>
      <div class="dact">${btn('업데이트', 'primary')}${btn('지금 확인')}</div></section>`
  });

  R.page('dlg-system', {
    'new-version': () => CSS + today({ overlay: R.win({
      title: '새 버전 1.11.0이 나왔어요',
      desc: '지금 쓰는 버전은 1.10.1이에요. 업데이트는 약 1분 걸려요.',
      body: `<div class="dsec"><h3>이번에 달라지는 것</h3><ul class="dlg-system-list">
          ${li('✓', '오늘의 업무 첫 화면에서 처리 대기를 바로 처리해요')}
          ${li('✓', '결재 카드마다 ‘앞으로 자동 승인’ 버튼이 생겨요')}
          ${li('✓', '폰에서도 알림이 떠요')}</ul></div>
        <div class="hint">업데이트하면 앱이 한 번 다시 열려요. 직원이 하던 일과 작성 중인 글은 그대로 남아요.</div>`,
      left: btn('이 버전 건너뛰기', 'ghost'),
      actions: `${btn('설치 파일 직접 받기', 'secondary', { icon: 'download' })}${btn('지금 업데이트', 'primary')}`
    }) }),

    'update-confirm': () => CSS + settings(R.win({
      title: '업데이트하고 다시 열까요?',
      desc: '1.11.0 설치 파일을 받아 두었어요. 다시 열면 바로 새 버전이 돼요.',
      body: `<div><div class="progress"><i style="width:100%;background:var(--ok)"></i></div><div class="small" style="margin-top:4px;color:var(--ok);font-weight:600">✓ 설치 파일 받기 끝 · 84MB</div></div>
        <div class="dsec"><h3>다시 열 때 이렇게 돼요</h3><ul class="dlg-system-list">
          ${li('▶', '일하는 중인 직원 2명(채컬러, 백서버) — 잠깐 멈췄다가 이어서 해요')}
          ${li('✓', '작성 중인 업무 지시 1건 — 임시 저장됨 · 14:20', 'ok')}
          ${li('✓', '폰 연결 — 다시 열리면 저절로 이어져요', 'ok')}</ul></div>`,
      actions: `${btn('닫기')}${btn('업데이트하고 다시 열기', 'primary')}`
    })),

    'whats-new': () => CSS + today({ overlay: R.win({
      wide: true, title: '1.11.0에서 새로워진 점', desc: '12월 3일 업데이트 · 이 창은 버전마다 한 번만 떠요.',
      body: `<div class="dlg-system-notes stack">
          <div><h3>첫 화면이 ‘오늘의 업무’로 바뀌었어요</h3><p>대표님이 처리할 일(실패 → 승인·질문 → 마감 순)이 맨 위에 모여요. 사무실 지도는 오른쪽 현황과 ‘사무실 보기’에서 그대로 볼 수 있어요.</p>
            <div class="pvs"><div class="pv"><div class="pv-shot"><i class="n"></i><i class="h"></i><i class="l"></i><i class="l s"></i></div><div class="pv-cap"><b>PC 첫 화면</b><span>목록 + 상세 + 현황</span></div></div><div class="pv"><div class="pv-shot m"><div class="frame"><i class="n" style="height:8%;background:#172033"></i><i style="flex:1;background:linear-gradient(120deg,#8BDFBD,#2E8C6E)"></i></div></div><div class="pv-cap"><b>폰 첫 화면</b><span>처리 대기 3건 먼저</span></div></div></div></div>
          <div><h3>결과는 ‘보고·결과물’ 한곳에</h3><p>업무별 결과·보고·첨부·관련 대화를 묶어 보여 줘요. 파일이 어느 기기에 있는지도 함께 보여요.</p></div>
          <div><h3>버튼 이름을 맞췄어요</h3><p>승인 · 반려 · 검토 완료 · 다시 요청 · 다시 시도처럼 같은 일은 어디서나 같은 이름이에요. 새 버전 창의 ‘나중에’는 실제 동작에 맞게 ‘이 버전 건너뛰기’로 바꿨어요.</p></div>
          <div><h3>고친 문제 12개</h3><p>폰에서 알림이 안 뜨던 문제, 데모데이 발표장이 위 막대를 가리던 문제, 직원 내보내기가 끝나면 경고창이 뜨던 문제 등을 고쳤어요.</p></div>
        </div>`,
      left: btn('전체 업데이트 이력', 'ghost'),
      actions: btn('닫기', 'primary')
    }) }),

    levelup: () => CSS + today({ overlay: R.win({
      title: '회사가 Lv.5가 됐어요',
      desc: '이번 주 끝낸 업무 32건으로 경험치를 다 채웠어요.',
      body: `<div class="dlg-system-lv"><div class="n" aria-label="레벨 5"><small>LEVEL</small>5</div><b>★ AI Office 주식회사 · Lv.4 → Lv.5</b><span class="small muted">다음 레벨까지 업무 40건</span></div>
        <div class="dlg-system-gift">
          <div class="stat"><span>받은 보상</span><b>${ic('coin', 16)} 회사 자금 +500</b></div>
          <div class="stat"><span>상점에 새로 열림</span><b>회의 테이블 · 화분 2종</b></div>
          <div class="stat"><span>사무실</span><b>책상 1자리 늘어남</b></div></div>`,
      actions: `${btn('사무실 보기')}${btn('상점 가기', 'primary', { icon: 'shop' })}`
    }) }),

    'phone-changed': () => CSS + today({ overlay: R.win({
      title: '휴대폰 연결이 바뀌었어요',
      desc: '더 안전한 연결 방식으로 바꿨어요. 폰 앱에서 새 QR을 한 번만 다시 찍어 주세요.',
      body: `${R.banner('wait', '⏳ 지금은 폰에서 이 PC를 볼 수 없어요', '갤럭시 폴드 · 마지막 연결 오늘 13:40')}
        <div class="hstack" style="gap:16px;align-items:flex-start">${qr('old')}<ol class="dlg-system-list grow" style="list-style:none">
          ${li('1', '아래 ‘QR 다시 만들기’를 눌러요')}
          ${li('2', '폰 앱에서 ‘새 QR 찍기’를 눌러요')}
          ${li('3', 'PC 화면의 새 QR을 비추면 끝이에요')}</ol></div>
        <div class="small muted">예전 QR(흐리게 보이는 것)은 더 이상 쓸 수 없어요.</div>`,
      actions: `${btn('닫기')}${btn('QR 다시 만들기', 'primary', { icon: 'retry' })}`
    }) }),

    'pc-switch': () => CSS + today({
      actions: `<button class="btn secondary" aria-expanded="true">${ic('pc', 16)}사무실 맥북 ${ic('down', 16)}</button>${btn('새 업무', 'primary', { icon: 'plus' })}`,
      phoneActions: `<button class="iconbtn" aria-label="PC 바꾸기 · 지금 사무실 맥북" aria-expanded="true">${ic('pc')}</button><button class="iconbtn" aria-label="찾기">${ic('search')}</button>`,
      overlay: `<div class="dlg-system-veil"></div><div class="dlg-system-pop" role="menu" aria-label="PC 바꾸기">
          <div class="grab ph-only"></div>
          <div class="lbl-s" style="padding:4px 10px 0">어느 PC의 사무실을 볼까요?</div>
          <button class="dlg-system-mi on" role="menuitemradio" aria-checked="true">${ic('pc')}<span class="mm"><b>사무실 맥북 · 이 PC</b><span>✓ 지금 보는 중 · 처리 대기 3</span></span><span class="dlg-system-kbd pc-only">⌘0</span></button>
          <button class="dlg-system-mi" role="menuitemradio" aria-checked="false">${ic('pc')}<span class="mm"><b>집 윈도우 PC</b><span>⏳ 처리 대기 2 · 켜져 있음</span></span><span class="dlg-system-kbd pc-only">⌘1</span></button>
          <button class="dlg-system-mi" role="menuitemradio" aria-checked="false">${ic('pc')}<span class="mm"><b>디자인실 맥미니</b><span style="color:var(--err)">! 연결 끊김 · 어제 18:02부터</span></span><span class="dlg-system-kbd pc-only">⌘2</span></button>
          <hr class="divider" style="margin:4px 0">
          <button class="dlg-system-mi act" role="menuitem">${ic('plus', 18)}새 PC 연결</button>
          <button class="dlg-system-mi act" role="menuitem">${ic('gear', 18)}연결한 PC 관리</button>
        </div>`
    }),

    'device-wizard': () => CSS + settings(R.win({
      steps: [4, 4, '연결'],
      title: '새 PC 연결 · 집 윈도우 PC',
      desc: '집 윈도우 PC의 AI Office에서 아래 코드를 넣으면 연결돼요.',
      body: `<dl class="kv"><dt>연결할 것</dt><dd>다른 PC(직원이 그 PC에서 일해요)</dd><dt>그 PC 위치</dt><dd>집 · 다른 인터넷</dd><dt>연결한 PC</dt><dd>2대 / 최대 3대</dd></dl>
        <div class="card" style="display:flex;flex-direction:column;gap:8px"><div class="lbl-s" style="margin:0">연결 코드 · 남은 시간 4:32</div>
          <div class="between"><span class="dlg-system-code" aria-label="연결 코드 482 913">482 913</span>${btn('연결 정보 복사', 'secondary', { icon: 'link' })}</div>
          <div class="small muted">집 PC에서: AI Office › 설정 › 연결 › 받는 쪽 › 직접 입력</div></div>
        <div class="dsec"><h3>진행</h3><ul class="dlg-system-list">
          ${li('✓', '코드 만들기', 'ok')}${li('▶', '집 윈도우 PC가 코드를 넣기를 기다리는 중…')}${li('○', '연결 확인하고 이름 붙이기', 'dim')}</ul><div class="why">집 PC와 연결되면 ‘완료’를 누를 수 있어요.</div></div>`,
      left: btn('‹ 이전', 'ghost'),
      actions: `${btn('닫기')}${btn('완료', 'primary', { disabled: true })}`
    })),

    'scene-export': () => CSS + R.shell({
      active: 'office', title: '사무실 보기', sub: '직원 4명 · 일하는 중 2 · 예시 자료',
      actions: `${btn('장면 내보내기', 'secondary', { icon: 'download', disabled: true })}`,
      body: `<div class="dlg-system-area"><span class="lab">● 녹화 중인 영역</span>${R.map('tall')}</div>
        <div class="hstack small muted"><span>▶ 일하는 중 2</span><span>⏳ 확인 필요 1</span><span>쉬는 중 1</span></div>`,
      overlay: `<div class="dlg-system-rec" role="status" aria-label="사무실 장면 녹화">
          <div class="between"><b><span class="dlg-system-recdot">● 녹화 중</span> 0:12 / 최대 1:00</b>${badge('neutral', '말풍선 글 가림')}</div>
          <div class="progress"><i style="width:20%;background:var(--err)"></i></div>
          <div class="small muted">저장 위치: 사진 › AI Office · 멈추면 영상으로 만들어요(약 10초)</div>
          <div class="hstack" style="justify-content:flex-end">${btn('그만두기', 'ghost')}${btn('멈추고 저장', 'primary', { icon: 'pause' })}</div>
        </div>`
    }),

    demoday: () => CSS + R.shell({
      active: 'office', title: '데모데이 발표장', sub: '오늘 끝낸 결과를 직원이 차례로 발표해요 · 예시 자료',
      back: '사무실', phoneTitle: '데모데이',
      actions: btn('사무실로 돌아가기', 'secondary', { icon: 'back' }),
      body: `<div class="dlg-system-stagewrap">
          <section class="dlg-system-stage" aria-label="발표 무대">
            <div class="between"><div><span class="badge info">▶ 2/5번째 발표</span><div class="muted2" style="margin-top:4px">채컬러 · 랜딩 시안 정리 · 오늘 14:05 완료</div></div>${btn('스크린 크게 보기', 'secondary', { icon: 'eye' })}</div>
            <div class="dlg-system-screen"><div class="pv-shot"><i class="n"></i><i class="h"></i><i class="l"></i><i class="l s"></i><i class="b"></i></div></div>
            <div class="dlg-system-say">${face('chae', 48)}<div class="sb"><b>채컬러</b><div>시안 3종의 색과 글자 크기를 맞췄어요. 버튼 글자 대비를 4.5:1 넘게 올렸고, 폰에서 제목이 두 줄로 넘어가지 않게 줄였어요.</div><div class="small muted" style="margin-top:4px">말 2/4</div></div></div>
            <div class="hstack">${btn('다음 말 보기', 'primary')}${btn('박수 👏 3', 'secondary')}${btn('오늘의 MVP ★', 'secondary')}</div>
          </section>
          <aside class="stack">
            <section class="pane dlg-system-order"><div class="sh"><h2>발표 순서 <span class="n">5</span></h2></div><div class="pane-pad" style="padding-top:4px">
              ${[['baek', '홈페이지 검토', '✓ 발표 끝'], ['chae', '랜딩 시안 정리', '▶ 발표 중'], ['ryu', '주간 매출 요약', '다음 차례'], ['pyo', '로그인 화면 검사', '기다리는 중'], ['baek', '서버 로그 정리', '기다리는 중']].map(([f, t, s]) => `<div class="mrow">${face(f, 28)}<div class="mm"><b>${t}</b><span>${NAME[f]} · ${s}</span></div></div>`).join('')}
            </div></section>
            <section class="pane pane-pad stack" style="gap:8px"><b>한마디 남기기</b><div class="inp"><span class="ph">예: 색 맞춘 거 좋아요</span></div><div class="between"><span class="small muted">발표가 끝나면 채컬러에게 전해져요</span>${btn('보내기', 'primary', { icon: 'send' })}</div></section>
          </aside></div>`
    }),

    feedback: () => CSS + today({ overlay: R.win({
      title: '피드백 보내기',
      desc: '최근 오류 기록 3건이 있어요. 함께 보내면 원인을 더 빨리 찾을 수 있어요.',
      body: `${ck(true, '오류 기록 함께 보내기 · 3건', '오류 이름과 시각만 보내요. 대화 글과 파일 내용은 보내지 않아요.')}
        <div class="dlg-system-errs card" style="padding:4px 16px">
          ${[['14:31', '연결 도구 확인 시간 초과 · 사내 위키'], ['13:53', '메일 보내기 멈춤 · 로그인 만료'], ['어제', '결과물 미리보기를 열지 못함 · 파일 없음']].map(([t, m]) => `<div class="mrow"><time>${t}</time><div class="mm"><b>${m}</b></div>${badge('err', '! 오류')}</div>`).join('')}</div>
        <div class="hint">‘피드백 쓰러 가기’를 누르면 인터넷 창에서 피드백 쓰는 곳이 열려요.</div>`,
      actions: `${btn('닫기')}${btn('피드백 쓰러 가기', 'primary', { icon: 'send' })}`
    }) }),

    help: () => CSS + R.shell({
      active: 'inbox', title: '결재함', sub: '승인 대기 4 · 예시 자료',
      actions: `<button class="iconbtn" aria-label="도움말" aria-expanded="true">${ic('help')}</button>`,
      body: R.sec('승인 대기', 4, '오래된 순', R.rows([PEND[0], { f: 'baek', t: '서버 재시작', k: '권한 승인', b: ['wait', '⏳ 승인 대기'], m: '백서버 · 40분 기다림' }])),
      overlay: `<div class="dlg-system-veil"></div><aside class="drawer dlg-system-drawer" role="dialog" aria-label="도움말">
          <div class="grab ph-only"></div>
          <div class="between"><h2>도움말</h2><button class="iconbtn" aria-label="닫기">${ic('close')}</button></div>
          <div class="card" style="background:var(--surface2);border:0"><div class="lbl-s">지금 화면 · 결재함</div><div>직원이 허락을 구하는 일이 모여요. ‘승인’하면 일이 이어지고, ‘반려’하면 이유와 함께 돌려보내요.</div></div>
          <div><div class="lbl-s">연습해 보기 · AI 사용량 없음</div>
            <div class="mrow">${ic('today')}<div class="mm"><b>업무 맡기기</b><span>약 2분</span></div>${badge('ok', '✓ 해 봤어요')}</div>
            <div class="mrow">${ic('meeting')}<div class="mm"><b>회의 열기</b><span>약 3분</span></div>${btn('시작', 'secondary')}</div></div>
          <div><div class="lbl-s">더 알아보기</div>
            <div class="mrow">${ic('eye')}<div class="mm"><b>화면 둘러보기</b><span>6곳 · 결과물·지식 포함</span></div>${ic('chev', 16)}</div>
            <div class="mrow">${ic('sparkle')}<div class="mm"><b>처음 힌트 다시 보기</b><span>꺼 둔 힌트를 다시 켜요</span></div>${ic('chev', 16)}</div>
            <div class="mrow">${ic('book')}<div class="mm"><b>처음 안내 다시 보기</b><span>환영 → 계정 연결 → 연습</span></div>${ic('chev', 16)}</div></div>
          <div class="hint ph-only">폰에서는 연습을 할 수 없어요. 연습은 PC 화면에서 해 주세요.</div>
        </aside>`
    }),

    'path-sheet': () => CSS + R.shell({
      active: 'staff', title: '백서버 · 작업 폴더', sub: '직원·조직 › 백서버 · 예시 자료', back: '직원',
      body: `<section class="pane pane-pad read"><div class="lbl-s">작업 폴더</div><div class="between"><span>지정 안 함</span>${btn('폴더 지정')}</div></section>`,
      overlay: R.win({
        title: '작업 폴더 고르기',
        desc: '백서버가 파일을 읽고 쓰는 폴더예요. 사무실 맥북 안의 경로를 적거나 최근 폴더에서 골라 주세요.',
        body: `${R.field('폴더 경로', '/Users/office/projects/homepage', { help: '✓ 있는 폴더예요 · 사무실 맥북' })}
          <div><div class="lbl-s">최근 폴더</div><div class="card" style="padding:4px 16px">
            ${[['homepage', '/Users/office/projects/homepage', true], ['landing-2027', '/Users/office/projects/landing-2027'], ['문서', '/Users/office/Documents']].map(([n, p, on]) => `<div class="mrow" role="radio" aria-checked="${!!on}">${ic('results')}<div class="mm"><b>${n}</b><span style="overflow-wrap:anywhere">${p}</span></div>${on ? badge('info', '✓ 고름') : ''}</div>`).join('')}
          </div></div>`,
        actions: `${btn('닫기')}${btn('저장', 'primary')}`
      })
    })
  });
})();
