// B · (A안과 같은 칸 구성, 모양은 b/kit.js·theme.css) 비용(급여) = AI 사용 비용. 처리 대기(한도 보류 띠) → 기간 고르기 → 요약 수치 → 직원별 사용량 + 요금제 사용량.
// 폰: 직원별 사용량은 카드 목록(표 대신) / 태블릿: 표 + 아래 요금제 카드 / PC: 표 + 오른쪽 요금제 칸 360
(() => {
  const { ic, face, badge, btn, empty, toast, NAME } = R;

  const CSS = `<style>
    .payroll-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;align-items:start}
    .payroll-grid>.pm,.payroll-grid>.ps{display:flex;flex-direction:column;gap:16px;min-width:0}
    @media (min-width:1024px){ .payroll-grid{grid-template-columns:minmax(0,1fr) 340px;gap:24px} }
    @media (min-width:1400px){ .payroll-grid{grid-template-columns:minmax(0,1fr) 380px} }
    .payroll-bar{display:flex;align-items:center;gap:8px;font-size:12px;line-height:18px;color:var(--muted)}
    .payroll-bar .progress{flex:1;min-width:40px}
    .payroll-bar.hot .progress i{background:var(--wait)}
    .payroll-bar.full .progress i{background:var(--err)}
    .payroll-plan{padding:12px 0;border-top:1px solid var(--line)}
    .payroll-plan:first-of-type{border-top:0}
    .payroll-plan .between b{font-size:14px;line-height:20px}
    .payroll-card{display:flex;gap:12px;align-items:flex-start;padding:12px 16px;border-top:1px solid var(--line);min-width:0}
    .payroll-card .pcm{flex:1;min-width:0}
    .payroll-card .pcm b{font-size:14px;line-height:20px}
    .payroll-card .kv{margin-top:6px}
    .payroll-held{display:flex;align-items:center;gap:10px;padding:10px 16px;border-top:1px solid var(--line);min-width:0}
    .payroll-held .hm{flex:1;min-width:0}
    .payroll-held .hm b{display:block;font-size:14px;line-height:20px}
    .payroll-held .hm span{font-size:12px;line-height:18px;color:var(--muted)}
    .payroll-dim{opacity:.55}
  </style>`;

  // [직원, 완료 업무, 입력 토큰, 출력 토큰, 비중%]
  const ROWS = [['baek', 14, '1,240,000', '182,000', 38], ['ryu', 11, '820,000', '96,000', 26], ['chae', 9, '610,000', '71,000', 20], ['pyo', 6, '480,000', '40,000', 16]];
  const share = (p) => `<div class="payroll-bar"><div class="progress"><i style="width:${p}%"></i></div><span>${p}%</span></div>`;
  const table = (rows) => `<div class="hscroll"><table class="table"><thead><tr><th>직원</th><th class="num">완료 업무</th><th class="num">입력 토큰</th><th class="num">출력 토큰</th><th style="width:30%">비중</th></tr></thead>
      <tbody>${rows.map(([f, n, i, o, p, name]) => `<tr><td><span class="hstack" style="flex-wrap:nowrap">${face(f, 24)}<b style="font-weight:600">${name || NAME[f]}</b></span></td><td class="num">${n}건</td><td class="num">${i}</td><td class="num">${o}</td><td>${share(p)}</td></tr>`).join('')}</tbody></table></div>`;
  const cards = (rows) => rows.map(([f, n, i, o, p, name]) => `<div class="payroll-card">${face(f, 32)}<div class="pcm"><div class="between"><b>${name || NAME[f]}</b><span class="small muted">완료 ${n}건</span></div>${share(p)}<dl class="kv"><dt>입력</dt><dd>${i} 토큰</dd><dt>출력</dt><dd>${o} 토큰</dd></dl></div></div>`).join('');
  const usage = (rows, o = {}) => `<section class="pane">
      <div class="sh"><h2>직원별 사용량 <span class="n">${o.n ?? rows.length}</span></h2><span class="note">${o.note || '이번 주 · 비중 큰 순'}</span></div>
      ${o.tools || ''}
      <div class="pc-only" style="padding:8px 16px 16px">${table(rows)}</div>
      <div class="ph-only">${cards(o.phoneRows || rows)}</div>
      ${o.more ? `<div class="pane-pad" style="border-top:1px solid var(--line);padding-top:8px;padding-bottom:8px"><button class="more-link">${o.more}</button></div>` : ''}
    </section>`;

  const period = (on = '이번 주') => `<div class="hstack">${['오늘', '이번 주', '이번 달'].map((t) => R.chip(t, t === on)).join('')}<span class="grow"></span>${R.chip(`${ic('calendar', 16)} 12월`)}</div>`;
  const stats = (v = {}) => `<div class="stats">
      <div class="stat"><span>합계 토큰</span><b class="big-num">${v.total ?? '3.54M'}</b></div>
      <div class="stat"><span>완료 업무</span><b class="big-num">${v.done ?? '40건'}</b></div>
      <div class="stat"><span>절약된 토큰</span><b class="big-num">${v.saved ?? '약 0.41M'}</b></div>
      <div class="stat"><span>요금제 사용률</span><b class="big-num">${v.rate ?? '64%'}</b></div></div>`;

  const plan = (o = {}) => `<section class="pane pane-pad${o.dim ? '' : ''}">
      <div class="between"><b style="font-size:15px">AI 요금제 사용량</b>${o.status || `<span class="small muted">마지막 갱신 ${o.at || '14:02'}</span>`}</div>
      <div class="small muted" style="margin:4px 0 8px">참고용이에요. 실제 청구 금액과 다를 수 있어요.</div>
      ${o.inner || `<div class="${o.dim ? 'payroll-dim' : ''}">
        <div class="payroll-plan"><div class="between"><b>Claude</b><span class="small muted">${o.cReset || '17:00 초기화'}</span></div><div class="payroll-bar${o.c >= 90 ? ' full' : o.c >= 75 ? ' hot' : ''}"><div class="progress"><i style="width:${o.c ?? 64}%"></i></div><span>${o.c ?? 64}%${o.c >= 90 ? ' · 거의 다 씀' : ''}</span></div></div>
        <div class="payroll-plan"><div class="between"><b>GPT(Codex)</b><span class="small muted">내일 09:00 초기화</span></div><div class="payroll-bar"><div class="progress"><i style="width:${o.g ?? 31}%"></i></div><span>${o.g ?? 31}%</span></div></div></div>`}
      <div class="act" style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap">${o.btn || btn('지금 확인', 'secondary', { icon: 'retry' })}</div></section>`;
  const saver = () => `<section class="pane pane-pad"><b style="font-size:15px">토큰 아끼기 추천</b>
      <div class="mrow" style="margin-top:6px">${face('baek', 28)}<div class="mm"><b>긴 로그는 요약해서 읽게 하기</b><span>백서버 · 하루 약 120,000 토큰 절약</span></div></div>
      <div class="mrow">${face('ryu', 28)}<div class="mm"><b>매출 표는 바뀐 줄만 다시 읽기</b><span>류데이터 · 하루 약 60,000 토큰 절약</span></div></div></section>`;

  const head = { active: 'payroll', title: 'AI 사용 비용', sub: '상점·급여 › 비용 · 요금제 사용률과 직원별 토큰 · 예시 자료', actions: btn('지금 확인', 'secondary', { icon: 'retry' }) };
  const page = (o) => CSS + R.shell({ ...head, ...o });
  const grid = (main, side) => `<div class="payroll-grid"><div class="pm">${main}</div><div class="ps">${side}</div></div>`;

  R.page('payroll', {
    empty: () => page({
      body: `${period('오늘')}${grid(`${stats({ total: '0', done: '0건', saved: '0', rate: '–' })}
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
            ${[['baek', 'API 문서 갱신', '13:40부터 대기'], ['ryu', '매출 표 갱신', '14:05부터 대기'], ['chae', '배너 3종 색 확인', '14:20부터 대기']].map(([f, t, m]) => `<div class="payroll-held">${face(f, 32)}<div class="hm"><b>${t}</b><span>${badge('wait', '⏳ 보류')} ${NAME[f]} · ${m}</span></div>${btn('바로 시작', 'secondary')}</div>`).join('')}</section>
          ${stats({ rate: '92%' })}${usage(ROWS)}`,
        `${plan({ c: 92, g: 48, cReset: '17:00 초기화 · 2시간 40분 뒤' })}${saver()}`)}`
    }),

    done: () => page({
      body: `${period()}${grid(`${stats()}${usage(ROWS)}`,
        `${plan({ status: '<span class="saved">✓ 방금 받아 왔어요 · 14:20</span>' })}${saver()}`)}`,
      overlay: toast({ title: '사용량을 새로 받아 왔어요', desc: 'Claude 64% · GPT 31% · 14:20 기준' })
    }),

    error: () => page({
      body: `${period()}${grid(`${stats({ rate: '– (확인 실패)' })}${usage(ROWS, { note: '이번 주 · 기록은 정상' })}`,
        `<div class="failbox"><b>! 요금제 사용량을 받지 못했어요</b><div class="small">Claude 계정 로그인이 만료됐어요. 아래 막대는 3시간 전 값이라 지금과 다를 수 있어요. 직원별 사용량 기록은 이 PC에 남아 있어 정상이에요.</div></div>
          ${plan({ dim: true, at: '3시간 전 (11:20)', status: badge('err', '! 확인 실패'), btn: btn('다시 시도', 'primary', { icon: 'retry' }) + btn('AI 계정 연결 보기', 'ghost') })}${saver()}`)}`,
      overlay: toast({ kind: 'err', title: '사용량을 받지 못했어요', desc: 'Claude 로그인 만료 · 닫을 때까지 보여요', actions: btn('다시 시도', 'ghost') })
    }),

    many: () => {
      const names = ['문서정리', '번역', '고객응대', '자료조사', '회계', '마케팅', '영상편집', '보안점검'];
      const keys = ['ryu', 'baek', 'chae', 'pyo'];
      const extra = names.map((n, i) => [keys[i % 4], 8 - (i % 5), `${(420 - i * 30)},000`, `${(52 - i * 4)},000`, 9 - i, `${n} 담당 ${String.fromCharCode(65 + i)}`]);
      const rows = [...ROWS.map((r) => [...r.slice(0, 4), Math.round(r[4] * 0.5)]), ...extra];
      return page({
        body: `${period('이번 달')}${grid(`${stats({ total: '41.2M', done: '512건', saved: '약 5.8M', rate: '71%' })}
            ${usage(rows, {
              n: 24, note: '12월 · 비중 큰 순',
              tools: `<div class="hstack" style="padding:4px 16px 8px"><div class="inp" style="flex:1 1 200px;max-width:280px;height:40px">${ic('search', 16)}<span class="ph">직원 찾기</span></div>${R.chip('정렬: 비중 큰 순', true)}${R.chip('팀: 전체')}</div>`,
              phoneRows: rows.slice(0, 5), more: '모두 보기 24명 (12명 더) ›'
            })}`, `${plan({ c: 71, g: 40 })}${saver()}`)}`
      });
    }
  });
})();
