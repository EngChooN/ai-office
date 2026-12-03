// C · (A안과 같은 칸 구성, 모양은 c/kit.js·theme.css) 직원 패널의 나머지 탭: 바뀐 파일 / 도구 / 소개. 직원 머리 + 탭 줄(폰은 가로로 밀기) + 탭 내용.
// 바뀐 파일: 폰 파일 목록 1칸 + 아래 고정 행동 / 태블릿: 목록 42% + 코드 비교 / PC: 목록 320 + 코드 비교(넓게). 코드 비교는 .hscroll 안.
// 도구: 카드 격자(폰 1열 → PC 2~3열) / 소개: 2칸(폰 1칸)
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
    .stafftools-diff .add{background:var(--okbg)}
    .stafftools-diff .del{background:var(--errbg)}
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
  </style>`;

  const staffHead = (k = 'baek', o = {}) => `<div class="card stafftools-head">${face(k, 48)}<div class="hm"><b>${NAME[k]}</b><span>${ROLE[k]} · ${o.status || '쉬는 중'}</span></div>
      <span class="stafftools-folder">${ic('results', 16)}작업 폴더 ~/projects/shop · 사무실 맥북</span></div>`;
  const panelTabs = (on, n = {}) => `<div class="hscroll stafftools-tabs">${R.tabs([['대화', null, on === 'chat'], ['결재', n.appr ?? 2, on === 'appr'], ['바뀐 파일', n.files ?? 5, on === 'files'], ['도구', null, on === 'tools'], ['소개', null, on === 'intro']])}</div>`;

  /* ---------- 바뀐 파일 ---------- */
  const FILES = [['app/src/pay/Checkout.tsx', '고침', 24, 6], ['app/src/pay/api.ts', '고침', 8, 2], ['app/src/pay/Receipt.tsx', '새 파일', 61, 0], ['app/src/i18n/ko.json', '고침', 3, 1], ['app/src/pay/old-pay.ts', '지움', 0, 40]];
  const fileRow = ([p, k, a, d], sel) => `<div class="stafftools-file${sel ? ' sel' : ''}" role="button" tabindex="0">${ic('file', 18)}<div class="fm"><b>${p.split('/').pop()}</b><span>${p} · ${k}</span></div><span class="stafftools-num"><span class="a">+${a}</span> <span class="d">−${d}</span></span></div>`;
  const fileList = (files, o = {}) => `<section class="pane"><div class="sh"><h2>바뀐 파일 <span class="n">${o.n ?? files.length}</span></h2><span class="note">${o.note || 'feature/pay · 최근 14:12'}</span></div>
      ${o.tools || ''}<div>${files.map((f, i) => fileRow(f, i === (o.sel ?? 0))).join('')}</div>
      ${o.more ? `<div class="pane-pad" style="border-top:1px solid var(--line);padding-top:8px;padding-bottom:8px"><button class="more-link">${o.more}</button></div>` : ''}</section>`;
  const DIFF = [['hunk', '', '', '@@ 결제 버튼 문구 · 24줄 근처 @@'], ['', '24', ' ', '  return ('], ['del', '25', '−', '    <Button onClick={pay}>결제</Button>'], ['add', '25', '+', '    <Button onClick={pay} disabled={busy}>{busy ? \'결제하는 중…\' : \'결제하기\'}</Button>'], ['add', '26', '+', '    {error && <ErrorLine text="결제하지 못했어요. 카드 정보를 확인한 뒤 다시 시도해 주세요." onRetry={pay} />}'], ['', '27', ' ', '  );'], ['hunk', '', '', '@@ 영수증 열기 · 58줄 근처 @@'], ['add', '58', '+', '  const receipt = await api.receipt(orderId, { locale: \'ko-KR\', currency: \'KRW\' });']];
  const diff = () => `<div class="hscroll" style="border:1px solid var(--line);border-radius:8px"><div class="stafftools-diff">${DIFF.map(([c, n, s, t]) => `<div class="${c}"><i>${n}</i><b>${s}</b>${t.replace(/</g, '&lt;')}</div>`).join('')}</div></div>`;
  const commitBox = (o = {}) => `<div class="dsec stafftools-cmt"><h3>변경 확정</h3>${R.field('남길 설명', o.msg || '결제 버튼에 처리 중·실패 표시 추가', { help: o.help || '확정하면 이 PC의 작업 폴더에 기록돼요. 올리면 검토 요청이 함께 만들어져요.' })}
      <div class="hstack">${o.btns || `${btn('변경 확정', 'primary', { icon: 'check' })}${btn('올리고 검토 요청')}${btn('작업 전으로 되돌리기', 'ghost', { icon: 'retry' })}`}</div></div>`;
  const diffDetail = (o = {}) => `<section class="pane det"><div><div class="crumb">${NAME.baek} ${ic('chev', 12)} 바뀐 파일</div><h2 class="dt">Checkout.tsx</h2>
        <div class="dmeta">${o.badge || badge('neutral', '고침 · +24 −6')}<span>app/src/pay/Checkout.tsx · 사무실 맥북</span></div></div>
      ${o.top || ''}<div class="dsec"><h3>코드 비교 <span class="small">+ 더한 줄 · − 뺀 줄 · 옆으로 밀어 보기</span></h3>${diff()}</div>${o.commit ?? commitBox()}</section>`;

  /* ---------- 도구 ---------- */
  const seg = (on) => `<div class="stafftools-seg" role="radiogroup">${['막기', '결재 받기', '결재 없이'].map((t, i) => `<span class="${i === on ? 'on' : ''}">${i === on ? '✓ ' : ''}${t}</span>`).join('')}</div>`;
  const tool = (icon, t, d, on, o = {}) => `<div class="card stafftools-tool${o.changed ? ' sel' : ''}"><div class="tt">${ic(icon)}<b>${t}</b>${o.changed ? badge('info', '바꿈') : ''}</div><div class="small muted" style="margin-top:4px">${d}</div>${o.custom || seg(on)}</div>`;
  const TOOLS = (changed) => [
    tool('edit', '파일 고치기', '작업 폴더 안의 파일을 만들고 고쳐요.', 2),
    tool('link', '인터넷', '자료를 찾고 설치 파일을 받아요.', changed ? 1 : 2, { changed }),
    tool('pc', '프로그램 실행', '명령을 실행해요. 위험한 명령은 늘 결재를 받아요.', 1),
    tool('eye', '화면 찍기', '결과 화면을 캡처해서 보고에 붙여요.', 2),
    tool('book', '업무 매뉴얼', '쓸 수 있는 매뉴얼을 골라요.', 0, { custom: `<div class="chiprow" style="margin-top:12px">${R.chip('✓ 서버 로그 정리', true)}${R.chip('✓ 출시 준비', true)}${R.chip('화면 검토')}</div>` }),
    tool('people', '도우미 나눠 쓰기', '큰 일을 작은 도우미에게 나눠 맡겨요.', changed ? 0 : 2, { changed, custom: `<div class="hstack" style="margin-top:12px"><span>${changed ? badge('neutral', '꺼짐') : badge('ok', '✓ 켜짐')}</span></div>` })
  ].join('');

  const head = (o) => ({ active: 'staff-tools', title: `${NAME.baek} · 직원 패널`, sub: '직원·조직 › 직원 패널의 바뀐 파일·도구·소개 탭 · 예시 자료', back: '직원', phoneTitle: o.phoneTitle || '백서버', phoneActions: '<span style="width:48px"></span>', actions: btn('대화로 가기', 'secondary', { icon: 'chat' }) });
  const page = (o) => CSS + R.shell({ ...head(o), ...o });

  R.page('staff-tools', {
    empty: () => page({
      body: `${staffHead()}${panelTabs('files', { files: 0 })}
        <div class="split"><div class="list">${empty({ f: 'baek', title: '바뀐 파일이 없어요', desc: '백서버가 작업 폴더에서 파일을 고치면 여기에 모여요. 확정하거나 작업 전으로 되돌릴 수 있어요.', action: btn('일 맡기기', 'primary', { icon: 'chat' }) })}
          <div class="small muted">마지막 확인 14:20 · <button class="more-link" style="padding:0">다시 확인</button></div></div>
          <div class="detail pc-only"><section class="pane det"><h2 class="ctitle">파일을 고르면 여기에서 코드 비교를 봐요</h2><p class="muted" style="margin:0">더한 줄은 +, 뺀 줄은 −로 표시해요. 넓은 화면에서는 옆으로 밀지 않고 한눈에 보여요.</p></section></div></div>`
    }),

    loading: () => page({
      body: `${staffHead()}${panelTabs('files', { files: '–' })}${R.loading('바뀐 파일을 불러오는 중…')}
        <div class="split"><div class="list"><section class="pane"><div class="sh"><h2>바뀐 파일</h2></div>${R.skRows(4)}</section></div>
        <div class="detail"><section class="pane det" aria-hidden="true"><span class="sk t"></span><span class="sk l"></span><span class="sk" style="height:200px"></span></section></div></div>`
    }),

    progress: () => page({
      actbar: btn('확정하는 중…', 'primary', { lg: true, busy: true, disabled: true }),
      body: `${staffHead('baek', { status: '▶ 변경 확정 중' })}${panelTabs('files')}${R.banner('info', '▶ 변경을 확정하는 중이에요', '사무실 맥북 · 파일 5개 · 10초쯤 걸려요. 그동안 다른 버튼은 잠시 멈춰요.')}
        <div class="split"><div class="list">${fileList(FILES)}</div>
        <div class="detail">${diffDetail({ commit: commitBox({ btns: `${btn('확정하는 중…', 'primary', { busy: true, disabled: true })}${btn('올리고 검토 요청', 'secondary', { disabled: true })}`, help: '확정이 끝나면 결과를 여기에 보여 드려요.' }) })}</div></div>`
    }),

    done: () => page({
      phoneTitle: '백서버 · 도구',
      actbar: btn('✓ 저장했어요', 'secondary', { lg: true, disabled: true }),
      body: `${staffHead()}${panelTabs('tools')}
        <div class="between"><div><b>이 직원이 쓸 도구와, 결재 없이 해도 되는 일</b><div class="small muted">지금 하는 일이 끝나면 다음 일부터 바뀐 도구로 일해요.</div></div><div class="hstack"><span class="saved">✓ 저장했어요 · 14:20 · 2곳 바꿈</span><span class="pc-only">${btn('저장', 'primary', { disabled: true })}</span></div></div>
        <div class="cards">${TOOLS(true)}</div>
        <div class="collapse"><div class="cm"><b>개발자용 자세히</b><span>허용 명령 목록·연결 서비스 설정</span></div>${ic('down')}</div>`,
      overlay: toast({ title: '도구를 저장했어요', desc: '인터넷: 결재 받기 · 도우미: 끔 · 다음 일부터', actions: btn('되돌리기', 'ghost') })
    }),

    error: () => page({
      actbar: `${btn('작업 전으로 되돌리기', 'secondary', { lg: true })}${btn('다시 시도', 'primary', { lg: true, icon: 'retry' })}`,
      body: `${staffHead()}${panelTabs('files')}
        <div class="failbox"><b>! 변경을 확정하지 못했어요</b><div class="small">같은 파일(Checkout.tsx)을 다른 곳에서도 고쳐서 겹쳤어요. 바뀐 파일과 남길 설명은 그대로 있어요. 백서버에게 겹친 부분을 맞추게 하거나, 맞춘 뒤 다시 시도해 주세요.</div>
          <div class="dact">${btn('다시 시도', 'primary', { icon: 'retry' })}${btn('백서버에게 맞추게 하기')}</div></div>
        <div class="split"><div class="list">${fileList(FILES.map((f, i) => (i === 0 ? [f[0], '! 겹침', f[2], f[3]] : f)))}</div>
        <div class="detail">${diffDetail({ badge: badge('err', '! 겹침'),
          top: `<div class="dsec"><h3>실행 결과 <span class="small">자세히 · 옆으로 밀어 보기</span></h3><div class="hscroll"><pre class="stafftools-out">error: Your local changes to the following files would be overwritten by merge:
	app/src/pay/Checkout.tsx
Please commit your changes or stash them before you merge.</pre></div></div>`,
          commit: commitBox({ btns: `${btn('다시 시도', 'primary', { icon: 'retry' })}${btn('작업 전으로 되돌리기', 'ghost', { icon: 'retry' })}` }) })}</div></div>`,
      overlay: toast({ kind: 'err', title: '변경을 확정하지 못했어요', desc: 'Checkout.tsx 겹침 · 닫을 때까지 보여요', actions: btn('다시 시도', 'ghost') })
    }),

    long: () => page({
      phoneTitle: '백서버 · 소개',
      actbar: `${btn('닫기', 'secondary', { lg: true })}${btn('저장', 'primary', { lg: true })}`,
      body: `${staffHead()}${panelTabs('intro')}
        <div class="cols2"><div class="stack">
            <section class="pane pane-pad stack"><div class="between"><b>이름·직무</b>${R.saved('ok')}</div>
              ${R.field('이름', '백서버')}${R.field('직무', '백엔드 개발 · 결제·정산·서버 운영·장애 대응·데이터베이스 관리·외부 결제 대행사 연동 담당', { area: true, help: '저장하면 다음 지시부터 새 이름·직무로 일해요.' })}</section>
            <section class="pane pane-pad"><b>꾸미기</b><div class="hstack" style="margin-top:8px">${face('baek', 64)}<div class="small muted">얼굴·옷은 꾸미기에서 골라요.</div>${btn('꾸미기 열기', 'ghost')}</div></section></div>
          <section class="pane pane-pad stack"><div class="between"><b>업무 지침</b><span class="small muted">14줄</span></div>
            <div class="quote read" style="max-width:none"><div class="clamp3">결제 관련 코드를 고칠 때는 반드시 테스트용 카드로 먼저 확인하고, 실제 결제가 일어나는 명령은 대표 결재를 받으세요. ${R.LONG_TEXT} 장애가 나면 먼저 고객에게 보이는 화면을 안전한 안내로 바꾼 뒤 원인을 찾으세요. 데이터베이스를 지우거나 바꾸는 명령은 백업을 확인한 뒤에만 실행하세요.</div><button class="more-link">더 보기 (전체 14줄)</button></div>
            <div class="hint">저장하면 다음 지시부터 새 지침을 따라요. 지금 하는 일에는 바뀌지 않아요.</div>
            <div class="hstack pc-only">${btn('저장', 'primary')}${btn('닫기')}</div></section></div>`
    }),

    many: () => {
      const many = [...FILES, ['app/src/pay/hooks/usePayment.ts', '고침', 12, 4], ['app/src/pay/__tests__/checkout.test.tsx', '새 파일', 88, 0], ['app/src/i18n/en.json', '고침', 3, 1]];
      return page({
        actbar: `${btn('작업 전으로 되돌리기', 'secondary', { lg: true })}${btn('변경 확정', 'primary', { lg: true })}`,
        body: `${staffHead()}${panelTabs('files', { files: 48 })}
          <div class="split"><div class="list">${fileList(many, {
            n: 48, note: '+1,204 −388 · 폴더 7곳',
            tools: `<div class="hstack" style="padding:4px 16px 8px"><div class="inp" style="flex:1 1 160px;height:40px">${ic('search', 16)}<span class="ph">파일 이름 찾기</span></div>${R.chip('전체 48', true)}${R.chip('새 파일 9')}${R.chip('지움 3')}</div>`,
            more: '모두 보기 48개 (40개 더) ›'
          })}</div><div class="detail">${diffDetail()}</div></div>`
      });
    }
  });
})();
