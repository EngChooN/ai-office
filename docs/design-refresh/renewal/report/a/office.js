// A · 사무실 보기(지도·층·꾸미기 서랍). 지도는 보조, 직원 상태는 항상 글자 목록으로도 보여 준다.
// 폰: 지도(가로 꽉) → 층 칩 → 직원 목록 1칸 / 태블릿: 지도 + 직원 목록 280 / PC: 지도 + 직원 목록 320 (+ 넓은 PC 선택 직원 요약 280)
// 처리 대기 = 직원 목록 맨 위 '확인 필요' 구역(누르면 그 자리에서 승인), 완료 = '오늘 끝낸 일' 링크(보고·결과물).
(() => {
  const { ic, face, badge, btn, empty, toast, NAME, ROLE } = R;

  const CSS = `<style>
    .office-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;align-items:start}
    @media (min-width:768px){.office-grid{grid-template-columns:minmax(0,1fr) 280px}}
    @media (min-width:1024px){.office-grid{grid-template-columns:minmax(0,1fr) 320px;gap:24px}}
    @media (min-width:1400px){.office-grid.has-aside{grid-template-columns:minmax(0,1fr) 320px 280px}}
    @media (max-width:1399px){.office-grid>.office-aside{display:none!important}}
    .office-aside-in{display:none}
    @media (min-width:768px) and (max-width:1399px){.office-aside-in{display:block}.office-aside-in .office-aside{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px}}
    .office-stagebox{background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:12px;display:flex;flex-direction:column;gap:12px;min-width:0}
    .office-stage{position:relative;border-radius:8px;overflow:hidden;min-width:0}
    .office-stage .map{height:auto;aspect-ratio:16/10;border:0;border-radius:8px}
    .office-stage.dim .map{filter:grayscale(.85) brightness(.75)}
    .office-pin{position:absolute;transform:translate(-50%,-100%);display:flex;flex-direction:column;align-items:center;gap:2px;max-width:42%}
    .office-pin .bb{background:var(--surface);border:1px solid var(--line);border-radius:8px;padding:2px 6px;font-size:11px;line-height:16px;font-weight:650;box-shadow:0 2px 6px rgba(0,0,0,.18);max-width:100%;overflow-wrap:anywhere;text-align:center}
    .office-pin .bb.wait{background:var(--waitbg);color:var(--wait);border-color:#E7B949}
    .office-pin .bb.err{background:var(--errbg);color:var(--err);border-color:#F09A90}
    .office-pin .bb.ok{background:var(--okbg);color:var(--ok);border-color:#7BCF98}
    .office-pin .bb.info{background:var(--sel);color:var(--press);border-color:#A9B9EE}
    .office-pin .bb.long{font-weight:500;text-align:left;width:150px;max-width:150px}
    .office-pin .nm{font-size:11px;line-height:14px;font-weight:700;color:#fff;background:rgba(23,32,51,.78);border-radius:4px;padding:1px 5px;white-space:nowrap}
    .office-cover{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;text-align:center;padding:16px;background:rgba(244,246,250,.86)}
    .office-cover b{font-size:16px;line-height:24px}
    .office-cover span{font-size:13px;line-height:20px;color:var(--muted)}
    .office-floors{display:flex;gap:8px;align-items:center;flex-wrap:wrap;min-width:0}
    .office-legend{display:flex;gap:4px 12px;flex-wrap:wrap;font-size:12px;line-height:18px;color:var(--muted)}
    .office-grp{font-size:12px;line-height:18px;font-weight:700;color:var(--muted);padding:8px 16px 6px;border-top:1px solid var(--line);background:var(--surface2)}
    .office-grp.wait{color:var(--wait);background:var(--waitbg)}
    .office-grp.err{color:var(--err);background:var(--errbg)}
    .office-ask{border:2px solid #E7B949;border-radius:12px;padding:12px;margin:12px 16px;display:flex;flex-direction:column;gap:8px;background:var(--surface)}
    .office-ask .act{display:flex;gap:8px;flex-wrap:wrap}
    .office-ask .act .btn{flex:1 1 auto}
    .office-tools{display:flex;gap:8px;flex-wrap:wrap;padding:0 16px 12px}
    .office-tools .inp{flex:1 1 160px;height:40px}
    .office-veil{position:fixed;inset:0;z-index:29;background:rgba(0,0,0,.2)}
    .office-drawer h2{font-size:18px;line-height:26px;margin:0}
    .office-items{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
    .office-item{border:1px solid var(--line);border-radius:8px;padding:8px;font-size:12px;line-height:18px;text-align:center;background:var(--surface);min-width:0}
    .office-item i{display:block;height:36px;border-radius:6px;background:var(--surface2);margin-bottom:6px}
    .office-item.on{box-shadow:inset 0 0 0 2px var(--primary);border-color:var(--primary)}
    .office-item.on b{color:var(--press)}
    .office-mini{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
    .office-mini div{border:1px solid var(--line);border-radius:8px;padding:8px 10px;font-size:12px;line-height:18px;min-width:0}
    .office-mini div.on{border-color:var(--primary);background:var(--sel)}
    .office-mini b{display:block;font-size:13px}
    .office-blank{min-height:240px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;text-align:center;padding:24px 16px;border-radius:8px;background:var(--surface2);border:1px dashed var(--input)}
    @media (min-width:768px){.office-blank{aspect-ratio:16/10}}
    .office-blank b{font-size:18px;line-height:26px}
    .office-blank p{margin:0;font-size:14px;line-height:22px;color:var(--muted);max-width:360px}
    @media (max-width:767px){.office-blank p{font-size:16px;line-height:24px}}
  </style>`;

  // 지도 위 표시: [얼굴 키, x%, y%, kind, 글]
  const PINS = [['ryu', 24, 42, 'info', '▶ 주간 매출 요약'], ['baek', 62, 34, 'info', '▶ 서버 로그 정리'], ['chae', 40, 72, '', '– 쉬는 중'], ['pyo', 78, 66, 'wait', '? 확인 필요']];
  const pin = ([k, x, y, kind, t]) => `<div class="office-pin" style="left:${x}%;top:${y}%"><span class="bb ${kind}">${t}</span><span class="nm">${NAME[k]}</span></div>`;
  const stage = (o = {}) => `<div class="office-stage${o.dim ? ' dim' : ''}">${o.noMap ? `<div style="aspect-ratio:16/10;background:var(--surface2)"></div>` : R.map()}${(o.pins || []).map(pin).join('')}${o.cover || ''}</div>`;
  const floors = (list = [['1층 사무실', true], ['2층 회의실'], ['옥상 휴게실']], o = {}) => `<div class="office-floors">${list.map(([t, on]) => R.chip(t, !!on)).join('')}<span class="grow"></span>${o.right ?? btn('꾸미기', 'secondary', { icon: 'edit' })}</div>`;
  const legend = (w = 2, q = 1, r = 1) => `<div class="office-legend"><span>▶ 일하는 중 ${w}</span><span>⏳ 확인 필요 ${q}</span><span>– 쉬는 중 ${r}</span><span>지도는 보기 전용 · 직원을 누르면 직원 패널이 열려요</span></div>`;
  const stageBox = (o = {}) => `<section class="office-stagebox" aria-label="사무실 지도">${floors(o.floors, o)}${stage(o)}${o.legend ?? legend()}</section>`;

  const ST = { work: ['info', '▶ 일하는 중'], wait: ['wait', '⏳ 확인 필요'], rest: ['neutral', '– 쉬는 중'], err: ['err', '! 문제 생김'], done: ['ok', '✓ 방금 끝냄'] };
  const sRow = ([k, s, m, sel]) => R.row({ f: k, t: NAME[k], k: ROLE[k], b: ST[s], m, sel });
  const staffList = (groups, o = {}) => `<section class="pane">
      <div class="sh"><h2>${o.title || '1층 직원'} <span class="n">${o.total ?? 4}</span></h2><button class="more-link">오늘 끝낸 일 ${o.doneToday ?? 7}건 ›</button></div>
      ${o.tools || ''}
      ${groups.map(([t, kind, rows, extra]) => `<div class="office-grp ${kind || ''}">${t}</div>${extra || ''}<div class="rows">${rows.map(sRow).join('')}</div>`).join('')}
      ${o.more ? `<div class="pane-pad" style="border-top:1px solid var(--line);padding-top:8px;padding-bottom:8px"><button class="more-link">${o.more}</button></div>` : ''}
    </section>`;
  const askCard = () => `<div class="office-ask"><div class="hstack">${badge('wait', '⏳ 승인 대기')}<span class="small muted">1시간 12분 기다림</span></div>
      <b>표테스트 · 결제 기능에 필요한 도구 설치</b><div class="small">결제 기능 검사에 쓸 도구를 사무실 맥북에 설치하려고 해요.</div>
      ${R.impact(['사무실 맥북에 도구 1개 설치', '돈·외부 전송 없음'])}
      <div class="act">${btn('반려')}${btn('승인', 'primary')}</div><button class="more-link" style="padding:0;text-align:left">결재함에서 자세히 보기 ›</button></div>`;
  const BASE_GROUPS = [
    ['확인 필요 1', 'wait', [['pyo', 'wait', '결제 기능 도구 설치 승인 요청 · 1시간 12분째']], askCard()],
    ['일하는 중 2', '', [['ryu', 'work', '주간 매출 요약 · 12분째'], ['baek', 'work', '서버 로그 정리 · 3분째']]],
    ['쉬는 중 1', '', [['chae', 'rest', '최근: 로그인 화면 수정 · 어제 17:20']]]
  ];

  const aside = (k = 'ryu', o = {}) => `<aside class="office-aside stack"><div class="card"><div class="hstack">${face(k, 40)}<div class="grow"><b>${NAME[k]}</b><div class="small muted">${ROLE[k]} · 1층 창가 자리</div></div></div>
      <hr class="divider" style="margin:12px 0">
      <div class="lbl-s">지금 하는 일</div><div class="small">${o.now || '▶ 주간 매출 요약 · 12분째 · 최근 14:05'}</div>
      <div class="act">${btn('대화 열기', 'primary')}${btn('일 시키기')}</div></div>
      <div class="card"><div class="lbl-s">오늘 사무실</div><div class="small">▶ 일한 시간 합계 3시간 20분<br>✓ 끝낸 일 7건 · 보고 5건</div><button class="more-link">보고·결과물 ›</button></div></aside>`;

  const head = {
    active: 'office', title: '사무실 보기', sub: '1층 사무실 · 직원 4명 · 예시 자료',
    actions: `${btn('직원 목록으로 보기', 'secondary', { icon: 'people' })}${btn('＋ 새 직원', 'primary')}`,
    phoneActions: `<button class="iconbtn" aria-label="꾸미기">${ic('edit')}</button><button class="iconbtn" aria-label="직원 찾기">${ic('search')}</button>`
  };
  const page = (o) => R.shell({ ...head, ...o, body: CSS + o.body });
  const grid = (main, side, o = {}) => `<div class="office-grid${o.aside ? ' has-aside' : ''}"><div class="stack">${main}${o.aside ? `<div class="office-aside-in">${o.aside}</div>` : ''}</div><div class="stack">${side}</div>${o.aside || ''}</div>`;

  // 꾸미기 서랍
  const ITEMS = [['나무 책상', true], ['화분', false], ['샌드백', false], ['소파', false], ['칠판', false], ['커피머신', false]];
  const drawer = (o = {}) => `<div class="office-veil"></div><aside class="drawer office-drawer" role="dialog" aria-label="꾸미기">
      <div class="grab ph-only"></div>
      <div class="between"><h2>꾸미기 · 1층</h2><button class="iconbtn" aria-label="닫기">${ic('close')}</button></div>
      ${o.top || ''}
      <div class="hstack">${R.chip('가구', true)}${R.chip('바닥')}${R.chip('벽')}${R.chip('직원 옷')}</div>
      <div class="office-items">${(o.items || ITEMS).map(([t, on]) => `<div class="office-item${on ? ' on' : ''}"><i></i><b>${t}</b><div class="muted">${on ? '✓ 놓음' : '가진 것'}</div></div>`).join('')}</div>
      ${o.more || ''}
      <div class="hint">놓은 물건은 바로 저장돼요. 업무 모드에서는 꾸미기가 숨겨져요.</div>
      <div class="hstack" style="justify-content:flex-end">${o.saved || R.saved('ok', '14:22')}${btn('닫기')}</div>
    </aside>`;

  R.page('office', {
    // 빈 사무실: 직원이 가득한 지도 대신 중립 빈 면 + 안내 하나 (D03). 폰은 이 카드 하나만
    empty: () => page({
      sub: '1층 사무실 · 직원 0명 · 예시 자료',
      counts: { today: 0, inbox: 0 },
      actions: '',
      body: grid(`<section class="office-stagebox" aria-label="빈 사무실">${floors([['1층 사무실', true]], { right: '' })}
          <div class="office-blank"><b>아직 사무실에 직원이 없어요</b><p>첫 직원을 데려오면 빈자리에 앉아 일하는 모습이 여기에 보여요. 직원 추가 → 첫 업무 맡기기 → 결재함에서 확인, 세 단계면 돼요.</p>${btn('＋ 첫 직원 데려오기', 'primary', { lg: true })}<button class="more-link">처음 안내 다시 보기 ›</button></div></section>`,
        `<section class="pane pc-only"><div class="sh"><h2>1층 직원 <span class="n">0</span></h2></div><div class="pane-pad small muted" style="padding-top:0">직원을 데려오면 이 목록에 이름과 하는 일이 나와요.</div></section>`)
    }),
    loading: () => page({
      body: `${R.loading('사무실 지도를 불러오는 중…')}` + grid(`<section class="office-stagebox" aria-hidden="true"><div class="hstack"><span class="sk" style="width:96px;height:36px"></span><span class="sk" style="width:96px;height:36px"></span></div><span class="sk" style="height:auto;aspect-ratio:16/10"></span><span class="sk s"></span></section>`,
        `<section class="pane"><div class="sh"><h2>1층 직원</h2></div>${R.skRows(4)}</section>`)
    }),
    progress: () => page({
      body: grid(stageBox({ pins: [['ryu', 24, 42, 'info', '▶ 주간 매출 요약'], ['baek', 62, 34, 'info', '▶ 서버 로그 정리'], ['chae', 40, 72, 'info', '▶ 랜딩 시안 정리'], ['pyo', 78, 66, '', '– 쉬는 중']], legend: legend(3, 0, 1) }),
        staffList([['일하는 중 3', '', [['ryu', 'work', '주간 매출 요약 · 12분째 · 최근 14:05', true], ['baek', 'work', '서버 로그 정리 · 3분째'], ['chae', 'work', '랜딩 시안 정리 · 2/3단계']]], ['쉬는 중 1', '', [['pyo', 'rest', '최근: 결제 기능 도구 설치 · 13:40']]]]),
        { aside: aside('ryu') })
    }),
    // 승인 대기: 폰은 대기 카드를 지도보다 먼저, 지도는 접어 둔다 (D04)
    waiting: () => page({
      body: `<div class="pc-only">${R.banner('wait', '⏳ 확인 필요 1건 · 표테스트', '결제 기능 도구 설치 승인을 1시간 12분째 기다리고 있어요.', btn('결재함 열기'))}</div>
        <div class="ph-only stack"><div class="office-grp wait" style="border-radius:8px;border:0">확인 필요 1 · 표테스트</div>${askCard().replace('class="office-ask"', 'class="office-ask" style="margin:0"')}${R.adv(stageBox({ pins: PINS }), '직원 자리와 상태를 그림으로 봐요', '사무실 지도')}</div>` +
        grid(`<div class="pc-only">${stageBox({ pins: PINS })}</div>`, staffList(BASE_GROUPS.map((g, i) => (i === 0 ? [g[0], g[1], g[2], `<div class="pc-only">${g[3]}</div>`] : g))), { aside: aside('pyo', { now: '⏳ 결제 기능 도구 설치 승인 기다림 · 1시간 12분째' }) })
    }),
    done: () => page({
      body: grid(stageBox({ pins: [['ryu', 24, 42, 'ok', '✓ 주간 매출 요약 끝'], ['baek', 62, 34, 'info', '▶ 서버 로그 정리'], ['chae', 40, 72, '', '– 쉬는 중'], ['pyo', 78, 66, '', '– 쉬는 중']], right: btn('꾸미는 중', 'secondary', { icon: 'edit' }) }),
        staffList([['방금 끝냄 1', '', [['ryu', 'done', '주간 매출 요약 · 14:32 완료 · 보고 1']]], ['일하는 중 1', '', [['baek', 'work', '서버 로그 정리 · 3분째']]], ['쉬는 중 2', '', [['chae', 'rest', '최근: 로그인 화면 수정'], ['pyo', 'rest', '최근: 결제 기능 도구 설치']]]], { doneToday: 8 })),
      overlay: drawer({ top: `<div class="donebox"><div class="dh">✓ 나무 책상을 놓았어요</div><div class="dd">류데이터 자리 옆 · 바로 저장했어요 · 되돌리려면 물건을 다시 누르세요</div></div>` })
    }),
    error: () => page({
      body: `${R.banner('err', '! 사무실 그림을 불러오지 못했어요', '그림 파일을 읽는 중 문제가 생겼어요. 직원 상태는 아래 목록에서 그대로 볼 수 있어요.', btn('다시 시도', 'secondary', { icon: 'retry' }))}` +
        grid(stageBox({ noMap: true, legend: legend(), cover: `<div class="office-cover"><b>! 지도를 표시할 수 없어요</b><span>사무실 그림 파일 읽기 실패 · 14:21</span>${btn('다시 시도', 'primary', { icon: 'retry' })}</div>` }),
          staffList([['문제 생김 1', 'err', [['ryu', 'err', '고객 안내 메일 발송 · 25분 전 멈춤']]], ['일하는 중 2', '', [['baek', 'work', '서버 로그 정리 · 3분째'], ['chae', 'work', '랜딩 시안 정리']]], ['확인 필요 1', 'wait', [['pyo', 'wait', '결제 기능 도구 설치 승인 요청']]]]),
          { aside: aside('ryu', { now: '! 고객 안내 메일 발송 멈춤 · 메일 서비스 로그인 만료' }) }),
      overlay: toast({ kind: 'err', title: '지도를 불러오지 못했어요', desc: '직원 목록은 그대로 쓸 수 있어요', actions: btn('다시 시도', 'ghost') })
    }),
    long: () => page({
      body: grid(stageBox({ pins: [['ryu', 26, 46, 'info long', `<span class="clamp2">▶ ${R.LONG_TITLE}</span>`], ['baek', 70, 30, 'info', '▶ 서버 로그 정리'], ['pyo', 80, 76, 'wait', '? 확인 필요']] }),
        `<section class="pane"><div class="sh"><h2>류데이터가 하는 일</h2><span class="note">12분째 · 최근 14:05</span></div>
          <div class="pane-pad stack" style="padding-top:8px"><b style="overflow-wrap:anywhere">${R.LONG_TITLE}</b>
            <div class="quote"><div class="clamp3">${R.LONG_TEXT}</div><button class="more-link">더 보기 (전체 8줄)</button></div>
            <div class="hstack">${btn('대화 열기', 'primary')}${btn('업무 상세')}</div></div></section>
         ${staffList(BASE_GROUPS.slice(1), { total: 4 })}`, { aside: aside('ryu', { now: `<span class="clamp2">▶ ${R.LONG_TITLE}</span>` }) })
    }),
    many: () => {
      const rows = [['ryu', 'work', '주간 매출 요약 · 12분째'], ['baek', 'work', '서버 로그 정리 · 3분째'], ['chae', 'work', '배너 3종 색 확인'], ['pyo', 'work', '기존 기능 다시 확인 41/120'], ['ryu', 'work', '매출 표 갱신 · 40분째']];
      return page({
        sub: '5개 층 · 직원 24명 · 예시 자료',
        body: grid(`<section class="office-stagebox" aria-label="사무실 지도">
            <div class="hscroll"><div class="office-floors" style="flex-wrap:nowrap">${[['1층 개발', true], ['2층 디자인'], ['3층 분석'], ['4층 회의실'], ['5층 휴게실'], ['옥상']].map(([t, on]) => R.chip(t, !!on)).join('')}</div></div>
            <div class="office-mini pc-only">${[['1층 개발', '▶ 6 · ⏳ 2', true], ['2층 디자인', '▶ 3 · ⏳ 1'], ['3층 분석', '▶ 4'], ['4층 회의실', '회의 1 진행 중']].map(([t, s, on]) => `<div class="${on ? 'on' : ''}"><b>${t}</b>${s}</div>`).join('')}</div>
            ${stage({ pins: PINS })}${legend(13, 3, 8)}</section>`,
          staffList([['확인 필요 3', 'wait', [['pyo', 'wait', '결제 기능 도구 설치 · 1시간 12분'], ['baek', 'wait', '기능 안내 문서 질문 · 48분'], ['chae', 'wait', '배너 시안 검토 · 20분']]], ['일하는 중 13', '', rows]], {
            title: '전체 직원', total: 24, doneToday: 41, more: '모두 보기 24명 ›',
            tools: `<div class="office-tools"><div class="inp">${ic('search', 16)}<span class="ph">이름·직무 찾기</span></div>${R.chip(`${ic('filter', 16)} 층: 1층`, true)}</div>`
          }), { aside: aside('pyo', { now: '⏳ 결제 기능 도구 설치 승인 기다림' }) })
      });
    }
  });
})();
