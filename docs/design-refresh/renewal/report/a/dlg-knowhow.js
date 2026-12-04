// A · 창: 매뉴얼·지식·연결 도구. 매뉴얼·지식 화면과 직원 도구 탭에서 여는 창.
// 기본 창 560 / 긴 편집(새 매뉴얼·편집기) 800 / 폰은 아래 시트. 안 저장 닫기는 OS 확인창 대신 앱 안 작은 창.
(() => {
  const { ic, face, badge, btn, NAME } = R;
  // 창이 열리면 뒤 화면은 누를 수 없음(inert) — 폰 검사에서 뒤 화면 줄과 창 버튼을 같은 흐름으로 세지 않게
  const modal = (h) => h.replace('<div class="app', '<div inert aria-hidden="true" class="app');

  // 창: R.win + 페이지 표시. 아래 행동 줄은 본문 스크롤과 따로 고정된 층(폰 검사에서 .actbar 층으로 셈, display:contents라 모양은 그대로)
  const win = (o) => R.win(o).replace('class="dlg', 'class="dlg dlg-knowhow-win')
    .replace(/<div class="da">([\s\S]*)<\/div><\/div><\/div>$/, '<div class="da"><div class="actbar">$1</div></div></div></div>');
  const wb = (...a) => R.banner(...a).replace('class="banner ', 'class="banner dlg-knowhow-wrap ');
  const CSS = `<style>
  .dlg-knowhow-win .da>.actbar{display:contents}
  .dlg-knowhow-win details:not([open])>.adv-b{display:none}
  .dlg-knowhow-ck{display:flex;gap:10px;align-items:flex-start;min-height:40px;padding:8px 0;font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px);min-width:0}
  .dlg-knowhow-ck .box{width:20px;height:20px;border:1.5px solid var(--input);border-radius:4px;flex:none;display:flex;align-items:center;justify-content:center;font-size:max(var(--fs-min),13px);font-weight:800;color:#fff;background:var(--surface)}
  .dlg-knowhow-ck.on .box{background:var(--primary);border-color:var(--primary)}
  .dlg-knowhow-ck .ckm{flex:1;min-width:0}
  .dlg-knowhow-ck small{display:block;color:var(--muted);font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px)}
  .dlg-knowhow-opts{display:grid;grid-template-columns:minmax(0,1fr);gap:8px}
  @media (min-width:768px){.dlg-knowhow-opts{grid-template-columns:repeat(3,minmax(0,1fr))}}
  .dlg-knowhow-opt{border:0;border-radius:var(--r-in);padding:12px;display:flex;gap:10px;align-items:flex-start;min-width:0;background:var(--surface2)}
  .dlg-knowhow-opt.sel{box-shadow:inset 0 0 0 2px var(--primary);background:var(--sel)}
  .dlg-knowhow-opt .om{flex:1;min-width:0}
  .dlg-knowhow-opt b{display:block;font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px)}
  .dlg-knowhow-opt span{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
  .dlg-knowhow-dot{width:20px;height:20px;border-radius:50%;border:1.5px solid var(--input);flex:none;margin-top:1px;background:var(--surface)}
  .dlg-knowhow-opt.sel .dlg-knowhow-dot,.dlg-knowhow-dot.on{border:6px solid var(--primary)}
  .dlg-knowhow-step{border:0;border-radius:var(--r-in);padding:12px;display:flex;flex-direction:column;gap:12px;min-width:0;background:var(--surface2)}
  .dlg-knowhow-step.is-err{box-shadow:inset 0 0 0 2px var(--err)}
  .dlg-knowhow-num{display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:12px;background:var(--surface2);font-size:max(var(--fs-min),12px);font-weight:700;flex:none}
  .dlg-knowhow-ib{width:40px;height:40px;display:inline-flex;align-items:center;justify-content:center;border:0;border-radius:999px;background:var(--fill);color:var(--text);flex:none}
  .dlg-knowhow-ib.is-disabled{color:var(--input);background:var(--surface2)}
  .dlg-knowhow-who{display:flex;flex-direction:column;min-width:0}
  .dlg-knowhow-who .mrow{padding:8px 0}
  .dlg-knowhow-draft{display:flex;flex-direction:column;gap:8px;background:var(--surface2);border-radius:var(--r-in);padding:12px}
  .dlg-knowhow-draft ol{margin:0;padding-left:20px;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px)}
  .dlg-knowhow-tabs{display:flex;gap:8px;flex-wrap:wrap}
  .dlg-knowhow-wrap.banner{flex-wrap:wrap}
  .dlg-knowhow-wrap.banner .bm{flex:1 1 240px}
  .dlg-knowhow-svc{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
  @media (min-width:768px){.dlg-knowhow-svc{grid-template-columns:repeat(3,minmax(0,1fr))}}
  .dlg-knowhow-svc .dlg-knowhow-opt{align-items:center;min-height:56px}
  .dlg-knowhow-linked{display:flex;flex-direction:column}
  .dlg-knowhow-linked .mrow{padding:8px 0}
  .dlg-knowhow-th{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:0 0 4px}
  .dlg-knowhow-th h2{flex:1 1 auto;margin:0!important;min-width:0}
  .dlg-knowhow-cnt{font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);font-weight:700;color:var(--muted)}
  .dlg-knowhow-at{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
  /* 되돌릴 단계 줄 (B5-③) */
  .dlg-knowhow-back{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);background:var(--surface2);border-radius:var(--r-in);padding:8px 10px}
  .dlg-knowhow-back .inp{width:auto;flex:0 1 220px;height:40px}
  @media (max-width:767px){.dlg-knowhow-back .inp{height:48px;flex:1 1 100%}}
  /* 한 명 업무 절차 (B5-④) */
  .dlg-knowhow-proc{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}
  .dlg-knowhow-proc li{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}
  .dlg-knowhow-proc li .inp{flex:1 1 220px}
  .dlg-knowhow-proc li .ops{display:flex;gap:4px;flex:none}
  /* 먼저 읽을 문서 (B5-⑤) */
  .dlg-knowhow-doc{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 0;border-top:1px solid var(--line);min-width:0}
  .dlg-knowhow-doc:first-child{border-top:0}
  .dlg-knowhow-doc .dm{flex:1 1 200px;min-width:0}
  .dlg-knowhow-doc .dm b{display:block;font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px);overflow-wrap:anywhere}
  .dlg-knowhow-doc .dm span{display:block;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted);overflow-wrap:anywhere}
  .dlg-knowhow-doc.miss .dm span.err{color:var(--err);font-weight:600}
  /* 확인 창 점 목록 */
  .dlg-knowhow-pts{margin:0;padding-left:20px;display:flex;flex-direction:column;gap:6px}
  .dlg-knowhow-pts li{font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),22px)}
  /* 연결한 서비스 (B6-⑤) */
  .dlg-knowhow-tl{border:0;border-radius:var(--r-in);min-width:0;background:var(--surface2)}
  .dlg-knowhow-tl .tr{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 12px;border-top:1px solid var(--line);min-width:0}
  .dlg-knowhow-tl .tr:first-child{border-top:0}
  .dlg-knowhow-tl .tr.open{background:var(--fill);border-radius:0}
  .dlg-knowhow-tl .tr.open:first-child{border-top-left-radius:var(--r-in);border-top-right-radius:var(--r-in)}
  .dlg-knowhow-tl .tr.open:last-child{border-bottom-left-radius:var(--r-in);border-bottom-right-radius:var(--r-in)}
  .dlg-knowhow-tl .tm{flex:1 1 180px;min-width:0}
  .dlg-knowhow-tl .tm b{display:block;font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px)}
  .dlg-knowhow-tl .tm span{display:block;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
  .dlg-knowhow-tl .tx{flex:1 1 100%;display:flex;flex-direction:column;gap:8px;padding:4px 0 2px;min-width:0}
  .dlg-knowhow-tl .why2{font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px)}
  /* 스위치: 누르는 곳은 48px 단추, 모양(44×24 막대)은 그 안에 그림 */
  .dlg-knowhow-sw{flex:none;width:48px;height:40px;border:0;padding:0;background:none;position:relative}
  .dlg-knowhow-sw::before{content:'';position:absolute;left:2px;top:50%;margin-top:-12px;width:44px;height:24px;border-radius:12px;background:var(--input)}
  .dlg-knowhow-sw.on::before{background:var(--primary)}
  .dlg-knowhow-sw::after{content:'';position:absolute;top:50%;margin-top:-9px;left:5px;width:18px;height:18px;border-radius:50%;background:#fff}
  .dlg-knowhow-sw.on::after{left:25px}
  .dlg-knowhow-sw:disabled{opacity:.45}
  .dlg-knowhow-swhit{flex:none;width:48px;height:40px;display:inline-flex;align-items:center;justify-content:center}
  @media (max-width:767px){.dlg-knowhow-swhit,.dlg-knowhow-sw{height:48px}}
  .dlg-knowhow-red{color:var(--err)!important}
  .dlg-knowhow-mono{font-family:ui-monospace,Menlo,monospace;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);overflow-wrap:anywhere}
  /* 폰: 위로·아래로·빼기 48px, 설명 글 16px */
  @media (max-width:767px){
    .dlg-knowhow-ib{width:48px;height:48px}
    .dlg-knowhow-proc li .ops{gap:8px}
    /* 긴 기록 창 스크롤 단서: 본문 아래 흐림 + 글. 끝까지 내리면 사라짐(지원 브라우저) */
    .dlg-knowhow-cue{position:sticky;bottom:-16px;margin:-16px -16px -16px;padding:28px 16px 8px;background:linear-gradient(to bottom,rgba(255,255,255,0),var(--surface) 45%);text-align:center;font-size:16px;line-height:24px;color:var(--muted);font-weight:600;pointer-events:none;animation:dlg-knowhow-cue linear both;animation-timeline:scroll(nearest block)}
    .dlg-knowhow-ex li,.dlg-knowhow-fx li{font-size:16px;line-height:24px}
    .dlg-knowhow-ck{min-height:48px;font-size:16px;line-height:24px}
    .dlg-knowhow-ck small,.dlg-knowhow-opt span,.dlg-knowhow-proc .help,.dlg-knowhow-doc .dm span,.dlg-knowhow-tl .tm span,.dlg-knowhow-tl .why2,.dlg-knowhow-pts li,.dlg-knowhow-back,.dlg-knowhow-cnt,.dlg-knowhow-at{font-size:16px;line-height:24px}
    .dlg-knowhow-tl .tm{flex:1 1 calc(100% - 100px)}
    .dlg-knowhow-tl .tr>.badge{order:5;margin-left:30px}
    .dlg-knowhow-tl .tx{order:6}
    .dlg-knowhow-opt b,.dlg-knowhow-doc .dm b,.dlg-knowhow-tl .tm b{font-size:16px;line-height:24px}
  }
  @keyframes dlg-knowhow-cue{0%,92%{opacity:1}100%{opacity:0}}
  /* 연결 없음(tool-empty)·연결 지우기(tool-delete) */
  .dlg-knowhow-none{display:flex;flex-direction:column;align-items:center;text-align:center;gap:8px;padding:12px 8px 4px}
  .dlg-knowhow-none .ico{width:56px;height:56px;border-radius:28px;background:var(--surface2);color:var(--primary);display:flex;align-items:center;justify-content:center}
  .dlg-knowhow-none h3{margin:0;font-size:18px;line-height:26px}
  .dlg-knowhow-none p{margin:0;color:var(--muted);font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),22px);max-width:420px}
  .dlg-knowhow-ex{list-style:none;margin:0;padding:0;border:0;border-radius:var(--r-in);background:var(--surface2)}
  .dlg-knowhow-ex li{display:flex;gap:10px;align-items:flex-start;padding:10px 12px;border-top:1px solid var(--line);font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),22px);min-width:0}
  .dlg-knowhow-ex li:first-child{border-top:0}
  .dlg-knowhow-ex li b{flex:none;min-width:88px}
  .dlg-knowhow-ex li span{flex:1;min-width:0;color:var(--muted)}
  .dlg-knowhow-fx{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:10px}
  .dlg-knowhow-fx li{display:flex;gap:10px;align-items:flex-start;font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),22px);min-width:0}
  .dlg-knowhow-fx li>span:last-child{flex:1;min-width:0}
  .dlg-knowhow-fx .lb{flex:none;min-width:64px;text-align:center;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);font-weight:700;border-radius:999px;padding:2px 10px;margin-top:2px}
  .dlg-knowhow-fx .lb.gone{background:var(--errbg);color:var(--err)}
  .dlg-knowhow-fx .lb.stay{background:var(--okbg);color:var(--ok)}
  .dlg-knowhow-fx .lb.who{background:var(--waitbg);color:var(--wait)}
  @media (max-width:767px){
    .dlg-knowhow-none p,.dlg-knowhow-fx .lb{font-size:16px;line-height:24px}
    .dlg-knowhow-ex li{flex-direction:column;gap:0}
  }
  </style>`;

  const ck = (on, label, sub = '') => `<div class="dlg-knowhow-ck${on ? ' on' : ''}" role="checkbox" aria-checked="${on}"><span class="box">${on ? '✓' : ''}</span><div class="ckm">${label}${sub ? `<small>${sub}</small>` : ''}</div></div>`;
  const opt = (sel, title, sub) => `<div class="dlg-knowhow-opt${sel ? ' sel' : ''}" role="radio" aria-checked="${sel}"><span class="dlg-knowhow-dot"></span><div class="om"><b>${title}</b><span>${sub}</span></div></div>`;
  const ib = (name, label, dis) => `<button class="dlg-knowhow-ib${dis ? ' is-disabled' : ''}" aria-label="${label}"${dis ? ' disabled' : ''}>${name === 'up' ? `<span style="display:inline-flex;transform:rotate(180deg)">${ic('down', 18)}</span>` : ic(name, 18)}</button>`;
  const pick = (k) => `${face(k, 24)}<span>${NAME[k]}</span><span class="grow"></span>${ic('down', 16)}`;

  /* ---------- 뒤 화면 ---------- */
  const MANUALS = [
    ['고객 문의 답변', '류데이터 → 표테스트 · 3단계', ['ok', '✓ 쓰는 곳 2']],
    ['주간 매출 보고', '류데이터 혼자 · 절차 5줄', ['ok', '✓ 쓰는 곳 1']],
    ['배너 시안 만들기', '채컬러 → 백서버 · 2단계', ['wait', '⏳ 쓰는 사람 없음']]
  ];
  const KNOW = [
    ['결정', '환불 문구는 법무 확인 뒤 보내기', '대표 · 12월 1일'],
    ['배운 점', '배너 글자는 18px 아래로 줄이지 않기', '채컬러 · 11월 28일'],
    ['피드백', '보고는 결론을 첫 줄에', '대표 · 11월 25일']
  ];
  const libBg = (tab, overlay) => modal(R.shell({
    active: tab === 'know' ? 'knowledge' : 'manuals', title: '매뉴얼·지식', sub: '반복 업무 순서와 회사 지식 · 예시 자료',
    actions: tab === 'know' ? btn('새 지식', 'primary', { icon: 'plus' }) : btn('새 매뉴얼', 'primary', { icon: 'plus' }),
    body: `<section class="pane">${R.tabs([['매뉴얼', 6, tab !== 'know'], ['지식', 14, tab === 'know']])}
      <div class="pane-pad"><div class="cards">${tab === 'know'
        ? KNOW.map(([k, t, m]) => `<div class="card"><div class="lbl-s">${k}</div><h4>${t}</h4><div class="small muted">${m}</div></div>`).join('')
        : MANUALS.map(([t, m, b]) => `<div class="card"><h4>${t}</h4><div class="small muted">${m}</div><div style="margin-top:8px">${badge(b[0], b[1])}</div></div>`).join('')}</div></div></section>`,
    overlay
  }));
  const toolBg = (overlay) => modal(R.shell({
    active: 'staff-tools', title: '백서버 · 도구', sub: '직원·조직 › 백서버 · 예시 자료', back: '직원', phoneTitle: '백서버 · 도구',
    actions: btn('서비스 연결하기', 'primary', { icon: 'plus' }),
    body: `<section class="pane"><div class="pane-pad hstack">${face('baek', 40)}<div class="grow"><b>백서버</b><div class="small muted">${R.ROLE.baek} · 사무실 맥북</div></div></div>
      ${R.tabs([['대화'], ['결재'], ['소개'], ['고급 · 도구', 3, true]])}
      ${R.rows([
        { t: '깃허브', k: '코드 보관함 읽기·쓰기', b: ['ok', '✓ 사용 가능'], m: '오늘 09:12 확인', right: '<span class="small muted">켜짐</span>' },
        { t: '사내 위키', k: '문서 읽기', b: ['err', '! 로그인 필요'], m: '어제 18:40', right: '<span class="small muted">켜짐</span>' },
        { t: '데이터베이스 보기', k: '조회만', b: ['neutral', '꺼 둠'], m: '직접 연결', right: '<span class="small muted">꺼짐</span>' }
      ])}</section>`,
    overlay
  }));

  // 폰에서 긴 창 본문 아래 '더 있어요' 단서(PC는 숨김)
  const CUE = '<div class="dlg-knowhow-cue ph-only" aria-hidden="true">↓ 아래로 더 있어요</div>';

  /* ---------- 매뉴얼 편집기 ---------- */
  const step = (n, who, text, o = {}) => `<div class="dlg-knowhow-step${o.err ? ' is-err' : ''}">
      <div class="between"><span class="hstack"><span class="dlg-knowhow-num">${n}</span><b>${n}단계</b>${o.err ? badge('err', '! 빈칸') : ''}</span>
        <span class="hstack">${ib('up', `${n}단계 위로`, o.first)}${ib('down', `${n}단계 아래로`, o.last)}${ib('trash', `${n}단계 빼기`)}</span></div>
      <div class="cols2"><div class="field"><label>맡을 사람</label><div class="inp">${pick(who)}</div></div>
        ${R.field('할 일', text, { ph: '예: 상담 기록을 종류별로 나누기', error: o.err ? '이 단계에서 할 일을 적어 주세요' : '' })}</div>
      ${ck(!!o.check, '끝나면 내 확인 받기', o.check ? '확인 전에는 다음 단계로 넘어가지 않아요' : '')}
      ${o.back ? `<div class="dlg-knowhow-back">검토에서 고쳐야 하면 → <div class="inp" role="button" aria-haspopup="listbox" aria-label="되돌릴 단계">${o.back}<span class="grow"></span>${ic('down', 16)}</div> 단계로 되돌리기</div>` : ''}
    </div>`;

  const editor = (o = {}) => win({
    wide: true,
    title: '매뉴얼 고치기 · 고객 문의 답변',
    desc: '위 단계부터 차례로 진행해요. 고친 내용은 잠깐씩 임시 저장돼요.',
    body: `${o.err ? wb('err', '! 아직 채우지 않은 곳이 2곳 있어요', '언제 쓰나요? · 2단계 할 일 — 채워야 저장할 수 있어요.', btn('첫 빈칸으로 가기', 'secondary')) : ''}
      <div class="cols2">${R.field('매뉴얼 이름', '고객 문의 답변', { req: true })}
        ${R.field('언제 쓰나요?', o.err ? '' : '고객 문의가 10건 넘게 쌓였을 때', { req: true, ph: '예: 고객 문의가 쌓였을 때', error: o.err ? '이 매뉴얼을 언제 쓰는지 적어 주세요' : '' })}</div>
      <div class="dsec"><h3>단계 3 <span class="small">위에서부터 차례로 해요</span></h3>
        <div class="stack" style="gap:12px">
          ${step(1, 'ryu', '상담 기록을 문의 종류별로 나누기', { first: true })}
          ${step(2, 'ryu', o.err ? '' : '자주 묻는 질문 답변 초안 쓰기', { err: o.err, check: true })}
          ${step(3, 'pyo', '답변 문구 검토하고 틀린 곳 고치기', { last: true, back: '② 답변 초안 쓰기' })}
          <div>${btn('단계 추가', 'secondary', { icon: 'plus' })}</div>
        </div></div>
      <div class="collapse"><div class="cm"><b>더 보기 · 어디서 쓰나요 · 파일 이름 · 공통 안내</b><span>내 계정 전체 · customer-reply.md</span></div>${ic('down')}</div>${CUE}`,
    left: o.err ? R.saved('fail') : R.saved('ok', '14:20'),
    actions: `${btn('닫기')}${btn('저장', 'primary')}`
  });

  /* ---------- 연결 도구: 연결된 서비스 목록 + 연결하기가 먼저, 연결 방법(주소·프로그램 실행·설정 글)과 앞으로의 규칙은 고급 ---------- */
  const linked = (wikiErr) => `<div class="dlg-knowhow-linked" aria-label="연결된 서비스"><div class="lbl-s" style="margin:0">연결된 서비스 2</div>
      <div class="mrow">${ic('link', 20)}<div class="mm"><b>깃허브</b><span>코드 보관함 읽기·쓰기 · 오늘 09:12 확인</span></div>${badge('ok', '✓ 연결됨')}</div>
      <div class="mrow">${ic('link', 20)}<div class="mm"><b>사내 위키</b><span>문서 읽기 · ${wikiErr ? '방금 연결 실패' : '어제 18:40'}</span></div>${badge('err', wikiErr ? '! 연결 안 됨' : '! 로그인 필요')}</div></div>`;
  const svc = (on) => `<div><div class="lbl-s">새로 연결할 서비스</div><div class="dlg-knowhow-svc" role="radiogroup" aria-label="연결할 서비스">
      ${[['노션', '문서 읽기'], ['구글 드라이브', '파일 읽기'], ['슬랙', '메시지 읽기'], ['사내 위키', '다시 연결'], ['지라', '할 일 읽기'], ['목록에 없음', '고급에서 직접']].map(([t, d]) => opt(t === on, t, d)).join('')}</div></div>`;
  const howAdv = (o = {}) => {
    const h = R.adv(`<div class="small muted">목록에 없는 서비스는 연결 방법을 직접 골라요. 서비스가 알려 준 설정이 필요해요.</div>
        <div class="dlg-knowhow-tabs" role="tablist" aria-label="연결 방법">${R.chip('✓ 연결 주소', true)}${R.chip('프로그램 실행')}${R.chip('설정 글 붙여넣기')}</div>
        ${R.field('이름', '사내 위키', { req: true })}
        ${R.field('주소', o.url || 'https://wiki.example.co.kr/mcp', { req: true, error: o.err, help: o.err ? '' : '서비스 설정 화면의 “연결 주소”를 붙여 넣어 주세요.' })}
        <div class="field"><label>앞으로의 규칙</label>${ck(true, '읽기만 하는 일은 승인 없이 쓰기', '백서버가 이 서비스를 읽을 때만 해당돼요. 쓰기·지우기는 늘 승인을 받아요.')}</div>`, o.note || '목록에 없는 서비스 직접 연결 · 앞으로의 규칙');
    return o.open ? h.replace('<details class="adv">', '<details class="adv" open>') : h;
  };

  /* ---------- 새 칸 도우미 ---------- */
  // 창 제목 오른쪽에 작은 글·버튼 (R.win 제목은 글자만 받으므로 그린 뒤 바꿔 끼운다)
  const titled = (h, right) => h.replace(/<h2>([\s\S]*?)<\/h2>/, `<div class="dlg-knowhow-th"><h2>$1</h2>${right}</div>`);
  const sw = (on, label, dis) => `<span class="dlg-knowhow-swhit"><button class="dlg-knowhow-sw${on ? ' on' : ''}" role="switch" aria-checked="${on}" aria-label="${label}"${dis ? ' disabled' : ''}></button></span>`;
  const orgBg = (overlay) => modal(R.shell({
    active: 'org', title: '직원·조직', sub: '팀과 직원 · 예시 자료',
    body: `<section class="pane pane-pad"><div class="between"><b style="font-size:16px">개발팀</b>${badge('ok', '✓ 일하는 중 2')}</div>
      <div class="mrow" style="margin-top:8px">${R.faces(['baek', 'pyo'], 28)}<div class="mm"><b>리더 백서버 · 구성원 표테스트</b><span>서버·기능 개발과 검수</span></div></div>
      <div class="mrow">${ic('book', 20)}<div class="mm"><b>먼저 읽을 문서 3</b><span>일을 시작하기 전에 먼저 읽어요</span></div>${btn('고치기', 'secondary', { icon: 'edit' })}</div></section>`,
    overlay
  }));
  const setBg = (overlay, none) => modal(R.shell({
    active: 'settings', title: '설정', sub: 'AI·업무 · 예시 자료',
    body: `<section class="pane pane-pad"><b style="font-size:16px">연결한 서비스</b>
      <div class="mrow" style="margin-top:8px">${ic('link', 20)}<div class="mm"><b>${none ? '아직 연결된 서비스가 없어요' : '노션·슬랙 2개 연결됨'}</b><span>직원이 일할 때 쓰는 바깥 서비스</span></div>${btn('관리')}</div></section>`,
    overlay
  }));

  // 연결한 서비스 줄: [이름, 하는 일, 상태 배지, 켜짐, 펼침 내용]
  const TOOLS = [
    ['노션', '문서 읽기·쓰기 · 직원 3명이 씀', badge('ok', '✓ 쓸 수 있어요'), true, 'open'],
    ['슬랙', '메시지 읽기 · 직원 2명이 씀', badge('err', '! 로그인이 필요해요'), true],
    ['사내 위키', '문서 읽기', badge('neutral', '꺼 둠'), false],
    ['구글 캘린더', 'claude.ai 웹에서 연결함', badge('neutral', '여기서는 못 써요'), false, 'web']
  ];
  const toolRow = ([n, d, b, on, x]) => `<div class="tr${x === 'open' ? ' open' : ''}">${ic('link', 20)}<div class="tm"><b>${n}</b><span>${d}</span></div>${b}${sw(on, `${n} 쓰기`, x === 'web')}
      ${x === 'open' ? `<div class="tx"><div class="why2">어디서 왔나요: 직접 연결 · 연결 이유: 회의록 저장</div>
        ${R.more('<div class="small muted">이 서비스를 열 때 실행하는 명령이에요.</div><div class="dlg-knowhow-mono hint">npx -y @notionhq/notion-mcp-server</div>', '자세히')}
        <div class="hstack">${btn('고치기', 'secondary', { icon: 'edit' })}${btn('지우기', 'ghost', { icon: 'trash' }).replace('class="btn ghost', 'class="btn ghost dlg-knowhow-red')}</div></div>` : ''}
      ${x === 'web' ? '<div class="tx"><div class="why2 muted">claude.ai 웹에서 연결한 서비스라 이 앱에서는 쓸 수 없어요</div></div>' : ''}
    </div>`;

  R.page('dlg-knowhow', {
    'manual-new': () => CSS + libBg('manual', win({
      wide: true, steps: [1, 2, '시작 방법'],
      title: '새 매뉴얼', desc: '어떻게 시작할까요? 말로 설명하면 직원이 초안을 써 드려요.',
      body: `<div class="dlg-knowhow-opts" role="radiogroup" aria-label="시작 방법">
          ${opt(true, '말로 설명해서 만들기 · 추천', '하고 싶은 일을 적으면 초안을 써요')}
          ${opt(false, '예시에서 고르기', '자주 쓰는 매뉴얼 12개')}
          ${opt(false, '직접 쓰기', '빈 편집기로 시작')}</div>
        <div class="field"><label>어떤 일을 정리할까요? (필수)</label><div class="inp" style="height:auto;min-height:96px;align-items:flex-start;padding-top:10px;padding-bottom:10px">고객 문의가 쌓이면 류데이터가 종류별로 나누고 답변 초안을 쓰고, 표테스트가 문구를 검토하게 해 주세요.</div></div>
        <div class="field"><label>업무 종류</label><div class="chips">${R.chip('여러 명이 이어서 하는 일', true)}${R.chip('한 명이 하는 일')}</div></div>
        <div class="dlg-knowhow-draft" role="status">${R.loading('류데이터가 초안을 쓰는 중… 약 20초')}
          <div class="progress"><i style="width:55%"></i></div>
          <ol><li>✓ 할 일 나누기</li><li>▶ 단계별 담당 정하기</li><li class="muted">확인할 곳 표시하기</li></ol></div>${CUE}`,
      left: btn('닫기', 'ghost'),
      actions: btn('초안을 쓰는 중…', 'primary', { busy: true, disabled: true })
    })),

    'manual-edit': () => CSS + libBg('manual', editor()),

    'manual-warn': () => CSS + libBg('manual', editor({ err: true }).replace('<div class="overlay"', '<div class="overlay" inert aria-hidden="true"') + win({
      title: '저장하지 않고 닫을까요?',
      desc: '빈칸 2곳 때문에 아직 저장하지 못했어요.',
      body: `<div class="hint">닫으면 14:20 이후 고친 내용(2단계 담당·확인 받기)이 사라져요. 마지막 임시 저장본은 남아 있어요.</div>`,
      actions: `${btn('저장하지 않고 닫기', 'danger')}${btn('계속 고치기', 'primary')}`
    })),

    'manual-who': () => CSS + libBg('manual', win({
      title: '누가 쓰나요? · 고객 문의 답변',
      desc: '고른 직원과 팀만 이 매뉴얼을 쓸 수 있어요.',
      body: `${wb('ok', '✓ 저장했어요', '이제 쓸 사람을 골라 주세요. 지금은 아무도 쓰지 않아요.')}
        <div class="between"><span class="lbl-s" style="margin:0">직원 4명 중 2명 고름</span>${btn('모두 선택', 'ghost')}</div>
        <div class="dlg-knowhow-who" role="group" aria-label="쓸 직원">
          ${[['ryu', true, '1·2단계 담당'], ['pyo', true, '3단계 담당'], ['baek', false, ''], ['chae', false, '']].map(([k, on, why]) => `<div class="mrow" role="checkbox" aria-checked="${on}"><span class="dlg-knowhow-ck${on ? ' on' : ''}" style="padding:0;min-height:0;flex:none"><span class="box">${on ? '✓' : ''}</span></span>${face(k, 32)}<div class="mm"><b>${NAME[k]}</b><span>${R.ROLE[k]}${why ? ` · ${why}` : ''}</span></div>${on ? badge('ok', '✓ 쓸 수 있음') : badge('neutral', '안 씀')}</div>`).join('')}
        </div>
        <div class="field"><label>팀·프로젝트</label><div class="chips">${R.chip('고객지원팀 ✓', true)}${R.chip('홈페이지 개편')}${R.chip('출시 준비')}</div></div>`,
      actions: `${btn('닫기')}${btn('저장 · 2명과 1팀', 'primary')}`
    })),

    'knowledge-edit': () => CSS + libBg('know', win({
      title: '새 지식 남기기',
      desc: '직원이 일할 때 참고해요. 배운 점·피드백·결정을 짧게 적어 주세요.',
      body: `<div class="field"><label>종류</label><div class="chips">${R.chip('배운 점')}${R.chip('피드백')}${R.chip('✓ 결정', true)}</div></div>
        ${R.field('제목', '환불 문구는 법무 확인 뒤 보내기', { req: true })}
        ${R.field('내용', '환불·보상 금액이 들어간 안내 문구는 법무 담당 확인을 받은 뒤 고객에게 보내요. 확인 전에는 “확인 후 다시 안내드릴게요”로 답해요.', { area: true, req: true })}
        <div class="field"><label>태그</label><div class="chips">${R.chip('#환불', true)}${R.chip('#고객문의', true)}${R.chip('＋ 태그')}</div></div>
        <div class="field"><label>연결할 참고 문서 (선택)</label><div class="fileline">${ic('file')}<div class="fm"><b>환불 정책 2026.pdf</b><span>사무실 맥북 · 문서</span></div>${btn('빼기', 'ghost')}</div></div>${CUE}`,
      left: R.saved('ok', '14:22'),
      actions: `${btn('닫기')}${btn('저장', 'primary')}`
    })),

    'knowledge-fail': () => CSS + libBg('know', win({
      title: '새 지식 남기기',
      desc: '직원이 일할 때 참고해요. 배운 점·피드백·결정을 짧게 적어 주세요.',
      body: `<div class="failbox" role="alert"><b>! 지식을 저장하지 못했어요</b><div class="small">사무실 맥북과 연결이 끊겨 지식 파일을 쓰지 못했어요(14:23). 적은 내용은 이 창에 그대로 남아 있어요. 맥북이 켜져 있는지 확인한 뒤 다시 시도해 주세요.</div>
          <div class="dact">${btn('다시 시도', 'secondary', { icon: 'retry' })}${btn('연결 상태 보기', 'ghost')}</div></div>
        <div class="field"><label>종류</label><div class="chips">${R.chip('배운 점')}${R.chip('피드백')}${R.chip('✓ 결정', true)}</div></div>
        ${R.field('제목', '환불 문구는 법무 확인 뒤 보내기', { req: true })}
        ${R.field('내용', '환불·보상 금액이 들어간 안내 문구는 법무 담당 확인을 받은 뒤 고객에게 보내요.', { area: true, req: true })}${CUE}`,
      left: R.saved('fail'),
      actions: `${btn('닫기')}${btn('다시 시도', 'primary', { icon: 'retry' })}`
    })),

    'tool-add': () => CSS + toolBg(win({
      title: '서비스 연결하기 · 백서버',
      desc: '백서버가 일할 때 쓸 바깥 서비스를 골라요. 연결하기를 누르면 그 서비스 로그인 창이 열려요.',
      body: `${linked()}${svc('노션')}
        ${R.impact(['백서버가 노션 문서를 읽어요', '쓰기·지우기는 늘 승인 받음', '추가 요금 없음(노션 요금제 따름)'])}
        ${howAdv()}${CUE}`,
      actions: `${btn('닫기')}${btn('노션 연결하기', 'primary', { icon: 'link' })}`
    })),

    'tool-error': () => CSS + toolBg(win({
      title: '서비스 연결하기 · 백서버',
      desc: '백서버가 일할 때 쓸 바깥 서비스를 골라요.',
      body: `<div class="failbox" role="alert"><b>! 사내 위키에 연결하지 못했어요</b><div class="small">30초 동안 사내 위키가 답하지 않았어요(14:31, 사무실 맥북에서 시도). 사내 위키에 먼저 로그인했는지 확인한 뒤 다시 시도해 주세요. 지금은 저장하지 않았어요.</div></div>
        ${linked(true)}${svc('사내 위키')}
        ${howAdv({ open: true, url: 'https://wiki.example.co.kr/mpc', err: '이 주소에서 답이 없어요. 주소 끝이 /mcp 인지 확인해 주세요', note: '직접 연결 설정 · 주소를 확인해 주세요' })}${CUE}`,
      left: btn('저장만 하고 나중에 확인', 'ghost'),
      actions: `${btn('닫기')}${btn('다시 시도', 'primary', { icon: 'retry' })}`
    })),

    // B5-④: 한 명이 하는 업무(절차) 편집. 위로/아래로/빼기는 끌기와 따로 둔다
    'manual-solo': () => {
      const PROC = ['매출 파일 3개(매장·온라인·환불) 열기', '주 단위로 나눠 합계 내기', '지난주와 비교해 10% 넘게 바뀐 곳 표시', '세 줄 요약 쓰기', '표와 요약을 보고로 올리기'];
      return CSS + libBg('manual', win({
        wide: true,
        title: '업무 절차 고치기 · 주간 매출 보고',
        desc: '류데이터 혼자 하는 일이에요. 적은 절차대로 위에서부터 해요. 고친 내용은 잠깐씩 임시 저장돼요.',
        body: `<div class="cols2">${R.field('이름', '주간 매출 보고', { req: true })}${R.field('언제 쓰나요?', '매주 월요일 아침, 지난주 매출을 정리할 때', { req: true })}</div>
          <div class="dsec"><h3>절차 ${PROC.length} <span class="small">위에서부터 차례로 해요</span></h3>
            <ol class="dlg-knowhow-proc">${PROC.map((t, i) => `<li><span class="dlg-knowhow-num">${i + 1}</span><div class="inp">${t}</div><span class="ops">${ib('up', `${i + 1}번 위로`, i === 0)}${ib('down', `${i + 1}번 아래로`, i === PROC.length - 1)}${ib('trash', `${i + 1}번 빼기`)}</span></li>`).join('')}</ol>
            <div style="margin-top:12px">${btn('＋ 절차 추가', 'secondary')}</div></div>${CUE}`,
        left: R.saved('ok', '14:20'),
        actions: `${btn('닫기')}${btn('저장', 'primary')}`
      }));
    },

    // B5-⑥: 매뉴얼 지우기 확인(위험 확인 창)
    'manual-delete': () => CSS + libBg('manual', win({
      title: '‘신규 기능 출시’ 매뉴얼을 지울까요?',
      desc: '지우면 되돌릴 수 없어요.',
      body: `<ul class="dlg-knowhow-pts"><li>이 매뉴얼을 쓰던 직원 3명이 더는 쓸 수 없어요</li><li>매뉴얼 파일도 함께 지워져요</li></ul>
        ${R.more('<dl class="kv"><dt>파일 위치</dt><dd class="dlg-knowhow-mono">~/AI Office/manuals/new-feature-launch.md</dd><dt>기기</dt><dd>사무실 맥북</dd></dl>', '자세히')}`,
      actions: `${btn('취소')}${btn('지우기', 'danger', { icon: 'trash' })}`
    })),

    // B5-⑤: 먼저 읽을 문서 고치기. 문서 이름 먼저, 파일 위치는 고급 안에
    // 10개가 차면 [파일 고르기]·[추천 문서 넣기] 비활성 + "한 곳에 10개까지 넣을 수 있어요" // 확인 필요: 최대 개수
    refdocs: () => CSS + orgBg(titled(win({
      title: '먼저 읽을 문서',
      desc: '개발팀 직원이 일을 시작하기 전에 먼저 읽어요.',
      body: `<div>
          <div class="dlg-knowhow-doc">${ic('file', 20)}<div class="dm"><b>서버 운영 규칙</b><span>문서 폴더 › 개발팀</span></div>${btn('빼기', 'ghost')}</div>
          <div class="dlg-knowhow-doc">${ic('file', 20)}<div class="dm"><b>배포 전 확인 목록</b><span>문서 폴더 › 개발팀 › 출시</span></div>${btn('빼기', 'ghost')}</div>
          <div class="dlg-knowhow-doc miss">${ic('alert', 20)}<div class="dm"><b>결제 오류 대응 방법</b><span class="err">! 파일을 찾지 못했어요 · 옮겨졌거나 지워졌어요</span></div>${btn('다시 고르기', 'secondary')}${btn('빼기', 'ghost')}</div></div>
        <div class="hstack">${btn('파일 고르기', 'secondary', { icon: 'file' })}${btn('추천 문서 넣기', 'secondary', { icon: 'sparkle' })}</div>
        ${R.adv(`${R.field('파일 위치 직접 적기', '', { ph: '예: ~/문서/개발팀/서버 운영 규칙.md' })}<div>${btn('넣기')}</div>`, '파일 위치 직접 적기', '고급')}`,
      actions: `${btn('닫기')}${btn('저장', 'primary')}`
    }), '<span class="dlg-knowhow-cnt">3 / 10개</span>')),

    // B6-⑤: 연결한 서비스 관리. 지우기는 앱 안 확인 창 "노션 연결을 지울까요? 직원이 더는 노션을 쓸 수 없어요." [취소] [지우기]
    // 빈 상태 문구: "아직 연결한 서비스가 없어요" + [＋ 서비스 연결하기] 하나
    'tool-list': () => CSS + setBg(titled(win({
      wide: true,
      title: '연결한 서비스',
      desc: '직원이 일할 때 쓰는 바깥 서비스예요. 끄면 직원이 그 서비스를 쓰지 않아요.',
      body: `<div class="dlg-knowhow-tl" aria-label="연결한 서비스 4">${TOOLS.map(toolRow).join('')}</div>${CUE}`,
      actions: `${btn('닫기')}${btn('＋ 서비스 연결하기', 'primary')}`
    }), `<span class="hstack">${btn('목록 다시 확인', 'ghost', { icon: 'retry' })}<span class="dlg-knowhow-at">방금 확인함 · 14:20</span></span>`)),

    // 연결한 서비스가 하나도 없을 때(지금 앱 문구 "아직 연결된 서비스가 없어요"). tool-list와 같은 창, 목록 자리에 이유·쉬운 예·주 버튼
    'tool-empty': () => CSS + setBg(titled(win({
      wide: true,
      title: '연결한 서비스',
      desc: '직원이 일할 때 쓰는 바깥 서비스예요. 끄면 직원이 그 서비스를 쓰지 않아요.',
      body: `<div class="dlg-knowhow-none" role="status"><span class="ico">${ic('link', 28)}</span>
          <h3>아직 연결된 서비스가 없어요</h3>
          <p>노션·슬랙 같은 바깥 서비스를 아직 하나도 연결하지 않았어요. 그래서 지금은 직원이 이 PC 안의 파일만 보고 일해요.</p></div>
        <div><div class="lbl-s">연결하면 이렇게 맡길 수 있어요</div>
          <ul class="dlg-knowhow-ex">
            <li><b>노션</b><span>“오늘 회의록을 노션 회의 페이지에 정리해 줘”</span></li>
            <li><b>슬랙</b><span>“이번 주 공지 채널에서 중요한 것만 요약해 줘”</span></li>
            <li><b>구글 캘린더</b><span>“다음 주 비어 있는 오후 시간 알려 줘”</span></li></ul></div>
        <div class="hint">연결은 그 서비스 로그인 창에서 ‘허락’만 누르면 끝나요. 쓰기·지우기는 연결한 뒤에도 늘 먼저 물어봐요.</div>${CUE}`,
      actions: `${btn('닫기')}${btn('＋ 서비스 연결하기', 'primary')}`
    }), `<span class="hstack">${btn('목록 다시 확인', 'ghost', { icon: 'retry' })}<span class="dlg-knowhow-at">방금 확인함 · 14:20</span></span>`), true),

    // 연결 지우기 확인(지금 앱은 OS 확인창). 지워지는 것 / 남는 것 / 쓰던 직원 / 대신 끄기. 첫 초점은 [취소]
    'tool-delete': () => CSS + setBg(win({
      title: '노션 연결을 지울까요?',
      desc: '직원이 더는 노션을 쓸 수 없어요.',
      body: `<ul class="dlg-knowhow-fx">
          <li><span class="lb gone">지워져요</span><span>이 앱에 저장한 노션 연결 정보(로그인 허락·연결 방법·연결 이유)</span></li>
          <li><span class="lb stay">남아요</span><span>노션 안의 문서·페이지는 그대로예요. 노션에서는 아무것도 지우지 않아요.</span></li>
          <li><span class="lb who">쓰던 직원</span><span>${R.faces(['ryu', 'chae', 'baek'], 24)} 류데이터·채컬러·백서버 3명이 다음 일부터 노션을 읽거나 쓰지 못해요. 지금 하던 일에 노션이 필요하면 멈추고 물어봐요.</span></li>${'' /* 확인 필요: 하던 일 중 연결이 지워지면 멈추고 묻는지 */}
        </ul>
        <div class="hint">잠깐만 안 쓰려면 지우지 말고 목록에서 스위치를 끄세요. 다시 쓰려면 ‘서비스 연결하기’로 새로 연결하면 돼요.</div>`,
      actions: `${btn('취소')}${btn('연결 지우기', 'danger', { icon: 'trash' })}`
    })),

    // B6-⑤: 연결 고치기 — tool-add와 같은 모양, 값이 채워진 채
    'tool-edit': () => CSS + setBg(win({
      title: '노션 연결 고치기',
      desc: '바꾼 내용은 저장을 누르면 바로 써요.',
      body: `${R.field('이름', '노션', { req: true })}
        ${R.field('연결 이유', '회의록 저장', { help: '직원이 언제 이 서비스를 쓰면 되는지 짧게 적어 주세요.' })}
        ${R.impact(['직원 3명이 노션 문서를 읽고 써요', '지우기는 늘 승인 받음', '추가 요금 없음(노션 요금제 따름)'])}
        ${R.adv(`<div class="dlg-knowhow-tabs" role="tablist" aria-label="연결 방법">${R.chip('연결 주소')}${R.chip('✓ 프로그램 실행', true)}${R.chip('설정 글 붙여넣기')}</div>
          ${R.field('실행 명령', '<span class="dlg-knowhow-mono">npx -y @notionhq/notion-mcp-server</span>', { req: true })}
          <div class="field"><label>앞으로의 규칙</label>${ck(true, '읽기만 하는 일은 승인 없이 쓰기', '쓰기·지우기는 늘 승인을 받아요.')}</div>`, '연결 방법 · 앞으로의 규칙')}`,
      actions: `${btn('취소')}${btn('저장', 'primary')}`
    }))
  });
})();
