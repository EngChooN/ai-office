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
    .office-pin .bb{background:var(--surface);border:1px solid var(--line);border-radius:8px;padding:2px 6px;font-size:max(var(--fs-min),11px);line-height:max(var(--lh-min),16px);font-weight:650;box-shadow:0 2px 6px rgba(0,0,0,.18);max-width:100%;overflow-wrap:anywhere;text-align:center}
    .office-pin .bb.wait{background:var(--waitbg);color:var(--wait);border-color:#E7B949}
    .office-pin .bb.err{background:var(--errbg);color:var(--err);border-color:#F09A90}
    .office-pin .bb.ok{background:var(--okbg);color:var(--ok);border-color:#7BCF98}
    .office-pin .bb.info{background:var(--sel);color:var(--press);border-color:#A9B9EE}
    .office-pin .bb.long{font-weight:500;text-align:left;width:150px;max-width:150px}
    .office-pin .nm{font-size:max(var(--fs-min),11px);line-height:max(var(--lh-min),14px);font-weight:700;color:#fff;background:rgba(23,32,51,.78);border-radius:4px;padding:1px 5px;white-space:nowrap}
    .office-cover{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;text-align:center;padding:16px;background:rgba(244,246,250,.86)}
    .office-cover b{font-size:16px;line-height:24px}
    .office-cover span{font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);color:var(--muted)}
    .office-floors{display:flex;gap:8px;align-items:center;flex-wrap:wrap;min-width:0}
    .office-floors>.fchip{flex:none}
    .office-legend{display:flex;gap:4px 12px;flex-wrap:wrap;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
    .office-grp{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);font-weight:700;color:var(--muted);padding:8px 16px 6px;border-top:1px solid var(--line);background:var(--surface2)}
    .office-grp.wait{color:var(--wait);background:var(--waitbg)}
    .office-grp.err{color:var(--err);background:var(--errbg)}
    .office-ask{border:2px solid #E7B949;border-radius:12px;padding:12px;margin:12px 16px;display:flex;flex-direction:column;gap:8px;background:var(--surface)}
    .office-ask .act{display:flex;gap:8px;flex-wrap:wrap}
    .office-ask .act .btn{flex:1 1 auto}
    .office-tools{display:flex;gap:8px;flex-wrap:wrap;padding:8px 16px 12px}
    .office-tools .inp{flex:1 1 160px;height:40px}
    .office-veil{position:fixed;inset:0;z-index:29;background:rgba(0,0,0,.2)}
    .office-drawer h2{font-size:18px;line-height:26px;margin:0}
    .office-items{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
    .office-item{border:1px solid var(--line);border-radius:8px;padding:8px;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);text-align:center;background:var(--surface);min-width:0}
    .office-item i{display:block;height:36px;border-radius:6px;background:var(--surface2);margin-bottom:6px}
    .office-item.on{box-shadow:inset 0 0 0 2px var(--primary);border-color:var(--primary)}
    .office-item.on b{color:var(--press)}
    .office-mini{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
    .office-mini div{border:1px solid var(--line);border-radius:8px;padding:8px 10px;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);min-width:0}
    .office-mini div.on{border-color:var(--primary);background:var(--sel)}
    .office-mini b{display:block;font-size:max(var(--fs-min),13px)}
    .office-blank{min-height:240px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;text-align:center;padding:24px 16px;border-radius:8px;background:var(--surface2);border:1px dashed var(--input)}
    @media (min-width:768px){.office-blank{aspect-ratio:16/10}}
    .office-blank b{font-size:18px;line-height:26px}
    .office-blank p{margin:0;font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),22px);color:var(--muted);max-width:360px}
    @media (max-width:767px){.office-blank p{font-size:16px;line-height:24px}}
    /* 회사 레벨 줄(B4-①): 층 칩 오른쪽, 폰은 층 칩 아래 한 줄 */
    .office-lv{display:flex;align-items:center;gap:4px 8px;flex-wrap:wrap;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);color:var(--muted);min-width:0}
    .office-lv b{color:var(--text)}
    .office-lv .progress{width:72px;flex:none}
    .office-lv .more-link{padding:0;min-height:0}
    .office-next{background:var(--sel);border:1px solid #A9B9EE;border-radius:8px;padding:8px 12px;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);color:var(--press)}
    @media (max-width:767px){.office-floors .office-lv{order:5}.office-lv{flex-basis:100%;font-size:16px;line-height:24px}.office-lv .more-link{font-size:16px;min-height:48px}.office-next{font-size:16px;line-height:24px}}
    /* 지도 확대·축소(B3-①): 오른쪽 아래 세로 묶음, PC 40 / 폰 48 */
    .office-zoom{position:absolute;right:8px;bottom:8px;display:flex;flex-direction:column;gap:4px;background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:4px;box-shadow:0 2px 8px rgba(0,0,0,.18)}
    .office-zoom button{width:40px;height:40px;border:0;border-radius:8px;background:none;display:flex;align-items:center;justify-content:center;font:inherit;font-size:20px;line-height:max(var(--lh-min),20px);font-weight:700;color:var(--text);padding:0}
    .office-zoom button:disabled{color:var(--muted);opacity:.5}
    /* 폰: 지도 위 버튼이 말풍선·고른 물건을 덮지 않게 지도 아래 별도 줄로(각 48px, 8px 간격) */
    @media (max-width:767px){.office-stage .office-zoom{display:none}}
    .office-zoomrow{display:none}
    @media (max-width:767px){.office-zoomrow{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}
      .office-zoomrow .zl{flex:1 1 auto;font-size:16px;line-height:24px;color:var(--muted)}
      .office-zoomrow button{width:48px;height:48px;border:1px solid var(--input);border-radius:8px;background:var(--surface);display:flex;align-items:center;justify-content:center;font:inherit;font-size:20px;line-height:24px;font-weight:700;color:var(--text);padding:0;flex:none}
      .office-zoomrow button:disabled{color:var(--muted);opacity:.5}}
    /* 잠긴 위층 표시(누르는 곳 아님): Lv.4는 1층만 */
    .office-lock{display:inline-flex;align-items:center;gap:4px;min-height:40px;padding:0 4px;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);color:var(--muted);white-space:nowrap}
    @media (max-width:767px){.office-lock{min-height:24px}}
    .office-gest{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
    @media (max-width:767px){.office-gest,.office-legend{font-size:16px;line-height:24px}}
    /* 꾸미기 중 고른 물건(B3-②) */
    .office-selbox{position:absolute;width:11%;aspect-ratio:1;transform:translate(-50%,-50%);border:2px solid var(--primary);border-radius:6px;background:rgba(49,86,200,.12);display:flex;align-items:center;justify-content:center}
    .office-selbox img{width:78%;height:auto;image-rendering:pixelated}
    .office-tbar{position:absolute;left:50%;bottom:calc(100% + 8px);transform:translateX(-50%);display:flex;align-items:center;gap:6px;background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:6px;box-shadow:0 4px 12px rgba(0,0,0,.22);white-space:nowrap}
    .office-tbar .btn{min-height:40px;padding:8px 10px;white-space:nowrap}
    @media (max-width:1023px){.office-tbar .tn{display:none}.office-tbar .btn{padding:8px}}
    .office-tbar .tn{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);font-weight:700;color:var(--muted);padding:0 4px}
    @media (max-width:767px){.office-tbar{display:none}}
    .office-tools4{display:none}
    @media (max-width:767px){.office-tools4{display:flex;flex-direction:column;gap:8px;flex:none;border-top:1px solid var(--line);padding-top:8px}.office-tools4 .between{flex-wrap:nowrap}.office-tools4 .g{display:flex;gap:8px}.office-tools4 .g .btn{flex:1 1 auto;min-height:48px;padding:8px;white-space:nowrap}}
    .office-red.btn{color:var(--err)}
    @media (max-width:767px){.office-drawer .hint,.office-item,.office-drawer .saved{font-size:16px;line-height:24px}.office-drawer .fchip{font-size:16px}}
    .office-dfoot{display:flex;gap:8px;flex-wrap:wrap;justify-content:space-between;flex:none}
    @media (max-width:767px){.office-dfoot .btn{flex:1 1 0;min-width:0}}
    /* 서랍 틀: 머리·행동 줄은 고정, 본문만 스크롤 */
    .office-drawer{overflow:hidden}
    .office-dhead{flex:none}
    .office-dbody{flex:1 1 auto;min-height:0;overflow-y:auto;display:flex;flex-direction:column;gap:12px;padding-bottom:4px}
    .office-cue{flex:none;position:relative;margin-top:-12px;padding-top:4px;text-align:center;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);font-weight:600;color:var(--muted)}
    .office-cue::before{content:'';position:absolute;left:0;right:0;bottom:100%;height:40px;background:linear-gradient(rgba(255,255,255,0),var(--surface));pointer-events:none}
    /* 폰 꾸미기: 지도·확대 줄이 서랍 위에 보이도록 회사 레벨 줄과 머리 꾸미기 버튼은 접음(위 막대 연필이 같은 일) */
    @media (max-width:767px){.office-decor .office-lv,.office-decor .office-gest,.office-decor .office-legend,.office-decor .office-floors>.btn{display:none}
      .office-drawer.office-de{max-height:none;top:466px;padding-top:4px;gap:8px}
      .office-drawer.office-de .grab{margin-bottom:4px}
      .office-de .office-item i{height:24px}
      .office-de .office-cue{margin-top:-8px}
      .office-de .office-cue::before{height:12px}}
    .office-fold details:not([open])>.adv-b{display:none}
    .office-clr{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:12px}
    .office-clr li{display:flex;flex-direction:column;gap:2px;padding:12px;border:1px solid var(--line);border-radius:8px;background:var(--surface2)}
    .office-clr b{font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px)}
    .office-clr span{font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);color:var(--muted)}
    /* 건물 외관(B4-②) */
    .office-outbox{display:flex;flex-direction:column;gap:2px;border:1px solid var(--line);border-radius:8px;padding:10px 12px;background:var(--surface2)}
    .office-outbox b{font-size:18px;line-height:26px}
    .office-outbox span{font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);color:var(--muted)}
    .office-outimg{display:block;width:100%;aspect-ratio:720/479;object-fit:cover;border-radius:8px;image-rendering:pixelated}
    .office-outpic{aspect-ratio:16/10;border:2px dashed var(--input);border-radius:8px;background:var(--surface2);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;text-align:center;padding:16px 72px 16px 16px;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);color:var(--muted)}
    .office-outpic b{font-size:max(var(--fs-min),15px);line-height:max(var(--lh-min),22px);color:var(--text)}
    .office-outact{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap}
    @media (max-width:767px){.office-outbox span,.office-outpic{font-size:16px;line-height:24px}.office-outpic{padding-right:64px}.office-outact .btn{flex:1 1 100%}}
  </style>`;

  // 지도 위 표시: [얼굴 키, x%, y%, kind, 글]
  const PINS = [['ryu', 24, 42, 'info', '▶ 주간 매출 요약'], ['baek', 62, 34, 'info', '▶ 서버 로그 정리'], ['chae', 40, 72, '', '– 쉬는 중'], ['pyo', 78, 66, 'wait', '? 확인 필요']];
  const pin = ([k, x, y, kind, t]) => `<div class="office-pin" style="left:${x}%;top:${y}%"><span class="bb ${kind}">${t}</span><span class="nm">${NAME[k]}</span></div>`;
  const stage = (o = {}) => `<div class="office-stage${o.dim ? ' dim' : ''}">${o.noMap ? `<div style="aspect-ratio:16/10;background:var(--surface2)"></div>` : R.map()}${(o.pins || []).map(pin).join('')}${o.sel || ''}${o.cover || ''}${zoom(o.noMap)}</div>${zoomRow(o.noMap)}`;
  // 회사 레벨 줄(B4-①). 레벨은 끝낸 업무로 오른다. 레벨 이름은 지금 앱 shared/officeLevel.ts LEVEL_TABLE 그대로. 업무 모드에서는 숨김
  const lvRow = (o = {}) => `<div class="office-lv"><b>${o.lvName || '회사 Lv.4 · 작은 사무실'}</b><div class="progress" role="progressbar" aria-label="다음 확장까지" aria-valuenow="${o.lvPct ?? 72}" aria-valuemin="0" aria-valuemax="100"><i style="width:${o.lvPct ?? 72}%"></i></div><span>다음 확장까지 끝낸 업무 ${o.lvLeft ?? 8}건</span><button class="more-link" aria-expanded="${!!o.nextOpen}">다음 확장 보기</button></div>`;
  // 다음 확장 보기를 누르면 열리는 작은 설명 상자(마우스 올림만으로 열지 않음)
  const nextBox = () => '<div class="office-next" role="note">Lv.5 ‘회의실 독립’이 되면 유리벽 회의실이 생겨요</div>';
  // 층 칩 줄: 맨 앞 [밖으로] 칩(B4-②) → 층 칩 → 회사 레벨 → 꾸미기
  // 예시 회사는 Lv.4 '작은 사무실 · 1층 상가'라 층은 1층 하나. 2층은 Lv.6 '2층 상가 입주'에 열림(지금 앱 LEVEL_TABLE)
  const LOCK = '<span class="office-lock" aria-label="2층은 잠김: 회사 Lv.6에 열려요">🔒 2층 · Lv.6에 열려요</span>';
  const floors = (list = [['1층 사무실', true]], o = {}) => `<div class="office-floors">${R.chip('‹ 밖으로')}${list.map(([t, on]) => R.chip(t, !!on)).join('')}${o.noLock ? '' : LOCK}${o.noLv ? '' : lvRow(o)}<span class="grow"></span>${o.right ?? btn('꾸미기', 'secondary', { icon: 'edit' })}</div>${o.nextOpen ? nextBox() : ''}`;
  // 범례: '지도는 보기 전용' 문구는 뺌(확대는 됨, B3-①)
  const legend = (w = 2, q = 1, r = 1) => `<div class="office-legend"><span>▶ 일하는 중 ${w}</span><span>⏳ 확인 필요 ${q}</span><span>– 쉬는 중 ${r}</span><span>직원을 누르면 직원 패널이 열려요</span></div>`;
  // 확대·축소·전체 보기(아이콘만, 이름은 aria-label) + 지도 아래 조작 안내
  const zoom = (dis) => `<div class="office-zoom" role="group" aria-label="지도 크기"><button aria-label="크게"${dis ? ' disabled' : ''}>＋</button><button aria-label="작게"${dis ? ' disabled' : ''}>－</button><button aria-label="전체 보기"${dis ? ' disabled' : ''}>⤢</button></div>`;
  // 폰 전용: 지도 아래 한 줄(지도 위를 가리지 않음)
  const zoomRow = (dis) => `<div class="office-zoomrow" role="group" aria-label="지도 크기"><span class="zl">지도 크기</span><button aria-label="크게"${dis ? ' disabled' : ''}>＋</button><button aria-label="작게"${dis ? ' disabled' : ''}>－</button><button aria-label="전체 보기"${dis ? ' disabled' : ''}>⤢</button></div>`;
  const gest = () => '<div class="office-gest"><span class="pc-only">⌘ 누른 채 스크롤하면 크게·작게 볼 수 있어요</span><span class="ph-only">두 손가락으로 벌리면 크게 볼 수 있어요</span></div>';
  const stageBox = (o = {}) => `<section class="office-stagebox" aria-label="사무실 지도">${floors(o.floors, o)}${stage(o)}${gest()}${o.legend ?? legend()}</section>`;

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

  const aside = (k = 'ryu', o = {}) => `<aside class="office-aside stack"><div class="card"><div class="hstack">${face(k, 40)}<div class="grow"><b>${NAME[k]}</b><div class="small muted">${ROLE[k]} · 1층 창가 자리</div><div class="small muted">Lv.3 · 지금까지 끝낸 일 42건</div></div></div>
      <hr class="divider" style="margin:12px 0">
      <div class="lbl-s">지금 하는 일</div><div class="small">${o.now || '▶ 주간 매출 요약 · 12분째 · 최근 14:05'}</div>
      <div class="act">${btn('대화 열기', 'primary')}${btn('일 시키기')}</div></div>
      <div class="card"><div class="lbl-s">오늘 사무실</div><div class="small">▶ 일한 시간 합계 3시간 20분<br>✓ 끝낸 일 7건 · 보고 5건</div><button class="more-link">보고·결과물 ›</button></div></aside>`;

  const head = {
    active: 'office', title: '사무실 보기', sub: '1층 사무실 · 직원 4명 · 예시 자료',
    actions: `${btn('직원 목록으로 보기', 'secondary', { icon: 'people' })}${btn('＋ 새 직원', 'primary')}`,
    phoneActions: `<button class="iconbtn" aria-label="꾸미기">${ic('edit')}</button><button class="iconbtn" aria-label="직원 찾기">${ic('search')}</button>`
  };
  // o.modal: 서랍·확인 창이 열려 있으면 뒤 화면은 누를 수 없으므로 보조기술에서도 숨긴다(aria-hidden)
  const page = (o) => { const h = R.shell({ ...head, ...o, body: CSS + o.body }); return o.modal ? h.replace('<div class="app', '<div aria-hidden="true" class="app') : h; };
  const grid = (main, side, o = {}) => `<div class="office-grid${o.aside ? ' has-aside' : ''}"><div class="stack">${main}${o.aside ? `<div class="office-aside-in">${o.aside}</div>` : ''}</div><div class="stack">${side}</div>${o.aside || ''}</div>`;

  // 꾸미기 서랍: 머리(고정) · 본문(여기만 스크롤) · 스크롤 단서 · 행동 줄(고정). 마지막 물건은 행동 줄 위까지 올라온다
  // 전부 치우기로 서랍에 들어갈 물건 수. 총수는 종류별 수의 합으로만 낸다(따로 적은 숫자끼리 어긋나지 않게)
  const CLEAR = [['가구', 9], ['벽 장식', 2], ['바닥 깔개', 1]];
  const CLEAR_TOTAL = CLEAR.reduce((a, [, n]) => a + n, 0);
  const ITEMS = [['나무 책상', true], ['화분', false], ['샌드백', false], ['소파', false], ['칠판', false], ['커피머신', false]];
  const MANY_ITEMS = [['나무 책상', true], ['화분', 'sel'], ['샌드백', false], ['소파', false], ['칠판', false], ['커피머신', false], ['책장', false], ['스탠드', false], ['러그', true], ['벽시계', false], ['정수기', false], ['게시판', false]];
  const drawer = (o = {}) => `<div class="office-veil"></div><aside class="drawer office-drawer${o.cls ? ` ${o.cls}` : ''}" role="dialog" aria-label="꾸미기"${o.behind ? ' aria-hidden="true"' : ''}>
      <div class="office-dhead"><div class="grab ph-only"></div><div class="between"><h2>꾸미기 · 1층</h2><button class="iconbtn" aria-label="닫기">${ic('close')}</button></div></div>
      <div class="office-dbody">
        ${o.top || ''}
        <div class="hstack">${R.chip('가구', true)}${R.chip('바닥')}${R.chip('벽')}${R.chip('직원 옷')}</div>
        <div class="office-items">${(o.items || ITEMS).map(([t, on]) => `<div class="office-item${on ? ' on' : ''}"><i></i><b>${t}</b><div class="muted">${on === 'sel' ? '▶ 고름' : on ? '✓ 놓음' : '가진 것'}</div></div>`).join('')}</div>
        ${o.more || ''}
        <div class="hint">놓은 물건은 바로 저장돼요. 업무 모드에서는 꾸미기가 숨겨져요.${o.hint || ''}</div>
        ${o.bodyEnd || ''}
      </div>
      ${o.cue ? `<div class="office-cue ph-only" role="note">${o.cue}</div>` : ''}
      ${o.foot || `<div class="hstack" style="justify-content:flex-end">${o.saved || R.saved('ok', '14:22')}${btn('닫기')}</div>`}
    </aside>`;
  // 서랍 아래 행동 줄: 고르기 취소 · 이 층 전부 치우기…(빨간 글자 ghost: 지우기가 아니라 서랍에 넣기라서 위험 버튼은 아님)
  const clearBtn = () => btn('이 층 전부 치우기…', 'ghost').replace('class="btn ghost"', 'class="btn ghost office-red"');
  const dfoot = (o = {}) => `<div class="office-dfoot${o.cls ? ` ${o.cls}` : ''}">${btn('고르기 취소', 'secondary', { disabled: o.noSel })}${clearBtn()}</div>`;

  R.page('office', {
    // 빈 사무실: 직원이 가득한 지도 대신 중립 빈 면 + 안내 하나 (D03). 폰은 이 카드 하나만
    empty: () => page({
      sub: '1층 사무실 · 직원 0명 · 예시 자료',
      counts: { today: 0, inbox: 0 },
      actions: '',
      body: grid(`<section class="office-stagebox" aria-label="빈 사무실">${floors([['1층 사무실', true]], { right: '', noLv: true })}
          <div class="office-blank"><b>아직 사무실에 직원이 없어요</b><p>첫 직원을 데려오면 빈자리에 앉아 일하는 모습이 여기에 보여요. 직원 추가 → 첫 업무 맡기기 → 결재함에서 확인, 세 단계면 돼요.</p>${btn('＋ 첫 직원 데려오기', 'primary', { lg: true })}<button class="more-link">처음 안내 다시 보기 ›</button></div></section>`,
        `<section class="pane pc-only"><div class="sh"><h2>1층 직원 <span class="n">0</span></h2></div><div class="pane-pad small muted" style="padding-top:0">직원을 데려오면 이 목록에 이름과 하는 일이 나와요.</div></section>`)
    }),
    loading: () => page({
      body: `${R.loading('사무실 지도를 불러오는 중…')}` + grid(`<section class="office-stagebox" aria-hidden="true"><div class="hstack"><span class="sk" style="width:96px;height:36px"></span><span class="sk" style="width:96px;height:36px"></span><span class="sk" style="width:200px;height:20px"></span></div><div class="office-stage"><span class="sk" style="height:auto;aspect-ratio:16/10"></span>${zoom(true)}</div><span class="sk s"></span></section>`,
        `<section class="pane"><div class="sh"><h2>1층 직원</h2></div>${R.skRows(4)}</section>`)
    }),
    progress: () => page({
      body: grid(stageBox({ pins: [['ryu', 24, 42, 'info', '▶ 주간 매출 요약'], ['baek', 62, 34, 'info', '▶ 서버 로그 정리'], ['chae', 40, 72, 'info', '▶ 랜딩 시안 정리'], ['pyo', 78, 66, '', '– 쉬는 중']], legend: legend(3, 0, 1), nextOpen: true }),
        staffList([['일하는 중 3', '', [['ryu', 'work', '주간 매출 요약 · 12분째 · 최근 14:05', true], ['baek', 'work', '서버 로그 정리 · 3분째'], ['chae', 'work', '랜딩 시안 정리 · 2/3단계']]], ['쉬는 중 1', '', [['pyo', 'rest', '최근: 결제 기능 도구 설치 · 13:40']]]]),
        { aside: aside('ryu') })
    }),
    // 승인 대기: 폰은 대기 카드를 지도보다 먼저, 지도는 접어 둔다 (D04)
    waiting: () => page({
      body: `<div class="pc-only">${R.banner('wait', '⏳ 확인 필요 1건 · 표테스트', '결제 기능 도구 설치 승인을 1시간 12분째 기다리고 있어요.', btn('결재함 열기'))}</div>
        <div class="ph-only stack"><div class="office-grp wait" style="border-radius:8px;border:0">확인 필요 1 · 표테스트</div>${askCard().replace('class="office-ask"', 'class="office-ask" style="margin:0"')}<div class="office-fold">${R.adv(stageBox({ pins: PINS }), '직원 자리와 상태를 그림으로 봐요', '사무실 지도')}</div></div>` +
        grid(`<div class="pc-only">${stageBox({ pins: PINS })}</div>`, staffList(BASE_GROUPS.map((g, i) => (i === 0 ? [g[0], g[1], g[2], `<div class="pc-only">${g[3]}</div>`] : g))), { aside: aside('pyo', { now: '⏳ 결제 기능 도구 설치 승인 기다림 · 1시간 12분째' }) })
    }),
    done: () => page({
      body: grid(stageBox({ pins: [['ryu', 24, 42, 'ok', '✓ 주간 매출 요약 끝'], ['baek', 62, 34, 'info', '▶ 서버 로그 정리'], ['chae', 40, 72, '', '– 쉬는 중'], ['pyo', 78, 66, '', '– 쉬는 중']], right: btn('꾸미는 중', 'secondary', { icon: 'edit' }) }),
        staffList([['방금 끝냄 1', '', [['ryu', 'done', '주간 매출 요약 · 14:32 완료 · 보고 1']]], ['일하는 중 1', '', [['baek', 'work', '서버 로그 정리 · 3분째']]], ['쉬는 중 2', '', [['chae', 'rest', '최근: 로그인 화면 수정'], ['pyo', 'rest', '최근: 결제 기능 도구 설치']]]], { doneToday: 8 })),
      modal: true,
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
        // 많은 경우는 예시 회사(Lv.4·1층)와 다른 큰 회사 예시: Lv.18 '5층 타워'(지금 앱 LEVEL_TABLE, 5층+옥상 정원)
        sub: '많은 경우 예시 · 회사 Lv.18 · 5개 층 · 직원 24명',
        body: grid(`<section class="office-stagebox" aria-label="사무실 지도">
            <div class="hscroll"><div class="office-floors" style="flex-wrap:nowrap">${R.chip('‹ 밖으로')}${[['1층 개발', true], ['2층 디자인'], ['3층 분석'], ['4층 회의실'], ['5층 휴게실'], ['옥상 정원']].map(([t, on]) => R.chip(t, !!on)).join('')}</div></div>
            ${lvRow({ lvName: '회사 Lv.18 · 5층 타워', lvPct: 40, lvLeft: 312 })}
            <div class="office-mini pc-only">${[['1층 개발', '▶ 6 · ⏳ 2', true], ['2층 디자인', '▶ 3 · ⏳ 1'], ['3층 분석', '▶ 4'], ['4층 회의실', '회의 1 진행 중']].map(([t, s, on]) => `<div class="${on ? 'on' : ''}"><b>${t}</b>${s}</div>`).join('')}</div>
            ${stage({ pins: PINS })}${gest()}${legend(13, 3, 8)}</section>`,
          // 자리 부족 띠(B4-①, 대조 104) // 동작 확인 필요: 자리가 모자랄 때 실제로 휴게실에서 일하는지
          R.banner('info', '책상이 모자라 2명은 휴게실에서 일해요', '회사가 Lv.19가 되면 책상이 늘어요', btn('상점에서 책상 보기')) + staffList([['확인 필요 3', 'wait', [['pyo', 'wait', '결제 기능 도구 설치 · 1시간 12분'], ['baek', 'wait', '기능 안내 문서 질문 · 48분'], ['chae', 'wait', '배너 시안 검토 · 20분']]], ['일하는 중 13', '', rows]], {
            title: '전체 직원', total: 24, doneToday: 41, more: '모두 보기 24명 ›',
            tools: `<div class="office-tools"><div class="inp">${ic('search', 16)}<span class="ph">이름·직무 찾기</span></div>${R.chip(`${ic('filter', 16)} 층: 1층`, true)}</div>`
          }), { aside: aside('pyo', { now: '⏳ 결제 기능 도구 설치 승인 기다림' }) })
      });
    },

    // 건물 외관(B4-②). 그림은 지금 앱 외관 E2 1층 상가 Lv.4(차양) 그대로(docs/specs/office-iso-art/c3-exterior-e2.png).
    // 업무 모드에서는 외관·확장 전체를 숨김
    outside: () => page({
      sub: '건물 밖 · 직원 4명 · 예시 자료',
      phoneActions: `<button class="iconbtn" aria-label="직원 찾기">${ic('search')}</button>`,
      body: grid(`<section class="office-stagebox" aria-label="건물 외관">
          <div class="office-outbox"><b>Lv.4 작은 사무실</b><span>1층 상가 · 건물을 누르면 들어가요</span></div>
          <div class="office-stage"><img class="office-outimg" src="${R.asset('exterior-lv4.webp')}" alt="Lv.4 건물 외관: 차양 달린 1층 상가">${zoom()}</div>${zoomRow()}
          ${gest()}
          ${nextBox()}
          <div class="office-outact">${btn('다음 확장 보기')}${btn('들어가기', 'primary')}</div></section>`,
        staffList(BASE_GROUPS, { title: '건물 안 직원' }), { aside: aside('ryu') })
    }),

    // 꾸미기 중 물건 하나(화분)를 고른 상태(B3-②). PC: 물건 바로 위 도구 줄 / 폰: 서랍 맨 위 2×2 버튼. 순서 고정: 옮기기 → 돌리기 → 서랍에 넣기 → 놓기
    // [이 층 전부 치우기…]를 누르면 확인 창: "1층 물건 12개를 모두 서랍에 넣을까요? 지우지는 않아요. 서랍에서 다시 놓을 수 있어요." [취소] [모두 넣기]
    // 꾸미는 동안 직원을 눌러도 직원 패널이 열리지 않는다(대조 119, 규칙은 서랍 안내 글로). 업무 모드에서는 꾸미기 버튼 자체가 없음
    'decor-edit': () => {
      const TOOLS = [btn('옮기기'), btn('돌리기 ↻'), btn('서랍에 넣기'), btn('놓기', 'primary')];
      const sel = `<div class="office-selbox" style="left:50%;top:62%"><img src="${R.asset('furn-flower-pot.png')}" alt="고른 물건: 화분">
        <div class="office-tbar" role="toolbar" aria-label="고른 물건 화분"><span class="tn">화분</span>${TOOLS.join('')}</div></div>`;
      return page({
        modal: true,
        body: `<div class="office-decor">${grid(stageBox({ pins: PINS.filter(([k]) => k !== 'chae'), sel, right: btn('꾸미는 중', 'secondary', { icon: 'edit' }) }), staffList(BASE_GROUPS))}</div>`,
        overlay: drawer({
          cls: 'office-de',
          items: MANY_ITEMS,
          hint: '<br>꾸미는 동안은 직원 패널이 열리지 않아요.<span class="pc-only"><br>R 돌리기 · Shift+R 반대로 · Enter 놓기 · Delete 서랍에 넣기 · Esc 취소</span>',
          // 폰: 전부 치우기는 본문 맨 끝(고정 줄은 고른 물건 도구)
          bodyEnd: `<div class="ph-only">${clearBtn()}</div>`,
          // 스크롤 단서(폰만: 서랍이 낮아 물건이 한 줄만 보임). 태블릿·PC 서랍은 전부 보여서 없음
          cue: '▼ 아래로 더 있어요 · 물건 12개 중 3개 보임',
          foot: `<div class="office-tools4" role="toolbar" aria-label="고른 물건 화분"><div class="between"><b>고른 물건: 화분</b>${btn('고르기 취소', 'ghost')}</div><div class="g">${TOOLS.join('')}</div></div>${dfoot({ cls: 'pc-only' })}`
        })
      });
    },

    // 이 층 전부 치우기 확인 창(지금 앱: 꾸미기 서랍 [고르기 취소] 옆 [전부 치우기]).
    // 치우기 = 놓은 물건을 서랍에 넣기. 산 물건은 없어지지 않으니 빨간 위험 버튼이 아니라 primary
    'clear-all': () => page({
      modal: true,
      body: `<div class="office-decor">${grid(stageBox({ pins: PINS, right: btn('꾸미는 중', 'secondary', { icon: 'edit' }) }), staffList(BASE_GROUPS))}</div>`,
      // 서랍은 확인 창 뒤에 그대로 보임(확인 창이 떠 있는 동안은 누를 수 없음)
      overlay: drawer({ cls: 'office-de', items: ITEMS, foot: dfoot({ noSel: true }), behind: true }) + R.win({
        title: '1층 물건을 모두 서랍에 넣을까요?',
        desc: `1층에 놓은 물건 ${CLEAR_TOTAL}개를 한꺼번에 꾸미기 서랍으로 옮겨요.`,
        body: `<ul class="office-clr">
            <li><b>서랍으로 들어가는 것 · 모두 ${CLEAR_TOTAL}개</b><span>${CLEAR.map(([t, n]) => `${t} ${n}개`).join(' + ')} = ${CLEAR_TOTAL}개</span></li>
            <li><b>그대로 남는 것</b><span>직원 자리(책상·의자) · 바닥·벽 색 · 건물 밖 꾸밈</span></li>
            <li><b>없어지지 않아요</b><span>산 물건은 지우지 않아요. 서랍에서 하나씩 다시 놓을 수 있어요.</span></li>
            <li><b>다시 놓기</b><span>치운 물건은 서랍에서 하나씩 골라 다시 놓을 수 있어요.</span></li>
          </ul>`,
        actions: `${btn('취소')}${btn('전부 치우기', 'primary')}`
      })
    })
  });
})();
