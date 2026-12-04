// A · AI 사용 비용. 처리 대기(한도 보류 띠) → 기간 고르기 → 비용·남은 사용 가능량 요약(먼저) → 직원별 사용량(적음·보통·많음·%) + 요금제별 남은 양.
// 토큰 숫자는 '자세히' 안에만. 폰: 직원별 사용량은 카드 목록(표 대신) / 태블릿: 표 + 아래 요금제 카드 / PC: 표 + 오른쪽 요금제 칸 360
(() => {
  const { ic, face, badge, btn, empty, toast, NAME } = R;

  const CSS = `<style>
    .payroll-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;align-items:start}
    .payroll-grid>.pm,.payroll-grid>.ps{display:flex;flex-direction:column;gap:16px;min-width:0}
    @media (min-width:1024px){ .payroll-grid{grid-template-columns:minmax(0,1fr) 340px;gap:24px} }
    @media (min-width:1400px){ .payroll-grid{grid-template-columns:minmax(0,1fr) 380px} }
    .payroll-bar{display:flex;align-items:center;gap:8px;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
    .payroll-bar .progress{flex:1;min-width:40px}
    .payroll-bar.hot .progress i{background:var(--wait)}
    .payroll-bar.full .progress i{background:var(--err)}
    .payroll-plan{padding:12px 0;border-top:1px solid var(--line)}
    .payroll-plan:first-of-type{border-top:0}
    .payroll-plan .between b{font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px)}
    .payroll-card{display:flex;gap:12px;align-items:flex-start;padding:12px 16px;border-top:1px solid var(--line);min-width:0}
    .payroll-card .pcm{flex:1;min-width:0}
    .payroll-card .pcm b{font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px)}
    .payroll-card .kv{margin-top:6px}
    .payroll-held{display:flex;align-items:center;gap:10px;padding:10px 16px;border-top:1px solid var(--line);min-width:0}
    .payroll-held .hm{flex:1;min-width:0}
    .payroll-held .hm b{display:block;font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px)}
    .payroll-held .hm span{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
    .payroll-dim{opacity:.55}
    .payroll-save{flex-wrap:wrap}
    .payroll-save .mm{flex:1 1 160px}
    .payroll-sa{display:flex;align-items:center;gap:4px 8px;flex-wrap:wrap;margin-left:auto}
    .payroll-sv{font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);font-weight:650}
    .payroll-sv.ok{color:var(--ok)}
    .payroll-sv.fail{color:var(--err)}
    .payroll-save.is-ok{background:var(--okbg);border-radius:var(--r-in);padding:8px}
    .payroll-save.is-fail{background:var(--errbg);border-radius:var(--r-in);padding:8px}
    .payroll-svn{flex:1 1 100%;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);color:var(--text);padding-left:40px}
    .payroll-svn b{font-weight:650}
    @media (max-width:767px){.payroll-sv{font-size:16px;line-height:24px}.payroll-save .mm span{font-size:16px;line-height:24px}.payroll-svn{padding-left:0}}
  </style>`;

  // [직원, 완료 업무, 입력 토큰, 출력 토큰, 비중%] — 토큰은 '자세히'에서만 보인다
  const ROWS = [['baek', 14, '1,240,000', '182,000', 38], ['ryu', 11, '820,000', '96,000', 26], ['chae', 9, '610,000', '71,000', 20], ['pyo', 6, '480,000', '40,000', 16]];
  const level = (p) => (p >= 30 ? badge('wait', '많음') : p >= 15 ? badge('neutral', '보통') : badge('ok', '적음'));
  const share = (p) => `<div class="payroll-bar"><div class="progress"><i style="width:${p}%"></i></div><span>${p}%</span></div>`;
  const table = (rows) => `<div class="hscroll"><table class="table"><thead><tr><th>직원</th><th class="num">완료 업무</th><th>AI 사용량</th><th style="width:36%">전체 중 비중</th></tr></thead>
      <tbody>${rows.map(([f, n, i, o, p, name]) => `<tr><td><span class="hstack" style="flex-wrap:nowrap">${face(f, 24)}<b style="font-weight:600">${name || NAME[f]}</b></span></td><td class="num">${n}건</td><td>${level(p)}</td><td>${share(p)}</td></tr>`).join('')}</tbody></table></div>`;
  const cards = (rows) => rows.map(([f, n, i, o, p, name]) => `<div class="payroll-card">${face(f, 32)}<div class="pcm"><div class="between"><b>${name || NAME[f]}</b><span class="hstack">${level(p)}<span class="small muted">완료 ${n}건</span></span></div>${share(p)}</div></div>`).join('');
  const tokenTable = (rows) => `<div class="hscroll"><table class="table"><thead><tr><th>직원</th><th class="num">입력 토큰</th><th class="num">출력 토큰</th></tr></thead>
      <tbody>${rows.map(([f, n, i, o, p, name]) => `<tr><td>${name || NAME[f]}</td><td class="num">${i}</td><td class="num">${o}</td></tr>`).join('')}</tbody></table></div>`;
  const usage = (rows, o = {}) => `<section class="pane">
      <div class="sh"><h2>직원별 사용량 <span class="n">${o.n ?? rows.length}</span></h2><span class="note">${o.note || '이번 주 · 많이 쓴 순'}</span></div>
      ${o.tools || ''}
      <div class="pc-only" style="padding:8px 16px 16px">${table(rows)}</div>
      <div class="ph-only">${cards(o.phoneRows || rows)}</div>
      ${o.more ? `<div class="pane-pad" style="border-top:1px solid var(--line);padding-top:8px;padding-bottom:8px"><button class="more-link">${o.more}</button></div>` : ''}
      <div class="pane-pad" style="border-top:1px solid var(--line)">${R.more(`<div class="small muted">AI가 읽고 쓴 글의 양(토큰) 원래 숫자예요. ${o.tok || '합계 3.54M · 아껴 쓴 양 약 0.41M'}</div>${tokenTable(o.phoneRows || rows)}`, '자세히 · 사용량 원래 숫자')}</div>
    </section>`;

  const period = (on = '이번 주') => `<div class="hstack">${['오늘', '이번 주', '이번 달'].map((t) => R.chip(t, t === on)).join('')}<span class="grow"></span>${R.chip(`${ic('calendar', 16)} 12월`)}</div>`;
  // 먼저 보는 요약: 돈(추가로 나간 돈) · 남은 사용 가능량 · 완료 업무 · 전체 사용량(적음·보통·많음)
  const stats = (v = {}) => `<div class="stats">
      <div class="stat"><span>추가로 나간 돈</span><b class="big-num">${v.cost ?? '₩0'}</b><span>${v.costNote ?? '요금제 안에서 썼어요'}</span></div>
      <div class="stat"><span>남은 사용 가능량</span><b class="big-num">${v.left ?? '36%'}</b><span>${v.leftNote ?? 'Claude · 17:00에 다시 채워져요'}</span></div>
      <div class="stat"><span>완료 업무</span><b class="big-num">${v.done ?? '40건'}</b></div>
      <div class="stat"><span>AI 사용량</span><b class="big-num">${v.amount ?? '보통'}</b><span>${v.amountNote ?? '아껴 쓰기로 약 12% 줄임'}</span></div></div>`;

  const plan = (o = {}) => `<section class="pane pane-pad${o.dim ? '' : ''}">
      <div class="between"><b style="font-size:max(var(--fs-min),15px)">요금제별 남은 양</b>${o.status || `<span class="small muted">마지막 갱신 ${o.at || '14:02'}</span>`}</div>
      <div class="small muted" style="margin:4px 0 8px">참고용이에요. 실제 청구 금액과 다를 수 있어요.</div>
      ${o.inner || `<div class="${o.dim ? 'payroll-dim' : ''}">
        <div class="payroll-plan"><div class="between"><b>Claude</b><span class="small muted">${o.cReset || '17:00에 다시 채워져요'}</span></div><div class="payroll-bar${o.c >= 90 ? ' full' : o.c >= 75 ? ' hot' : ''}"><div class="progress"><i style="width:${o.c ?? 64}%"></i></div><span>${o.c ?? 64}% 씀 · ${100 - (o.c ?? 64)}% 남음${o.c >= 90 ? ' · 거의 다 씀' : ''}</span></div></div>
        <div class="payroll-plan"><div class="between"><b>GPT</b><span class="small muted">내일 09:00에 다시 채워져요</span></div><div class="payroll-bar"><div class="progress"><i style="width:${o.g ?? 31}%"></i></div><span>${o.g ?? 31}% 씀 · ${100 - (o.g ?? 31)}% 남음</span></div></div></div>`}
      <div class="act" style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap">${o.btn || btn('지금 확인', 'secondary', { icon: 'retry' })}</div></section>`;
  // AI 아껴 쓰기 추천(fill-spec B6-⑥): 줄마다 [이렇게 바꾸기] → "✓ 바꿨어요 · [되돌리기]", 실패면 "바꾸지 못했어요 · [다시 시도]"
  const SAVE = [['baek', '긴 기록은 요약해서 읽게 하기', '백서버 · 하루 사용량 약 10% 줄어요'], ['ryu', '매출 표는 바뀐 줄만 다시 읽기', '류데이터 · 하루 사용량 약 5% 줄어요']];
  const saveAct = (st) => ({
    ok: `<span class="payroll-sv ok">✓ 바꿨어요</span>${btn('되돌리기', 'ghost', { icon: 'retry' })}`,
    fail: `<span class="payroll-sv fail">바꾸지 못했어요</span>${btn('다시 시도', 'secondary', { icon: 'retry' })}`
  })[st] || btn('이렇게 바꾸기', 'secondary');
  // notes[i]: 그 줄 아래 한 줄 설명(바꾼 뒤 무엇이 달라지는지 / 실패하면 무슨 일이었는지)
  const saver = (states = [], notes = []) => `<section class="pane pane-pad"><b style="font-size:max(var(--fs-min),15px)">AI 아껴 쓰기 추천</b>
      ${SAVE.map(([f, t, d], i) => `<div class="mrow payroll-save${states[i] ? ` is-${states[i]}` : ''}"${i === 0 ? ' style="margin-top:6px"' : ''}>${face(f, 28)}<div class="mm"><b>${t}</b><span>${d}</span></div><div class="payroll-sa">${saveAct(states[i])}</div>${notes[i] ? `<div class="payroll-svn ${states[i] || ''}" role="status">${notes[i]}</div>` : ''}</div>`).join('')}</section>`;

  const head = { active: 'payroll', title: 'AI 사용 비용', sub: '돈이 얼마나 들었는지, AI를 얼마나 더 쓸 수 있는지 봐요 · 예시 자료', actions: btn('지금 확인', 'secondary', { icon: 'retry' }) };
  const page = (o) => CSS + R.shell({ ...head, ...o });
  const grid = (main, side) => `<div class="payroll-grid"><div class="pm">${main}</div><div class="ps">${side}</div></div>`;

  R.page('payroll', {
    empty: () => page({
      body: `${period('오늘')}${grid(`${stats({ cost: '₩0', costNote: '아직 쓴 것이 없어요', left: '–', leftNote: '‘지금 확인’을 눌러 받아 와요', done: '0건', amount: '없음', amountNote: '' })}
          ${empty({ f: 'pyo', title: '이 기간에는 기록이 없어요', desc: '오늘은 아직 AI를 쓴 업무가 없어요. 기간을 넓히거나 직원에게 일을 맡기면 사용량이 쌓여요.', action: `<div class="hstack" style="justify-content:center">${btn('이번 주 보기')}${btn('＋ 새 업무', 'primary')}</div>` })}`,
        plan({ inner: '<div class="hint">아직 받은 값이 없어요. ‘지금 확인’을 누르면 AI 계정에서 사용량을 받아 와요.</div>', status: badge('neutral', '값 없음'), btn: btn('지금 확인', 'primary', { icon: 'retry' }) }))}`
    }),

    loading: () => page({
      actions: btn('확인하는 중…', 'secondary', { busy: true, disabled: true }),
      body: `${period()}${R.loading('사용량을 불러오는 중…')}${grid(`<div class="stats" aria-hidden="true">${'<div class="stat"><span class="sk s"></span><span class="sk t" style="margin-top:8px"></span></div>'.repeat(4)}</div>
          <section class="pane"><div class="sh"><h2>직원별 사용량</h2></div>${R.skRows(4)}</section>`,
        plan({ status: '<span class="saved busy">받아 오는 중…</span>', inner: '<div aria-hidden="true" style="display:flex;flex-direction:column;gap:12px"><span class="sk l"></span><span class="sk" style="height:8px"></span><span class="sk s"></span><span class="sk" style="height:8px"></span></div>', btn: btn('확인하는 중…', 'secondary', { busy: true, disabled: true }) }))}`
    }),

    progress: () => page({
      counts: { today: 4 },
      body: `${R.banner('wait', '⏳ AI 요금제 한도 92% — 급하지 않은 일 3건을 대기 중이에요', '한도가 회복되면 자동으로 이어 가요 (17:00). 급한 일은 지금 바로 시작할 수 있어요.', btn('보류 3건 보기'))}
        ${period()}${grid(`<section class="pane"><div class="sh"><h2>처리 대기 · 보류 <span class="n">3</span></h2><span class="note">17:00에 자동으로 이어 가요</span></div>
            ${[['baek', '기능 안내 문서 갱신', '13:40부터 대기'], ['ryu', '매출 표 갱신', '14:05부터 대기'], ['chae', '배너 3종 색 확인', '14:20부터 대기']].map(([f, t, m]) => `<div class="payroll-held">${face(f, 32)}<div class="hm"><b>${t}</b><span>${badge('wait', '⏳ 보류')} ${NAME[f]} · ${m}</span></div>${btn('바로 시작', 'secondary')}</div>`).join('')}</section>
          ${stats({ left: '8%', leftNote: 'Claude · 거의 다 씀 · 17:00에 다시 채워져요', amount: '많음' })}${usage(ROWS)}`,
        `${plan({ c: 92, g: 48, cReset: '17:00 초기화 · 2시간 40분 뒤' })}${saver()}`)}`
    }),

    done: () => page({
      body: `${period()}${grid(`${stats()}${usage(ROWS)}`,
        `${plan({ status: '<span class="saved">✓ 방금 받아 왔어요 · 14:20</span>' })}${saver(['ok'])}`)}`,
      overlay: toast({ title: '사용량을 새로 받아 왔어요', desc: 'Claude 64% · GPT 31% · 14:20 기준' })
    }),

    error: () => page({
      body: `${period()}${grid(`${stats({ left: '–', leftNote: '확인 실패 · 3시간 전엔 36%' })}${usage(ROWS, { note: '이번 주 · 기록은 정상' })}`,
        `<div class="failbox"><b>! 요금제 사용량을 받지 못했어요</b><div class="small">Claude 계정 로그인이 만료됐어요. 아래 막대는 3시간 전 값이라 지금과 다를 수 있어요. 직원별 사용량 기록은 이 PC에 남아 있어 정상이에요.</div></div>
          ${plan({ dim: true, at: '3시간 전 (11:20)', status: badge('err', '! 확인 실패'), btn: btn('다시 시도', 'primary', { icon: 'retry' }) + btn('AI 계정 연결 보기', 'ghost') })}${saver()}`)}`
    }),

    // 아껴 쓰기 추천 하나를 [이렇게 바꾸기] 누른 뒤: 그 줄만 '✓ 바꿨어요' + [되돌리기], 나머지 추천은 그대로 누를 수 있음
    'saver-applied': () => page({
      body: `${period()}${grid(`${stats()}${usage(ROWS)}`,
        `${plan()}${saver(['ok'], ['앞으로 백서버는 긴 기록을 요약해서 읽어요. 지금 하던 일은 그대로 이어 가요. 되돌리면 바로 원래대로 돌아가요.'])}`)}`,
      overlay: toast({ title: '아껴 쓰기를 바꿨어요', desc: '백서버 · 긴 기록은 요약해서 읽기', actions: btn('되돌리기', 'ghost') })
    }),

    // 바꾸기 실패: 무슨 일이 있었는지 · 바뀐 것 없음 · 다시 시도
    'saver-fail': () => page({
      body: `${period()}${grid(`${stats()}${usage(ROWS)}`,
        `${plan()}${saver(['fail'], ['<b>사무실 맥북에 연결되지 않아 백서버 설정을 저장하지 못했어요.</b> 바뀐 것은 없어요. 백서버는 전처럼 긴 기록을 그대로 읽어요. 맥북이 켜져 있는지 확인하고 다시 시도해 주세요.'])}`)}`,
      overlay: toast({ kind: 'err', title: '아껴 쓰기를 바꾸지 못했어요', desc: '사무실 맥북 연결 끊김 · 바뀐 것 없음', actions: btn('다시 시도', 'ghost') })
    }),

    many: () => {
      const names = ['문서정리', '번역', '고객응대', '자료조사', '회계', '마케팅', '영상편집', '보안점검'];
      const keys = ['ryu', 'baek', 'chae', 'pyo'];
      const extra = names.map((n, i) => [keys[i % 4], 8 - (i % 5), `${(420 - i * 30)},000`, `${(52 - i * 4)},000`, 9 - i, `${n} 담당 ${String.fromCharCode(65 + i)}`]);
      const rows = [...ROWS.map((r) => [...r.slice(0, 4), Math.round(r[4] * 0.5)]), ...extra];
      return page({
        body: `${period('이번 달')}${grid(`${stats({ left: '29%', done: '512건', amount: '많음', amountNote: '아껴 쓰기로 약 14% 줄임' })}
            ${usage(rows, {
              n: 24, note: '12월 · 많이 쓴 순', tok: '합계 41.2M · 아껴 쓴 양 약 5.8M',
              tools: `<div class="hstack" style="padding:4px 16px 8px"><div class="inp" style="flex:1 1 200px;max-width:280px;height:40px">${ic('search', 16)}<span class="ph">직원 찾기</span></div>${R.chip('정렬: 많이 쓴 순', true)}${R.chip('팀: 전체')}</div>`,
              phoneRows: rows.slice(0, 5), more: '모두 보기 24명 (12명 더) ›'
            })}`, `${plan({ c: 71, g: 40 })}${saver()}`)}`
      });
    }
  });
})();
