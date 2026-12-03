// A · 앱 창 밖(desktop): 맥 메뉴바 메뉴 · 컴퓨터 알림 · 바탕화면 비서 · OS 확인 창 · 다른 PC 사무실 창. 휴대폰 앱에는 없는 것.
// 1400: 바탕화면 흉내(맨 위 24px 메뉴바 + 흐린 회청색 바탕 위에 메뉴·창·알림을 실제 크기로). 앱 왼쪽 메뉴·아래 메뉴 없음.
// 820·390: 바탕화면 그림 없이 같은 내용을 카드로 쌓고, 맨 위에 "PC 화면 예시" 띠. 폰은 글자 16px·누르는 칸 48px.
// 문구는 fill-spec §4-2·4-3 그대로, 배치·치수는 fill-design §9. 비서 캐릭터는 지금 앱 캡처(assets/pet.png) 그대로.
// 앱 틀(R.shell)은 pc-window의 앞·뒤 창 축소 그림(1400)에만 쓴다.
(() => {
  const { ic, face, badge, btn, NAME } = R;

  const CSS = `<style>
  .desktop{min-height:100vh;display:flex;flex-direction:column;gap:16px;padding:16px 16px 32px;background:var(--page);font-size:16px;line-height:24px}
  .desktop-head h1{font-size:20px;line-height:28px;margin:0}
  .desktop-head p{margin:4px 0 0;color:var(--muted)}
  .desktop-stage{display:flex;flex-direction:column;gap:24px;min-width:0}
  .desktop-it{display:flex;flex-direction:column;gap:8px;min-width:0}
  .desktop-cap{font-weight:700;color:var(--muted)}
  .desktop-note{color:var(--muted)}
  .desktop-mbar{display:none}
  @media (min-width:768px){
    .desktop{padding:24px 24px 40px}
    .desktop-stage{flex-direction:row;flex-wrap:wrap;align-items:flex-start}
    .desktop-it{flex:0 1 auto;max-width:100%}
    .desktop-it.full{flex-basis:100%}
  }

  /* 앱 아이콘: kit 브랜드 "AI" 글자 상자 */
  .desktop-app{width:40px;height:40px;border-radius:10px;background:var(--primary);color:#fff;display:inline-flex;align-items:center;justify-content:center;font-size:max(var(--fs-min),15px);font-weight:800;flex:none;letter-spacing:-.3px}
  .desktop-app.sm{width:32px;height:32px;border-radius:8px;font-size:max(var(--fs-min),12px)}
  .desktop-app.stop{background:var(--errbg);color:var(--err);border-radius:50%}

  /* 메뉴바 아이콘(단색 AI 상자 + 확인 필요 수 + 자동 + 새 버전 점) */
  .desktop-tic{display:inline-flex;align-items:center;gap:6px;height:48px;padding:0 10px;border-radius:8px;position:relative;color:#172033;font-weight:700}
  .desktop-tic .mk{width:26px;height:22px;border:2px solid currentColor;border-radius:6px;display:inline-flex;align-items:center;justify-content:center;font-size:max(var(--fs-min),11px);line-height:1;font-weight:800}
  .desktop-tic b{font-size:16px}
  .desktop-tic em{font-style:normal;font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px);border:1px solid currentColor;border-radius:4px;padding:0 4px}
  .desktop-tic i{position:absolute;top:10px;left:30px;width:8px;height:8px;border-radius:50%;background:var(--primary);box-shadow:0 0 0 2px #fff}
  .desktop-tic.on{background:rgba(23,32,51,.12)}
  .desktop-ticcard{display:flex;align-items:center;gap:12px;flex-wrap:wrap;background:#E3E8EF;border-radius:12px;padding:8px 12px;min-width:0}

  /* 메뉴바 */
  @media (min-width:1400px){
    .desktop-mbar{display:flex;align-items:center;justify-content:space-between;height:24px;padding:0 12px 0 16px;background:rgba(236,240,245,.92);border-bottom:1px solid rgba(23,32,51,.08);font-size:max(var(--fs-min),13px);line-height:24px;color:#172033;position:relative;z-index:2}
    .desktop-mbl,.desktop-mbr{display:flex;align-items:center;gap:16px}
    .desktop-mbl b{font-weight:700}
    .desktop-mbr .desktop-tic{height:22px;padding:0 6px;gap:4px;border-radius:5px}
    .desktop-mbr .desktop-tic .mk{width:20px;height:15px;border-width:1.5px;border-radius:4px;font-size:max(var(--fs-min),8px)}
    .desktop-mbr .desktop-tic b{font-size:max(var(--fs-min),13px)}
    .desktop-mbr .desktop-tic em{font-size:max(var(--fs-min),11px);line-height:max(var(--lh-min),14px);padding:0 3px}
    .desktop-mbr .desktop-tic i{top:2px;left:22px;width:6px;height:6px}
  }

  /* 메뉴(메뉴바 드롭다운·하위 펼침) */
  .desktop-menu{background:#fff;border:1px solid var(--line);border-radius:12px;box-shadow:var(--shadow-win);padding:6px;display:flex;flex-direction:column;min-width:0;width:100%}
  .desktop-mi{display:flex;align-items:center;gap:10px;min-height:48px;padding:0 12px;border-radius:8px;color:var(--text);font-size:16px;line-height:24px;min-width:0}
  .desktop-mi>span:first-child{min-width:0;overflow-wrap:anywhere}
  .desktop-mi .arr,.desktop-mi .ck,.desktop-mi .st{margin-left:auto;flex:none}
  .desktop-mi .arr,.desktop-mi .st{color:var(--muted)}
  .desktop-mi .arr{font-size:20px;line-height:max(var(--lh-min),20px)}
  .desktop-mi .ck{color:var(--primary);font-weight:700}
  .desktop-mi.on{background:var(--sel);color:var(--press);font-weight:600}
  .desktop-mi.danger{color:var(--err);font-weight:600}
  .desktop-mi.ind{padding-left:24px}
  .desktop-mi .ndot{width:8px;height:8px;border-radius:50%;background:var(--primary);flex:none}
  .desktop-msep{height:1px;background:var(--line);margin:4px 8px;flex:none}
  .desktop-msum{background:var(--surface2);border-radius:8px;padding:10px 12px;font-weight:700}
  .desktop-mgrp{padding:10px 12px 2px;color:var(--muted);font-weight:700}
  .desktop-mreq{padding:8px 12px 2px;min-width:0}
  .desktop-mreq b{display:block}
  .desktop-mreq span{color:var(--muted)}
  @media (min-width:768px){ .desktop-menu{width:var(--mw,360px)} }
  @media (min-width:1400px){
    .desktop-menu{width:var(--mw,328px);padding:5px}
    .desktop-mi{min-height:32px;padding:0 10px;font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px);border-radius:6px}
    .desktop-mi.ind{padding-left:20px}
    .desktop-mi .av{width:20px!important;height:20px!important}
    .desktop-mi .ndot{width:6px;height:6px}
    .desktop-msum{font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);padding:8px 10px}
    .desktop-mgrp{padding:8px 10px 2px;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px)}
    .desktop-mreq{padding:6px 10px 0}
    .desktop-mreq b{font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px)}
    .desktop-mreq span{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px)}
    .desktop-msep{margin:4px 6px}
  }

  /* OS 창(맥 확인 창 모양) */
  .desktop-os{background:#fff;border:1px solid var(--line);border-radius:12px;box-shadow:var(--shadow-win);display:flex;flex-direction:column;min-width:0;width:100%}
  .desktop-osbar{display:flex;gap:8px;padding:12px 14px 0}
  .desktop-osbar i{width:12px;height:12px;border-radius:50%;background:#D5DAE2}
  .desktop-osbar i:nth-child(1){background:#EC6A5E}.desktop-osbar i:nth-child(2){background:#F4BF4F}.desktop-osbar i:nth-child(3){background:#61C554}
  .desktop-osb{display:flex;gap:14px;align-items:flex-start;padding:12px 16px 4px;min-width:0}
  .desktop-osm{flex:1;min-width:0;display:flex;flex-direction:column;gap:8px}
  .desktop-osm h2{font-size:18px;line-height:26px;margin:0;overflow-wrap:anywhere}
  .desktop-osm p{margin:0;color:var(--muted)}
  .desktop-osa{display:flex;flex-direction:column;gap:8px;padding:12px 16px 16px}
  .desktop-osa .btn{width:100%}
  .desktop-os.alert{align-items:stretch}
  .desktop-os.alert .desktop-osb{flex-direction:column;align-items:center;text-align:center}
  .desktop-os.alert .desktop-osm{align-items:center}
  .desktop-ul{margin:0;padding:0 0 0 20px;display:flex;flex-direction:column;gap:2px}
  .desktop-url{display:block;background:var(--surface2);border:1px solid var(--line);border-radius:8px;padding:8px 12px;font-family:ui-monospace,Menlo,monospace;font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),22px);overflow-wrap:anywhere;user-select:all}
  .desktop-url b{color:var(--text)}
  .desktop-pre{background:var(--surface2);border-radius:8px;padding:8px 12px;color:var(--text)}
  @media (min-width:768px){
    .desktop-os{width:var(--ow,440px)}
    .desktop-osa{flex-direction:row;justify-content:flex-end}
    .desktop-osa .btn{width:auto}
    .desktop-os.alert .desktop-osa .btn{flex:1}
  }
  @media (min-width:1400px){
    .desktop-osm h2{font-size:16px;line-height:24px}
    .desktop-osm,.desktop-osm p{font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),22px)}
    .desktop-osa .btn{min-height:32px;padding:5px 14px}
    .desktop-url{font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px)}
  }

  /* 컴퓨터 알림(맥 알림 모양) */
  .desktop-nt{display:flex;gap:12px;align-items:flex-start;width:100%;min-height:96px;background:rgba(255,255,255,.97);border:1px solid var(--line);border-radius:16px;box-shadow:0 8px 24px rgba(0,0,0,.12);padding:14px;min-width:0}
  .desktop-nt .m{flex:1;min-width:0;display:flex;flex-direction:column}
  .desktop-nt .top{display:flex;justify-content:space-between;gap:8px;color:var(--muted)}
  .desktop-nt .t{font-weight:700;overflow-wrap:anywhere}
  .desktop-nt .d{color:var(--muted);overflow-wrap:anywhere}
  .desktop-nts{display:flex;flex-direction:column;gap:8px;min-width:0}
  @media (min-width:768px){ .desktop-nt,.desktop-nts{width:360px;max-width:100%} }
  @media (min-width:1400px){ .desktop-nt{font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),19px);padding:12px} .desktop-nt .top{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px)} .desktop-nt .t{font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px)} }

  /* 알림 종류 19가지(설명 자료) */
  .desktop-ntl{background:#fff;border:1px solid var(--line);border-radius:12px;padding:8px 16px 12px;min-width:0}
  .desktop-ntl h2{font-size:18px;line-height:26px;margin:8px 0 4px}
  .desktop-ntl .r{display:grid;grid-template-columns:auto minmax(0,1fr);gap:0 10px;padding:10px 0;border-top:1px solid var(--line);min-width:0}
  .desktop-ntl .r>*{min-width:0;overflow-wrap:anywhere}
  .desktop-ntl .no{grid-row:span 3;color:var(--muted);font-weight:700;width:28px}
  .desktop-ntl .kd{color:var(--muted)}
  .desktop-ntl .hd{display:none}
  .desktop-ntl .d{color:var(--muted)}
  .desktop-ntl .d small{display:block;font-size:inherit;color:var(--wait)}
  @media (min-width:768px){
    .desktop-ntl .r{grid-template-columns:28px 130px minmax(0,1fr) minmax(0,1fr);gap:0 12px;padding:6px 0}
    .desktop-ntl .no{grid-row:auto}
    .desktop-ntl .hd{display:grid;font-weight:700;color:var(--muted)}
    .desktop-ntl .hd>*{color:var(--muted)}
  }
  @media (min-width:1400px){
    .desktop-ntl{width:900px;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px)}
    .desktop-ntl h2{font-size:16px;line-height:24px}
    .desktop-ntl .r{padding:4px 0}
  }

  /* 바탕화면 비서 */
  .desktop-pets{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;min-width:0}
  .desktop-pet{display:flex;flex-direction:column;align-items:center;gap:8px;min-width:0}
  .desktop-pet img{width:96px;height:auto;image-rendering:pixelated;display:block}
  .desktop-pet .bub{position:relative;max-width:240px;background:#fff;border:1px solid var(--line);border-radius:12px;padding:8px 14px;font-weight:700;box-shadow:0 4px 12px rgba(0,0,0,.08);text-align:center;overflow-wrap:anywhere}
  .desktop-pet .bub::after{content:'';position:absolute;left:50%;bottom:-7px;width:12px;height:12px;background:#fff;border-right:1px solid var(--line);border-bottom:1px solid var(--line);transform:translateX(-50%) rotate(45deg)}
  .desktop-pet .bub.wait{color:var(--wait)}
  .desktop-pet .lab{color:var(--muted);text-align:center}
  .desktop-pet.on img{outline:2px solid var(--primary);outline-offset:4px;border-radius:8px}
  .desktop-drag{display:inline-flex;align-items:center;gap:6px;color:var(--muted)}
  @media (min-width:768px){ .desktop-pets{grid-template-columns:repeat(3,200px)} }
  @media (min-width:1400px){
    .desktop-pet .bub{font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px)}
    .desktop-pet .lab,.desktop-drag{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:#26334A}
    .desktop-pets{gap:24px}
  }

  /* 바탕화면 비서 펼침 창 */
  .desktop-pp{background:#fff;border:1px solid var(--line);border-radius:12px;box-shadow:var(--shadow-win);display:flex;flex-direction:column;min-width:0;width:100%}
  .desktop-pp .hd{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:12px 16px;border-bottom:1px solid var(--line)}
  .desktop-pp .hd b{margin-right:auto}
  .desktop-pp .sc{padding:12px 16px;border-bottom:1px solid var(--line);display:flex;flex-direction:column;gap:8px;min-width:0}
  .desktop-pp h3{font-size:16px;line-height:24px;margin:0;display:flex;align-items:center;gap:8px;justify-content:space-between;flex-wrap:wrap}
  .desktop-pp h3 .n{color:var(--primary)}
  .desktop-pq{display:flex;flex-direction:column;gap:6px;padding:8px 0;border-top:1px solid var(--line);min-width:0}
  .desktop-pq:first-of-type{border-top:0;padding-top:0}
  .desktop-pq .qa{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
  .desktop-pq .qa .impact{flex:1 1 160px}
  .desktop-pq .qb{display:flex;gap:8px;margin-left:auto}
  .desktop-pf{display:flex;align-items:center;gap:8px;min-width:0}
  .desktop-pf>span:not(.av){flex:1;min-width:0;overflow-wrap:anywhere}
  .desktop-sel{display:inline-flex;align-items:center;justify-content:space-between;gap:8px;min-height:48px;min-width:120px;padding:0 12px;border:1px solid var(--input);border-radius:8px;background:#fff;font-weight:600}
  .desktop-say{display:flex;gap:8px;align-items:center;min-width:0}
  .desktop-say .inp{flex:1}
  .desktop-pp .ft{display:flex;flex-direction:column;gap:8px;padding:12px 16px}
  .desktop-pp .ft .btn{width:100%}
  .desktop-pp .adv{border:0;border-radius:0}
  .desktop-pp .adv>summary{padding:8px 0}
  .desktop-pp .adv-b{padding:4px 0 8px}
  @media (min-width:768px){
    .desktop-pp{width:360px}
    .desktop-pp .ft{flex-direction:row;justify-content:space-between}
    .desktop-pp .ft .btn{width:auto}
  }
  @media (min-width:1400px){
    .desktop-pp{font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px)}
    .desktop-pp h3{font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px)}
    .desktop-pp .hd,.desktop-pp .sc{padding:10px 14px}
    .desktop-pp .ft{padding:10px 14px}
    .desktop-pp .btn{min-height:32px;padding:5px 12px}
    .desktop-sel{min-height:36px;min-width:104px}
    .desktop-say .inp{height:36px}
    .desktop-pp .impact{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px)}
    .desktop-pp .adv>summary{min-height:36px}
    .desktop-pp .small{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px)}
  }

  /* 다른 PC 사무실 창 */
  .desktop-aw{background:#fff;border:1px solid #B9C3D2;border-radius:10px;box-shadow:var(--shadow-win);overflow:hidden;display:flex;flex-direction:column;min-width:0;width:100%}
  .desktop-aw .tb{display:flex;align-items:center;gap:8px;min-height:36px;padding:6px 12px;background:#E9EDF2;border-bottom:1px solid var(--line)}
  .desktop-aw .tb .dots{display:flex;gap:6px;flex:none}
  .desktop-aw .tb .dots i{width:12px;height:12px;border-radius:50%;background:#C5CCD6}
  .desktop-aw.front .tb .dots i:nth-child(1){background:#EC6A5E}.desktop-aw.front .tb .dots i:nth-child(2){background:#F4BF4F}.desktop-aw.front .tb .dots i:nth-child(3){background:#61C554}
  .desktop-aw .tb b{flex:1;text-align:center;min-width:0;overflow-wrap:anywhere}
  .desktop-aw.back .tb b{color:var(--muted)}
  .desktop-aw .band{background:#6D3FC0;color:#fff;padding:8px 14px;font-weight:600;display:flex;gap:8px;align-items:flex-start}
  .desktop-aw .band .pcn{flex:none;background:#fff;color:#6D3FC0;border-radius:4px;padding:0 6px;font-weight:800}
  .desktop-aw .nb{padding:12px;display:flex;flex-direction:column;gap:12px;min-width:0}
  .desktop-aw .wb{display:none}
  .desktop-shot.pv-shot{overflow:hidden;position:relative;aspect-ratio:auto;padding:0;display:block;background:var(--page);border:0}
  .desktop-shot.pv-shot .n{height:auto;background:none;opacity:1}
  .desktop-shotin{transform-origin:0 0;width:1200px}
  .desktop-shotin .app{min-height:0}
  .desktop-shotin .side{height:auto;position:static}
  @media (min-width:768px){ .desktop-aw{width:560px} }
  @media (min-width:1400px){
    .desktop-aw{width:auto}
    .desktop-aw .tb{min-height:28px;padding:4px 10px;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px)}
    .desktop-aw .band{font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);padding:6px 12px}
    .desktop-aw .nb{display:none}
    .desktop-aw .wb{display:block}
  }

  /* 폰: 16px · 48px */
  @media (max-width:767px){
    .desktop .badge{font-size:16px;line-height:max(var(--lh-min),22px);height:auto;min-height:28px;padding:2px 8px}
    .desktop .adv>summary{font-size:16px;line-height:24px;min-height:48px}
    .desktop .small{font-size:16px;line-height:24px}
    .desktop .ckeys{font-size:16px}
    .desktop .lbl-s,.desktop .adv .al,.desktop .rmeta,.desktop .rmeta span,.desktop-url{font-size:16px;line-height:24px}
    .desktop .adv .al{height:auto}
  }

  /* 1400: 바탕화면 흉내 */
  @media (min-width:1400px){
    .desktop{position:relative;padding:0;gap:0;background:linear-gradient(160deg,#D5DDE8 0%,#B7C4D6 60%,#A9B8CC 100%);font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),22px)}
    .desktop-strip,.desktop-nar{display:none!important}
    .desktop-stage{position:absolute;left:0;right:0;top:24px;bottom:0;display:block}
    .desktop-it{position:absolute;left:var(--l,auto);top:var(--t,auto);right:var(--r,auto);bottom:var(--b,auto);gap:6px;max-width:none}
    .desktop-cap{align-self:flex-start;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);font-weight:600;color:#fff;background:rgba(23,32,51,.66);border-radius:4px;padding:2px 8px}
    .desktop-it.nocap>.desktop-cap{display:none}
    .desktop-note{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:#26334A}
    .desktop-head{position:absolute;left:24px;bottom:24px;width:340px;background:rgba(255,255,255,.78);border:1px solid rgba(255,255,255,.9);border-radius:12px;padding:12px 16px;z-index:1}
    .desktop-head h1{font-size:max(var(--fs-min),15px);line-height:max(var(--lh-min),22px)}
    .desktop-head p{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);margin-top:2px}
    .desktop-head.top{bottom:auto;top:48px}
  }
  </style>`;

  /* ---------- 작은 부품 ---------- */
  const app = (cls = '') => `<span class="desktop-app ${cls}" aria-hidden="true">AI</span>`;
  // 메뉴바 아이콘: n 확인 필요 수, auto 자동 승인 켜짐, dot 새 버전, on 눌린 상태
  const tic = (o = {}) => {
    const n = o.n == null ? 3 : o.n;
    const label = ['AI Office', n ? `확인 필요 ${n}` : '', o.auto ? '자동 승인 켜짐' : '', o.dot ? '새 버전 있음' : ''].filter(Boolean).join(' · ');
    return `<span class="desktop-tic${o.on ? ' on' : ''}" role="button" aria-label="${label}" aria-expanded="${!!o.on}"><span class="mk">AI</span>${n ? `<b>${n}</b>` : ''}${o.auto ? '<em>자동</em>' : ''}${o.dot ? '<i></i>' : ''}</span>`;
  };
  const mbar = (o) => `<div class="desktop-mbar" aria-label="맥 메뉴바(예시)"><span class="desktop-mbl"><b>Finder</b><span>파일</span><span>편집</span><span>보기</span><span>이동</span><span>윈도우</span><span>도움말</span></span>
      <span class="desktop-mbr">${ic('wifi', 16)}${ic('search', 15)}<span>12월 3일 (목) 오후 2:20</span>${tic(o)}</span></div>`;

  // 메뉴 줄: 글자 | '-' 구분선 | { t, arr(▸), on, danger, ck(✓), ind(들여쓰기), f(얼굴), st(오른쪽 상태), dot(새 버전 점), sum, grp, req:[누가·무엇, 영향] }
  const mi = (x) => {
    if (x === '-') return '<div class="desktop-msep" role="separator"></div>';
    if (typeof x === 'string') x = { t: x };
    if (x.sum) return `<div class="desktop-msum">${x.sum}</div>`;
    if (x.grp) return `<div class="desktop-mgrp">${x.grp}</div>`;
    if (x.req) return `<div class="desktop-mreq"><b>${x.req[0]}</b><span>${x.req[1]}</span></div>`;
    const cls = ['desktop-mi', x.on && 'on', x.danger && 'danger', x.ind && 'ind'].filter(Boolean).join(' ');
    return `<div class="${cls}" role="menuitem"${x.arr ? ' aria-haspopup="menu"' : ''}>${x.f ? face(x.f, 24) : ''}<span>${x.t}</span>${x.dot ? '<span class="ndot" aria-label="새 버전"></span>' : ''}${x.st ? `<span class="st">${x.st}</span>` : ''}${x.ck ? '<span class="ck">✓</span>' : ''}${x.arr ? '<span class="arr" aria-hidden="true">▸</span>' : ''}</div>`;
  };
  const menu = (items, o = {}) => `<div class="desktop-menu" role="menu" aria-label="${o.label || 'AI Office 메뉴'}"${o.w ? ` style="--mw:${o.w}px"` : ''}>${items.map(mi).join('')}</div>`;

  // OS 창: { title, body, actions, icon, w, alert }
  const oswin = (o) => `<div class="desktop-os${o.alert ? ' alert' : ''}" role="dialog" aria-label="${o.title}"${o.w ? ` style="--ow:${o.w}px"` : ''}>
      <div class="desktop-osbar" aria-hidden="true"><i></i><i></i><i></i></div>
      <div class="desktop-osb">${o.icon || app()}<div class="desktop-osm"><h2>${o.title}</h2>${o.body || ''}</div></div>
      <div class="desktop-osa">${o.actions}</div></div>`;
  const ul = (list) => `<ul class="desktop-ul">${list.map((t) => `<li>${t}</li>`).join('')}</ul>`;

  // 컴퓨터 알림
  const note = (title, desc, time = '지금') => `<div class="desktop-nt" role="status">${app('sm')}<div class="m"><div class="top"><span>AI Office</span><time>${time}</time></div><span class="t">${title}</span><span class="d">${desc}</span></div></div>`;

  // 비서 캐릭터(지금 앱 캡처 그대로, 70×76 → 96px 폭)
  const petImg = () => `<img src="${R.asset('pet.png')}" width="70" height="76" alt="바탕화면 비서 캐릭터">`;
  const pet = (bub, lab, o = {}) => `<div class="desktop-pet${o.on ? ' on' : ''}" role="button" aria-label="바탕화면 비서${bub ? ` · ${bub}` : ''}">${bub ? `<span class="bub${o.wait ? ' wait' : ''}">${bub}</span>` : ''}${petImg()}${lab ? `<span class="lab">${lab}</span>` : ''}</div>`;

  // 칸: { cap, html, pos(1400 자리: 'r:12px;t:4px'), cls(nocap/full/desktop-nar) }
  const pos = (p = '') => p.split(';').filter(Boolean).map((s) => { const [k, v] = s.split(':'); return `--${k.trim()}:${v.trim()}`; }).join(';');
  const item = (o) => `<div class="desktop-it ${o.cls || ''}" style="${pos(o.pos)}">${o.cap ? `<div class="desktop-cap">${o.cap}</div>` : ''}${o.html}</div>`;
  // 폰·태블릿에서만 보이는 메뉴바 아이콘 카드(1400에서는 진짜 메뉴바가 있음)
  const ticCard = (o = {}) => item({ cls: 'desktop-nar', cap: '메뉴바 아이콘', html: `<div class="desktop-ticcard">${tic(o)}<span>화면 맨 위 메뉴바 오른쪽 끝에 있어요. 숫자는 확인 필요 수${o.auto ? ', ‘자동’은 자동 승인 켜짐' : ''}${o.dot ? ', 점은 새 버전이 있다는 뜻' : ''}이에요.</span></div>` });

  // 화면 하나: { title, desc, mbar, items, headTop }
  const scene = (o) => CSS + `<div class="desktop">
      <div class="desktop-strip">${R.banner('info', 'PC 화면 예시예요. 휴대폰 앱에는 없어요.')}</div>
      ${mbar(o.mbar || {})}
      <div class="desktop-head${o.headTop ? ' top' : ''}"><h1>${o.title}</h1><p>${o.desc} · 예시 자료</p><p>윈도우에서는 오른쪽 아래 알림 영역에 있어요</p></div>
      <div class="desktop-stage">${o.items.join('')}</div></div>`;

  /* ---------- 메뉴 내용(fill-spec §4-2 tray, 20줄) ---------- */
  const TRAY = (on) => [
    { sum: '오늘: 끝낸 일 7 · 진행 중 3 · 확인 필요 3' },
    '-',
    { t: '확인 필요 3건', arr: true, on: on === 'need' },
    { t: '자리 비울 때 자동 승인: 꺼짐', arr: true, on: on === 'auto' },
    '-',
    '결재함 열기',
    '업무 보드 열기',
    { t: '직원', arr: true, on: on === 'staff' },
    '비서에게 말하기…',
    '-',
    '복사한 글로 할 일 만들기',
    '바탕화면 비서 보이기',
    { t: '휴대폰 연결: 켜짐', arr: true },
    { t: '새 버전 1.11.0 받기', dot: true },
    '-',
    { t: '모든 일 멈추기…', danger: true },
    '-',
    'AI Office 열기',
    '설정…',
    'AI Office 끝내기'
  ];
  const NEED = [
    ['pyo', '결제 도구 설치', '설치 · 돈·외부 전송 없음'],
    ['baek', '서버 다시 켜기', '서버 1대 다시 켜기 · 돈·외부 전송 없음'],
    ['ryu', '매출 요약 메일 보내기', '외부로 메일 1통 보냄 · 돈 없음']
  ];

  /* ---------- 다른 PC 창(1400: R.shell 축소 / 좁은 폭: 실제 부품으로 짧게) ---------- */
  const shot = (shellHtml, s, h) => `<div class="desktop-shot pv-shot" style="width:${Math.round(1200 * s)}px;height:${Math.round(h * s)}px" aria-hidden="true"><div class="desktop-shotin" style="height:${h}px;transform:scale(${s})">${shellHtml}</div></div>`;
  const backShell = () => R.shell({
    active: 'today', title: '오늘의 업무', sub: '사무실 맥북 · 이 PC · 예시 자료',
    actions: btn('새 업무', 'primary', { icon: 'plus' }),
    body: R.sec('처리 대기', 2, '내가 할 일', R.rows([
      { f: 'pyo', t: '결제 기능에 필요한 도구 설치', k: '허락 요청', b: ['wait', '⏳ 승인 대기'], m: '표테스트 · 1시간 12분 기다림' },
      { f: 'baek', t: '홈페이지 검토', k: '결과 검토', b: ['info', '◎ 검토 대기'], m: '백서버 · 마감 오늘 18:00' }
    ])) + R.sec('진행 중', 1, 'AI가 하는 일', R.rows([{ f: 'chae', t: '랜딩 시안 정리', b: ['info', '▶ 진행 중'], m: '채컬러 · 12분째' }]))
  });
  const frontShell = () => R.shell({
    active: 'office', title: '사무실 보기', sub: '집 PC · 직원 2명 · 일하는 중 1 · 예시 자료',
    body: `${R.map('tall')}<div class="hstack small muted"><span>▶ 일하는 중 1</span><span>⏳ 확인 필요 1</span><span>쉬는 중 1</span></div>`
  });

  R.page('desktop', {
    tray: () => scene({
      title: '메뉴바 아이콘·메뉴',
      desc: '화면 맨 위 메뉴바의 AI Office 아이콘을 누르면 열려요. 숫자 3은 확인 필요 수예요',
      mbar: { on: true, dot: true },
      items: [
        ticCard({ dot: true }),
        item({ cls: 'nocap', cap: '아이콘을 누르면 열리는 메뉴', pos: 'r:12px;t:4px', html: menu(TRAY()) })
      ]
    }),

    'tray-sub': () => scene({
      title: '메뉴 하위 펼침',
      desc: '▸가 붙은 줄에 마우스를 올리면 옆으로 펼쳐져요. 세 가지 펼침을 한 화면에 모아 보여 줘요',
      mbar: { on: true, dot: true },
      items: [
        ticCard({ dot: true }),
        item({ cls: 'nocap', cap: '메뉴', pos: 'r:12px;t:4px', html: menu(TRAY('need')) }),
        item({ cap: '‘확인 필요 3건 ▸’ 펼침', pos: 'r:344px;t:46px', html: menu(NEED.flatMap(([f, t, imp], i) => [
          ...(i ? ['-'] : []), { req: [`${NAME[f]} · ${t}`, imp] }, { t: '승인', ind: true }, { t: '반려', ind: true }, { t: '사무실에서 열기', ind: true }
        ]), { w: 300, label: '확인 필요 3건' }) }),
        item({ cap: '‘자동 승인 ▸’ 펼침', pos: 'l:24px;t:16px', html: menu([
          { t: '끄기', ck: true }, '1시간만', '오늘 18시까지', '매일 근무시간 밖', '-', { t: '모든 결재 맡기기…', on: true }
        ], { w: 240, label: '자리 비울 때 자동 승인' }) }),
        item({ cap: '‘직원 ▸’ 펼침', pos: 'l:288px;t:16px', html: menu([
          { grp: '개발팀' }, { t: NAME.baek, f: 'baek', st: '일하는 중' }, { t: NAME.pyo, f: 'pyo', st: '확인 필요' },
          { grp: '디자인팀' }, { t: NAME.chae, f: 'chae', st: '일하는 중' },
          { grp: '분석팀' }, { t: NAME.ryu, f: 'ryu', st: '쉬는 중' },
          '-', { grp: '앱 밖에서 일하는 직원' }, { t: '코딩 도우미', st: '이 PC 다른 프로그램' }, { t: '집 PC 직원 2명', arr: true }
        ], { w: 300, label: '직원' }) }),
        // 확인 필요: '모든 결재 맡기기' 확인 문구(fill-spec §7-6)
        item({ cap: '‘모든 결재 맡기기…’를 고르면', pos: 'l:24px;t:400px', html: oswin({
          w: 420, title: '모든 결재를 자동으로 승인할까요?',
          body: '<p>설치·돈·외부 보내기도 묻지 않게 돼요.</p>',
          actions: btn('취소') + btn('맡기기', 'danger')
        }) })
      ]
    }),

    'stop-all': () => scene({
      title: '모든 일 멈추기',
      desc: '메뉴의 ‘모든 일 멈추기…’를 고르면 뜨는 확인 창과, 멈춘 뒤 오는 알림이에요',
      mbar: { n: 3 },
      items: [
        item({ cap: '확인 창', pos: 'l:calc(50% - 300px);t:220px', html: oswin({
          w: 440, title: '모든 일을 멈출까요?', icon: `<span class="desktop-app stop">${ic('pause', 22)}</span>`,
          body: ul(['일하는 직원 4명의 일이 모두 멈춰요', '자리 비울 때 자동 승인도 꺼져요', '끝낸 일·결과물은 그대로예요']),
          actions: btn('취소') + btn('모두 멈추기', 'danger')
        }) }),
        item({ cap: '‘모두 멈추기’를 누른 뒤 뜨는 알림', pos: 'r:12px;t:8px', html: note('모든 일을 멈췄어요', '직원 4명 · 자동 승인 꺼짐') })
      ]
    }),

    'tray-actions': () => scene({
      title: '메뉴에서 하는 일 확인 창',
      desc: '메뉴에서 고른 명령마다 뜨는 확인 창 3가지예요. 한꺼번에 뜨지 않고 하나씩 떠요',
      mbar: { dot: true },
      items: [
        item({ cap: '① ‘복사한 글로 할 일 만들기’를 고르면', pos: 'l:40px;t:64px', html: oswin({
          w: 420, title: '복사한 글로 할 일을 만들까요?',
          body: `${R.field('제목', '이번 주 매출 표 정리')}
            <div><div class="lbl-s" style="margin:0 0 4px">복사한 내용</div><div class="desktop-pre">이번 주 매출 표 정리<br>지점별 매출을 한 표로 모아 주세요.<br>지난주와 비교한 줄도 넣어 주세요.</div></div>
            <p>담당은 업무 보드에서 정해요</p>`,
          actions: btn('취소') + btn('할 일에 넣기', 'primary')
        }) }),
        // 확인 필요: 메뉴바에서 휴대폰 연결을 켤 때 경고 문구(fill-spec §7-5)
        item({ cap: '② ‘휴대폰 연결 ▸’에서 켜기를 고르면', pos: 'l:490px;t:64px', html: oswin({
          w: 420, title: '휴대폰 연결을 켤까요?',
          body: '<p>같은 와이파이의 휴대폰에서 이 PC의 사무실을 볼 수 있어요. QR로 연결한 기기만 들어올 수 있어요.</p>',
          actions: btn('취소') + btn('켜기', 'primary')
        }) }),
        // 문구: dlg-system · new-version / update-confirm 그대로
        item({ cap: '③ ‘새 버전 1.11.0 받기’를 고르면', pos: 'l:940px;t:64px', html: oswin({
          w: 420, title: '새 버전 1.11.0을 받을까요?',
          body: `<p>지금 쓰는 버전은 1.10.1이에요. 업데이트는 약 1분 걸려요.</p>
            <div><b>다시 열 때 이렇게 돼요</b>${ul(['일하는 중인 직원 2명(채컬러, 백서버) — 잠깐 멈췄다가 이어서 해요', '작성 중인 업무 지시 1건 — 임시 저장됨 · 14:20', '폰 연결 — 다시 열리면 저절로 이어져요'])}</div>`,
          actions: btn('나중에') + btn('업데이트하고 다시 열기', 'primary')
        }) })
      ]
    }),

    notify: () => scene({
      title: '컴퓨터 알림',
      desc: '화면 오른쪽 위에 떠요. 알림을 누르면 그 직원 화면이 열려요',
      items: [
        item({ cap: '오른쪽 위에 쌓인 알림 3개', cls: 'nocap', pos: 'r:12px;t:8px', html: `<div class="desktop-nts">
            ${note(`허락 요청 · ${NAME.pyo}`, '결제 도구 설치 · 돈·외부 전송 없음')}
            ${note(`${NAME.ryu}가 보고를 올렸어요`, '주간 매출 요약', '2분 전')}
            ${note('자리 비운 동안 3건을 대신 승인했어요', '결재함에서 확인할 수 있어요', '9:02')}
          </div><div class="desktop-note">알림을 누르면 그 직원 화면이 열려요</div>` }),
        item({ cap: '설명 자료 · 바탕화면에 뜨는 창이 아니에요', cls: 'full', pos: 'l:24px;t:16px', html: `<div class="desktop-ntl"><h2>알림 종류 19가지</h2>
            <div class="r hd"><span>#</span><span>종류</span><span>제목</span><span>내용</span></div>
            ${[
              ['확인 필요', `${NAME.pyo}가 확인을 기다려요`, '로그인 화면 검사'],
              ['질문', `${NAME.ryu}가 질문했어요`, '매출 표에 환불 건도 넣을까요?'],
              ['결재 요청', `허락 요청 · ${NAME.pyo}`, '결제 도구 설치 · 돈·외부 전송 없음'],
              ['보고 도착', `${NAME.ryu}가 보고를 올렸어요`, '주간 매출 요약'],
              ['기획 확인', '기획안을 확인해 주세요', `${NAME.baek} · 홈페이지 개편`],
              ['매뉴얼 단계 확인', '매뉴얼 단계를 확인해 주세요', '주간 보고 만들기 · 2/4단계 끝'],
              ['매뉴얼 완료', '매뉴얼대로 다 끝났어요', '주간 보고 만들기 · 4단계'],
              ['회의 결정 요청', '회의에서 정해 주실 게 있어요', '겨울 할인 행사 회의'],
              ['기획 보류', '기획을 잠시 멈췄어요', '홈페이지 개편 · 이유 보기'],
              ['요금제 사용량', 'AI 사용량이 80%를 넘었어요', '이번 달 남은 양이 적어요'],
              ['자동 승인 요약', '자리 비운 동안 3건을 대신 승인했어요', '결재함에서 확인할 수 있어요'],
              ['도움 요청', `${NAME.baek}가 ${NAME.pyo}에게 도움을 청했어요`, '결제 화면 검사를 부탁해요'],
              ['도움 거절', `${NAME.pyo}가 도움 요청을 넘겼어요`, '지금 다른 검사를 하고 있어요'],
              ['예약 놓침', '예약한 일을 못 했어요', '앱이 꺼져 있었어요 · 아침 매출 정리'],
              ['레벨업', '회사가 Lv.5가 됐어요', '유리벽 회의실이 생겼어요<small>업무 모드에서는 보내지 않아요</small>'],
              // 확인 필요: 16번 '보관'이 무엇을 보관하는 알림인지(fill-spec §7-6)
              ['보관', '3개를 보관했어요', '끝낸 업무'],
              ['원격 변경', '다른 기기에서 바꿨어요', '갤럭시 폴드에서 업무 보드를 바꿨어요'],
              ['모든 일 멈춤', '모든 일을 멈췄어요', '직원 4명 · 자동 승인 꺼짐'],
              ['화면 보기 요청', '집 PC에서 이 PC 화면을 보려고 해요', '눌러서 허락하거나 거절해 주세요']
            ].map(([k, t, d], i) => `<div class="r"><span class="no">${i + 1}</span><span class="kd">${k}</span><b>${t}</b><span class="d">${d}</span></div>`).join('')}
          </div>` })
      ]
    }),

    pet: () => scene({
      title: '바탕화면 비서',
      desc: '바탕화면 오른쪽 아래에 떠 있는 비서예요. 상태마다 말풍선만 바뀌어요',
      items: [
        item({ cap: '같은 비서의 세 가지 상태', pos: 'r:24px;b:24px', html: `<div class="desktop-pets">
            ${pet('결재 3건', '결재가 왔을 때', { wait: true })}
            ${pet(`${NAME.pyo} 일 끝났어요`, '일이 끝났을 때')}
            ${pet('생각하는 중…', '비서가 일할 때')}
          </div><div class="desktop-drag">${ic('menu', 16)}끌어서 옮길 수 있어요 · 누르면 펼침 창이 열려요</div>` })
      ]
    }),

    'pet-panel': () => scene({
      title: '바탕화면 비서 펼침 창',
      desc: '비서 캐릭터를 누르면 뜨는 작은 창이에요. 앱을 열지 않고 결재·대화를 할 수 있어요',
      mbar: { auto: true },
      items: [
        ticCard({ auto: true }),
        item({ cap: '바탕화면 비서(눌린 상태)', cls: 'nocap', pos: 'r:24px;b:24px', html: pet('', '', { on: true }) }),
        item({ cap: '펼침 창', cls: 'nocap', pos: 'r:132px;b:24px', html: `<div class="desktop-pp" role="dialog" aria-label="바탕화면 비서">
            <div class="hd"><b>비서</b>${badge('info', '자동 승인 켜짐')}</div>
            <div class="sc"><h3><span>확인 필요 <span class="n">3</span></span></h3>
              ${NEED.map(([f, t, imp]) => `<div class="desktop-pq"><b>${NAME[f]} · ${t}</b><div class="qa">${R.impact([imp])}<span class="qb">${btn('반려')}${btn('승인', 'primary')}</span></div></div>`).join('')}
            </div>
            <div class="sc"><h3><span>새로 끝난 일 2건</span>${btn('결과 열기')}</h3>
              <div class="desktop-pf">${face('ryu', 24)}<span>${NAME.ryu} · 주간 매출 요약</span></div>
              <div class="desktop-pf">${face('chae', 24)}<span>${NAME.chae} · 랜딩 시안 정리</span></div></div>
            <div class="sc"><h3><span>누구에게 말할까요?</span><span class="desktop-sel" role="button" aria-haspopup="listbox" aria-label="말할 상대: 비서(비서·직원·단체방 중 고르기)">비서${ic('down', 16)}</span></h3>
              <div class="small muted">비서 · 직원 · 단체방 중에서 골라요</div>
              <div class="desktop-say"><div class="inp"><span class="ph">비서에게 말해 주세요</span></div>${btn('보내기', 'primary', { icon: 'send' })}</div>
              ${R.more(`<div class="desktop-pf"><span><b>나</b> · 오늘 결재 몇 건 남았어?</span></div><div class="desktop-pf"><span><b>비서</b> · 3건 남았어요. 표테스트의 설치가 가장 오래 기다렸어요.</span></div>`, '최근 대화')}</div>
            <div class="ft">${btn('캐릭터 숨기기', 'ghost')}${btn('AI Office 열기', 'secondary')}</div>
          </div>` })
      ]
    }),

    'peer-view': () => scene({
      title: '다른 PC가 화면 보기 요청',
      desc: '연결해 둔 다른 PC가 이 PC 화면을 보려고 할 때 뜨는 창과 알림이에요',
      items: [
        item({ cap: '확인 창', pos: 'l:calc(50% - 300px);t:220px', html: oswin({
          w: 440, title: '집 PC에서 이 PC 화면을 보려고 해요', icon: `<span class="desktop-app">${ic('pc', 22)}</span>`,
          body: '<p>허락하면 집 PC에서 이 PC의 사무실·결재·대화를 볼 수 있어요.</p>',
          actions: btn('거절') + btn('허락', 'primary')
        }) }),
        item({ cap: '같은 내용의 알림(창을 놓쳤을 때)', pos: 'r:12px;t:8px', html: note('집 PC에서 이 PC 화면을 보려고 해요', '눌러서 허락하거나 거절해 주세요') })
      ]
    }),

    'link-open': () => scene({
      title: '결과물 링크 열기 확인',
      desc: '결과물 안의 링크를 누르면 바로 열지 않고 먼저 물어봐요',
      items: [
        item({ cap: `${NAME.chae} · 랜딩 시안 정리 결과물에서 링크를 눌렀을 때`, pos: 'l:calc(50% - 300px);t:220px', html: oswin({
          w: 460, title: '결과물 안의 링크를 열까요?', icon: `<span class="desktop-app">${ic('link', 22)}</span>`,
          body: `<span class="desktop-url" aria-label="주소: https://drive.example.co.kr/share/2027/winter/landing-final.html"><b>https://drive.example.co.kr</b>/share/…/landing-final.html</span><p>기본 브라우저에서 열려요. 모르는 주소면 열지 마세요.</p>`,
          actions: btn('취소') + btn('브라우저에서 열기', 'primary')
        }) })
      ]
    }),

    'already-running': () => scene({
      title: '중복 실행',
      desc: 'AI Office가 켜져 있는데 한 번 더 열었을 때 뜨는 경고 창이에요',
      items: [
        item({ cap: '경고 창', cls: 'nocap', pos: 'l:calc(50% - 170px);t:200px', html: `${oswin({
          w: 340, alert: true, title: 'AI Office가 이미 켜져 있어요',
          body: '<p>같은 사무실을 두 번 열 수 없어요. 열려 있는 창을 써 주세요. 창이 안 보이면 메뉴바의 AI Office 아이콘을 눌러 주세요.</p>',
          actions: btn('확인', 'primary')
        })}<div class="desktop-note">확인을 누르면 새로 연 쪽은 닫혀요</div>` })
      ]
    }),

    'pc-window': () => scene({
      title: '다른 PC 사무실 창',
      desc: '연결한 다른 PC의 사무실을 새 창으로 열었을 때예요. 앞 창 맨 위 보라 띠에 PC 이름이 늘 보여요',
      headTop: true,
      items: [
        item({ cap: '뒤 창 · 이 PC(사무실 맥북)', pos: 'l:48px;t:230px', html: `<div class="desktop-aw back" role="img" aria-label="이 PC의 AI Office 창">
            <div class="tb"><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span><b>사무실 맥북 · AI Office</b></div>
            <div class="wb">${shot(backShell(), 0.55, 600)}</div>
            <div class="nb">${R.rows([
              { f: 'pyo', t: '결제 기능에 필요한 도구 설치', k: '허락 요청', b: ['wait', '⏳ 승인 대기'], m: '표테스트 · 1시간 12분 기다림' },
              { f: 'baek', t: '홈페이지 검토', k: '결과 검토', b: ['info', '◎ 검토 대기'], m: '백서버 · 마감 오늘 18:00' }
            ])}</div></div>` }),
        item({ cap: '앞 창 · 집 PC', pos: 'l:560px;t:150px', html: `<div class="desktop-aw front" role="img" aria-label="집 PC의 AI Office 창">
            <div class="tb"><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span><b>집 PC · AI Office</b></div>
            <div class="band"><span class="pcn">집 PC</span><span>집 PC의 사무실을 보고 있어요 · 여기서 한 일은 집 PC에서 일어나요</span></div>
            <div class="wb">${shot(frontShell(), 0.64, 780)}</div>
            <div class="nb">${R.map()}<div class="small muted">▶ 일하는 중 1 · ⏳ 확인 필요 1 · 쉬는 중 1</div></div></div>` })
      ]
    })
  });
})();
