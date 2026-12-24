// A · 업데이트 소식. 위에서부터 새 버전(대기) → 지금 버전 → 지난 버전(접힘).
// 폰·태블릿: 1칸 / PC: 소식 칸 + 오른쪽 240~300 확인 상태 칸(마지막 확인·자동 확인)
(() => {
  const { ic, badge, btn, toast, empty } = R;

  const CSS = `<style>
  .updates-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;align-items:start}
  @media (min-width:1024px){ .updates-grid{grid-template-columns:minmax(0,1fr) 300px;gap:24px} }
  .updates-ver{background:var(--surface);border:0;border-radius:var(--r-card);padding:16px;display:flex;flex-direction:column;gap:12px;min-width:0;box-shadow:var(--shadow-card)}
  .updates-ver.new{box-shadow:inset 0 3px 0 #D4A106}
  .updates-ver.cur{box-shadow:inset 0 3px 0 var(--ok)}
  .updates-ver h3{font-size:18px;line-height:26px;margin:0;overflow-wrap:anywhere}
  .updates-arrow{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);color:var(--muted)}
  .updates-arrow b{color:var(--text)}
  .updates-list{margin:0;padding:0 0 0 20px;font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),22px)}
  .updates-list li{margin:2px 0;overflow-wrap:anywhere}
  .updates-old{display:flex;align-items:center;gap:12px;min-height:56px;padding:8px 16px;border-top:1px solid var(--line);flex-wrap:wrap}
  .updates-old:first-child{border-top:0}
  .updates-old .mm{flex:1 1 200px;min-width:0}
  .updates-old .mm b{font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px)}
  .updates-old .mm span{display:block;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
  .updates-dl{display:flex;flex-direction:column;gap:6px}
  .updates-dl .progress{height:10px}
  </style>`;

  const head = { active: 'updates', title: '업데이트 소식', sub: '지금 쓰는 버전은 v1.10.1이에요 · 예시 자료', actions: btn('지금 확인', 'secondary', { icon: 'retry' }) };

  const NEW = ['결재함에서 여러 건을 한 번에 승인할 수 있어요', '업무 보드 카드에 마감일을 정할 수 있어요', '사무실 지도가 폰에서 더 빨리 열려요', '직원 마켓에 디자이너 3명이 새로 들어왔어요', '설정에서 바꾼 값이 저장됐는지 바로 보여 줘요'];
  const newCard = (o = {}) => `<section class="updates-ver new">
      <div class="between"><div class="hstack">${badge('wait', o.tag || '⏳ 설치 대기')}<span class="small muted">12월 3일 공개</span></div><span class="small muted">77MB</span></div>
      <h3>새 버전 v1.11.0이 나왔어요</h3>
      <div class="updates-arrow">지금 <b>v1.10.1</b> ${ic('chev', 14)} 설치하면 <b>v1.11.0</b> · 다시 열 때 1분쯤 걸려요</div>
      ${o.body || `<ul class="updates-list">${NEW.slice(0, 3).map((x) => `<li>${x}</li>`).join('')}</ul><button class="more-link" style="padding:0;text-align:left">바뀐 점 ${NEW.length}가지 모두 보기</button>`}
      ${o.actions ?? `<div class="hstack">${btn('지금 업데이트', 'primary', { icon: 'download' })}${btn('설치 파일 직접 받기')}${btn('이 버전 건너뛰기', 'ghost')}</div>`}
    </section>`;
  const curCard = (v = 'v1.10.1', o = {}) => `<section class="updates-ver cur">
      <div class="hstack">${badge('ok', '✓ 지금 버전')}<span class="small muted">${o.when || '11월 27일 설치'}</span></div>
      <h3>${v}</h3>
      <ul class="updates-list">${(o.items || ['직원 패널에서 결재 기록을 볼 수 있어요', '단체방 첨부가 20MB를 넘으면 알려 줘요']).map((x) => `<li>${x}</li>`).join('')}</ul></section>`;
  const OLD = [['v1.10.0', '11월 20일', '빠른 대화에 작업 폴더를 정할 수 있어요'], ['v1.9.2', '11월 12일', '사무실 꾸미기 서랍 오류를 고쳤어요'], ['v1.9.1', '11월 5일', '하루 기록 날짜가 하루 밀리던 문제를 고쳤어요']];
  const oldList = (list = OLD, o = {}) => R.sec('지난 버전', o.n ?? list.length, '눌러서 펼쳐요', `<div style="border-top:1px solid var(--line)">${list.map(([v, d, t]) => `<div class="updates-old"><div class="mm"><b>${v}</b> <span class="small muted" style="display:inline">· ${d}</span><span>${t}</span></div>${btn('펼치기', 'ghost', { icon: 'down' })}</div>`).join('')}
      ${o.more ? `<div class="updates-old"><span class="small muted grow">${o.more}</span>${btn(`모두 보기 ${o.n}건`)}</div>` : ''}</div>`);

  const side = (o = {}) => `<aside class="stack">
      <div class="card"><div class="lbl-s">확인 상태</div>
        <div class="kv"><dt>지금 버전</dt><dd>${o.cur || 'v1.10.1'}</dd><dt>마지막 확인</dt><dd>${o.checked || '오늘 14:02'}</dd><dt>결과</dt><dd>${o.result || '⏳ 새 버전 1개'}</dd></div></div>
      <div class="card"><div class="lbl-s">자동 확인</div><p class="small" style="margin:0">앱을 켤 때마다 새 버전을 확인해요. 설치는 대표님이 누를 때만 해요.</p>
        <div class="act" style="margin-top:12px">${btn('설정에서 바꾸기', 'ghost')}</div></div>
    </aside>`;
  const page = (main, o = {}) => R.shell({ ...head, ...o.shell, body: `${CSS}${o.top || ''}<div class="updates-grid"><div class="stack">${main}</div>${side(o.side)}</div>` });

  R.page('updates', {
    empty: () => page(`${empty({ f: 'baek', title: '새 버전이 없어요', desc: '지금 쓰는 v1.10.1이 가장 최신이에요. 새 버전이 나오면 여기와 위 막대에 알려 드려요.', action: btn('지금 확인', 'primary', { icon: 'retry' }) })}
        ${curCard()}${oldList()}`, { side: { result: '✓ 최신 버전이에요' } }),

    loading: () => page(`${R.loading('설치 파일을 확인하는 중…')}
        <section class="updates-ver" aria-hidden="true"><span class="sk t"></span><span class="sk l"></span><span class="sk s"></span><span class="sk" style="height:40px;width:60%"></span></section>
        ${curCard()}<section class="pane" aria-hidden="true"><div class="sh"><h2>지난 버전</h2></div>${R.skRows(3)}</section>`,
    { side: { checked: '확인하는 중…', result: '…' }, shell: { actions: btn('확인하는 중…', 'secondary', { busy: true, disabled: true }) } }),

    progress: () => page(`${newCard({
      tag: '▶ 내려받는 중',
      actions: `<div class="updates-dl" role="status"><div class="between"><b>내려받는 중 62%</b><span class="small muted">48MB / 77MB · 약 30초 남음</span></div>
          <div class="progress"><i style="width:62%"></i></div><span class="small muted">다 받으면 설치하고 앱을 다시 열어요. 그동안 직원들은 하던 일을 계속해요.</span></div>
        <div class="hstack">${btn('내려받는 중…', 'primary', { busy: true, disabled: true })}${btn('취소', 'ghost')}</div>`
    })}${curCard()}${oldList()}`, { side: { result: '▶ 내려받는 중 62%' } }),

    waiting: () => page(`${newCard()}${curCard()}${oldList()}`, {
      top: R.banner('wait', '⏳ 새 버전 v1.11.0을 설치할 수 있어요', '설치하면 앱이 한 번 다시 열려요. 진행 중인 직원 일은 이어서 해요.')
    }),

    done: () => R.shell({
      ...head,
      body: `${CSS}<div class="updates-grid"><div class="stack">
        <div class="donebox"><div class="dh">✓ v1.11.0으로 업데이트했어요</div><div class="dd">오늘 14:12에 설치하고 다시 열었어요. 바뀐 점 5가지를 아래에서 볼 수 있어요.</div><div class="dact">${btn('바뀐 점 보기', 'primary')}${btn('닫기', 'ghost')}</div></div>
        ${curCard('v1.11.0', { when: '방금 설치', items: NEW })}
        ${oldList([['v1.10.1', '11월 27일', '직원 패널에서 결재 기록을 볼 수 있어요'], ...OLD.slice(0, 2)])}</div>
        ${side({ cur: 'v1.11.0', checked: '방금', result: '✓ 최신 버전이에요' })}</div>`,
      overlay: toast({ title: '업데이트했어요', desc: 'v1.10.1 → v1.11.0', actions: btn('바뀐 점 보기', 'ghost') })
    }),

    error: () => page(`${newCard({
      tag: '! 내려받기 실패',
      actions: `<div class="failbox"><b>! 새 버전을 내려받지 못했어요</b><div class="small">48MB까지 받다가 인터넷이 끊겼어요. 지금 앱은 그대로 v1.10.1이고, 직원 일에는 영향이 없어요. 인터넷을 확인한 뒤 다시 시도해 주세요.</div></div>
        <div class="hstack">${btn('다시 시도', 'primary', { icon: 'retry' })}${btn('설치 파일 직접 받기')}</div>`
    })}${curCard()}${oldList()}`, {
      side: { result: '! 내려받기 실패' },
      shell: { overlay: toast({ kind: 'err', title: '내려받지 못했어요', desc: 'v1.11.0 · 인터넷 연결 끊김 · 닫을 때까지 보여요', actions: btn('다시 시도', 'ghost') }) }
    }),

    long: () => {
      const items = [...NEW, '회의 결과 고르기 창에서 긴 회의록을 접었다 펼 수 있어요', '직원 내보내기 결과를 경고창 대신 알림으로 보여 줘요', '단체방에서 아주 긴 메시지를 12줄까지만 보여 주고 “더 보기”로 펼쳐요', '업무 카드 상세에서 하위 업무를 상태별로 거를 수 있어요', '상점 탭이 폰에서 한 줄로 보이고 옆으로 밀어서 고를 수 있어요'];
      return page(`${newCard({
        body: `<ul class="updates-list">${items.slice(0, 8).map((x) => `<li>${x}</li>`).join('')}</ul>
          <div class="quote"><div class="clamp3">${R.LONG_TEXT}</div><button class="more-link">더 보기 (만든 사람의 말 전체)</button></div>
          <button class="more-link" style="padding:0;text-align:left">바뀐 점 24가지 모두 보기 (16가지 더)</button>`
      })}${curCard()}${oldList()}`);
    },

    many: () => page(`${newCard({
      tag: '⏳ 새 버전 5개',
      body: `<p class="small muted" style="margin:0">v1.10.2부터 v1.11.0까지 5개를 한 번에 받아요. 건너뛴 버전 1개도 함께 설치돼요.</p>
        <div style="border:0;border-radius:var(--r-in);background:var(--surface2);overflow:hidden">${[['v1.11.0', '12월 3일', '바뀐 점 5가지'], ['v1.10.5', '12월 1일', '바뀐 점 3가지'], ['v1.10.4', '11월 30일', '건너뛴 버전 · 바뀐 점 2가지']].map(([v, d, t]) => `<div class="updates-old"><div class="mm"><b>${v}</b><span>${d} · ${t}</span></div>${btn('펼치기', 'ghost', { icon: 'down' })}</div>`).join('')}
          <div class="updates-old"><span class="small muted grow">함께 받는 이전 새 버전</span>${btn('2개 더 보기', 'ghost')}</div></div>`
    })}${curCard()}
      <div class="between"><div class="inp" style="flex:1 1 220px;max-width:360px">${ic('search', 16)}<span class="ph">지난 버전 38개에서 찾기</span></div><div class="chips">${R.chip('전체', true)}${R.chip('새 기능')}${R.chip('고친 점')}</div></div>
      ${oldList(OLD, { n: 38, more: '3개 보는 중 · 1.0부터 모든 기록' })}`, { side: { result: '⏳ 새 버전 5개' } })
  });
})();
