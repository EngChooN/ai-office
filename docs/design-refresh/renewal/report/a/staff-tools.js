// A · 직원 패널의 나머지 탭: 소개(기본 탭) / 고급 묶음(바뀐 파일·도구). 직원 머리 + 탭 줄(폰은 가로로 밀기) + 탭 내용.
// 바뀐 파일: 맨 위 '바뀐 내용 요약'(고친 파일 n개 · 한 줄 · 이대로 두기/되돌리기) → 파일 목록 + 고른 파일의 바뀐 점.
//   코드 비교·파일 위치·갈래 이름·검토 받으러 보내기는 '고급'. 폰은 요약을 읽은 뒤 바로 아래에서 정한다(아래 고정 버튼 없음).
// 도구: 카드 격자(켜짐·꺼짐) + 앞으로의 결재 규칙은 '고급' / 소개: 2칸(폰 1칸)
(() => {
  const { ic, face, badge, btn, empty, toast, NAME, ROLE } = R;

  const CSS = `<style>
    .stafftools-head{display:flex;align-items:center;gap:12px;min-width:0;flex-wrap:wrap}
    .stafftools-head .hm{flex:1 1 160px;min-width:0}
    .stafftools-head .hm b{display:block;font-size:18px;line-height:26px}
    .stafftools-head .hm span{font-size:12px;line-height:18px;color:var(--muted)}
    .stafftools-folder{display:inline-flex;align-items:center;gap:6px;min-height:32px;padding:4px 10px;border:1px solid var(--line);border-radius:8px;font-size:12px;line-height:18px;background:var(--surface);overflow-wrap:anywhere}
    .stafftools-tabs .tabs{min-width:max-content;border-bottom:0}
    .stafftools-tabs{border-bottom:1px solid var(--line)}
    .stafftools-diff{font:12px/20px ui-monospace,SFMono-Regular,Menlo,monospace;margin:0;background:var(--surface);min-width:max-content}
    .stafftools-diff div{white-space:pre;padding:0 12px 0 0;display:flex}
    .stafftools-diff div i{font-style:normal;width:40px;flex:none;text-align:right;padding-right:8px;color:var(--muted);user-select:none}
    .stafftools-diff div b{font-weight:400;width:16px;flex:none;text-align:center}
    .stafftools-diff .add{background:#E6F6EC}
    .stafftools-diff .del{background:#FDECEA}
    .stafftools-diff .hunk{background:var(--surface2);color:var(--muted)}
    .stafftools-file{display:flex;align-items:center;gap:10px;min-height:56px;padding:8px 16px;border-top:1px solid var(--line);min-width:0}
    .stafftools-file.sel{background:var(--sel);box-shadow:inset 3px 0 0 var(--primary)}
    .stafftools-file .fm{flex:1;min-width:0}
    .stafftools-file .fm b{display:block;font-size:13px;line-height:20px;font-weight:600;overflow-wrap:anywhere}
    .stafftools-file .fm span{font-size:12px;line-height:18px;color:var(--muted);overflow-wrap:anywhere}
    .stafftools-num{font-size:12px;line-height:18px;font-weight:600;white-space:nowrap;flex:none}
    .stafftools-num .a{color:var(--ok)} .stafftools-num .d{color:var(--err)}
    .stafftools-seg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));border:1px solid var(--input);border-radius:8px;overflow:hidden;margin-top:12px}
    .stafftools-seg span{display:flex;align-items:center;justify-content:center;min-height:40px;padding:4px;font-size:13px;line-height:18px;font-weight:600;color:var(--muted);text-align:center;border-left:1px solid var(--input)}
    .stafftools-seg span:first-child{border-left:0}
    .stafftools-seg span.on{background:var(--sel);color:var(--press)}
    .stafftools-tool .tt{display:flex;align-items:center;gap:8px}
    .stafftools-tool .tt b{flex:1;min-width:0;font-size:15px;line-height:22px}
    .stafftools-out{font:12px/18px ui-monospace,SFMono-Regular,Menlo,monospace;background:var(--surface2);border-radius:8px;padding:10px 12px;white-space:pre;margin:0;min-width:max-content}
    .stafftools-cmt{display:flex;flex-direction:column;gap:12px}
    .stafftools-tabs .tabs{align-items:center}
    .stafftools-tabs .advgrp{display:inline-flex;align-items:center;gap:4px;margin-left:8px;padding-left:12px;border-left:1px solid var(--line)}
    .stafftools-tabs .advgrp .al{display:inline-flex;align-items:center;height:22px;padding:0 8px;border-radius:4px;background:var(--surface2);color:var(--text);font-size:12px;font-weight:650;white-space:nowrap}
    .stafftools-sum{display:flex;flex-direction:column;gap:12px}
    .stafftools-sum h3{margin:0;font-size:17px;line-height:26px}
    .stafftools-sum ul{margin:0;padding-left:20px;font-size:14px;line-height:22px}
    @media (max-width:767px){ .stafftools-sum ul{font-size:16px;line-height:24px} }
    .stafftools-state{display:flex;align-items:center;gap:8px;margin-top:10px}
  </style>`;

  const staffHead = (k = 'baek', o = {}) => `<div class="card stafftools-head">${face(k, 48)}<div class="hm"><b>${NAME[k]}</b><span>${ROLE[k]} · ${o.status || '쉬는 중'}</span></div>
      <span class="stafftools-folder">${ic('results', 16)}shop 폴더 · 사무실 맥북</span></div>`;
  // 기본 탭: 대화·결재·소개 / 고급 묶음: 바뀐 파일·도구 (고급 탭을 보고 있을 때만 펼쳐 보임)
  const panelTabs = (on, n = {}) => {
    const t = (label, k, cnt) => `<button class="tab${on === k ? ' on' : ''}" role="tab">${label}${cnt != null ? ` <span class="n">${cnt}</span>` : ''}</button>`;
    const inAdv = on === 'files' || on === 'tools';
    const adv = inAdv ? `<span class="advgrp"><span class="al">고급</span>${t('바뀐 파일', 'files', n.files ?? 5)}${t('도구', 'tools')}</span>`
      : `<button class="tab" aria-haspopup="menu" aria-label="고급: 바뀐 파일·도구"><span class="advgrp" style="margin:0;padding:0;border:0"><span class="al">고급</span></span>바뀐 파일·도구 ${ic('down', 14)}</button>`;
    return `<div class="hscroll stafftools-tabs"><div class="tabs" role="tablist">${t('대화', 'chat')}${t('결재', 'appr', n.appr ?? 2)}${t('소개', 'intro')}${adv}</div></div>`;
  };

  /* ---------- 바뀐 파일 ---------- */
  // [경로, 종류, 더한 줄, 뺀 줄, 쉬운 이름, 바뀐 점 한 줄] — 경로·줄 수는 '고급' 코드 비교에서만 보인다
  const FILES = [
    ['app/src/pay/Checkout.tsx', '고침', 24, 6, '결제 화면', '결제 버튼에 ‘결제하는 중’ 표시와 실패 안내를 넣었어요'],
    ['app/src/pay/api.ts', '고침', 8, 2, '결제 요청', '영수증을 받아 오는 부분을 더했어요'],
    ['app/src/pay/Receipt.tsx', '새 파일', 61, 0, '영수증 화면', '결제 뒤 영수증을 보여 주는 화면을 새로 만들었어요'],
    ['app/src/i18n/ko.json', '고침', 3, 1, '한국어 문구', '버튼·안내 문구 3줄을 고쳤어요'],
    ['app/src/pay/old-pay.ts', '지움', 0, 40, '옛 결제 기능', '더 이상 쓰지 않는 옛 결제 파일을 지웠어요']
  ];
  const KIND = { '고침': 'neutral', '새 파일': 'ok', '지움': 'neutral', '! 겹침': 'err' };
  const fileRow = ([p, k, a, d, nm, what], sel) => `<div class="stafftools-file${sel ? ' sel' : ''}" role="button" tabindex="0">${ic('file', 18)}<div class="fm"><b>${nm || p.split('/').pop()}</b><span>${what || p.split('/').pop()}</span></div>${badge(KIND[k] || 'neutral', k)}</div>`;
  const fileList = (files, o = {}) => `<section class="pane"><div class="sh"><h2>고친 파일 <span class="n">${o.n ?? files.length}</span></h2><span class="note">${o.note || '최근 14:12'}</span></div>
      ${o.tools || ''}<div>${files.map((f, i) => fileRow(f, i === (o.sel ?? 0))).join('')}</div>
      ${o.more ? `<div class="pane-pad" style="border-top:1px solid var(--line);padding-top:8px;padding-bottom:8px"><button class="more-link">${o.more}</button></div>` : ''}</section>`;
  const DIFF = [['hunk', '', '', '@@ 결제 버튼 문구 · 24줄 근처 @@'], ['', '24', ' ', '  return ('], ['del', '25', '−', '    <Button onClick={pay}>결제</Button>'], ['add', '25', '+', '    <Button onClick={pay} disabled={busy}>{busy ? \'결제하는 중…\' : \'결제하기\'}</Button>'], ['add', '26', '+', '    {error && <ErrorLine text="결제하지 못했어요. 카드 정보를 확인한 뒤 다시 시도해 주세요." onRetry={pay} />}'], ['', '27', ' ', '  );'], ['hunk', '', '', '@@ 영수증 열기 · 58줄 근처 @@'], ['add', '58', '+', '  const receipt = await api.receipt(orderId, { locale: \'ko-KR\', currency: \'KRW\' });']];
  const diff = () => `<div class="hscroll" style="border:1px solid var(--line);border-radius:8px"><div class="stafftools-diff">${DIFF.map(([c, n, s, t]) => `<div class="${c}"><i>${n}</i><b>${s}</b>${t.replace(/</g, '&lt;')}</div>`).join('')}</div></div>`;
  // 바뀐 내용 요약: 기본 판단 자료. 버튼(이대로 두기·되돌리기)은 요약을 읽은 바로 아래에만 둔다
  const summary = (o = {}) => `<section class="pane pane-pad stafftools-sum" aria-label="바뀐 내용 요약">
      <div class="lbl-s" style="margin:0">${NAME.baek}가 바꾼 것 · ${o.at || '최근 14:12'}</div>
      <h3>${o.title || '고친 파일 5개 · 결제할 때 ‘결제하는 중’ 표시와 실패 안내, 영수증 화면이 생겨요'}</h3>
      ${o.top || ''}
      <div><div class="small muted" style="margin-bottom:4px">화면에서 달라지는 점</div><ul>${(o.points || ['결제 버튼을 누르면 ‘결제하는 중…’으로 바뀌어요', '결제가 안 되면 다시 시도 안내가 보여요', '결제 뒤 영수증 화면이 새로 보여요']).map((t) => `<li>${t}</li>`).join('')}</ul></div>
      ${R.impact(o.impact || ['shop 폴더 안에서만 바뀜', '돈·외부 전송 없음', '되돌릴 수 있어요'])}
      <div class="hstack">${o.btns || `${btn('이대로 두기', 'primary', { icon: 'check' })}${btn('작업 전으로 되돌리기', 'ghost', { icon: 'retry' })}`}</div>
      ${R.adv(`${R.field('남길 설명', o.msg || '결제 버튼에 처리 중·실패 표시 추가', { help: '‘이대로 두기’를 누르면 이 설명과 함께 이 PC에 기록돼요(커밋).' })}
        <div class="small muted">갈래 이름 feature/pay · 바뀐 줄 +96 −49</div>
        <div class="hstack">${btn('검토 받으러 보내기', 'secondary', { disabled: o.busy })}<span class="small muted">다른 사람에게 검토를 부탁해요(푸시·PR)</span></div>`, '남길 설명·검토 받으러 보내기')}
    </section>`;
  const diffDetail = (o = {}) => `<section class="pane det"><div><div class="crumb">${NAME.baek} ${ic('chev', 12)} 고친 파일</div><h2 class="dt">결제 화면</h2>
        <div class="dmeta">${o.badge || badge('neutral', '고침')}<span>Checkout.tsx</span></div></div>
      <div class="dsec"><h3>바뀐 점</h3><div class="quote">${o.what || '결제 버튼을 누르면 ‘결제하는 중…’으로 바뀌고 다시 못 눌러요. 결제가 안 되면 “카드 정보를 확인한 뒤 다시 시도해 주세요” 안내와 다시 시도 버튼이 보여요.'}</div></div>
      ${R.adv(`<div class="small muted">app/src/pay/Checkout.tsx · 사무실 맥북 · +24 −6 · 옆으로 밀어 보기</div>${diff()}`, '코드 비교·파일 위치')}</section>`;

  /* ---------- 도구 ---------- */
  const seg = (on) => `<div class="stafftools-seg" role="radiogroup">${['막기', '승인 받기', '승인 없이'].map((t, i) => `<span class="${i === on ? 'on' : ''}">${i === on ? '✓ ' : ''}${t}</span>`).join('')}</div>`;
  // 기본: 쓸 수 있는지(켜짐·꺼짐)와 지금 방식 한 줄만. 막기/승인 받기/승인 없이 같은 앞으로의 규칙은 아래 '고급'에서 바꾼다
  const tool = (icon, t, d, on, o = {}) => `<div class="card stafftools-tool${o.changed ? ' sel' : ''}"><div class="tt">${ic(icon)}<b>${t}</b>${o.changed ? badge('info', '바꿈') : ''}</div><div class="small muted" style="margin-top:4px">${d}</div>${o.custom || `<div class="stafftools-state">${on === 0 ? badge('neutral', '꺼짐') : badge('ok', '✓ 켜짐')}<span class="small muted">${['쓰지 않아요', '할 때마다 승인 받아요', '승인 없이 써요'][on]}</span></div>`}</div>`;
  const RULES = (changed) => [['파일 고치기', 2], ['인터넷', changed ? 1 : 2, changed], ['프로그램 실행', 1], ['화면 찍기', 2]]
    .map(([t, on, ch]) => `<div style="padding:8px 0;border-top:1px solid var(--line)"><div class="hstack"><b class="grow">${t}</b>${ch ? badge('info', '바꿈') : ''}</div>${seg(on)}</div>`).join('');
  const TOOLS = (changed) => [
    tool('edit', '파일 고치기', '작업 폴더 안의 파일을 만들고 고쳐요.', 2),
    tool('link', '인터넷', '자료를 찾고 설치 파일을 받아요.', changed ? 1 : 2, { changed }),
    tool('pc', '프로그램 실행', '명령을 실행해요. 위험한 명령은 늘 결재를 받아요.', 1),
    tool('eye', '화면 찍기', '결과 화면을 캡처해서 보고에 붙여요.', 2),
    tool('book', '업무 매뉴얼', '쓸 수 있는 매뉴얼을 골라요.', 0, { custom: `<div class="chiprow" style="margin-top:12px">${R.chip('✓ 서버 로그 정리', true)}${R.chip('✓ 출시 준비', true)}${R.chip('화면 검토')}</div>` }),
    tool('people', '도우미 나눠 쓰기', '큰 일을 작은 도우미에게 나눠 맡겨요.', changed ? 0 : 2, { changed, custom: `<div class="stafftools-state">${changed ? badge('neutral', '꺼짐') : badge('ok', '✓ 켜짐')}<span class="small muted">${changed ? '쓰지 않아요' : '승인 없이 써요'}</span></div>` })
  ].join('');

  const head = (o) => ({ active: 'staff-tools', title: `${NAME.baek} · 직원 패널`, sub: '직원·조직 › 직원 패널의 바뀐 파일·도구·소개 탭 · 예시 자료', back: '직원', phoneTitle: o.phoneTitle || '백서버', phoneActions: '<span style="width:48px"></span>', actions: btn('대화로 가기', 'secondary', { icon: 'chat' }) });
  const page = (o) => CSS + R.shell({ ...head(o), ...o });

  R.page('staff-tools', {
    empty: () => page({
      body: `${staffHead()}${panelTabs('files', { files: 0 })}
        <div class="split"><div class="list">${empty({ f: 'baek', title: '고친 파일이 없어요', desc: '백서버가 shop 폴더에서 파일을 고치면 여기에 바뀐 내용 요약이 모여요. 보고 나서 그대로 두거나 작업 전으로 되돌릴 수 있어요.', action: btn('일 맡기기', 'primary', { icon: 'chat' }) })}
          <div class="small muted">마지막 확인 14:20 · <button class="more-link" style="padding:0">다시 확인</button></div></div>
          <div class="detail pc-only"><section class="pane det"><h2 class="ctitle">파일을 고르면 여기에서 바뀐 점을 봐요</h2><p class="muted" style="margin:0">화면에서 무엇이 달라지는지 쉬운 말로 먼저 보여 드려요. 코드 비교는 ‘고급’을 펼치면 볼 수 있어요.</p></section></div></div>`
    }),

    loading: () => page({
      body: `${staffHead()}${panelTabs('files', { files: '–' })}${R.loading('바뀐 내용을 불러오는 중…')}
        <div class="split"><div class="list"><section class="pane"><div class="sh"><h2>고친 파일</h2></div>${R.skRows(4)}</section></div>
        <div class="detail"><section class="pane det" aria-hidden="true"><span class="sk t"></span><span class="sk l"></span><span class="sk" style="height:200px"></span></section></div></div>`
    }),

    progress: () => page({
      body: `${staffHead('baek', { status: '▶ 바뀐 내용 기록 중' })}${panelTabs('files')}
        ${summary({ top: R.banner('info', '▶ 이대로 두는 중이에요', '파일 5개 · 10초쯤 걸려요. 그동안 다른 버튼은 잠시 멈춰요.'), btns: `${btn('이대로 두는 중…', 'primary', { busy: true, disabled: true })}${btn('작업 전으로 되돌리기', 'ghost', { icon: 'retry', disabled: true })}`, busy: true })}
        <div class="split"><div class="list">${fileList(FILES)}</div>
        <div class="detail">${diffDetail()}</div></div>`
    }),

    done: () => page({
      phoneTitle: '백서버 · 도구',
      actbar: btn('✓ 저장했어요', 'secondary', { lg: true, disabled: true }),
      body: `${staffHead()}${panelTabs('tools')}
        <div class="between"><div><b>이 직원이 쓸 도구</b><div class="small muted">지금 하는 일이 끝나면 다음 일부터 바뀐 도구로 일해요.</div></div><div class="hstack"><span class="saved">✓ 저장했어요 · 14:20 · 2곳 바꿈</span><span class="pc-only">${btn('저장', 'primary', { disabled: true })}</span></div></div>
        <div class="cards">${TOOLS(true)}</div>
        ${R.adv(`<div class="small">앞으로 백서버가 도구를 쓸 때 <b>막을지 · 그때마다 승인 받을지 · 승인 없이 쓸지</b> 정해요. 이번에 바꾼 것: 인터넷 ‘승인 없이’ → ‘승인 받기’. 다음 일부터 적용돼요.</div>${RULES(true)}`, '앞으로의 승인 규칙 · 1곳 바꿈')}
        ${R.adv('<div class="small muted">허용 명령 목록 12개 · 연결 서비스 설정 2개(깃허브·사내 위키)</div>', '허용 명령 목록·연결 서비스 설정', '개발자용')}`,
      overlay: toast({ title: '도구를 저장했어요', desc: '인터넷: 승인 받기 · 도우미: 끔 · 다음 일부터', actions: btn('되돌리기', 'ghost') })
    }),

    error: () => page({
      body: `${staffHead()}${panelTabs('files')}
        ${summary({
          top: `<div class="failbox"><b>! 이대로 두지 못했어요</b><div class="small">같은 파일(결제 화면)을 다른 곳에서도 고쳐서 겹쳤어요. 바뀐 내용은 그대로 있어요. 백서버에게 겹친 부분을 맞추게 한 뒤 다시 시도해 주세요.</div>
            <div style="margin-top:8px">${R.more(`<div class="hscroll"><pre class="stafftools-out">error: Your local changes to the following files would be overwritten by merge:
	app/src/pay/Checkout.tsx
Please commit your changes or stash them before you merge.</pre></div>`, '실행 결과 원문')}</div></div>`,
          btns: `${btn('백서버에게 맞추게 하기', 'primary')}${btn('다시 시도', 'secondary', { icon: 'retry' })}${btn('작업 전으로 되돌리기', 'ghost', { icon: 'retry' })}`
        })}
        <div class="split"><div class="list">${fileList(FILES.map((f, i) => (i === 0 ? [f[0], '! 겹침', f[2], f[3], f[4], '다른 곳에서 고친 내용과 겹쳤어요'] : f)))}</div>
        <div class="detail">${diffDetail({ badge: badge('err', '! 겹침') })}</div></div>`
    }),

    long: () => page({
      phoneTitle: '백서버 · 소개',
      actbar: `${btn('닫기', 'secondary', { lg: true })}${btn('저장', 'primary', { lg: true })}`,
      body: `${staffHead()}${panelTabs('intro')}
        <div class="cols2"><div class="stack">
            <section class="pane pane-pad stack"><div class="between"><b>이름·직무</b>${R.saved('ok')}</div>
              ${R.field('이름', '백서버')}${R.field('직무', '서버·기능 개발 · 결제·정산·서버 운영·장애 대응·데이터베이스 관리·외부 결제 대행사 연동 담당', { area: true, help: '저장하면 다음 지시부터 새 이름·직무로 일해요.' })}</section>
            <section class="pane pane-pad"><b>꾸미기</b><div class="hstack" style="margin-top:8px">${face('baek', 64)}<div class="small muted">얼굴·옷은 꾸미기에서 골라요.</div>${btn('꾸미기 열기', 'ghost')}</div></section></div>
          <section class="pane pane-pad stack"><div class="between"><b>업무 지침</b><span class="small muted">14줄</span></div>
            <div class="quote read" style="max-width:none"><div class="clamp3">결제 관련 코드를 고칠 때는 반드시 테스트용 카드로 먼저 확인하고, 실제 결제가 일어나는 명령은 대표 결재를 받으세요. ${R.LONG_TEXT} 장애가 나면 먼저 고객에게 보이는 화면을 안전한 안내로 바꾼 뒤 원인을 찾으세요. 데이터베이스를 지우거나 바꾸는 명령은 백업을 확인한 뒤에만 실행하세요.</div><button class="more-link">더 보기 (전체 14줄)</button></div>
            <div class="hint">저장하면 다음 지시부터 새 지침을 따라요. 지금 하는 일에는 바뀌지 않아요.</div>
            <div class="hstack pc-only">${btn('저장', 'primary')}${btn('닫기')}</div></section></div>`
    }),

    many: () => {
      const many = [...FILES, ['app/src/pay/hooks/usePayment.ts', '고침', 12, 4, '결제 진행 상태', '결제 중·실패 상태를 한곳에서 알려 줘요'], ['app/src/pay/__tests__/checkout.test.tsx', '새 파일', 88, 0, '결제 화면 점검', '결제 화면이 잘 되는지 자동으로 확인해요'], ['app/src/i18n/en.json', '고침', 3, 1, '영어 문구', '버튼·안내 문구 3줄을 고쳤어요']];
      return page({
        body: `${staffHead()}${panelTabs('files', { files: 48 })}
          ${summary({ title: '고친 파일 48개 · 결제 기능 전체를 정리했어요(새 파일 9개, 지운 파일 3개)', points: ['결제할 때 ‘결제하는 중’ 표시와 실패 안내가 보여요', '결제 뒤 영수증 화면이 새로 보여요', '영어 화면의 결제 문구도 함께 바뀌어요'] })}
          <div class="split"><div class="list">${fileList(many, {
            n: 48, note: '폴더 7곳',
            tools: `<div class="hstack" style="padding:4px 16px 8px"><div class="inp" style="flex:1 1 160px;height:40px">${ic('search', 16)}<span class="ph">파일 이름 찾기</span></div>${R.chip('전체 48', true)}${R.chip('새 파일 9')}${R.chip('지움 3')}</div>`,
            more: '모두 보기 48개 (40개 더) ›'
          })}</div><div class="detail">${diffDetail()}</div></div>`
      });
    }
  });
})();
