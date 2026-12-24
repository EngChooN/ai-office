// A · 업무 보드. B안 '내 차례 / 직원이 하는 일' (2026-12-04 대표 확정, 기준 시안 board/board-process.html).
// 대표가 답하거나 확인할 카드(대표 답 기다림·검토)는 '내 차례'로 맨 위, 진행 중·대기(실패 포함)는 '직원이 하는 일'로 아래,
// 완료는 '완료 N건 보기'로 접는다. 카드마다 5단계 막대(대기→진행 중→대표 답 기다림→검토→완료)로 지금 단계를 보여 준다.
// 폭: PC 1200+는 카드 한 줄(내용 | 단계 | 버튼), 768~1199는 단계가 아래 줄, 폰은 내용 → 버튼 → 단계(이름 16px 한 줄).
(() => {
  const { ic, face, badge, btn, empty, toast, NAME } = R;

  const CSS = `<style>
    .board-grp{display:flex;flex-direction:column;gap:8px;min-width:0}
    .board-gh{display:flex;align-items:baseline;justify-content:space-between;gap:8px;min-width:0}
    .board-gh h2{font-size:max(var(--fs-min),18px);line-height:max(var(--lh-min),26px);margin:0;font-weight:700}
    .board-gh .n{font-size:max(var(--fs-min),16px);line-height:max(var(--lh-min),24px);font-weight:700}
    .board-hint{font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);color:var(--muted);margin:0}
    .board-card{position:relative;background:var(--surface);border:0;border-radius:var(--r-card);box-shadow:var(--shadow-card);padding:16px;display:flex;flex-direction:column;gap:12px;min-width:0}
    .board-card.mine{box-shadow:inset 4px 0 0 var(--wait)}
    .board-card.sel{box-shadow:inset 0 0 0 2px var(--primary)}
    .board-card.mine.sel{box-shadow:inset 4px 0 0 var(--wait),inset 0 0 0 2px var(--primary)}
    .board-card.fail{box-shadow:inset 4px 0 0 var(--err)}
    .board-card.fail.sel{box-shadow:inset 4px 0 0 var(--err),inset 0 0 0 2px var(--primary)}
    .board-card.fresh{box-shadow:inset 0 0 0 2px var(--ok)}
    .board-row{display:flex;flex-direction:column;gap:12px;min-width:0;padding-right:36px}
    @media (min-width:768px){.board-row{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:12px 16px}.board-row .board-steps{grid-column:1/-1}}
    @media (min-width:1200px){.board-row{grid-template-columns:minmax(200px,1fr) minmax(380px,1.15fr) 300px}.board-row .board-steps{grid-column:2;grid-row:1}.board-row .ba{grid-column:3;grid-row:1}}
    .board-info{display:flex;flex-direction:column;gap:4px;min-width:0}
    .board-card .bt{font-size:max(var(--fs-min),15px);line-height:max(var(--lh-min),22px);font-weight:700;overflow-wrap:anywhere;margin:0}
    .board-card .bm{display:flex;gap:6px;align-items:center;flex-wrap:wrap;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);color:var(--muted);min-width:0}
    .board-card .bd{font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);color:var(--text)}
    .board-card .ba{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;max-width:320px}
    @media (max-width:767px){.board-card .ba{max-width:none}.board-card .ba .btn{flex:1 1 auto}}
    .board-card .why{margin:0}
    .board-note{font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);color:var(--err);background:var(--errbg);border-radius:var(--r-in);padding:8px 10px}
    /* 5단계 막대: 둥근 조각. 지난 단계 연한 파랑, 지금 단계 진한 파랑 + 굵은 글자(색만으로 구분하지 않음), 남은 단계 회색 */
    .board-steps{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(5,minmax(max-content,1fr));gap:4px 6px;min-width:0}
    .board-steps li{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted);text-align:center;white-space:nowrap}
    .board-steps li::before{content:'';display:block;height:6px;border-radius:3px;background:rgba(118,118,128,.2);margin-bottom:6px}
    .board-steps li.past::before{background:rgba(10,100,214,.45)}
    .board-steps li.now{color:var(--primary);font-weight:700}
    .board-steps li.now::before{background:var(--primary)}
    /* 단계마다 적어도 이름 길이만큼 자리를 줘서 이름이 잘리지 않음. 폰은 16px 한 줄, 이름 사이 12px 띄움 */
    @media (max-width:767px){.board-steps{gap:4px 12px;order:2}}
    .board-done{border-radius:var(--r-card);background:var(--surface);box-shadow:var(--shadow-card);padding:0 16px}
    .board-done>summary{list-style:none;display:flex;align-items:center;gap:8px;min-height:48px;font-size:max(var(--fs-min),15px);line-height:max(var(--lh-min),22px);font-weight:600;color:var(--primary);cursor:pointer}
    .board-done>summary::-webkit-details-marker{display:none}
    .board-done>summary::before{content:'＋';width:16px;flex:none}
    .board-done[open]>summary::before{content:'−'}
    .board-done[open]{padding-bottom:12px}
    .board-done[open]>summary{margin-bottom:8px}
    .board-done[open]>.board-card+.board-card,.board-done[open]>.board-more{margin-top:8px}
    .board-tag{display:inline-flex;align-items:center;font-size:max(var(--fs-min),11px);line-height:max(var(--lh-min),16px);font-weight:600;color:var(--muted);border:0;border-radius:999px;padding:0 8px;background:var(--fill)}
    .board-more{display:flex;justify-content:center;border:0;border-radius:var(--r-in);background:var(--surface)}
    .board-grpempty{font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),22px);color:var(--muted);text-align:center;padding:20px 12px;border:0;border-radius:var(--r-card);background:var(--surface)}
    .board-pv{display:flex;flex-direction:column;gap:6px;border:0;border-radius:var(--r-in);padding:8px;background:var(--surface2);min-width:0}
    .board-pv .pl{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);font-weight:700;color:var(--muted)}
    .board-pv .fs{display:flex;gap:6px;flex-wrap:wrap;min-width:0}
    .board-pv .fs span{display:inline-flex;align-items:center;gap:4px;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);background:var(--surface);border:0;border-radius:999px;padding:2px 10px;min-width:0;overflow-wrap:anywhere}
    .board-pv .btn{align-self:stretch}
    .board-plan{display:flex;flex-direction:column;gap:6px;border:0;background:var(--surface2);border-radius:var(--r-in);padding:8px 12px;min-width:0}
    .board-plan dl{margin:0;display:flex;flex-direction:column;gap:2px;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px)}
    .board-plan dl div{display:flex;gap:8px;min-width:0}
    .board-plan dt{width:36px;flex:none;color:var(--muted);font-weight:600}
    .board-plan dd{margin:0;flex:1;min-width:0;overflow-wrap:anywhere}
    @media (max-width:767px){.board-pv .fs span,.board-pv .pl{font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),22px)}.board-plan dl,.board-card .bd{font-size:16px;line-height:24px}.board-plan dt{width:44px}}
    .board-sk{display:flex;flex-direction:column;gap:8px;background:var(--surface);border:0;border-radius:var(--r-card);padding:12px}
    /* 카드 ⋯ 메뉴 (fill-spec B2-②): PC 32px 그림·40px 누름 칸, 폰 48px. 제목과 겹치지 않게 자리를 따로 둔다 */
    .board-kb{position:absolute;top:6px;right:6px;width:40px;height:40px;display:inline-flex;align-items:center;justify-content:center;border:0;background:none;padding:0;color:var(--muted);cursor:pointer}
    .board-kb>span{width:32px;height:32px;border-radius:999px;display:inline-flex;align-items:center;justify-content:center}
    .board-kb.on>span{background:var(--fill);color:var(--text)}
    @media (max-width:767px){.board-kb{width:48px;height:48px;top:4px;right:4px}.board-row{padding-right:0}.board-info{padding-right:40px}}
    .board-card.has-pop{position:relative;z-index:5}
    .board-pop{position:absolute;top:48px;right:4px;z-index:6;width:232px;background:var(--surface);border:0;border-radius:var(--r-card);box-shadow:var(--shadow-win);padding:6px;display:flex;flex-direction:column}
    .board-mi{display:flex;align-items:center;gap:8px;min-height:40px;padding:0 10px;border:0;background:none;border-radius:var(--r-pill);font:inherit;font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px);color:var(--text);text-align:left;width:100%;min-width:0;cursor:pointer}
    .board-mi .grow{flex:1;min-width:0}
    .board-mi.on{background:var(--fill);color:var(--text);font-weight:600}
    .board-mi.danger{color:var(--err);font-weight:600}
    .board-mi:disabled{color:var(--muted);cursor:default}
    .board-mi .now{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
    .board-mwrap{position:relative}
    .board-sub{position:absolute;top:-6px;right:calc(100% + 10px);width:184px;background:var(--surface);border:0;border-radius:var(--r-card);box-shadow:var(--shadow-win);padding:6px;display:flex;flex-direction:column}
    .board-pop hr,.board-sheet hr{height:1px;background:var(--line);border:0;margin:4px 0}
    .board-veil{position:fixed;inset:0;z-index:29;background:rgba(0,0,0,.36)}
    .board-sheet{position:fixed;left:0;right:0;bottom:0;z-index:30;background:var(--surface);border-radius:var(--r-card) var(--r-card) 0 0;box-shadow:var(--shadow-win);padding:8px 16px 34px;display:flex;flex-direction:column;max-height:88vh;overflow:auto}
    .board-sheet h2{font-size:20px;line-height:28px;margin:0 0 4px;overflow-wrap:anywhere}
    .board-sheet .lbl{font-size:16px;line-height:24px;color:var(--muted);font-weight:600;margin:8px 0 0}
    .board-sheet .board-mi{min-height:48px;font-size:16px;line-height:24px;padding:0 8px}
    .board-sheet .board-mi .now{font-size:16px;line-height:24px}
    /* 기획 중 카드 다루기 (B2-③) */
    .board-allgo{display:flex;align-items:center;gap:8px;flex-wrap:wrap;background:var(--surface);border:0;border-radius:var(--r-in);padding:8px 10px;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);font-weight:600}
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
    .board-manph{border:0;border-radius:var(--r-card);background:var(--surface)}
    .board-manph>summary{list-style:none;display:flex;align-items:center;gap:8px;min-height:48px;padding:8px 16px;font-size:16px;line-height:24px;font-weight:650;cursor:pointer}
    .board-manph>summary::-webkit-details-marker{display:none}
    .board-manph>summary::after{content:'';margin-left:auto;flex:none;width:8px;height:8px;border-right:1.6px solid currentColor;border-bottom:1.6px solid currentColor;transform:rotate(45deg) translate(-2px,-2px)}
    @media (max-width:767px){.board-mrow .mn b,.board-mrow .mn span,.board-dots{font-size:16px;line-height:24px}}
    /* 도우미 칩 (§4-4) */
    .board-help{align-self:flex-start;max-width:100%;border:0;border-radius:var(--r-in);background:var(--surface2);min-width:0}
    .board-help>summary{list-style:none;display:flex;align-items:center;gap:6px;min-height:32px;padding:0 10px;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);font-weight:650;color:var(--press);cursor:pointer}
    .board-help>summary::-webkit-details-marker{display:none}
    .board-help.done>summary{color:var(--ok)}
    .board-help ul{list-style:none;margin:0;padding:0 10px 8px;display:flex;flex-direction:column;gap:2px;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px)}
    .board-help .hl{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted);font-weight:600;padding:0 10px}
    @media (max-width:767px){.board-help>summary{min-height:48px;font-size:16px;line-height:24px}.board-help ul,.board-help .hl{font-size:16px;line-height:24px}}
    .board-manph:not([open])>.board-manb{display:none}
    /* 업무 보드는 카드가 화면 오른쪽 끝까지 차서, 넓은 PC에서도 뜨는 알림 대신 본문 맨 위 띠를 쓴다(버튼·⋯를 가리지 않게) */
    .main .toast-band{display:block!important}
    .toast-host{display:none!important}
  </style>`;

  // 5단계. 실패는 '대기'로 돌아와 경고를 유지한다(board-process.html 안내)
  const STAGES = ['대기', '진행 중', '대표 답 기다림', '검토', '완료'];
  const STAGE_BADGE = [['neutral', '대기'], ['info', '진행 중'], ['wait', '● 대표 답 기다림'], ['info', '검토'], ['ok', '✓ 완료']];
  const steps = (st) => `<ol class="board-steps" aria-label="현재 단계: ${STAGES[st]}">${STAGES.map((x, i) => `<li class="${i === st ? 'now' : i < st ? 'past' : ''}"${i === st ? ' aria-current="step"' : ''}>${i === st ? '● ' : ''}${x}</li>`).join('')}</ol>`;

  // 카드: { st(0~4 단계), t, f, b:[kind,text](없으면 단계 이름), m, desc, prog:[done,total], acts, cls, tag, why, note(실패 설명), extra, pv, pop(⋯ 메뉴 열림) }
  // 모든 카드 오른쪽 위에 ⋯(카드 메뉴): 단계를 손으로 바꾸는 길 (fill-spec B2-②)
  // c.under: 카드 메뉴가 열려 있는 동안 뒤에 깔린 다른 카드(누를 수 없음 → 보조기술에서도 숨김)
  const card = (c) => {
    const st = c.st ?? 0;
    const b = c.b || STAGE_BADGE[st];
    const cls = [c.cls || '', st === 2 ? 'mine' : '', c.pop ? 'has-pop' : ''].join(' ').replace(/\s+/g, ' ').trim();
    return `<article class="board-card ${cls}"${c.under ? ' aria-hidden="true"' : ''}>
      <div class="board-row">
        <div class="board-info">
          ${c.tag ? `<div class="bm">${c.tag}</div>` : ''}
          <div class="bm">${badge(b[0], b[1])}</div>
          <h3 class="bt${c.clamp ? ' clamp2' : ''}">${c.t}</h3>
          <div class="bm">${c.f ? face(c.f, 20) : ''}<span>${c.f ? NAME[c.f] : '담당 없음'}${c.m ? ` · ${c.m}` : ''}</span></div>
        </div>
        ${steps(st)}
        ${c.acts ? `<div class="ba">${c.acts}</div>` : ''}
      </div>
      <button class="board-kb${c.pop ? ' on' : ''}" aria-label="카드 메뉴" aria-haspopup="menu"${c.pop ? ' aria-expanded="true"' : ''}><span>${ic('more', 20)}</span></button>
      ${c.note ? `<div class="board-note" role="note">${c.note}</div>` : ''}
      ${c.desc ? `<div class="bd">${c.desc}</div>` : ''}
      ${c.prog ? `<div class="progress" role="img" aria-label="하위 업무 ${c.prog[0]}/${c.prog[1]}"><i style="width:${Math.round((c.prog[0] / c.prog[1]) * 100)}%"></i></div><div class="bm"><span>하위 업무 ${c.prog[0]}/${c.prog[1]}${c.step ? ` · ${c.step}` : ''}</span></div>` : ''}
      ${c.extra || ''}
      ${c.pv || ''}
      ${c.why ? `<p class="why">${c.why}</p>` : ''}
      ${c.pop ? `<div class="pc-only">${c.pop}</div>` : ''}
    </article>`;
  };

  // 도우미 칩(§4-4): 누르면 펼쳐 도우미가 하는 일 2줄. 끝나면 "도우미 2명이 끝냈어요"
  const helpers = (open) => open
    ? `<details class="board-help" open><summary>${ic('people', 16)}도우미 2명</summary><div class="hl">도우미가 하는 일</div><ul><li>• 경쟁사 랜딩 3곳 화면 모으는 중</li><li>• 시안 문구 맞춤법 확인 중</li></ul></details>`
    : `<details class="board-help done"><summary>${ic('check', 16)}도우미 2명이 끝냈어요</summary><ul><li>• 로그 파일 12개 나누기</li><li>• 오류 줄만 골라 모으기</li></ul></details>`;

  // 카드 ⋯ 메뉴 — PC: 카드 위 떠 있는 메뉴(단계 바꾸기 ▸ 펼침) / 폰: 제목 있는 아래 시트에 칸 목록을 한 번에
  const COLN = ['대기', '진행 중', '검토', '완료'];
  const cardPop = (cur) => `<div class="board-pop" role="menu" aria-label="카드 메뉴">
      <div class="board-mwrap"><button class="board-mi on" role="menuitem" aria-haspopup="menu" aria-expanded="true"><span class="grow">단계 바꾸기</span>${ic('chev', 16)}</button>
        <div class="board-sub" role="menu" aria-label="단계 바꾸기">${COLN.map((n) => `<button class="board-mi" role="menuitemradio" aria-checked="${n === cur}"${n === cur ? ' disabled' : ''}><span class="grow">${n}</span>${n === cur ? '<span class="now">✓ 지금 단계</span>' : ''}</button>`).join('')}</div></div>
      <button class="board-mi" role="menuitem"><span class="grow">상세 열기</span></button>
      <hr>
      <button class="board-mi danger" role="menuitem"><span class="grow">지우기…</span></button>
    </div>`;
  const cardSheet = (title, cur) => `<div class="ph-only"><div class="board-veil"></div><div class="board-sheet" role="dialog" aria-label="${title} 카드 메뉴">
      <div class="grab"></div><h2>${title}</h2>
      <div class="lbl">단계 바꾸기</div>
      ${COLN.map((n) => `<button class="board-mi" role="menuitemradio" aria-checked="${n === cur}"${n === cur ? ' disabled' : ''}><span class="grow">${n}</span>${n === cur ? '<span class="now">✓ 지금 단계</span>' : ''}</button>`).join('')}
      <hr><button class="board-mi">상세 열기</button>
      <hr><button class="board-mi danger">지우기…</button>
      ${btn('닫기', 'secondary', { block: true })}
    </div></div>`;

  // 결과 미리보기: 검토 버튼보다 먼저 결과를 열어 보게 한다 (D07)
  const pv = (files, n) => `<div class="board-pv"><span class="pl">결과 ${n ?? files.length}개 · 먼저 열어 보세요</span><div class="fs">${files.map((f) => `<span>${ic('file', 14)}${f}</span>`).join('')}</div>${btn('결과 열어 보기', 'secondary', { icon: 'eye' })}</div>`;
  // 기획안 요약: 범위·담당·영향을 읽고 승인 (D07 · copy 기획 확인 영향 줄)
  const planSum = (rows, imp) => `<div class="board-plan"><dl>${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>${R.impact(imp)}</div>`;
  const REVIEW_ACTS = `${btn('검토 완료', 'secondary', { icon: 'check' })}${btn('다시 요청')}`;

  // o: { mine:{cards, more, emptyText}, work:{cards, n, hint, more, body, top}, done:{n, cards, more, open}, mineN, workN }
  const grpEmpty = (t) => `<div class="board-grpempty">${t}</div>`;
  const board = (o) => {
    const mine = o.mine || {}, work = o.work || {}, done = o.done;
    const mineN = mine.n ?? (mine.cards || []).length, workN = work.n ?? (work.cards || []).length;
    return `
    <section class="board-grp" aria-label="내 차례 ${mineN}건">
      <div class="board-gh"><h2>내 차례</h2><span class="n">${mineN}건</span></div>
      <p class="board-hint">${mine.hint || '대표가 답하거나 확인할 일이에요'}</p>
      ${mine.body || (mine.cards && mine.cards.length ? mine.cards.map(card).join('') : grpEmpty(mine.emptyText || '✓ 지금 대표가 할 일은 없어요'))}
      ${mine.more ? `<div class="board-more"><button class="more-link">${mine.more}</button></div>` : ''}
    </section>
    <section class="board-grp" aria-label="직원이 하는 일 ${workN}건">
      <div class="board-gh"><h2>직원이 하는 일</h2><span class="n">${workN}건</span></div>
      <p class="board-hint">${work.hint || '직원이 진행 중이거나 차례를 기다리는 일이에요'}</p>
      ${work.top || ''}
      ${work.body || (work.cards && work.cards.length ? work.cards.map(card).join('') : grpEmpty(work.emptyText || '진행 중인 일이 없어요'))}
      ${work.more ? `<div class="board-more"><button class="more-link">${work.more}</button></div>` : ''}
    </section>
    ${done ? `<details class="board-done"${done.open ? ' open' : ''}${done.under ? ' aria-hidden="true"' : ''}><summary>완료 ${done.n}건 보기</summary>${(done.cards || []).map(card).join('')}${done.more ? `<div class="board-more"><button class="more-link">${done.more}</button></div>` : ''}</details>` : ''}`;
  };
  // '직원이 하는 일' 머리 설명: 진행 중 n · 대기 n (실패 n건 포함)
  const workHint = (doing, wait, fail) => `진행 중 ${doing}건 · 대기 ${wait}건${fail ? ` (실패 ${fail}건 포함)` : ''}`;

  const DONE = [
    { st: 4, t: '로그인 화면 수정', f: 'chae', m: '어제 17:20 완료', acts: btn('결과 보기', 'ghost') },
    { st: 4, t: '주간 매출 요약', f: 'ryu', m: '오늘 11:40 완료', acts: btn('결과 보기', 'ghost') }
  ];
  const TODO = [
    { st: 0, t: '고객 문의 자주 묻는 질문 정리', f: 'ryu', m: '마감 내일', acts: btn('시작', 'secondary', { icon: 'play' }) },
    { st: 0, t: '배너 3종 색 확인', b: ['neutral', '대기 · 담당 없음'], m: '오늘 만든 일', acts: `${btn('담당 고르기')}` }
  ];
  const DOING = [
    { st: 1, t: '랜딩 시안 정리', f: 'chae', m: '12분째 작업', prog: [2, 3], step: '최근 14:05' },
    { st: 1, t: '서버 로그 정리', f: 'baek', m: '3분째 작업' }
  ];
  const REVIEW = [
    { st: 3, t: '홈페이지 검토', f: 'baek', m: '10분 전 보고 · 마감 오늘 18:00', desc: '첫 화면 문구를 바꾸고 폰·PC 화면 2장을 첨부했어요.', pv: pv(['PC 화면', '폰 화면', '바뀐 문구 정리']), acts: REVIEW_ACTS }
  ];
  const PLAN = { st: 2, t: '출시 준비 기획', f: 'pyo', tag: '<span class="proposal">🗂 기획 확인</span>', m: '1시간 12분째 기다림', desc: '하위 업무 5개로 나눠 백서버·채컬러에게 배정하려고 해요.',
    pv: planSum([['범위', '결제·문구·화면 점검, 안내 메일 초안'], ['담당', '백서버 3개 · 채컬러 2개']], ['약 3시간', 'AI 사용량 보통', '돈·외부 전송 없음']),
    acts: `${btn('승인', 'primary')}${btn('반려')}${btn('기획안 열어 보기', 'ghost', { icon: 'eye' })}`, why: '기획 흐름 · 대표 확인 → 하위 업무 배정 → 취합. 승인하면 하위 업무가 배정되고 진행 중으로 넘어가요.' };
  const DONE12 = { n: 12, cards: DONE, more: '완료·보관 모두 보기 12건 ›' };

  // 전체/내 차례는 서로 바꿔 고르는 세그먼트, 프로젝트·담당은 따로 떨어진 회색 알약(4차 시안)
  const filters = (o = {}) => `<div class="hstack">${R.seg([[`전체 ${o.all ?? 9}`, !o.mine], [`⏳ 내 차례 ${o.mineN ?? 1}`, !!o.mine]], '업무 거르기')}${R.chip(`프로젝트: 출시 준비 ${ic('down', 16)}`)}${R.chip(`담당: 전체 ${ic('down', 16)}`)}${o.extra || ''}</div>`;
  const head = {
    active: 'board', title: '업무 보드', sub: '내 차례는 위, 직원이 하는 일은 아래 · 예시 자료',
    actions: `<div class="inp" style="width:200px;height:40px">${ic('search', 16)}<span class="ph">업무·담당 찾기</span></div>${btn('새 업무', 'primary', { icon: 'plus' })}`,
    phoneActions: `<button class="iconbtn" aria-label="찾기">${ic('search')}</button>`
  };
  const page = (o) => R.shell({ ...head, ...o, body: CSS + o.body });

  R.page('board', {
    empty: () => page({
      counts: { board: 0, today: 0, inbox: 0 },
      body: board({
        mine: { emptyText: '직원이 답을 묻거나 결과를 보고하면 여기 맨 위에 모여요' },
        work: { body: empty({ f: 'chae', title: '아직 업무가 없어요', desc: '할 일을 적고 담당 직원을 고르면 대기 → 진행 중 → 검토 → 완료까지 카드 하나로 따라가요.', action: btn('＋ 새 업무', 'primary') }) },
        done: { n: 0 }
      })
    }),
    loading: () => {
      const sk = (n) => Array.from({ length: n }, () => `<div class="board-sk" aria-hidden="true"><span class="sk l"></span><span class="sk s"></span></div>`).join('');
      return page({
        body: `${R.loading('업무 보드를 불러오는 중…')}${board({ mine: { n: '–', body: sk(2) }, work: { n: '–', hint: '불러오는 중…', body: sk(3) } })}`
      });
    },
    progress: () => page({
      counts: { board: 1 },
      body: `${filters()}${board({
        mine: { cards: REVIEW },
        work: { hint: workHint(3, 1), cards: [{ ...DOING[0], cls: 'sel', extra: helpers(true), acts: `${btn('대화 보기')}${btn('멈추기', 'ghost', { icon: 'pause' })}` }, { ...DOING[1], extra: helpers(false), acts: btn('멈추기', 'ghost', { icon: 'pause' }) }, { st: 1, t: '출시 준비 기획', f: 'pyo', m: '40분째 작업', prog: [4, 7], step: '팀원 3명에게 나눔' }, TODO[0]] },
        done: DONE12
      })}`
    }),
    waiting: () => page({
      counts: { board: 3 },
      body: `${filters({ mine: true, mineN: 3 })}
        ${board({
          mine: { hint: '기획 확인 1건 · 결과 검토 2건 · 가장 오래된 일 1시간 12분째', cards: [
            { ...PLAN, cls: 'sel' },
            ...REVIEW,
            { st: 3, t: '배너 문구 3안', f: 'chae', m: '20분 전 보고', pv: pv(['① 겨울 할인 시작', '② 새해 준비 특가', '③ 이번 주만 20%'], 3), acts: REVIEW_ACTS }
          ] },
          work: { hint: workHint(2, 2), cards: [...DOING, ...TODO] },
          done: DONE12
        })}`
    }),
    done: () => page({
      counts: { board: 0 },
      body: `${filters({ mineN: 0 })}${board({
        mine: { emptyText: '✓ 지금 대표가 할 일은 없어요. 방금 검토한 일은 아래 완료에 있어요' },
        work: { hint: workHint(2, 1), cards: [...DOING, TODO[0]] },
        done: { n: 13, open: true, cards: [{ st: 4, t: '홈페이지 검토', f: 'baek', b: ['ok', '✓ 검토 완료'], m: '방금 14:40', cls: 'fresh', desc: '결과 3개가 보고·결과물에 모였어요.', acts: `${btn('결과 보기', 'primary')}` }, ...DONE], more: '완료·보관 모두 보기 13건 ›' }
      })}`,
      overlay: toast({ title: '검토 완료했어요', desc: '홈페이지 검토 · 완료로 옮김', actions: btn('결과 보기', 'ghost') })
    }),
    error: () => page({
      body: `
        ${R.banner('err', '! 끝내지 못하고 대기로 돌아온 일 1건', '고객 안내 메일 발송: 메일 서비스 로그인이 만료됐어요. 다시 로그인한 뒤 다시 시도해 주세요.', btn('다시 시도', 'secondary', { icon: 'retry' }))}
        ${filters()}
        ${board({
          mine: { cards: REVIEW },
          work: { hint: workHint(2, 3, 1), cards: [
            { st: 0, t: '고객 안내 메일 발송', f: 'ryu', b: ['err', '! 실패 · 대기'], m: '25분 전 멈춤', cls: 'fail sel', note: '메일 서비스 로그인이 만료됐어요. 300통 중 120통 보낸 뒤 멈췄어요.', desc: '다시 시도하면 남은 180통만 보내요.', acts: `${btn('다시 시도', 'primary', { icon: 'retry' })}${btn('관련 대화')}` },
            ...DOING,
            { st: 0, t: '기능 안내 문서 갱신', f: 'baek', b: ['neutral', '↺ 대기 · 다시 요청함'], m: '대표가 다시 요청함', acts: btn('시작', 'secondary', { icon: 'play' }) },
            TODO[1]
          ] },
          done: DONE12
        })}`,
      overlay: toast({ kind: 'err', title: '새 업무를 보내지 못했어요', desc: '쓴 내용은 입력 칸에 그대로 두었어요 · 닫을 때까지 보여요', actions: btn('다시 시도', 'ghost') })
    }),
    long: () => page({
      body: `${filters()}${board({
        mine: { cards: [{
          st: 3, t: R.LONG_TITLE, clamp: true, f: 'ryu', cls: 'sel', m: '마감 12월 5일(금) 18:00',
          tag: '<span class="board-tag">💬 고객지원 단체방에서 온 일</span><span class="board-tag">첨부 4</span>',
          desc: `<div class="clamp3">${R.LONG_TEXT}</div><button class="more-link">더 보기 (전체 8줄)</button>`,
          pv: pv(['상담 기록 분류표', '자주 묻는 질문 답변 초안', '안내 메일 짧은 판', '근거 상담 번호 목록']),
          acts: REVIEW_ACTS
        }] },
        work: { hint: workHint(2, 2), cards: [{ st: 1, t: '상담 기록 4,812건 분류와 자주 묻는 질문 답변 초안 만들기 (법무 확인 필요 문구 따로 표시)', f: 'ryu', m: '1시간 4분째 작업', prog: [3, 5], step: '답변 초안 쓰는 중' }, DOING[1], ...TODO] },
        done: DONE12
      })}`
    }),
    many: () => page({
      counts: { board: 9, today: 27, inbox: 128 },
      body: `${filters({ all: 335, mineN: 9, extra: R.chip(`${ic('filter', 16)} 기간: 이번 주`) })}
        ${board({
          mine: { n: 9, hint: '기획 확인 2건 · 결과 검토 7건', cards: [PLAN, REVIEW[0], { st: 3, t: '기능 안내 문서 갱신', f: 'baek', m: '48분 전 보고', pv: pv(['바뀐 문서 1개']), acts: REVIEW_ACTS }], more: '내 차례 모두 보기 9건 ›' },
          work: { n: 46, hint: workHint(14, 32), cards: [...DOING, { st: 1, t: '매출 표 갱신', f: 'ryu', m: '40분째 작업' }, TODO[0], { st: 0, t: '결제 화면 문구 점검', f: 'pyo', m: '마감 금요일', acts: btn('시작', 'secondary', { icon: 'play' }) }], more: '직원이 하는 일 모두 보기 46건 ›' },
          done: { n: 280, cards: DONE, more: '완료·보관 모두 보기 280건 ›' }
        })}
        <div class="small muted">묶음마다 앞 몇 건만 보여 드려요. 나머지는 '모두 보기'에서 50건씩 나눠 봐요.</div>`
    }),

    // B2-②: 카드 ⋯ 메뉴로 단계 바꾸기(끌기 대신). PC는 카드 위 메뉴 + 단계 바꾸기 펼침, 폰은 아래 시트
    'card-menu': () => page({
      counts: { board: 1 },
      body: `${filters()}${board({
        mine: { cards: [{ st: 3, t: '배너 문구 3안', f: 'chae', m: '20분 전 보고', acts: REVIEW_ACTS, under: true }] },
        work: { hint: workHint(2, 1), cards: [{ ...DOING[0], cls: 'sel', pop: cardPop('진행 중') }, { ...DOING[1], under: true }, { ...TODO[0], under: true }] },
        done: { ...DONE12, under: true }
      })}`,
      overlay: cardSheet('랜딩 시안 정리', '진행 중')
    }),

    // B2-③: 기획 중인 카드 다루기 — 기획 쓰는 중(멈추기) / 보고 모으는 중 / 멈춤(다시 진행), 대기 묶음 위에 모두 시작
    'plan-control': () => {
      const allGo = `<div class="board-allgo"><span>담당이 정해진 대기 3건</span>${btn('모두 시작 (3)', 'secondary', { icon: 'play' })}</div>`;
      return page({
        counts: { board: 1 },
        body: `${filters({ all: 11 })}${board({
          mine: { cards: REVIEW },
          work: { n: 7, hint: workHint(3, 4), top: allGo, cards: [
            { st: 1, t: '출시 준비 기획', f: 'pyo', b: ['info', '🗂 기획 쓰는 중'], m: '12분째', cls: 'sel', acts: btn('기획 멈추기', 'ghost', { icon: 'pause' }) },
            { st: 1, t: '결제 화면 개편', f: 'baek', b: ['info', '📥 보고 모으는 중 · 2/3명'], m: '팀원 3명에게 물어봄', desc: '채컬러·표테스트는 보고했고, 류데이터 보고를 기다려요.' },
            { st: 1, t: '홈페이지 개편 기획', f: 'chae', b: ['neutral', '⏸ 멈춤 · 14:05'], desc: '기획을 멈췄어요', acts: btn('다시 진행', 'primary', { icon: 'play' }) },
            TODO[0],
            { st: 0, t: '결제 화면 문구 점검', f: 'pyo', m: '마감 금요일', acts: btn('시작', 'secondary', { icon: 'play' }) },
            { st: 0, t: '결제 버튼 문구 고치기', f: 'baek', m: '하위 업무', tag: '<button class="board-parent">↳ 상위 업무: 결제 화면 개편</button>', acts: btn('시작', 'secondary', { icon: 'play' }) },
            TODO[1]
          ] },
          done: DONE12
        })}`
      });
    },

    // B5-②: 매뉴얼로 진행 중인 일 — 묶음 위 구역. 폰은 접힌 한 줄(48px)
    'manual-run': () => {
      const MAN = [
        ['신규 기능 출시', '2단계 ‘디자인’ 끝 · 채컬러 → 다음은 백서버', 2, 4, badge('wait', '● 대표 답 기다림'), btn('확인하기', 'secondary')],
        ['고객 문의 답변', '1단계 ‘나누기’ · 류데이터', 1, 3, badge('info', '진행 중'), ''],
        ['배너 시안 만들기', '1단계 ‘시안’ · 채컬러 · 그림 파일을 저장하지 못함', 1, 2, badge('err', '! 실패 · 대기'), btn('다시 시도', 'secondary', { icon: 'retry' })]
      ];
      const mrow = ([n, s, d, t, b, a]) => `<div class="board-mrow"><div class="mn"><b>${n}</b><span>${s}</span></div>
          <span class="board-dots" role="img" aria-label="${t}단계 중 ${d}단계">${'●'.repeat(d)}${'○'.repeat(t - d)}<em>${d}/${t}</em></span>${b}${a}</div>`;
      return page({
        counts: { board: 2 },
        body: `<section class="pane board-man pc-only"><div class="sh"><h2>📘 매뉴얼로 진행 중 <span class="n">3</span>건</h2><span class="note">확인 필요 1 · 실패 1</span></div><div style="margin-top:8px">${MAN.map(mrow).join('')}</div></section>
          <details class="board-manph board-man ph-only"><summary>📘 매뉴얼로 진행 중 3건 · 확인 필요 1</summary><div class="board-manb">${MAN.map(mrow).join('')}</div></details>
          ${filters({ mineN: 2 })}${board({
          mine: { cards: [
            { st: 2, t: '신규 기능 출시', f: 'chae', cls: 'sel', m: '6분째 기다림', desc: '📘 ‘신규 기능 출시’ 매뉴얼대로 진행 중 · 2/4단계', acts: btn('확인하기', 'secondary') },
            ...REVIEW
          ] },
          work: { hint: workHint(2, 1), cards: [
            { st: 1, t: '고객 문의 정리', f: 'ryu', m: '20분째 작업', desc: '📘 ‘고객 문의 답변’ 매뉴얼대로 진행 중 · 1/3단계' },
            DOING[1], TODO[0]
          ] },
          done: DONE12
        })}`
      });
    }
  });
})();
