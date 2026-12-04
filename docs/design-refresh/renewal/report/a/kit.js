// A 오늘의 데스크 — 부품 함수 모음. 페이지 파일(a/<page>.js)은 이 함수들로 칸을 그린다.
// 모든 함수는 HTML 문자열을 돌려준다. 예시 자료(이름·시간·건수)는 시연용이다.
(() => {
  const R = window.R;

  /* ---------- 아이콘 ---------- */
  const IC = {
    today: '<path d="M3.5 9.5 10 4l6.5 5.5V16a.5.5 0 0 1-.5.5H4a.5.5 0 0 1-.5-.5z"/><path d="M8 16.5v-4h4v4"/>',
    chat: '<path d="M3.5 4.5h13v9h-7l-4 3v-3h-2z"/>',
    board: '<rect x="3.5" y="4.5" width="3.5" height="11" rx=".5"/><rect x="8.25" y="4.5" width="3.5" height="7.5" rx=".5"/><rect x="13" y="4.5" width="3.5" height="9.5" rx=".5"/>',
    inbox: '<rect x="3.5" y="3.5" width="13" height="13" rx="2"/><path d="m6.5 10 2.5 2.5 4.5-5"/>',
    results: '<path d="M3.5 5.5h4.5l1.5 1.5h7v9h-13z"/>',
    more: '<circle cx="5" cy="10" r="1.2" fill="currentColor"/><circle cx="10" cy="10" r="1.2" fill="currentColor"/><circle cx="15" cy="10" r="1.2" fill="currentColor"/>',
    search: '<circle cx="9" cy="9" r="5"/><path d="m13 13 3.5 3.5"/>',
    back: '<path d="M12.5 4.5 7 10l5.5 5.5"/>',
    file: '<path d="M5.5 3.5h6l3 3v10h-9z"/><path d="M11.5 3.5v3h3"/>',
    chev: '<path d="m8 5 5 5-5 5"/>',
    down: '<path d="m5 8 5 5 5-5"/>',
    plus: '<path d="M10 4.5v11M4.5 10h11"/>',
    close: '<path d="m5 5 10 10M15 5 5 15"/>',
    check: '<path d="m4.5 10.5 3.5 3.5 7.5-8"/>',
    alert: '<path d="M10 3.5 17 16H3z"/><path d="M10 8.5v3.5M10 14.2v.1"/>',
    bell: '<path d="M5.5 13.5V9a4.5 4.5 0 0 1 9 0v4.5l1.5 1.5h-12z"/><path d="M8.5 17h3"/>',
    sparkle: '<path d="M10 3.5 11.6 8.4 16.5 10l-4.9 1.6L10 16.5l-1.6-4.9L3.5 10l4.9-1.6z"/>',
    office: '<path d="M3.5 16.5v-9l6.5-4 6.5 4v9z"/><path d="M7.5 16.5v-4h5v4"/>',
    people: '<circle cx="7.5" cy="7.5" r="2.5"/><circle cx="13.5" cy="8.5" r="2"/><path d="M3 16c.5-3 2.3-4.5 4.5-4.5S11.5 13 12 16M12.5 12.3c2 0 3.6 1.2 4 3.7"/>',
    meeting: '<rect x="3.5" y="5.5" width="13" height="8" rx="1"/><path d="M7 16.5h6M10 13.5v3"/>',
    calendar: '<rect x="3.5" y="4.5" width="13" height="12" rx="1.5"/><path d="M3.5 8.5h13M7 3v3M13 3v3"/>',
    book: '<path d="M4 4.5h5a1.5 1.5 0 0 1 1.5 1.5v10.5A1.5 1.5 0 0 0 9 15H4zM16 4.5h-5A1.5 1.5 0 0 0 9.5 6v10.5A1.5 1.5 0 0 1 11 15h5z"/>',
    shop: '<path d="M4 7.5h12l-1 9H5z"/><path d="M7.5 7.5V6a2.5 2.5 0 0 1 5 0v1.5"/>',
    gear: '<circle cx="10" cy="10" r="2.5"/><path d="M10 3v2M10 15v2M3 10h2M15 10h2M5 5l1.4 1.4M13.6 13.6 15 15M15 5l-1.4 1.4M6.4 13.6 5 15"/>',
    pause: '<path d="M7.5 5v10M12.5 5v10"/>',
    play: '<path d="M6.5 4.5v11l9-5.5z"/>',
    retry: '<path d="M15.5 10a5.5 5.5 0 1 1-1.6-3.9"/><path d="M15.5 4v3.5H12"/>',
    clip: '<path d="m15 9.5-5.3 5.3a3.3 3.3 0 0 1-4.7-4.7l5.6-5.6a2.2 2.2 0 0 1 3.1 3.1L8.2 13.1a1.1 1.1 0 0 1-1.6-1.6l5-5"/>',
    send: '<path d="m3.5 10 13-6-4.5 13-2.5-5.5z"/>',
    filter: '<path d="M3.5 5h13l-5 6v5l-3-1.5V11z"/>',
    phone: '<rect x="6" y="2.5" width="8" height="15" rx="1.5"/><path d="M9 15h2"/>',
    pc: '<rect x="3" y="4" width="14" height="9" rx="1"/><path d="M7 16.5h6M10 13v3.5"/>',
    star: '<path d="m10 3.5 2 4.3 4.6.5-3.4 3.1 1 4.6L10 13.6 5.8 16l1-4.6-3.4-3.1 4.6-.5z"/>',
    coin: '<circle cx="10" cy="10" r="6.5"/><path d="M10 6.5v7M8 8.5h3a1 1 0 0 1 0 2H9a1 1 0 0 0 0 2h3"/>',
    help: '<circle cx="10" cy="10" r="6.5"/><path d="M8.3 8.2a1.8 1.8 0 1 1 2.5 1.7c-.5.2-.8.6-.8 1.1v.5M10 13.8v.1"/>',
    menu: '<path d="M4 6h12M4 10h12M4 14h12"/>',
    lock: '<rect x="5" y="9" width="10" height="7.5" rx="1"/><path d="M7 9V7a3 3 0 0 1 6 0v2"/>',
    wifi: '<path d="M3 8a10 10 0 0 1 14 0M5.5 10.8a6.5 6.5 0 0 1 9 0M8 13.5a3 3 0 0 1 4 0"/><circle cx="10" cy="16" r=".8" fill="currentColor"/>',
    edit: '<path d="m13.5 4 2.5 2.5L8 14.5l-3.3.8.8-3.3z"/>',
    trash: '<path d="M4.5 6h11M8 6V4.5h4V6M6 6l.7 10h6.6L14 6"/>',
    link: '<path d="M8.5 11.5a3 3 0 0 0 4.2 0l2.6-2.6a3 3 0 0 0-4.2-4.2l-1 1M11.5 8.5a3 3 0 0 0-4.2 0l-2.6 2.6a3 3 0 0 0 4.2 4.2l1-1"/>',
    download: '<path d="M10 3.5v9M6 9l4 4 4-4M4 16.5h12"/>',
    eye: '<path d="M2.5 10s2.8-5 7.5-5 7.5 5 7.5 5-2.8 5-7.5 5-7.5-5-7.5-5z"/><circle cx="10" cy="10" r="2"/>'
  };
  // 메뉴 아이콘: 4차 애플식 시안과 같은 24칸·선 1.8. on이면 채운 모양(폰 아래 메뉴 선택)
  const NAV_IC = {
    today: { o: '<path d="M3.5 10.6 12 3.6l8.5 7V20.5h-5.6v-6.2H9.1v6.2H3.5z"/>', f: '<path fill="currentColor" d="M3.5 10.6 12 3.6l8.5 7V20.5h-5.6v-6.2H9.1v6.2H3.5z"/>' },
    chat: { o: '<path d="M12 4c4.7 0 8.5 3.1 8.5 7s-3.8 7-8.5 7c-1 0-2-.1-2.9-.4L4.6 19.6l1.6-3.8C4.5 14.5 3.5 12.8 3.5 11c0-3.9 3.8-7 8.5-7z"/>', f: '<path fill="currentColor" d="M12 4c4.7 0 8.5 3.1 8.5 7s-3.8 7-8.5 7c-1 0-2-.1-2.9-.4L4.6 19.6l1.6-3.8C4.5 14.5 3.5 12.8 3.5 11c0-3.9 3.8-7 8.5-7z"/>' },
    board: { o: '<rect x="3.5" y="3.5" width="6.5" height="6.5" rx="2"/><rect x="14" y="3.5" width="6.5" height="6.5" rx="2"/><rect x="3.5" y="14" width="6.5" height="6.5" rx="2"/><rect x="14" y="14" width="6.5" height="6.5" rx="2"/>', f: '<g fill="currentColor" stroke="none"><rect x="2.6" y="2.6" width="8.3" height="8.3" rx="2.6"/><rect x="13.1" y="2.6" width="8.3" height="8.3" rx="2.6"/><rect x="2.6" y="13.1" width="8.3" height="8.3" rx="2.6"/><rect x="13.1" y="13.1" width="8.3" height="8.3" rx="2.6"/></g>' },
    inbox: { o: '<path d="M3.5 13.5 6 5.5h12l2.5 8v5.5a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1z"/><path d="M3.5 13.5h5l1 2.5h5l1-2.5h5"/>', f: '<path fill="currentColor" d="M3.5 13.5 6 5.5h12l2.5 8v5.5a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1z"/><path stroke="#fff" d="M5.5 13.5h3l1 2.5h5l1-2.5h3"/>' },
    results: { o: '<path d="M6.5 3.5h7L18 8v12.5H6.5z"/><path d="M13.5 3.5V8H18"/>', f: '<path fill="currentColor" d="M6.5 3.5h7L18 8v12.5H6.5z"/>' },
    more: { o: '<circle cx="12" cy="12" r="8.5"/><circle cx="8" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="16" cy="12" r="1.2" fill="currentColor" stroke="none"/>', f: '<circle fill="currentColor" cx="12" cy="12" r="8.5"/><circle cx="8" cy="12" r="1.2" fill="#fff" stroke="none"/><circle cx="12" cy="12" r="1.2" fill="#fff" stroke="none"/><circle cx="16" cy="12" r="1.2" fill="#fff" stroke="none"/>' },
    plus: { o: '<path d="M12 5v14M5 12h14"/>' }
  };
  R.navIc = (n, on = false, s = 22) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${on && NAV_IC[n].f ? NAV_IC[n].f : NAV_IC[n].o}</svg>`;
  R.ic = (n, s = 20) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n] || IC.file}</svg>`;

  /* ---------- 직원 (지금 앱 그림 그대로) ---------- */
  R.NAME = { ryu: '류데이터', baek: '백서버', chae: '채컬러', pyo: '표테스트' };
  R.ROLE = { ryu: '데이터 분석', baek: '서버·기능 개발', chae: '디자이너', pyo: '검수 담당' };
  R.STAFF = ['ryu', 'baek', 'chae', 'pyo'];
  R.face = (k, s = 32) => `<span class="av" style="width:${s}px;height:${s}px"><img src="${R.asset(`face-${k}.png`)}" alt="${R.NAME[k]}" width="${s}" height="${s}"></span>`;
  R.faces = (keys, s = 24) => `<span class="faces">${keys.map((k) => R.face(k, s)).join('')}</span>`;
  R.map = (cls = '') => `<img class="map ${cls}" src="${R.asset('office-map.webp')}" alt="사무실 지도: 직원 자리와 가구가 보이는 픽셀 사무실">`;

  /* ---------- 작은 부품 ---------- */
  // kind: ok(✓ 완료) / wait(⏳ 승인 대기) / err(! 실패) / info(▶ 진행 중) / neutral
  R.badge = (kind, text) => `<span class="badge ${kind}">${text}</span>`;
  R.count = (n, label = '미처리') => (n ? `<span class="count" aria-label="${label} ${n}건">${n > 99 ? '99+' : n}</span>` : '');
  // kind: primary / secondary / danger / ghost. o.icon, o.lg, o.block, o.disabled, o.busy
  R.btn = (text, kind = 'secondary', o = {}) => {
    const cls = ['btn', kind, o.lg && 'lg', o.block && 'block', o.disabled && 'is-disabled', o.busy && 'is-busy'].filter(Boolean).join(' ');
    const inner = o.busy ? `<span class="spin"${kind === 'primary' ? '' : ' style="border-color:var(--line);border-top-color:var(--primary)"'}></span>${text}` : `${o.icon ? R.ic(o.icon, 16) : ''}${text}`;
    return `<button class="${cls}"${o.disabled ? ' disabled' : ''}>${inner}</button>`;
  };
  R.chip = (text, on = false) => `<span class="fchip${on ? ' on' : ''}">${text}</span>`;
  // 세그먼트(iOS): 서로 바꿔 고르는 2~3개. items: [[글자, 선택?], …]
  R.seg = (items, label = '거르기') => `<div class="seg" role="group" aria-label="${label}">${items.map(([t, on]) => `<button class="tab" aria-pressed="${on ? 'true' : 'false'}">${t}</button>`).join('')}</div>`;
  R.tabs = (items, o = {}) => `<div class="tabs${o.phone ? ' tph' : ''}" role="tablist">${items.map(([t, n, on]) => `<button class="tab${on ? ' on' : ''}" role="tab">${t}${n != null ? ` <span class="n">${n}</span>` : ''}</button>`).join('')}</div>`;
  R.sec = (title, n, note, inner, o = {}) => `<section class="pane"${o.style ? ` style="${o.style}"` : ''}><div class="sh"><h2>${title}${n != null ? ` <span class="n">${n}</span>` : ''}</h2>${note ? `<span class="note">${note}</span>` : ''}</div>${inner}</section>`;
  R.saved = (state = 'ok', at = '14:20') => ({
    ok: `<span class="saved">✓ 임시 저장됨 · ${at}</span>`,
    busy: '<span class="saved busy">저장 중…</span>',
    fail: '<span class="saved fail">! 임시 저장 실패 · 다시 시도</span>'
  })[state];

  // 목록 줄: { f:얼굴, t:제목, k:필요한 행동, b:[kind,text], m:보조 줄, sel }
  R.row = (p) => `<div class="row${p.sel ? ' sel' : ''}" role="button" tabindex="0">
      ${p.f ? R.face(p.f, 32) : ''}
      <div class="rm"><div class="rt"><b>${p.t}</b>${p.k ? `<span class="k"> · ${p.k}</span>` : ''}</div>
        <div class="rmeta">${p.b ? R.badge(p.b[0], p.b[1]) : ''}<span>${p.m || ''}</span></div></div>
      ${p.right || `<span class="go">${R.ic('chev', 16)}</span>`}</div>`;
  R.rows = (list) => `<div class="rows">${list.map(R.row).join('')}</div>`;

  // 빈 상태: { f, title, desc, action }
  R.empty = (o) => `<div class="empty">${o.f ? R.face(o.f, 48) : ''}<h4>${o.title}</h4>${o.desc ? `<p>${o.desc}</p>` : ''}${o.action || ''}</div>`;

  // 불러오는 중: 회색 줄 n개 + 글자 안내
  R.skRows = (n = 4) => `<div class="rows" aria-hidden="true">${Array.from({ length: n }, () => `<div class="row"><span class="sk av"></span><div class="rm" style="display:flex;flex-direction:column;gap:8px"><span class="sk l"></span><span class="sk s"></span></div></div>`).join('')}</div>`;
  R.loading = (text = '불러오는 중…') => `<div class="loading-note" role="status">${text}</div>`;

  // 알림(토스트): { kind:'ok'|'err', title, desc, actions }
  // 넓은 PC(1024 이상)는 오른쪽 아래에 뜨는 알림. 폰·태블릿은 가리지 않게 본문 맨 위(창이면 창 본문 맨 위)에 자리를 차지하는 띠로 바뀐다
  // (태블릿은 본문이 좁아 뜨는 알림이 설명을 덮음, 이디자 §14-7):
  // R.toast가 띠 내용을 R._toasts에 맡겨 두면, 다음에 부르는 R.win 또는 R.shell이 가져가 그린다.
  const toastBox = (o) => `<div class="toast${o.kind === 'err' ? ' err' : ''}" role="status"><span class="ti">${o.kind === 'err' ? '!' : '✓'}</span>
      <div class="tb"><b>${o.title}</b>${o.desc ? `<span>${o.desc}</span>` : ''}${o.actions ? `<div class="ta">${o.actions}</div>` : ''}</div>
      <button class="x" aria-label="닫기">×</button></div>`;
  R._toasts = [];
  R.toast = (o) => {
    R._toasts.push(`<div class="toast-band">${toastBox(o)}</div>`);
    return `<div class="toast-host pc-wide-only">${toastBox(o)}</div>`;
  };
  const takeToasts = () => R._toasts.splice(0).join('');
  // 띠: kind wait/err/info/ok
  R.banner = (kind, title, desc = '', actions = '') => `<div class="banner ${kind}" role="status"><div class="bm"><b>${title}</b>${desc ? `<span>${desc}</span>` : ''}</div>${actions ? `<div class="ba">${actions}</div>` : ''}</div>`;

  // 창: { title, desc, body, actions(오른쪽), left(왼쪽 보조), wide, steps:[현재, 전체, 이름] }
  R.win = (o) => `<div class="overlay"><div class="dlg${o.wide ? ' wide' : ''}" role="dialog" aria-modal="true" aria-label="${o.title}">
      <div class="dh"><div class="grab"></div>${o.steps ? `<div class="steps">${Array.from({ length: o.steps[1] }, (_, i) => `<i class="${i < o.steps[0] ? 'on' : ''}"></i>`).join('')}<span>${o.steps[0]}/${o.steps[1]} ${o.steps[2] || ''}</span></div>` : ''}<h2>${o.title}</h2>${o.desc ? `<p>${o.desc}</p>` : ''}</div>
      <div class="db">${takeToasts()}${o.body || ''}</div>
      ${o.actions || o.left ? `<div class="da">${o.left || ''}${o.left ? '<span class="sp"></span>' : ''}${o.actions || ''}</div>` : ''}</div></div>`;
  R.field = (label, value = '', o = {}) => `<div class="field"><label>${label}${o.req ? ' (필수)' : ''}</label>${o.area ? `<div class="inp area${o.error ? ' is-error' : ''}">${value || `<span class="ph">${o.ph || ''}</span>`}</div>` : `<div class="inp${o.error ? ' is-error' : ''}${o.disabled ? ' is-disabled' : ''}">${value || `<span class="ph">${o.ph || ''}</span>`}</div>`}${o.error ? `<div class="help err">${o.error}</div>` : o.help ? `<div class="help">${o.help}</div>` : ''}</div>`;
  // 입력창 왼쪽 ＋: 파일 붙이기·매뉴얼대로 시키기·(고급) 명령어 목록 (fill-spec §2)
  // o.hint: 입력창 아래 키 안내(fill-spec §4-4). PC와 폰 문구가 다름
  // 대화방 입력 줄(단체방·빠른 대화 공통). o: { ph, mode(전달 방식 글자, false면 없음), menu(＋ 눌림), disabled, hint }
  R.roomInput = (o = {}) => `<div class="chat-comp"><button class="iconbtn${o.menu ? ' on' : ''}" aria-label="더 하기: 파일·매뉴얼·명령어" aria-haspopup="menu"${o.menu ? ' aria-expanded="true"' : ''}>${R.ic('plus')}</button>
      <div class="chat-inp"><span class="ph">${o.ph || '방에 메시지 보내기…'}</span>${o.mode === false ? '' : `<button class="chat-mode" aria-label="전달 방식 고르기">${o.mode || '지금 전달'} ${R.ic('down', 14)}</button>`}</div>
      <button class="chat-send" aria-label="보내기"${o.disabled ? ' disabled' : ''}>${R.ic('send')}</button></div>
      ${o.hint ? '<div class="chat-keys"><span class="pc-only">Enter 보내기 · ⌘+Enter 줄바꿈 (윈도우는 Ctrl)</span><span class="ph-only">줄바꿈은 Enter, 보내기는 버튼</span></div>' : ''}`;
  R.composer = (ph = '직원에게 지시를 적어 주세요', o = {}) => o.hint ? `<div class="composer-wrap">${R.composer(ph, Object.assign({}, o, { hint: false }))}<div class="ckeys"><span class="pc-only">Enter 보내기 · ⌘+Enter 줄바꿈 (윈도우는 Ctrl)</span><span class="ph-only">줄바꿈은 Enter, 보내기는 버튼</span></div></div>` : `<div class="composer"><button class="iconbtn cplus${o.plusOn ? ' on' : ''}" aria-label="더 하기: 파일·매뉴얼·명령어" aria-haspopup="menu">${R.ic('plus', 20)}</button><div class="ta">${ph}</div>${R.btn('보내기', 'primary', { icon: 'send', disabled: o.disabled })}</div>`;

  /* ---------- 처음 쓰는 사람용: 접기·영향 ---------- */
  // 고급: 처음 쓰는 사람에게 필요 없는 설정·개발자용 내용을 접어 둔다(기본 닫힘). note는 접힌 줄 오른쪽 한 줄 설명
  R.adv = (inner, note = '', label = '고급') => `<details class="adv"><summary><span class="al">${label}</span>${note ? `<span class="an">${note}</span>` : ''}</summary><div class="adv-b">${inner}</div></details>`;
  // 자세히: 원문·경로·숫자 같은 근거를 접어 둔다(기본 닫힘)
  R.more = (inner, label = '자세히') => R.adv(inner, '', label);
  // 영향 한 줄: 승인 버튼 옆에 '무슨 일이 생기는지'를 쉬운 말로. 예) R.impact(['폴더에 파일 1개 추가', '돈·외부 전송 없음'])
  R.impact = (items) => `<div class="impact">${items.map((t) => `<span>${t}</span>`).join('')}</div>`;
  // 앞으로 자동 승인: 범위(누구·어떤 일)를 적고 '고급' 안에 둔다. 예) R.autoRule('표테스트의 설치')
  R.autoRule = (scope) => R.adv(`<div class="hstack"><span class="grow small">앞으로 <b>${scope}</b>는 묻지 않고 승인해요. 설정 › 고급에서 언제든 끌 수 있어요.</span>${R.btn('앞으로 묻지 않기', 'ghost')}</div>`, '앞으로 자동 승인', '고급');

  /* ---------- 예시 글 ---------- */
  R.LONG_TITLE = '2027년 1분기 고객 문의 응답 품질 개선을 위한 상담 기록 분류 기준 정리와 자주 묻는 질문 답변 초안 작성 및 검토 요청';
  R.LONG_TEXT = '지난 3개월 상담 기록 4,812건을 문의 종류별로 나눴어요. 결제·환불이 38%로 가장 많았고, 로그인 문제가 21%, 배송 문의가 17%였어요. 같은 질문이 여러 번 들어온 경우가 많아서 자주 묻는 질문 12개의 답변 초안을 만들었어요. 답변마다 근거가 된 상담 기록 번호를 붙였고, 법무 확인이 필요한 환불 문구 3개는 따로 표시했어요. 초안은 첨부한 문서에 있고, 고객 안내 메일에 바로 쓰실 수 있게 짧은 판도 함께 넣었어요. 확인해 주시면 다음 주 월요일부터 상담 화면에 넣겠습니다.';

  /* ---------- 틀 ---------- */
  // 메뉴: [열쇠, 긴 이름, 짧은 이름, 아이콘]
  const MAIN = [['today', '오늘의 업무', '오늘', 'today'], ['chat', '대화', '대화', 'chat'], ['board', '업무 보드', '업무', 'board'], ['inbox', '결재함', '결재', 'inbox'], ['results', '보고·결과물', '결과', 'results']];
  const SUB = [['office', '사무실 보기'], ['meeting', '회의'], ['staff', '직원·조직'], ['schedule', '일정'], ['manuals', '매뉴얼·지식'], ['shop', '꾸미기 상점'], ['payroll', 'AI 사용 비용'], ['settings', '설정'], ['secretary', '비서']];
  // 페이지 → 메뉴 위치
  const OWNER = { 'staff-panel': 'staff', org: 'staff', 'staff-tools': 'staff', knowledge: 'manuals', report: 'results', quickchat: 'chat', updates: 'settings' };
  // 폰 아래 메뉴: 아이콘만. 글자는 이름(aria-label)으로만
  const PHONE = [['today', '오늘의 업무'], ['chat', '대화'], ['board', '업무 보드'], ['inbox', '결재함'], ['more', '더 보기']];
  const DEFAULT_COUNTS = { today: 3, inbox: 4 };

  // 유리 굴절(크롬 계열만, 참고 글 atlaspuplabs 방식): 가운데는 그대로, 가장자리로 갈수록 안쪽으로 당기는 변위 지도 + 옅은 잔물결
  const stops = (c) => `<stop offset="0" stop-color="${c}" stop-opacity="1"/><stop offset=".07" stop-color="${c}" stop-opacity=".6"/><stop offset=".93" stop-color="${c}" stop-opacity=".4"/><stop offset="1" stop-color="${c}" stop-opacity="0"/>`;
  const MAP = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400"><defs><linearGradient id="r" x1="0" x2="1" y1="0" y2="0">${stops('#f00')}</linearGradient><linearGradient id="b" x1="0" x2="0" y1="0" y2="1">${stops('#00f')}</linearGradient></defs><rect width="400" height="400" fill="#000"/><rect width="400" height="400" fill="url(#r)" style="mix-blend-mode:lighten"/><rect width="400" height="400" fill="url(#b)" style="mix-blend-mode:lighten"/></svg>`);
  const REFRACT = `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><filter id="lg-refract" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feImage href="${MAP}" preserveAspectRatio="none" result="map"/><feTurbulence type="turbulence" baseFrequency="0.008" numOctaves="2" seed="4" result="noise"/><feDisplacementMap in="SourceGraphic" in2="noise" scale="4" result="rip"/><feDisplacementMap in="rip" in2="map" scale="26" xChannelSelector="R" yChannelSelector="B"/></filter></svg>`;
  if (/Chrome\//.test(navigator.userAgent)) document.documentElement.classList.add('refract');

  // o: { active, title, sub, actions(PC 머리 오른쪽), phoneActions(폰 위 막대 오른쪽), back(폰 뒤로 글자),
  //      body, actbar(폰 아래 고정 행동), overlay(창·서랍·알림), counts(더보기 메뉴 열쇠도 됨: { shop: 2 }), sideFoot(왼쪽 메뉴 맨 아래, PC만), noHead,
  //      fab(폰 아래 메뉴 옆 둥근 ＋ 버튼 이름, 기본 '새 업무'. false면 뺌) }
  R.shell = (o) => {
    const active = OWNER[o.active] || o.active;
    const counts = Object.assign({}, DEFAULT_COUNTS, o.counts || {});
    const subOn = SUB.some(([k]) => k === active);
    const subSum = SUB.reduce((n, [k]) => n + (counts[k] || 0), 0);
    // 처음엔 주요 5개만. 더보기 묶음은 그 안의 페이지에 있을 때만 펼친다
    const side = `<nav class="side glass${subOn ? ' open' : ''}" aria-label="주요 메뉴">
        <div class="brand"><span class="lg">AI</span><span class="nm">AI Office</span></div>
        ${MAIN.map(([k, l, s, i]) => `<button class="mi${k === active ? ' on' : ''}"${k === active ? ' aria-current="page"' : ''}>${R.navIc(i)}<span class="lbl-long">${l}</span><span class="lbl-short">${s}</span>${R.count(counts[k])}</button>`).join('')}
        <button class="mi more${subOn ? ' on' : ''}">${R.navIc('more')}<span class="lbl-long">더보기</span><span class="lbl-short">더보기</span>${R.count(subSum)}</button>
        <div class="mdiv"></div><div class="mgrp">더 보기</div>
        ${SUB.map(([k, l]) => `<button class="mi sub${k === active ? ' on' : ''}"><span class="lbl-long">${l}</span>${R.count(counts[k], '받을 보상')}</button>`).join('')}
        ${o.sideFoot ? `<div class="sfoot">${o.sideFoot}</div>` : ''}
      </nav>`;
    // 폰 위 막대: 막대 자체는 알약 없이 비우고, 왼쪽 뒤로·오른쪽 아이콘만 유리 버튼(아이콘 여러 개는 유리 알약 하나로 묶음)
    const glassActs = (h) => (h && h.includes('iconbtn') ? `<div class="abtns glass">${h}</div>` : h);
    const appbar = o.back
      ? `<header class="appbar has-back"><button class="backbtn glass" aria-label="뒤로: ${o.back}">${R.ic('back')}</button><h1>${o.phoneTitle || o.title}</h1>${glassActs(o.phoneActions) || '<span style="width:48px"></span>'}</header>`
      : `<header class="appbar"><h1>${o.phoneTitle || o.title}</h1>${glassActs(o.phoneActions != null ? o.phoneActions : `<button class="iconbtn" aria-label="비서">${R.ic('sparkle')}</button><button class="iconbtn" aria-label="찾기">${R.ic('search')}</button>`)}</header>`;
    // PC 머리: 날짜·제목은 페이지 바탕에 바로, 오른쪽 검색칸·버튼만 하나씩 유리 표면
    const glassEach = (h) => h.replace(/class="(btn|inp)\b/g, 'class="$1 glass');
    const phead = o.noHead ? '' : `<header class="phead"><div class="pt"><h1>${o.title}</h1>${o.sub ? `<div class="sub">${o.sub}</div>` : ''}</div>${o.actions ? `<div class="pa">${glassEach(o.actions)}</div>` : ''}</header>`;
    const fab = o.fab === false ? '' : `<button class="fab glass" aria-label="${o.fab || '새 업무'}">${R.navIc('plus', false, 27)}</button>`;
    const bnav = `<div class="bnav"><nav class="tabbar glass" aria-label="아래 메뉴">${PHONE.map(([k, l]) => {
      const on = k === active || (k === 'more' && (subOn || active === 'results'));
      return `<button class="bn${on ? ' on gsel' : ''}" aria-label="${l}"${on ? ' aria-current="page"' : ''}>${R.navIc(k, on, 27)}${R.count(k === 'more' ? subSum : counts[k])}</button>`;
    }).join('')}</nav>${fab}</div>`;
    const actbar = o.actbar ? `<div class="actbar glass">${o.actbar}</div>` : '';
    return `${REFRACT}<div class="app${o.actbar ? ' has-actbar' : ''}">${side}<div style="min-width:0">${appbar}<main class="main">${takeToasts()}${phead}${o.body || ''}</main></div>${bnav}${actbar}</div>${o.overlay || ''}`;
  };
})();
