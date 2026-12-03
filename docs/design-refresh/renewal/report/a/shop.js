// A · 꾸미기 상점. 게임 돈은 '코인'(₩는 진짜 돈인 AI 사용 비용에만). 분류 10개.
// 폰·태블릿: 코인 줄 → '분류: 지금 분류 ▾ · 10개 중 n번째' 고르기 + 앞뒤 분류 → 내용 / PC(1024~): 분류 탭이 줄바꿈되어 모두 보임 + 오른쪽 현황 280
(() => {
  const { ic, badge, btn, empty, toast } = R;

  const CSS = `<style>
  .shop-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;align-items:start}
  .shop-grid>.shop-aside{display:none}
  @media (min-width:1024px){ .shop-grid{grid-template-columns:minmax(0,1fr) 280px;gap:24px} .shop-grid>.shop-aside{display:flex} }
  .shop-tabs{background:var(--surface);border:1px solid var(--line);border-radius:12px}
  .shop-tabs .tabs{border-bottom:0;flex-wrap:wrap}
  .shop-tabs{display:none}
  .shop-cat{display:flex;flex-direction:column;gap:8px}
  .shop-catsel{display:flex;align-items:center;gap:8px;min-height:48px;padding:0 14px;border:1px solid var(--input);border-radius:12px;background:var(--surface);font:inherit;font-size:15px;line-height:22px;color:var(--text);text-align:left;width:100%}
  .shop-catsel .grow{min-width:0}
  .shop-catsel .muted{font-size:13px}
  .shop-catnb{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
  @media (min-width:1024px){ .shop-tabs{display:block} .shop-cat{display:none} }
  .shop-fund{display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:0 12px;border-radius:8px;background:var(--surface2);font-size:13px;line-height:20px;color:var(--muted)}
  .shop-fund b{color:var(--text);font-size:15px}
  .shop-fbar{display:flex;align-items:center;justify-content:space-between;gap:8px;background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:10px 12px;font-size:13px;line-height:20px;color:var(--muted);flex-wrap:wrap}
  .shop-fbar b{color:var(--text);font-size:16px}
  .shop-item{display:flex;flex-direction:column;gap:8px;padding:12px}
  .shop-item h4{margin:0;overflow-wrap:anywhere}
  .shop-item p{margin:0}
  .shop-pic{aspect-ratio:4/3;border-radius:8px;background:var(--surface2);display:flex;align-items:center;justify-content:center;padding:10%;border:1px solid var(--line)}
  .shop-pic img{max-width:100%;max-height:100%;width:auto;height:auto;image-rendering:pixelated}
  .shop-price{font-weight:700;font-size:15px;line-height:22px}
  .shop-lock{font-size:12px;line-height:18px;color:var(--muted)}
  .shop-mis{display:flex;gap:12px;align-items:center;padding:14px 16px;border-top:1px solid var(--line);flex-wrap:wrap}
  .shop-mis:first-child{border-top:0}
  .shop-mis .mm{flex:1 1 220px;min-width:0}
  .shop-mis .mm b{display:block;font-size:14px;line-height:20px;overflow-wrap:anywhere}
  .shop-mis .mm span{font-size:12px;line-height:18px;color:var(--muted)}
  .shop-mis .pg{display:flex;align-items:center;gap:8px;margin-top:8px}
  .shop-mis .pg .progress{flex:1}
  .shop-mis.can{background:#FFFBEB;box-shadow:inset 3px 0 0 #D4A106}
  .shop-mis.got .mm b{color:var(--muted)}
  .shop-mis .side-act{display:flex;align-items:center;gap:8px;flex:none}
  .shop-long{white-space:normal}
  </style>`;

  const TABS = ['오늘의 특가', '가구·소품', '레벨 전용', '벽지', '바닥', '책상', '의자', '도감', '미션·업적', '코인 내역'];
  // PC: 탭 10개가 줄바꿈되어 모두 보임 / 폰·태블릿: 지금 분류가 늘 보이는 고르기 단추 + 앞뒤 분류(분류가 더 있다는 표시)
  const tabsBar = (on, mis = 3) => {
    const i = TABS.indexOf(on);
    const near = [TABS[i - 1], TABS[i + 1]].filter(Boolean);
    return `<div class="shop-tabs">${R.tabs(TABS.map((t) => [t, t === '미션·업적' ? mis || null : null, t === on]))}</div>
      <div class="shop-cat"><button class="shop-catsel" aria-haspopup="listbox" aria-label="분류 고르기, 지금 ${on}">${ic('menu', 18)}<span class="grow">분류 <b>${on}</b>${on === '미션·업적' && mis ? ` ${R.count(mis, '받을 보상')}` : ''}</span><span class="muted">${TABS.length}개 중 ${i + 1}번째</span>${ic('down', 16)}</button>
        <div class="shop-catnb"><span class="small muted">다른 분류</span>${near.map((t) => R.chip(t)).join('')}${R.chip(`모두 ${TABS.length}개 ›`)}</div></div>`;
  };

  const ITEMS = [
    ['화이트보드', ['neutral', '일반'], 120000, '회의실에 두면 회의 내용을 적어 둘 수 있어요. 회의가 조금 빨라져요.', 'whiteboard'],
    ['초록 화분', ['neutral', '일반'], 18000, '창가에 두면 사무실이 밝아 보여요.', 'flower-pot'],
    ['초록 소파', ['info', '고급'], 64000, '오래 앉아도 편한 소파예요. 쉬는 시간이 짧아져요.', 'sofa-green'],
    ['스탠드 조명', ['info', '고급'], 42000, '어두운 구석을 밝혀 줘요. 밤 근무 분위기가 부드러워져요.', 'arc-lamp'],
    ['커피 머신', ['info', '★ 희귀'], 150000, '아침마다 직원 기분이 좋아져요. 하루 한 번 보너스.', 'coffee-machine'],
    ['오락기', ['info', '★ 희귀'], 220000, '휴게실에 두면 쉬는 직원이 모여요.', 'arcade'],
    ['샌드백', ['neutral', '일반'], 36000, '스트레스를 푸는 곳. 휴게실 전용이에요.', 'punching-bag'],
    ['큰 책장', ['info', '고급'], 88000, '매뉴얼과 지식 문서를 꽂아 두는 책장이에요.', 'bookshelf']
  ];
  // 게임 돈은 코인. ₩는 진짜 돈(AI 사용 비용)에만 쓴다
  const won = (n) => `코인 ${n.toLocaleString('ko-KR')}`;
  const item = ([n, g, p, d, art], o = {}) => `<div class="card shop-item${o.sel ? ' sel' : ''}">
      <div class="shop-pic"><img src="${R.asset(`furn-${art}.png`)}" alt="${n} 그림"></div>
      <div class="hstack">${badge(g[0], g[1])}${o.sale ? badge('err', `할인 ${o.sale}`) : ''}${o.placed ? badge('ok', '✓ 놓음') : ''}</div>
      <h4 class="${o.long ? '' : 'clamp2'}">${n}</h4>
      <p class="small muted ${o.long ? '' : 'clamp2'}">${d}</p>
      ${o.more ? '<button class="more-link" style="padding:0;text-align:left">더 보기</button>' : ''}
      <div class="between" style="margin-top:auto"><span class="shop-price">${won(p)}</span>${o.action ?? (o.placed ? btn('서랍으로', 'ghost') : btn('사기'))}</div>
      ${o.lock ? `<div class="shop-lock">${ic('lock', 14)} ${o.lock}</div>` : ''}
    </div>`;

  const filters = (o = {}) => `<div class="between">
      <div class="chips">${['전체', '일반', '고급', '★ 희귀', '◆ 전설'].map((g) => R.chip(g, g === (o.grade || '전체'))).join('')}</div>
      <div class="hstack">${R.chip(`${o.buyable ? '☑' : '☐'} 지금 살 수 있는 것만`, o.buyable)}${o.sort ? R.chip(`정렬: ${o.sort} ${ic('down', 14)}`) : ''}</div></div>`;

  const fundBar = (amt = 1240000) => `<div class="shop-fbar ph-only"><span>${ic('coin', 16)} 가진 코인 <b>${amt.toLocaleString('ko-KR')}</b></span><span>Lv.4 · 다음 레벨까지 코인 260,000</span></div>`;

  const MIS = [
    { t: '첫 결재 10건 처리하기', d: '결재함에서 승인·반려를 10번 해 보세요', now: 10, of: 10, r: 30000 },
    { t: '직원 4명 모으기', d: '직원 추가나 마켓으로 4명을 채우세요', now: 4, of: 4, r: 50000 },
    { t: '회의 3번 열기', d: '회의실에서 회의를 끝까지 마치세요', now: 3, of: 3, r: 20000 },
    { t: '업무 보드에 카드 20장', d: '업무 보드에 할 일을 20개 만들어 보세요', now: 13, of: 20, r: 40000 },
    { t: '결과물 5개 모으기', d: '보고·결과물에 결과가 5개 쌓이면 끝나요', now: 2, of: 5, r: 25000 },
    { t: '하루 기록 7일 연속', d: '하루 기록을 7일 연속으로 남기세요', now: 5, of: 7, r: 60000 }
  ];
  // st: can(받을 수 있음) / got(받음) / run(진행 중)
  const mission = (m, st) => {
    const pct = Math.round((m.now / m.of) * 100);
    const right = st === 'can' ? `${badge('wait', '⏳ 받을 수 있음')}${btn('받기', 'primary')}`
      : st === 'got' ? `${badge('ok', '✓ 받음')}`
      : `${badge('info', `▶ ${m.now} / ${m.of}`)}`;
    return `<div class="shop-mis ${st}"><div class="mm"><b>${m.t}</b><span>${m.d} · 보상 ${won(m.r)}</span>
        <div class="pg"><div class="progress"><i style="width:${pct}%;${st === 'got' ? 'background:var(--ok)' : ''}"></i></div><span class="small muted">${m.now} / ${m.of}</span></div></div>
      <div class="side-act">${right}</div></div>`;
  };

  const aside = (o = {}) => { o = { can: 3, ...o }; return `<aside class="shop-aside stack">
      <div class="card"><div class="lbl-s">가진 코인 · 진짜 돈이 아니에요</div><div class="big-num">${(o.fund ?? 1240000).toLocaleString('ko-KR')}</div>
        <div class="small muted" style="margin-top:4px">Lv.4 · 다음 레벨까지 코인 260,000</div><div class="progress" style="margin-top:8px"><i style="width:72%"></i></div></div>
      <div class="card"><div class="between"><h3 class="ctitle" style="font-size:15px;line-height:22px">받을 보상</h3>${o.can ? badge('wait', `⏳ ${o.can}건`) : badge('neutral', '0건')}</div>
        <p class="small muted" style="margin:6px 0 0">${o.can ? `미션 ${o.can}개를 끝냈어요. 받기를 누르면 코인이 들어와요.` : '지금 받을 보상이 없어요.'}</p>
        ${o.can ? `<div class="act" style="margin-top:12px">${btn(`모두 받기 (${o.can})`, 'primary', { block: true })}</div>` : ''}</div>
      <div class="card"><div class="between" style="margin-bottom:4px"><h3 class="ctitle" style="font-size:15px;line-height:22px">최근 코인 내역</h3><button class="more-link">코인 내역 ›</button></div>
        ${(o.hist || [['＋', '미션 보상', '+30,000', '오늘 10:12'], ['－', '초록 화분', '−18,000', '어제 17:40'], ['＋', '레벨업 보상', '+100,000', '12월 1일']]).map(([s, t, a, w]) => `<div class="mrow"><span class="badge ${s === '＋' ? 'ok' : 'neutral'}">${s}</span><div class="mm"><b>${t}</b><span>${w}</span></div><b class="small">${a}</b></div>`).join('')}</div>
    </aside>`; };

  const head = {
    active: 'shop', title: '꾸미기 상점', sub: '코인으로 사무실 물건을 사고 미션 보상을 받아요 · 코인은 진짜 돈이 아니에요 · 예시 자료',
    actions: `<span class="shop-fund">${ic('coin', 16)} 가진 코인 <b>1,240,000</b></span><div class="inp pc-wide-only" style="width:200px;height:40px">${ic('search', 16)}<span class="ph">물건 찾기</span></div>`
  };
  const page = (main, o = {}) => R.shell({ ...head, ...o.shell, body: `${CSS}${fundBar(o.fund)}<div class="shop-grid"><div class="stack">${main}</div>${aside(o.aside)}</div>` });

  R.page('shop', {
    empty: () => page(`${tabsBar('가구·소품', 0)}${filters({ grade: '◆ 전설', buyable: true })}
        ${empty({ f: 'chae', title: '조건에 맞는 물건이 없어요', desc: '‘◆ 전설’ 등급 중 지금 코인으로 살 수 있는 물건이 없어요. 필터를 지우거나 미션으로 코인을 모아 보세요.', action: `<div class="hstack" style="justify-content:center;margin-top:16px">${btn('필터 지우기', 'primary')}${btn('미션 보기')}</div>` })}`, { aside: { can: 0 } }),

    loading: () => page(`${tabsBar('미션·업적', null)}${R.loading('미션과 업적을 불러오는 중…')}
        <section class="pane" aria-hidden="true">${[1, 2, 3, 4].map(() => `<div class="shop-mis"><div class="mm" style="display:flex;flex-direction:column;gap:8px"><span class="sk l"></span><span class="sk s"></span><span class="sk" style="height:8px"></span></div><span class="sk" style="width:64px;height:32px"></span></div>`).join('')}</section>`,
      { aside: { can: 0, hist: [] } }),

    progress: () => page(`${tabsBar('미션·업적', 0)}
        <div class="between"><div class="chips">${R.chip('진행 중 3', true)}${R.chip('받을 수 있음 0')}${R.chip('받음 12')}${R.chip('숨은 업적 4')}</div><span class="small muted">미션은 매주 월요일에 새로 생겨요</span></div>
        ${R.sec('진행 중', 3, '끝나면 받기 버튼이 생겨요', MIS.slice(3).map((m) => mission(m, 'run')).join(''))}
        ${R.sec('숨은 업적', 4, '조건은 비밀이에요', `<div class="pane-pad small muted" style="border-top:1px solid var(--line)">🔒 숨은 업적 4개 · 사무실에서 여러 가지를 해 보면 열려요.</div>`)}`, { aside: { can: 0 } }),

    waiting: () => page(`${tabsBar('미션·업적', 3)}
        ${R.banner('wait', '⏳ 받을 수 있는 보상 3건', '미션을 끝냈어요. 받기를 눌러야 코인이 들어와요.', btn('모두 받기 (3)', 'primary'))}
        ${R.sec('받을 수 있음', 3, '오래된 순', MIS.slice(0, 3).map((m) => mission(m, 'can')).join(''))}
        ${R.sec('진행 중', 3, '', MIS.slice(3).map((m) => mission(m, 'run')).join(''))}`, { aside: { can: 3 } }),

    done: () => R.shell({
      ...head, actions: `<span class="shop-fund">${ic('coin', 16)} 가진 코인 <b>1,340,000</b></span>`,
      body: `${CSS}${fundBar(1340000)}<div class="shop-grid"><div class="stack">${tabsBar('미션·업적', 0)}
        ${R.banner('ok', '✓ 보상 3건 코인 100,000을 받았어요', '가진 코인에 들어왔어요. 코인 내역에도 남겼어요.', btn('코인 내역 보기', 'secondary'))}
        ${R.sec('받음', 3, '방금', MIS.slice(0, 3).map((m) => mission(m, 'got')).join(''))}
        ${R.sec('진행 중', 3, '', MIS.slice(3).map((m) => mission(m, 'run')).join(''))}</div>
        ${aside({ fund: 1340000, can: 0, hist: [['＋', '미션 보상 3건', '+100,000', '방금'], ['＋', '미션 보상', '+30,000', '오늘 10:12'], ['－', '초록 화분', '−18,000', '어제 17:40']] })}</div>`,
      overlay: toast({ title: '보상 코인 100,000을 받았어요', desc: '미션 3개 · 가진 코인 1,340,000', actions: btn('코인 내역', 'ghost') })
    }),

    error: () => R.shell({
      ...head,
      body: `${CSS}${fundBar()}<div class="shop-grid"><div class="stack">${tabsBar('가구·소품')}
        ${R.banner('err', '! ‘오락기’를 사지 못했어요', '상점 서버에 연결하지 못했어요. 코인은 빠지지 않았어요. 잠시 뒤 다시 시도해 주세요.', btn('다시 시도', 'secondary', { icon: 'retry' }))}
        ${filters()}
        <div class="cards sm">
          ${item(ITEMS[5], { sel: true, action: btn('다시 시도', 'primary', { icon: 'retry' }) })}
          ${item(['대형 수족관', ['info', '◆ 전설'], 1800000, '사무실 가운데 두는 큰 수족관이에요. 손님이 오면 놀라요.', 'aquarium'], { action: btn('사기', 'secondary', { disabled: true }), lock: '코인이 560,000 모자라요' })}
          ${item(['유리 회의 탁자', ['info', '◆ 전설'], 900000, '레벨 전용 가구예요.', 'lv-glass-table'], { action: btn('사기', 'secondary', { disabled: true }), lock: '회사 Lv.6부터 살 수 있어요' })}
          ${item(ITEMS[1])}
        </div></div>${aside()}</div>`,
    }),

    long: () => page(`${tabsBar('가구·소품')}${filters()}
        <div class="cards sm">
          ${item(['양면 자석 화이트보드와 이동식 바퀴 받침대 세트(보드 마커 12색·지우개·자석 단추 포함)', ['info', '★ 희귀'], 340000, '앞뒤 두 면에 쓸 수 있는 큰 화이트보드예요. 바퀴가 달려 회의실과 휴게실 사이를 옮길 수 있고, 높이를 4단계로 바꿀 수 있어요. 마커 12색과 자석 단추가 함께 와요. 이 보드 옆에서 회의하면 결정이 조금 빨라지고, 회의록에 보드 사진이 함께 남아요. 겨울 시즌 한정 색상(눈 흰색)도 고를 수 있어요.', 'whiteboard'], { sel: true, more: true, sale: '20%' })}
          ${item(['아주 긴 이름의 겨울 한정 크리스마스 트리 장식 세트 — 반짝이 전구와 선물 상자 여섯 개 포함', ['info', '고급'], 98000, '12월 한 달 동안만 살 수 있어요. 트리 옆에 선물 상자가 놓이고 밤이 되면 전구가 반짝여요. 직원들이 트리 앞에서 잠깐씩 쉬어 가요.', 'xmas-tree'], { more: true })}
          ${item(ITEMS[2])}${item(ITEMS[3])}
        </div>
        <section class="pane pane-pad"><div class="lbl-s">고른 물건 · 전체 설명</div><h3 class="ctitle shop-long" style="overflow-wrap:anywhere">양면 자석 화이트보드와 이동식 바퀴 받침대 세트(보드 마커 12색·지우개·자석 단추 포함)</h3>
          <p class="read" style="margin:8px 0 0">앞뒤 두 면에 쓸 수 있는 큰 화이트보드예요. 바퀴가 달려 회의실과 휴게실 사이를 옮길 수 있고, 높이를 4단계로 바꿀 수 있어요. 마커 12색과 자석 단추가 함께 와요. 이 보드 옆에서 회의하면 결정이 조금 빨라지고, 회의록에 보드 사진이 함께 남아요. 겨울 시즌 한정 색상(눈 흰색)도 고를 수 있어요.</p>
          <div class="hstack" style="margin-top:12px">${btn('사기 · 코인 340,000', 'primary')}${btn('접기', 'ghost')}</div></section>`),

    many: () => page(`${tabsBar('가구·소품', 9)}
        <div class="between"><div class="inp" style="flex:1 1 220px;max-width:360px">${ic('search', 16)}<span class="ph">물건 248개에서 찾기</span></div><span class="small muted">248개 중 8개 보는 중</span></div>
        ${filters({ sort: '싼 순' })}
        <section class="pane"><div class="sh"><h2>사무실에 놓은 가구 <span class="n">36</span></h2><button class="more-link">모두 보기 36건 ›</button></div>
          <div class="pane-pad small muted" style="padding-top:4px">화이트보드 ×4 · 초록 소파 ×6 · 초록 화분 ×9 · 큰 책장 ×3 · 그 밖에 14개</div></section>
        <div class="cards sm">${ITEMS.map((it, i) => item(it, { placed: i === 1 || i === 6, sale: i === 4 ? '10%' : '' })).join('')}</div>
        <div class="between"><span class="small muted">1–8 / 248</span>${btn('물건 더 보기 (240개 남음)')}</div>`, { aside: { can: 9 } })
  });
})();
