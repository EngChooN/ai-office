// A · 업무 보드. 할 일 / 진행 중 / 검토 / 완료 네 칸.
// 폰: 칸 탭으로 한 칸씩 / 태블릿: 2칸씩 두 줄(네 칸 모두 보임) / PC 1200+: 네 칸 한 줄(가로 스크롤 없음)
// 처리 대기(대표가 할 일)는 맨 위 띠와 '검토' 칸, 완료는 최근 3건만 두고 '완료·보관'으로 넘긴다.
(() => {
  const { ic, face, badge, btn, empty, toast, NAME } = R;

  const CSS = `<style>
    .board-cols{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;align-items:start}
    @media (min-width:768px){.board-cols{grid-template-columns:repeat(2,minmax(0,1fr))}}
    @media (min-width:1200px){.board-cols{grid-template-columns:repeat(4,minmax(0,1fr))}}
    @media (max-width:767px){.board-col:not(.cur){display:none}}
    .board-col{background:var(--surface2);border-radius:12px;padding:12px;display:flex;flex-direction:column;gap:8px;min-width:0}
    .board-col.mine{background:var(--waitbg);box-shadow:inset 0 0 0 1px #F3D58A}
    .board-ch{display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0;flex-wrap:wrap}
    .board-ch h2{font-size:max(var(--fs-min),15px);line-height:max(var(--lh-min),22px);margin:0;font-weight:700}
    .board-ch h2 .n{color:var(--primary);margin-left:2px}
    .board-hint{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
    .board-mine{font-size:max(var(--fs-min),11px);line-height:max(var(--lh-min),16px);font-weight:700;color:var(--wait);background:#fff;border-radius:4px;padding:1px 6px}
    .board-card{background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:12px;display:flex;flex-direction:column;gap:8px;min-width:0}
    .board-card.sel{box-shadow:inset 0 0 0 2px var(--primary);border-color:var(--primary)}
    .board-card.fail{box-shadow:inset 3px 0 0 var(--err)}
    .board-card.fresh{box-shadow:inset 0 0 0 2px var(--ok);border-color:var(--ok)}
    .board-card .bt{font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px);font-weight:650;overflow-wrap:anywhere;margin:0}
    .board-card .bm{display:flex;gap:6px;align-items:center;flex-wrap:wrap;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted);min-width:0}
    .board-card .bd{font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);color:var(--text)}
    .board-card .ba{display:flex;gap:8px;flex-wrap:wrap}
    .board-card .ba .btn{flex:1 1 auto}
    .board-card .why{margin:0}
    .board-tag{display:inline-flex;align-items:center;font-size:max(var(--fs-min),11px);line-height:max(var(--lh-min),16px);font-weight:600;color:var(--muted);border:1px solid var(--line);border-radius:4px;padding:0 6px;background:var(--surface)}
    .board-more{display:flex;justify-content:center;border:1px dashed var(--input);border-radius:8px;background:var(--surface)}
    .board-colempty{font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);color:var(--muted);text-align:center;padding:20px 8px;border:1px dashed var(--input);border-radius:8px;background:var(--surface)}
    .board-seg{display:inline-flex;border:1px solid var(--input);border-radius:8px;overflow:hidden;background:var(--surface)}
    .board-seg button{border:0;background:none;min-height:38px;padding:0 12px;font:inherit;font-size:max(var(--fs-min),13px);font-weight:600;color:var(--muted);display:inline-flex;align-items:center;gap:6px}
    .board-seg button.on{background:var(--sel);color:var(--press)}
    .board-pv{display:flex;flex-direction:column;gap:6px;border:1px solid var(--line);border-radius:8px;padding:8px;background:var(--surface2);min-width:0}
    .board-pv .pl{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);font-weight:700;color:var(--muted)}
    .board-pv .fs{display:flex;gap:6px;flex-wrap:wrap;min-width:0}
    .board-pv .fs span{display:inline-flex;align-items:center;gap:4px;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);background:var(--surface);border:1px solid var(--line);border-radius:6px;padding:2px 6px;min-width:0;overflow-wrap:anywhere}
    .board-pv .btn{align-self:stretch}
    .board-plan{display:flex;flex-direction:column;gap:6px;border:1px solid var(--line);border-radius:8px;padding:8px;min-width:0}
    .board-plan dl{margin:0;display:flex;flex-direction:column;gap:2px;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px)}
    .board-plan dl div{display:flex;gap:8px;min-width:0}
    .board-plan dt{width:36px;flex:none;color:var(--muted);font-weight:600}
    .board-plan dd{margin:0;flex:1;min-width:0;overflow-wrap:anywhere}
    @media (max-width:767px){.board-pv .fs span,.board-pv .pl{font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),22px)}.board-plan dl,.board-card .bd{font-size:16px;line-height:24px}.board-plan dt{width:44px}}
    .board-sk{display:flex;flex-direction:column;gap:8px;background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:12px}
    /* 카드 ⋯ 메뉴 (fill-spec B2-②): PC 32px 그림·40px 누름 칸, 폰 48px. 제목과 겹치지 않게 자리를 따로 둔다 */
    .board-th{display:flex;align-items:flex-start;gap:4px;min-width:0}
    .board-th .bt{flex:1;min-width:0}
    .board-kb{flex:none;width:40px;height:40px;margin:-10px -10px -8px 0;display:inline-flex;align-items:center;justify-content:center;border:0;background:none;padding:0;color:var(--muted);cursor:pointer}
    .board-kb>span{width:32px;height:32px;border-radius:8px;display:inline-flex;align-items:center;justify-content:center}
    .board-kb.on>span{background:var(--sel);color:var(--press)}
    @media (max-width:767px){.board-kb{width:48px;height:48px;margin:-12px -12px -10px 0}}
    .board-dnd{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
    .board-card.has-pop{position:relative;z-index:5}
    .board-pop{position:absolute;top:36px;right:4px;z-index:6;width:232px;background:var(--surface);border:1px solid var(--line);border-radius:12px;box-shadow:var(--shadow-win);padding:6px;display:flex;flex-direction:column}
    .board-mi{display:flex;align-items:center;gap:8px;min-height:40px;padding:0 10px;border:0;background:none;border-radius:8px;font:inherit;font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px);color:var(--text);text-align:left;width:100%;min-width:0;cursor:pointer}
    .board-mi .grow{flex:1;min-width:0}
    .board-mi.on{background:var(--sel);color:var(--press)}
    .board-mi.danger{color:var(--err);font-weight:600}
    .board-mi:disabled{color:var(--muted);cursor:default}
    .board-mi .now{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
    .board-mwrap{position:relative}
    .board-sub{position:absolute;top:-6px;left:calc(100% + 10px);width:184px;background:var(--surface);border:1px solid var(--line);border-radius:12px;box-shadow:var(--shadow-win);padding:6px;display:flex;flex-direction:column}
    @media (max-width:1399px){.board-sub{left:auto;right:calc(100% + 10px)}}
    .board-pop hr,.board-sheet hr{height:1px;background:var(--line);border:0;margin:4px 0}
    .board-veil{position:fixed;inset:0;z-index:29;background:rgba(0,0,0,.36)}
    .board-sheet{position:fixed;left:0;right:0;bottom:0;z-index:30;background:var(--surface);border-radius:12px 12px 0 0;box-shadow:var(--shadow-win);padding:8px 16px 34px;display:flex;flex-direction:column;max-height:88vh;overflow:auto}
    .board-sheet h2{font-size:20px;line-height:28px;margin:0 0 4px;overflow-wrap:anywhere}
    .board-sheet .lbl{font-size:16px;line-height:24px;color:var(--muted);font-weight:600;margin:8px 0 0}
    .board-sheet .board-mi{min-height:48px;font-size:16px;line-height:24px;padding:0 8px}
    .board-sheet .board-mi .now{font-size:16px;line-height:24px}
    /* 기획 중 카드 다루기 (B2-③) */
    .board-allgo{display:flex;align-items:center;gap:8px;flex-wrap:wrap;background:var(--surface);border:1px solid var(--line);border-radius:8px;padding:8px 10px;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);font-weight:600}
    .board-allgo span{flex:1 1 120px;min-width:0}
    .board-parent{display:inline-flex;align-items:center;min-height:32px;padding:0;border:0;background:none;font:inherit;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--primary);font-weight:600;text-align:left;cursor:pointer}
    @media (max-width:767px){.board-parent{min-height:48px;font-size:16px;line-height:24px}}
    /* 매뉴얼로 진행 중 (B5-②) */
    .board-man .board-mrow{display:flex;align-items:center;gap:8px 12px;flex-wrap:wrap;padding:10px 16px;border-top:1px solid var(--line);min-width:0}
    .board-mrow .mn{flex:1 1 200px;min-width:0}
    .board-mrow .mn b{display:block;font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px);overflow-wrap:anywhere}
    .board-mrow .mn span{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
    .board-dots{font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);color:var(--primary);font-weight:700;letter-spacing:1px;white-space:nowrap}
    .board-dots em{font-style:normal;color:var(--muted);letter-spacing:0;font-weight:600;margin-left:4px}
    .board-manph{border:1px solid var(--line);border-radius:12px;background:var(--surface)}
    .board-manph>summary{list-style:none;display:flex;align-items:center;gap:8px;min-height:48px;padding:8px 16px;font-size:16px;line-height:24px;font-weight:650;cursor:pointer}
    .board-manph>summary::-webkit-details-marker{display:none}
    .board-manph>summary::after{content:'';margin-left:auto;flex:none;width:8px;height:8px;border-right:1.6px solid currentColor;border-bottom:1.6px solid currentColor;transform:rotate(45deg) translate(-2px,-2px)}
    @media (max-width:767px){.board-mrow .mn b,.board-mrow .mn span,.board-dots{font-size:16px;line-height:24px}}
    /* 도우미 칩 (§4-4) */
    .board-help{align-self:flex-start;max-width:100%;border:1px solid var(--line);border-radius:8px;background:var(--surface2);min-width:0}
    .board-help>summary{list-style:none;display:flex;align-items:center;gap:6px;min-height:32px;padding:0 10px;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);font-weight:650;color:var(--press);cursor:pointer}
    .board-help>summary::-webkit-details-marker{display:none}
    .board-help.done>summary{color:var(--ok)}
    .board-help ul{list-style:none;margin:0;padding:0 10px 8px;display:flex;flex-direction:column;gap:2px;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px)}
    .board-help .hl{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted);font-weight:600;padding:0 10px}
    @media (max-width:767px){.board-help>summary{min-height:48px;font-size:16px;line-height:24px}.board-help ul,.board-help .hl{font-size:16px;line-height:24px}}
    .board-manph:not([open])>.board-manb{display:none}
  </style>`;

  // 카드: { t, f, b:[kind,text], m, desc, prog:[done,total], acts, cls, tag, why, extra, pop(⋯ 메뉴 열림) }
  // 모든 카드 오른쪽 위에 ⋯(카드 메뉴): 끌기 대신 칸을 옮기는 길 (fill-spec B2-②)
  // c.under: 카드 메뉴가 열려 있는 동안 뒤에 깔린 다른 카드(누를 수 없음 → 보조기술에서도 숨김)
  const card = (c) => `<article class="board-card ${c.cls || ''}${c.pop ? ' has-pop' : ''}"${c.under ? ' aria-hidden="true"' : ''}>
      ${c.tag ? `<div class="bm">${c.tag}</div>` : ''}
      <div class="board-th"><h3 class="bt${c.clamp ? ' clamp2' : ''}">${c.t}</h3><button class="board-kb${c.pop ? ' on' : ''}" aria-label="카드 메뉴" aria-haspopup="menu"${c.pop ? ' aria-expanded="true"' : ''}><span>${ic('more', 20)}</span></button></div>
      ${c.desc ? `<div class="bd">${c.desc}</div>` : ''}
      <div class="bm">${c.b ? badge(c.b[0], c.b[1]) : ''}${c.f ? `${face(c.f, 20)}<span>${NAME[c.f]}</span>` : ''}${c.m ? `<span>· ${c.m}</span>` : ''}</div>
      ${c.prog ? `<div class="progress" role="img" aria-label="하위 업무 ${c.prog[0]}/${c.prog[1]}"><i style="width:${Math.round((c.prog[0] / c.prog[1]) * 100)}%"></i></div><div class="bm"><span>하위 업무 ${c.prog[0]}/${c.prog[1]}${c.step ? ` · ${c.step}` : ''}</span></div>` : ''}
      ${c.extra || ''}
      ${c.pv || ''}
      ${c.why ? `<p class="why">${c.why}</p>` : ''}
      ${c.acts ? `<div class="ba">${c.acts}</div>` : ''}
      ${c.pop ? `<div class="pc-only">${c.pop}</div>` : ''}
    </article>`;

  // 도우미 칩(§4-4): 누르면 펼쳐 도우미가 하는 일 2줄. 끝나면 "도우미 2명이 끝냈어요"
  const helpers = (open) => open
    ? `<details class="board-help" open><summary>${ic('people', 16)}도우미 2명</summary><div class="hl">도우미가 하는 일</div><ul><li>• 경쟁사 랜딩 3곳 화면 모으는 중</li><li>• 시안 문구 맞춤법 확인 중</li></ul></details>`
    : `<details class="board-help done"><summary>${ic('check', 16)}도우미 2명이 끝냈어요</summary><ul><li>• 로그 파일 12개 나누기</li><li>• 오류 줄만 골라 모으기</li></ul></details>`;

  // 카드 ⋯ 메뉴 — PC: 카드 위 떠 있는 메뉴(칸 옮기기 ▸ 펼침) / 폰: 제목 있는 아래 시트에 칸 목록을 한 번에
  const COLN = ['할 일', '진행 중', '검토', '완료'];
  const cardPop = (cur) => `<div class="board-pop" role="menu" aria-label="카드 메뉴">
      <div class="board-mwrap"><button class="board-mi on" role="menuitem" aria-haspopup="menu" aria-expanded="true"><span class="grow">칸 옮기기</span>${ic('chev', 16)}</button>
        <div class="board-sub" role="menu" aria-label="칸 옮기기">${COLN.map((n) => `<button class="board-mi" role="menuitemradio" aria-checked="${n === cur}"${n === cur ? ' disabled' : ''}><span class="grow">${n}</span>${n === cur ? '<span class="now">✓ 지금 칸</span>' : ''}</button>`).join('')}</div></div>
      <button class="board-mi" role="menuitem"><span class="grow">상세 열기</span></button>
      <hr>
      <button class="board-mi danger" role="menuitem"><span class="grow">지우기…</span></button>
    </div>`;
  const cardSheet = (title, cur) => `<div class="ph-only"><div class="board-veil"></div><div class="board-sheet" role="dialog" aria-label="${title} 카드 메뉴">
      <div class="grab"></div><h2>${title}</h2>
      <div class="lbl">칸 옮기기</div>
      ${COLN.map((n) => `<button class="board-mi" role="menuitemradio" aria-checked="${n === cur}"${n === cur ? ' disabled' : ''}><span class="grow">${n}</span>${n === cur ? '<span class="now">✓ 지금 칸</span>' : ''}</button>`).join('')}
      <hr><button class="board-mi">상세 열기</button>
      <hr><button class="board-mi danger">지우기…</button>
      ${btn('닫기', 'secondary', { block: true })}
    </div></div>`;

  // 결과 미리보기: 검토 버튼보다 먼저 결과를 열어 보게 한다 (D07)
  const pv = (files, n) => `<div class="board-pv"><span class="pl">결과 ${n ?? files.length}개 · 먼저 열어 보세요</span><div class="fs">${files.map((f) => `<span>${ic('file', 14)}${f}</span>`).join('')}</div>${btn('결과 열어 보기', 'secondary', { icon: 'eye' })}</div>`;
  // 기획안 요약: 범위·담당·영향을 읽고 승인 (D07 · copy 기획 확인 영향 줄)
  const planSum = (rows, imp) => `<div class="board-plan"><dl>${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>${R.impact(imp)}</div>`;
  const REVIEW_ACTS = `${btn('검토 완료', 'primary', { icon: 'check' })}${btn('다시 요청')}`;

  const COLS = [
    ['todo', '할 일', '담당을 고르고 시작하면 지시돼요'],
    ['doing', '진행 중', '직원이 처리하는 중'],
    ['review', '검토', '대표 확인이 필요해요'],
    ['done', '완료', '최근 3건 · 나머지는 완료·보관']
  ];
  // cols: { todo:{n, cards[], more}, ... }, cur: 폰에서 보이는 칸
  const board = (cols, cur = 'todo') => `
    <div class="ph-only">${R.tabs(COLS.map(([k, l]) => [l, cols[k].n, k === cur]), { phone: true })}</div>
    <div class="board-cols">${COLS.map(([k, l, hint]) => {
      const c = cols[k];
      return `<section class="board-col${k === cur ? ' cur' : ''}${k === 'review' && c.n ? ' mine' : ''}" aria-label="${l} ${c.n}건">
        <div class="board-ch"><h2>${l}<span class="n">${c.n}</span></h2>${k === 'review' && c.n ? '<span class="board-mine">⏳ 내가 할 일</span>' : ''}</div>
        <div class="board-hint">${c.hint || hint}</div>
        ${c.top || ''}
        ${c.body || (c.cards && c.cards.length ? c.cards.map(card).join('') : `<div class="board-colempty">${c.emptyText || '비어 있어요'}</div>`)}
        ${c.more ? `<div class="board-more"><button class="more-link">${c.more}</button></div>` : ''}
      </section>`;
    }).join('')}</div>`;

  const DONE = [
    { t: '로그인 화면 수정', f: 'chae', b: ['ok', '✓ 완료'], m: '어제 17:20', acts: btn('결과 보기', 'ghost') },
    { t: '주간 매출 요약', f: 'ryu', b: ['ok', '✓ 완료'], m: '오늘 11:40', acts: btn('결과 보기', 'ghost') }
  ];
  const TODO = [
    { t: '고객 문의 자주 묻는 질문 정리', f: 'ryu', b: ['neutral', '○ 대기'], m: '마감 내일', acts: btn('시작', 'secondary', { icon: 'play' }) },
    { t: '배너 3종 색 확인', b: ['neutral', '○ 담당 없음'], m: '오늘 만든 일', acts: `${btn('담당 고르기')}` }
  ];
  const DOING = [
    { t: '랜딩 시안 정리', f: 'chae', b: ['info', '▶ 진행 중'], m: '12분째', prog: [2, 3], step: '최근 14:05' },
    { t: '서버 로그 정리', f: 'baek', b: ['info', '▶ 진행 중'], m: '3분째' }
  ];
  const REVIEW = [
    { t: '홈페이지 검토', f: 'baek', b: ['info', '◎ 검토 대기'], m: '마감 오늘 18:00', desc: '첫 화면 문구를 바꾸고 폰·PC 화면 2장을 첨부했어요.', pv: pv(['PC 화면', '폰 화면', '바뀐 문구 정리']), acts: REVIEW_ACTS }
  ];

  const filters = (o = {}) => `<div class="hstack">${R.chip(`전체 ${o.all ?? 9}`, !o.mine)}${R.chip(`⏳ 내 확인 필요 ${o.mineN ?? 1}`, !!o.mine)}${R.chip('프로젝트: 출시 준비')}${R.chip('담당: 전체')}${o.extra || ''}</div><div class="board-dnd pc-only">카드를 끌거나 ⋯ 메뉴로 칸을 옮길 수 있어요</div>`;
  const seg = `<div class="board-seg" role="group" aria-label="보기 방식"><button class="on">${ic('board', 16)}보드</button><button>${ic('menu', 16)}목록</button></div>`;
  const head = {
    active: 'board', title: '업무 보드', sub: '프로젝트 전체 · 예시 자료',
    actions: `<div class="inp" style="width:200px;height:40px">${ic('search', 16)}<span class="ph">업무·담당 찾기</span></div>${seg}${btn('＋ 새 업무', 'primary')}`,
    phoneActions: `<button class="iconbtn" aria-label="찾기">${ic('search')}</button><button class="iconbtn" aria-label="새 업무">${ic('plus')}</button>`
  };
  const page = (o) => R.shell({ ...head, ...o, body: CSS + o.body });

  R.page('board', {
    empty: () => page({
      counts: { board: 0, today: 0, inbox: 0 },
      body: board({
        todo: { n: 0, body: empty({ f: 'chae', title: '아직 업무가 없어요', desc: '할 일을 적고 담당 직원을 고르면 여기서 진행·검토·완료까지 따라가요.', action: btn('＋ 새 업무', 'primary') }) },
        doing: { n: 0, emptyText: '시작한 일이 여기에 보여요' },
        review: { n: 0, emptyText: '직원 보고가 오면 여기에 모여요' },
        done: { n: 0, emptyText: '끝낸 일은 여기와 완료·보관에 남아요' }
      })
    }),
    loading: () => {
      const sk = (n) => Array.from({ length: n }, () => `<div class="board-sk" aria-hidden="true"><span class="sk l"></span><span class="sk s"></span></div>`).join('');
      return page({
        body: `${R.loading('업무 보드를 불러오는 중…')}${board({ todo: { n: '–', body: sk(3) }, doing: { n: '–', body: sk(2) }, review: { n: '–', body: sk(1) }, done: { n: '–', body: sk(2) } })}`
      });
    },
    progress: () => page({
      counts: { board: 1 },
      body: `${filters()}${board({
        todo: { n: 1, cards: [TODO[0]] },
        doing: { n: 3, cards: [{ ...DOING[0], cls: 'sel', extra: helpers(true), acts: `${btn('대화 보기')}${btn('멈추기', 'ghost', { icon: 'pause' })}` }, { ...DOING[1], extra: helpers(false), acts: btn('멈추기', 'ghost', { icon: 'pause' }) }, { t: '출시 준비 기획', f: 'pyo', b: ['info', '▶ 진행 중'], m: '40분째', prog: [4, 7], step: '팀원 3명에게 나눔' }] },
        review: { n: 1, cards: REVIEW },
        done: { n: 12, cards: DONE, more: '완료·보관 모두 보기 12건 ›' }
      }, 'doing')}`
    }),
    waiting: () => page({
      counts: { board: 3 },
      body: `${R.banner('wait', '⏳ 대표 응답을 기다리는 일 3건', '기획 확인 1건 · 결과 검토 2건 · 가장 오래된 일 1시간 12분째', btn('모두 보기', 'secondary'))}
        ${filters({ mine: true, mineN: 3 })}
        ${board({
          todo: { n: 2, cards: TODO },
          doing: { n: 2, cards: DOING },
          review: { n: 3, cards: [
            { t: '출시 준비 기획', f: 'pyo', tag: '<span class="proposal">🗂 기획 확인 대기</span>', b: ['wait', '⏳ 승인 대기'], m: '1시간 12분째', desc: '하위 업무 5개로 나눠 백서버·채컬러에게 배정하려고 해요.',
              pv: planSum([['범위', '결제·문구·화면 점검, 안내 메일 초안'], ['담당', '백서버 3개 · 채컬러 2개']], ['약 3시간', 'AI 사용량 보통', '돈·외부 전송 없음']),
              acts: `${btn('기획안 열어 보기', 'secondary', { icon: 'eye' })}${btn('승인', 'primary')}${btn('반려', 'ghost')}`, cls: 'sel', why: '승인하면 하위 업무가 배정되고 진행 중으로 옮겨요.' },
            ...REVIEW,
            { t: '배너 문구 3안', f: 'chae', b: ['info', '◎ 검토 대기'], m: '20분 전 보고', pv: pv(['① 겨울 할인 시작', '② 새해 준비 특가', '③ 이번 주만 20%'], 3), acts: REVIEW_ACTS }
          ] },
          done: { n: 12, cards: DONE, more: '완료·보관 모두 보기 12건 ›' }
        }, 'review')}`
    }),
    done: () => page({
      counts: { board: 0 },
      body: `${filters({ mineN: 0 })}${board({
        todo: { n: 1, cards: [TODO[0]] },
        doing: { n: 2, cards: DOING },
        review: { n: 0, emptyText: '✓ 검토할 일이 없어요' },
        done: { n: 13, cards: [{ t: '홈페이지 검토', f: 'baek', b: ['ok', '✓ 검토 완료'], m: '방금 14:40', cls: 'fresh', desc: '결과 3개가 보고·결과물에 모였어요.', acts: `${btn('결과 보기', 'primary')}` }, ...DONE], more: '완료·보관 모두 보기 13건 ›' }
      }, 'done')}`,
      overlay: toast({ title: '검토 완료했어요', desc: '홈페이지 검토 · 완료 칸으로 옮김', actions: btn('결과 보기', 'ghost') })
    }),
    error: () => page({
      body: `<div class="ph-only">${R.banner('err', '! 새 업무를 보내지 못했어요', '쓴 내용은 입력 칸에 그대로 두었어요.', btn('다시 시도', 'secondary', { icon: 'retry' }))}</div>
        ${R.banner('err', '! 끝내지 못하고 돌아온 일 1건', '고객 안내 메일 발송: 메일 서비스 로그인이 만료됐어요. 다시 로그인한 뒤 다시 시도해 주세요.', btn('다시 시도', 'secondary', { icon: 'retry' }))}
        ${filters()}
        ${board({
          todo: { n: 3, cards: [
            { t: '고객 안내 메일 발송', f: 'ryu', b: ['err', '! 실패'], m: '25분 전', cls: 'fail sel', desc: '300통 중 120통 보낸 뒤 멈췄어요. 다시 시도하면 남은 180통만 보내요.', acts: `${btn('다시 시도', 'primary', { icon: 'retry' })}${btn('관련 대화')}` },
            { t: '기능 안내 문서 갱신', f: 'baek', b: ['err', '↺ 재검토 필요'], m: '대표가 다시 요청함', acts: btn('시작', 'secondary', { icon: 'play' }) },
            TODO[1]
          ] },
          doing: { n: 2, cards: DOING },
          review: { n: 1, cards: REVIEW },
          done: { n: 12, cards: DONE, more: '완료·보관 모두 보기 12건 ›' }
        }, 'todo')}`,
      overlay: toast({ kind: 'err', pcOnly: true, title: '새 업무를 보내지 못했어요', desc: '쓴 내용은 입력 칸에 그대로 두었어요 · 닫을 때까지 보여요', actions: btn('다시 시도', 'ghost') })
    }),
    long: () => page({
      body: `${filters()}${board({
        todo: { n: 2, cards: TODO },
        doing: { n: 2, cards: [{ t: '상담 기록 4,812건 분류와 자주 묻는 질문 답변 초안 만들기 (법무 확인 필요 문구 따로 표시)', f: 'ryu', b: ['info', '▶ 진행 중'], m: '1시간 4분째', prog: [3, 5], step: '답변 초안 쓰는 중' }, DOING[1]] },
        review: { n: 1, cards: [{
          t: R.LONG_TITLE, clamp: true, f: 'ryu', cls: 'sel', b: ['info', '◎ 검토 대기'], m: '마감 12월 5일(금) 18:00',
          tag: '<span class="board-tag">💬 고객지원 단체방에서 온 일</span><span class="board-tag">첨부 4</span>',
          desc: `<div class="clamp3">${R.LONG_TEXT}</div><button class="more-link">더 보기 (전체 8줄)</button>`,
          pv: pv(['상담 기록 분류표', '자주 묻는 질문 답변 초안', '안내 메일 짧은 판', '근거 상담 번호 목록']),
          acts: REVIEW_ACTS
        }] },
        done: { n: 12, cards: DONE, more: '완료·보관 모두 보기 12건 ›' }
      }, 'review')}`
    }),
    many: () => {
      const many = (list, more) => ({ cards: list, more });
      return page({
        counts: { board: 9, today: 27, inbox: 128 },
        body: `${R.banner('wait', '⏳ 대표 응답을 기다리는 일 9건', '기획 확인 2건 · 결과 검토 7건', btn('모두 보기 9건', 'secondary'))}
          ${filters({ all: 335, mineN: 9, extra: R.chip(`${ic('filter', 16)} 기간: 이번 주`) })}
          ${board({
            todo: { n: 32, ...many([TODO[0], TODO[1], { t: '결제 화면 문구 점검', f: 'pyo', b: ['neutral', '○ 대기'], m: '마감 금요일', acts: btn('시작', 'secondary', { icon: 'play' }) }], '모두 보기 32건 ›') },
            doing: { n: 14, ...many([...DOING, { t: '매출 표 갱신', f: 'ryu', b: ['info', '▶ 진행 중'], m: '40분째' }], '모두 보기 14건 ›') },
            review: { n: 9, ...many([REVIEW[0], { t: '기능 안내 문서 갱신', f: 'baek', b: ['info', '◎ 검토 대기'], m: '48분 전 보고', pv: pv(['바뀐 문서 1개']), acts: REVIEW_ACTS }], '모두 보기 9건 ›') },
            done: { n: 280, ...many(DONE, '완료·보관 모두 보기 280건 ›') }
          }, 'todo')}
          <div class="small muted">칸마다 앞 3건만 보여 드려요. 나머지는 '모두 보기'에서 50건씩 나눠 봐요.</div>`
      });
    },

    // B2-②: 카드 ⋯ 메뉴로 칸 옮기기(끌기 대신). PC는 카드 위 메뉴 + 칸 옮기기 펼침, 폰은 아래 시트
    'card-menu': () => page({
      counts: { board: 1 },
      body: `${filters()}${board({
        todo: { n: 1, cards: [TODO[0]] },
        doing: { n: 2, cards: [{ ...DOING[0], cls: 'sel', pop: cardPop('진행 중') }, { ...DOING[1], under: true }] },
        review: { n: 1, cards: REVIEW },
        done: { n: 12, cards: DONE, more: '완료·보관 모두 보기 12건 ›' }
      }, 'doing')}`,
      overlay: cardSheet('랜딩 시안 정리', '진행 중')
    }),

    // B2-③: 기획 중인 카드 다루기 — 기획 쓰는 중(멈추기) / 보고 모으는 중 / 멈춤(다시 진행), 할 일 칸 머리에 모두 시작
    'plan-control': () => {
      const allGo = `<div class="board-allgo"><span>담당이 정해진 할 일 3건</span>${btn('모두 시작 (3)', 'secondary', { icon: 'play' })}</div>`;
      return page({
        counts: { board: 1 },
        body: `<div class="ph-only">${R.banner('info', '담당이 정해진 할 일 3건', '할 일 칸에 있어요. 한 번에 시작할 수 있어요.', btn('모두 시작 (3)', 'secondary', { icon: 'play' }))}</div>
          ${filters({ all: 11 })}${board({
          todo: { n: 4, top: `<div class="pc-only">${allGo}</div>`, cards: [
            TODO[0],
            { t: '결제 화면 문구 점검', f: 'pyo', b: ['neutral', '○ 대기'], m: '마감 금요일', acts: btn('시작', 'secondary', { icon: 'play' }) },
            { t: '결제 버튼 문구 고치기', f: 'baek', b: ['neutral', '○ 대기'], m: '하위 업무', tag: '<button class="board-parent">↳ 상위 업무: 결제 화면 개편</button>', acts: btn('시작', 'secondary', { icon: 'play' }) },
            TODO[1]
          ] },
          doing: { n: 3, cards: [
            { t: '출시 준비 기획', f: 'pyo', b: ['info', '🗂 기획 쓰는 중'], m: '12분째', cls: 'sel', acts: btn('기획 멈추기', 'ghost', { icon: 'pause' }) },
            { t: '결제 화면 개편', f: 'baek', b: ['info', '📥 보고 모으는 중 · 2/3명'], m: '팀원 3명에게 물어봄', desc: '채컬러·표테스트는 보고했고, 류데이터 보고를 기다려요.' },
            { t: '홈페이지 개편 기획', f: 'chae', b: ['neutral', '⏸ 멈춤 · 14:05'], desc: '기획을 멈췄어요', acts: btn('다시 진행', 'primary', { icon: 'play' }) }
          ] },
          review: { n: 1, cards: REVIEW },
          done: { n: 12, cards: DONE, more: '완료·보관 모두 보기 12건 ›' }
        }, 'doing')}`
      });
    },

    // B5-②: 매뉴얼로 진행 중인 일 — 칸 위 구역. 폰은 접힌 한 줄(48px)
    'manual-run': () => {
      const MAN = [
        ['신규 기능 출시', '2단계 ‘디자인’ 끝 · 채컬러 → 다음은 백서버', 2, 4, badge('wait', '⏳ 내 확인 필요'), btn('확인하기', 'primary')],
        ['고객 문의 답변', '1단계 ‘나누기’ · 류데이터', 1, 3, badge('info', '▶ 진행 중'), ''],
        ['배너 시안 만들기', '1단계 ‘시안’ · 채컬러 · 그림 파일을 저장하지 못함', 1, 2, badge('err', '! 실패'), btn('다시 시도', 'secondary', { icon: 'retry' })]
      ];
      const mrow = ([n, s, d, t, b, a]) => `<div class="board-mrow"><div class="mn"><b>${n}</b><span>${s}</span></div>
          <span class="board-dots" role="img" aria-label="${t}단계 중 ${d}단계">${'●'.repeat(d)}${'○'.repeat(t - d)}<em>${d}/${t}</em></span>${b}${a}</div>`;
      return page({
        counts: { board: 2 },
        body: `<section class="pane board-man pc-only"><div class="sh"><h2>📘 매뉴얼로 진행 중 <span class="n">3</span>건</h2><span class="note">확인 필요 1 · 실패 1</span></div><div style="margin-top:8px">${MAN.map(mrow).join('')}</div></section>
          <details class="board-manph board-man ph-only"><summary>📘 매뉴얼로 진행 중 3건 · 확인 필요 1</summary><div class="board-manb">${MAN.map(mrow).join('')}</div></details>
          ${filters()}${board({
          todo: { n: 1, cards: [TODO[0]] },
          doing: { n: 3, cards: [
            { t: '신규 기능 출시', f: 'chae', cls: 'sel', b: ['wait', '⏳ 내 확인 필요'], m: '6분째', desc: '📘 ‘신규 기능 출시’ 매뉴얼대로 진행 중 · 2/4단계', acts: btn('확인하기', 'primary') },
            { t: '고객 문의 정리', f: 'ryu', b: ['info', '▶ 진행 중'], m: '20분째', desc: '📘 ‘고객 문의 답변’ 매뉴얼대로 진행 중 · 1/3단계' },
            DOING[1]
          ] },
          review: { n: 1, cards: REVIEW },
          done: { n: 12, cards: DONE, more: '완료·보관 모두 보기 12건 ›' }
        }, 'doing')}`
      });
    }
  });
})();
