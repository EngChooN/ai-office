// A · 창: 새 버전·폰 연결·기기·기타. 저절로 뜨거나 버튼으로 여는 창 모음.
// 기본 창 560 / 긴 글 800 / 폰 아래 시트. 메뉴·녹화 막대는 화면을 덮지 않는 작은 판, 데모데이는 본문 자리에만 그린다(위 막대·아래 메뉴와 안 겹침).
(() => {
  const { ic, face, badge, btn, NAME } = R;
  // 창이 열리면 뒤 화면은 누를 수 없음(inert) — 폰 검사에서 뒤 화면 줄과 창 버튼을 같은 흐름으로 세지 않게
  const modal = (h) => h.replace('<div class="app', '<div inert aria-hidden="true" class="app');

  const CSS = `<style>
  .dlg-system-win .da>.actbar{display:contents}
  .dlg-system-win details:not([open])>.adv-b{display:none}
  .dlg-system-win .db>*{flex-shrink:0}
  .dlg-system-th{display:flex;align-items:flex-start;gap:4px}
  .dlg-system-th h2{flex:1;min-width:0}
  .dlg-system-th .iconbtn{margin:-10px -12px 0 0}
  @media (max-width:767px){ .dlg-system-win .da .sp{display:none} .dlg-system-win .da{padding-top:8px} }
  .dlg-system-mini{aspect-ratio:16/10;padding:0;gap:0;background:#F4F6FA;container-type:inline-size;overflow:hidden;color:#172033}
  .dlg-system-mini>.in{font-size:3.4cqw;line-height:1.35;height:100%}
  .dlg-system-mini .top{display:flex;align-items:center;gap:2cqw;background:#fff;border-bottom:1px solid #DCE2EC;padding:1.6cqw 3cqw;font-weight:700}
  .dlg-system-mini .top em{font-style:normal;margin-left:auto;background:#3156C8;color:#fff;border-radius:1cqw;padding:.4cqw 2cqw;font-size:3cqw}
  .dlg-system-mini .bd{display:grid;grid-template-columns:22% 1fr 1fr;gap:2cqw;padding:2cqw 3cqw}
  .dlg-system-mini .nav{display:flex;flex-direction:column;gap:1cqw;color:#526078}
  .dlg-system-mini .nav b{color:#203A8C;background:#E8EDFF;border-radius:1cqw;padding:.4cqw 1.2cqw}
  .dlg-system-mini .col{background:#fff;border:1px solid #DCE2EC;border-radius:1.5cqw;padding:1.6cqw;display:flex;flex-direction:column;gap:1.2cqw;min-width:0}
  .dlg-system-mini .h{font-weight:700}
  .dlg-system-mini .r{display:flex;align-items:center;gap:1.2cqw;min-width:0}
  .dlg-system-mini .r img{width:5cqw;height:5cqw;border-radius:1cqw;image-rendering:pixelated;object-fit:cover;object-position:50% 12%;flex:none}
  .dlg-system-mini .w{display:inline-block;background:#FEF3C7;color:#854D0E;border-radius:.8cqw;padding:0 1cqw;font-size:2.8cqw;font-weight:700;flex:none}
  .dlg-system-mini .ok{background:#DCFCE7;color:#166534}
  .dlg-system-mini .imp{background:#EAF0F8;border-radius:1cqw;padding:.6cqw 1.2cqw;font-size:2.8cqw}
  .dlg-system-mini .btns{display:flex;gap:1.2cqw}
  .dlg-system-mini .btns i{font-style:normal;border:1px solid #748299;border-radius:1cqw;padding:.4cqw 1.6cqw;font-size:2.8cqw}
  .dlg-system-mini .btns i.p{background:#3156C8;color:#fff;border-color:#3156C8}
  .dlg-system-mini.m{background:#EAF0F8}
  .dlg-system-mini.m>.in{display:flex;align-items:center;justify-content:center}
  .dlg-system-mini .ph{height:94%;aspect-ratio:9/16;background:#F4F6FA;border:1px solid #C5CEDC;border-radius:3cqw;overflow:hidden;display:flex;flex-direction:column;font-size:2.6cqw}
  .dlg-system-mini .ph .top{font-size:3cqw;padding:1.6cqw 2cqw}
  .dlg-system-mini .ph .lst{display:flex;flex-direction:column;gap:1.2cqw;padding:2cqw}
  .dlg-system-mini .ph .r{background:#fff;border:1px solid #DCE2EC;border-radius:1.2cqw;padding:1cqw}
  .dlg-system-mini .ph .r img{width:4cqw;height:4cqw}
  .dlg-system-mini .ph .nb{margin-top:auto;display:grid;grid-template-columns:repeat(5,1fr);background:#fff;border-top:1px solid #DCE2EC;padding:1cqw 0;text-align:center;color:#526078;font-size:2.2cqw}
  .dlg-system-mini .ph .nb b{color:#203A8C}
  .dlg-system-site{aspect-ratio:16/9;padding:0;gap:0;background:#fff;container-type:inline-size;overflow:hidden;color:#172033}
  .dlg-system-site>.in{font-size:2.4cqw;line-height:1.4;height:100%;display:flex;flex-direction:column}
  .dlg-system-site .nv{display:flex;align-items:center;gap:3cqw;padding:1.6cqw 3cqw;border-bottom:1px solid #E5E9F0;color:#526078}
  .dlg-system-site .nv b{color:#172033;margin-right:auto;font-size:2.8cqw}
  .dlg-system-site .nv em{font-style:normal;background:#2F7D4B;color:#fff;border-radius:1cqw;padding:.6cqw 2cqw;font-weight:700}
  .dlg-system-site .hero{display:grid;grid-template-columns:1.2fr 1fr;gap:3cqw;align-items:center;padding:4cqw 3cqw 3cqw;background:linear-gradient(120deg,#F1F8F3,#fff);flex:1}
  .dlg-system-site h4{margin:0 0 1.2cqw;font-size:4.8cqw;line-height:1.25}
  .dlg-system-site p{margin:0 0 2cqw;color:#526078}
  .dlg-system-site .cta{display:inline-block;background:#2F7D4B;color:#fff;border-radius:1.2cqw;padding:1.2cqw 3cqw;font-weight:700}
  .dlg-system-site .card3{display:grid;grid-template-columns:repeat(3,1fr);gap:1.5cqw}
  .dlg-system-site .card3 i{display:block;aspect-ratio:3/4;border-radius:1.5cqw}
  .dlg-system-site .ft{display:flex;gap:2cqw;padding:2cqw 3cqw;color:#526078}
  .dlg-system-site .ft span{background:#F4F6FA;border-radius:1cqw;padding:1cqw 2cqw}
  .dlg-system-prac{display:flex;flex-direction:column;align-items:flex-end;gap:2px;flex:none}
  .dlg-system-prac .why{margin:0}
  @media (max-width:767px){
    body .dlg-system-mi .mm b,body .dlg-system-ck{font-size:16px;line-height:24px}
    body .dlg-system-mi .mm span,body .dlg-system-ck small{font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),22px)}
    body .dlg-system-list{font-size:16px;line-height:24px}
    body .dlg-system-notes p{font-size:16px;line-height:24px}
  }
  .dlg-system-ck{display:flex;gap:10px;align-items:flex-start;min-height:40px;padding:8px 0;font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px);min-width:0}
  .dlg-system-ck .box{width:20px;height:20px;border:1.5px solid var(--input);border-radius:4px;flex:none;display:flex;align-items:center;justify-content:center;font-size:max(var(--fs-min),13px);font-weight:800;color:#fff}
  .dlg-system-ck.on .box{background:var(--primary);border-color:var(--primary)}
  .dlg-system-ck .ckm{flex:1;min-width:0}
  .dlg-system-ck small{display:block;color:var(--muted);font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px)}
  .dlg-system-list{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:8px;font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),22px)}
  .dlg-system-list li{display:flex;gap:8px;min-width:0}
  .dlg-system-list li>span:first-child{flex:none;width:20px;text-align:center;font-weight:700;color:var(--primary)}
  .dlg-system-list li.ok>span:first-child{color:var(--ok)}
  .dlg-system-list li.dim{color:var(--muted)}
  .dlg-system-list li.dim>span:first-child{color:var(--muted)}
  .dlg-system-notes h3{font-size:max(var(--fs-min),15px);line-height:max(var(--lh-min),22px);margin:0 0 8px}
  .dlg-system-notes p{margin:0 0 4px;color:var(--muted)}
  .dlg-system-lv{display:flex;flex-direction:column;align-items:center;text-align:center;gap:8px;padding:8px 0}
  .dlg-system-lv .n{width:88px;height:88px;border-radius:44px;background:var(--sel);color:var(--press);display:flex;flex-direction:column;align-items:center;justify-content:center;font-weight:800;font-size:28px;line-height:32px;border:3px solid var(--primary)}
  .dlg-system-lv .n small{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),16px);font-weight:700}
  .dlg-system-gift{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,150px),1fr));gap:8px}
  .dlg-system-gift .stat b{display:block;font-size:max(var(--fs-min),15px);line-height:max(var(--lh-min),22px)}
  .dlg-system-qr{display:grid;grid-template-columns:repeat(21,1fr);width:132px;aspect-ratio:1;background:#fff;padding:6px;border:1px solid var(--line);border-radius:8px;flex:none}
  .dlg-system-qr i{display:block}
  .dlg-system-qr i.b{background:#172033}
  .dlg-system-qr.old{opacity:.35}
  .dlg-system-code{font-size:28px;line-height:36px;font-weight:800;letter-spacing:4px;font-variant-numeric:tabular-nums}
  .dlg-system-veil{position:fixed;inset:0;z-index:29;background:rgba(0,0,0,.2)}
  .dlg-system-pop{position:fixed;z-index:30;left:0;right:0;bottom:0;background:var(--surface);border-radius:12px 12px 0 0;box-shadow:var(--shadow-win);padding:8px 8px 34px;display:flex;flex-direction:column}
  @media (min-width:768px){.dlg-system-pop{left:auto;bottom:auto;top:76px;right:16px;width:340px;border-radius:12px;padding:8px;border:1px solid var(--line)}}
  @media (min-width:1024px){.dlg-system-pop{right:24px;top:84px}}
  .dlg-system-mi{display:flex;align-items:center;gap:10px;min-height:56px;padding:8px 10px;border-radius:8px;border:0;background:none;text-align:left;font:inherit;color:var(--text);width:100%;min-width:0}
  .dlg-system-mi.on{background:var(--sel);box-shadow:inset 3px 0 0 var(--primary)}
  .dlg-system-mi .mm{flex:1;min-width:0}
  .dlg-system-mi .mm b{display:block;font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px)}
  .dlg-system-mi .mm span{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
  .dlg-system-mi.act{min-height:48px;color:var(--primary);font-weight:600}
  .dlg-system-kbd{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted);border:1px solid var(--line);border-radius:4px;padding:0 6px;flex:none}
  .dlg-system-rec{position:fixed;z-index:30;left:16px;right:16px;bottom:calc(98px + 12px);background:var(--surface);border:1px solid var(--line);border-left:4px solid var(--err);border-radius:12px;box-shadow:var(--shadow-win);padding:12px;display:flex;flex-direction:column;gap:8px}
  @media (min-width:768px){.dlg-system-rec{left:auto;right:24px;bottom:24px;width:380px}}
  .dlg-system-recdot{color:var(--err);font-weight:700}
  .dlg-system-area{position:relative;border:2px dashed var(--err);border-radius:10px;padding:4px}
  .dlg-system-area .lab{position:absolute;top:10px;left:10px;background:var(--err);color:#fff;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);font-weight:700;border-radius:4px;padding:1px 8px}
  .dlg-system-stagewrap{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;align-items:start}
  @media (min-width:1024px){.dlg-system-stagewrap{grid-template-columns:minmax(0,1fr) 300px;gap:24px}}
  .dlg-system-stage{background:#172033;color:#fff;border-radius:12px;padding:16px;display:flex;flex-direction:column;gap:16px;min-width:0}
  .dlg-system-stage .muted2{color:#C5CEDC;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px)}
  .dlg-system-screen{border-radius:8px;overflow:hidden;max-width:720px;width:100%;align-self:center}
  .dlg-system-screen .pv-shot{aspect-ratio:16/9;border:0}
  .dlg-system-say{display:flex;gap:12px;align-items:flex-start;min-width:0}
  .dlg-system-say .sb{flex:1;min-width:0;background:#fff;color:var(--text);border-radius:12px;border-top-left-radius:4px;padding:12px;font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),22px)}
  .dlg-system-stage .btn.secondary{background:transparent;color:#fff;border-color:#8B97AD}
  .dlg-system-order .mrow .mm span{display:block}
  .dlg-system-drawer h2{font-size:18px;line-height:26px;margin:0}
  .dlg-system-errs .mrow{align-items:flex-start}
  .dlg-system-errs time{flex:none;width:44px;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),20px);color:var(--muted)}
  /* 설정 배경: 분류 5개(일반 / AI·업무 / 사무실 / 연결 / 고급 설정). PC 왼쪽 목록, 폰·태블릿 가로 칩 (fill-spec §3-4) */
  .dlg-system-set{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;align-items:start}
  .dlg-system-snav{display:none}
  @media (min-width:1024px){
    .dlg-system-set{grid-template-columns:176px minmax(0,1fr);gap:24px}
    .dlg-system-snav{display:flex;flex-direction:column;gap:4px;background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:8px}
    .dlg-system-schips{display:none}
  }
  .dlg-system-snav button{display:flex;align-items:center;gap:8px;min-height:44px;padding:0 12px;border:0;border-radius:8px;background:none;font:inherit;font-size:max(var(--fs-min),14px);font-weight:600;color:var(--text);text-align:left}
  .dlg-system-snav button.on{background:var(--sel);color:var(--press);box-shadow:inset 3px 0 0 var(--primary)}
  .dlg-system-schips .chips{flex-wrap:nowrap}
  .dlg-system-stitle{font-size:18px;line-height:26px;margin:0}
  /* 기기 추가 단계·연결 코드 (B7) */
  .dlg-system-q{font-size:16px;line-height:24px;font-weight:700;margin:0}
  .dlg-system-pick{display:grid;grid-template-columns:minmax(0,1fr);gap:8px}
  @media (min-width:768px){.dlg-system-pick{grid-template-columns:repeat(2,minmax(0,1fr))}}
  .dlg-system-opt{display:flex;gap:12px;align-items:flex-start;min-height:48px;padding:14px 16px;border:1px solid var(--input);border-radius:12px;background:var(--surface);min-width:0}
  .dlg-system-opt.on{border-color:var(--primary);box-shadow:inset 0 0 0 1px var(--primary);background:var(--sel)}
  .dlg-system-opt .om{flex:1;min-width:0}
  .dlg-system-opt .om b{display:block;font-size:max(var(--fs-min),15px);line-height:max(var(--lh-min),22px)}
  .dlg-system-opt .om span{display:block;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);color:var(--muted)}
  .dlg-system-opt .tk{flex:none;width:24px;height:24px;border-radius:50%;border:1.5px solid var(--input);display:flex;align-items:center;justify-content:center;color:#fff;font-size:max(var(--fs-min),14px);font-weight:800}
  .dlg-system-opt.on .tk{background:var(--primary);border-color:var(--primary)}
  .dlg-system-pair{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;align-items:start}
  @media (min-width:768px){.dlg-system-pair{grid-template-columns:repeat(2,minmax(0,1fr))}}
  .dlg-system-pair>section{display:flex;flex-direction:column;gap:12px}
  .dlg-system-lvs .mrow .badge{min-width:52px;justify-content:center}
  /* 새 창(B4·B7·B8) 폰: 글자 16 이상, 누르는 칸 48 */
  @media (max-width:767px){
    .dlg-system-p16 .small,.dlg-system-p16 .why,.dlg-system-p16 .hint,.dlg-system-p16 .badge,.dlg-system-p16 .lbl-s,.dlg-system-p16 .steps,.dlg-system-p16 .dsec h3,.dlg-system-p16 .mrow .mm span,.dlg-system-p16 .saved,.dlg-system-p16 .help,.dlg-system-p16 .banner span,.dlg-system-p16 .dlg-system-opt .om span,.dlg-system-p16 .dlg-system-opt .om b,.dlg-system-p16 .empty p,.dlg-system-p16 .adv>summary,.dlg-system-p16 .adv-b{font-size:16px;line-height:24px}
    .dlg-system-p16 .badge{height:auto;min-height:24px;white-space:normal}
    .dlg-system-p16 .dlg-system-ck{min-height:48px;align-items:center}
    .dlg-system-p16 .dlg-system-ck .box{width:24px;height:24px}
    /* 긴 창·서랍 스크롤 단서: 본문 아래에 붙는 흐림 + 글. 끝까지 내리면 사라짐(지원 브라우저) */
    .dlg-system-cue{position:sticky;bottom:-16px;margin:-16px -16px -16px;padding:28px 16px 8px;background:linear-gradient(to bottom,rgba(255,255,255,0),var(--surface) 45%);text-align:center;font-size:16px;line-height:24px;color:var(--muted);font-weight:600;pointer-events:none;animation:dlg-system-cue linear both;animation-timeline:scroll(nearest block)}
    .dlg-system-drawer>.dlg-system-cue{bottom:-34px;margin:-12px -16px -34px}
  }
  @keyframes dlg-system-cue{0%,92%{opacity:1}100%{opacity:0}}
  </style>`;

  const ck = (on, label, sub = '') => `<div class="dlg-system-ck${on ? ' on' : ''}" role="checkbox" aria-checked="${on}"><span class="box">${on ? '✓' : ''}</span><div class="ckm">${label}${sub ? `<small>${sub}</small>` : ''}</div></div>`;
  const li = (mark, text, cls = '') => `<li class="${cls}"><span aria-hidden="true">${mark}</span><span>${text}</span></li>`;
  const qr = (cls = '') => {
    const n = 21;
    const inFinder = (x, y) => [[0, 0], [0, n - 7], [n - 7, 0]].some(([fx, fy]) => x - fx >= -1 && y - fy >= -1 && x - fx <= 7 && y - fy <= 7);
    let s = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let on;
      if (inFinder(x, y)) {
        const f = [[0, 0], [0, n - 7], [n - 7, 0]].find(([fx, fy]) => x - fx >= 0 && y - fy >= 0 && x - fx <= 6 && y - fy <= 6);
        if (!f) on = false; else { const dx = x - f[0], dy = y - f[1]; on = dx === 0 || dy === 0 || dx === 6 || dy === 6 || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4); }
      } else on = ((x * 7 + y * 13 + x * y) % 5) < 2;
      s += `<i${on ? ' class="b"' : ''}></i>`;
    }
    return `<div class="dlg-system-qr ${cls}" role="img" aria-label="휴대폰 연결용 QR 코드(예시)">${s}</div>`;
  };

  // 창: R.win + 페이지 표시(폰 아래 줄 한 줄, D17) + 제목 옆 닫기(o.x)
  // 폰에서 아래로 이어지는 긴 창 본문 끝 '더 있어요' 단서(o.cue, PC는 숨김)
  const CUE = '<div class="dlg-system-cue ph-only" aria-hidden="true">↓ 아래로 더 있어요</div>';
  const win = (o) => {
    if (o.cue) o = Object.assign({}, o, { body: `${o.body || ''}${CUE}` });
    let h = R.win(o).replace('class="dlg', 'class="dlg dlg-system-win');
    // 아래 행동 줄은 본문 스크롤과 따로 고정된 층(폰 검사에서 .actbar 층으로 셈). 감싼 상자는 display:contents라 모양은 그대로
    h = h.replace(/<div class="da">([\s\S]*)<\/div><\/div><\/div>$/, '<div class="da"><div class="actbar">$1</div></div></div></div>');
    if (o.x) h = h.replace(/<h2>([\s\S]*?)<\/h2>/, `<div class="dlg-system-th"><h2>$1</h2><button class="iconbtn" aria-label="닫기">${ic('close')}</button></div>`);
    if (o.p16) h = h.replace('class="dlg dlg-system-win', 'class="dlg dlg-system-win dlg-system-p16');
    if (o.stepLabel) h = h.replace(/(<div class="steps">[\s\S]*?<span>)[^<]*(<\/span>)/, `$1${o.stepLabel}$2`);
    return h;
  };

  // 새로워진 점(D26): 회색 막대 대신 실제 첫 화면 예시
  const fimg = (k) => `<img src="${R.asset(`face-${k}.png`)}" alt="">`;
  const miniPC = () => `<div class="pv-shot dlg-system-mini" role="img" aria-label="PC 첫 화면 예시: 왼쪽 메뉴, 처리 대기 목록, 결제 도구 설치 상세"><div class="in">
      <div class="top">오늘의 업무<em>새 업무</em></div>
      <div class="bd"><div class="nav"><b>오늘</b><span>대화</span><span>업무</span><span>결재</span><span>결과</span></div>
        <div class="col"><span class="h">처리 대기 3</span>
          <div class="r">${fimg('pyo')}<span>도구 설치</span><span class="w">승인</span></div>
          <div class="r">${fimg('baek')}<span>홈페이지 검토</span><span class="w">검토</span></div>
          <div class="r">${fimg('ryu')}<span>매출 질문</span><span class="w">답</span></div></div>
        <div class="col"><span class="h">결제 도구 설치</span><span>표테스트가 허락을 기다려요</span><span class="imp">폴더에 도구 1개 · 돈·외부 전송 없음</span><div class="btns"><i>반려</i><i class="p">승인</i></div></div></div></div></div>`;
  const miniPhone = () => `<div class="pv-shot dlg-system-mini m" role="img" aria-label="폰 첫 화면 예시: 처리 대기 3건과 아래 메뉴"><div class="in">
      <div class="ph"><div class="top">오늘</div><div class="lst">
        <div class="r">${fimg('pyo')}<span>도구 설치</span></div><div class="r">${fimg('baek')}<span>홈페이지 검토</span></div><div class="r">${fimg('ryu')}<span>매출 질문</span></div></div>
        <div class="nb"><b>오늘</b><span>대화</span><span>업무</span><span>결재</span><span>더보기</span></div></div></div></div>`;
  // 데모데이 스크린(D26): 채컬러의 랜딩 시안 예시
  const site = () => `<div class="pv-shot dlg-system-site" role="img" aria-label="랜딩 시안 예시: 겨울 신상품 안내 페이지"><div class="in">
      <div class="nv"><b>봄날 문구점</b><span>신상품</span><span>매장</span><em>둘러보기</em></div>
      <div class="hero"><div><h4>겨울 신상품이 나왔어요</h4><p>다이어리·카드·포장지 3종을 먼저 만나 보세요.</p><span class="cta">신상품 보기</span></div>
        <div class="card3"><i style="background:#C2577A"></i><i style="background:#2F7D4B"></i><i style="background:#B7834E"></i></div></div>
      <div class="ft"><span>무료 포장</span><span>당일 발송</span><span>매장 픽업</span></div></div></div>`;

  /* ---------- 뒤 화면 ---------- */
  // 데모데이 발표 예시(발표장 순서와 같음): [직원, 결과물, 끝난 때]
  const DEMO = [['baek', '홈페이지 검토', '오늘 11:20'], ['chae', '랜딩 시안 정리', '오늘 14:05'], ['ryu', '주간 매출 요약', '오늘 14:32'], ['pyo', '로그인 화면 검사', '어제 17:10'], ['baek', '서버 기록 정리', '어제 16:02']];
  const PEND = [
    { f: 'pyo', t: '결제 기능에 필요한 도구 설치', k: '허락 요청', b: ['wait', '⏳ 승인 대기'], m: '표테스트 · 1시간 12분 기다림' },
    { f: 'baek', t: '홈페이지 검토', k: '결과 검토', b: ['info', '◎ 검토 대기'], m: '백서버 · 마감 오늘 18:00' }
  ];
  const todayBody = `<div class="split"><div class="list">${R.sec('처리 대기', 2, '내가 할 일', R.rows(PEND))}${R.sec('진행 중', 1, 'AI가 하는 일', R.rows([{ f: 'chae', t: '랜딩 시안 정리', b: ['info', '▶ 진행 중'], m: '채컬러 · 12분째' }]))}</div>
    <div class="detail"><section class="pane det"><div><div class="crumb">오늘의 업무 ${ic('chev', 12)} 처리 대기</div><h2 class="dt">결제 기능에 필요한 도구 설치</h2><div class="dmeta">${badge('wait', '⏳ 승인 대기')}${face('pyo', 20)}<b>표테스트</b><span>· 1시간 12분 기다림</span></div></div><div class="quote">표테스트가 사무실 맥북에 결제 기능에 필요한 도구를 설치하려고 해요.</div></section></div></div>`;
  const today = (o = {}) => modal(R.shell({ active: 'today', title: '오늘의 업무', sub: '12월 3일 목요일 · 예시 자료', actions: btn('새 업무', 'primary', { icon: 'plus' }), body: todayBody, ...o }));
  // 설정 배경: 분류 5개 줄(fill-spec §3-4). '앱 정보'는 따로 분류가 아니라 '일반' 안의 카드(B6-①)
  const SCATS = [['일반', 'gear'], ['AI·업무', 'sparkle'], ['사무실', 'office'], ['연결', 'link'], ['고급 설정', 'lock']];
  const settings = (overlay) => modal(R.shell({
    active: 'settings', title: '설정', sub: '바꾸면 바로 저장돼요 · 예시 자료', overlay,
    body: `<div class="dlg-system-set"><nav class="dlg-system-snav" aria-label="설정 분류">${SCATS.map(([l, i]) => `<button class="${l === '일반' ? 'on' : ''}">${ic(i, 18)}${l}</button>`).join('')}</nav>
      <div class="stack"><div class="dlg-system-schips hscroll"><div class="chips">${SCATS.map(([l]) => R.chip(l, l === '일반')).join('')}</div></div>
      <h2 class="dlg-system-stitle">일반</h2>
      <section class="pane pane-pad read"><h3 class="ctitle" style="font-size:16px;line-height:24px;margin-bottom:8px">앱 정보</h3>
        <div class="between"><div><b>버전 1.10.1</b><div class="small muted">마지막 확인 오늘 14:02</div></div>${badge('info', '▲ 새 버전 1.11.0')}</div>
        <div class="dact">${btn('새 버전 확인')}${btn('처음 안내 다시 보기')}${btn('피드백 보내기')}</div>
        <button class="more-link">후원하기</button></section></div></div>`
  }));
  // 보고·결과물 배경(데모데이 열기 창 뒤). 머리 actions 맨 왼쪽 [🎤 데모데이 열기], 폰은 머리 ⋯ 메뉴 안. 업무 모드에서는 숨김
  const results = (overlay, o = {}) => modal(R.shell({
    active: 'results', title: '보고·결과물', sub: '이번 주 끝난 결과물 · 예시 자료', overlay,
    actions: btn('🎤 데모데이 열기'),
    phoneActions: `<button class="iconbtn" aria-label="더 보기: 데모데이 열기">${ic('more')}</button><button class="iconbtn" aria-label="찾기">${ic('search')}</button>`,
    body: o.empty ? R.sec('결과물', 5, '모두 지난 데모데이에서 발표했어요', R.rows(DEMO.map(([f, t, w]) => ({ f, t, b: ['neutral', '발표함'], m: `${NAME[f]} · ${w}` }))))
      : R.sec('새로 끝난 결과물', 5, '데모데이에서 발표할 수 있어요', R.rows(DEMO.map(([f, t, w]) => ({ f, t, b: ['ok', '✓ 완료'], m: `${NAME[f]} · ${w}` }))))
  }));
  // 장치 고르기 카드
  const opt = (on, icon, title, desc) => `<div class="dlg-system-opt${on ? ' on' : ''}" role="radio" aria-checked="${on}">${ic(icon, 24)}<div class="om"><b>${title}</b>${desc ? `<span>${desc}</span>` : ''}</div><span class="tk" aria-hidden="true">${on ? '✓' : ''}</span></div>`;
  // 기기 추가 1~4단계 공통 창(B7-②). 버튼 [취소] [‹ 이전] [다음 ›], 1단계는 이전 없음
  const devStep = (n, body, o = {}) => settings(win({
    p16: true, title: '새 기기 연결', steps: [n, 4, ''], stepLabel: `${n}/4단계`,
    body,
    left: btn('취소'),
    actions: `${n > 1 ? btn('‹ 이전') : ''}${btn('다음 ›', 'primary', { disabled: o.nextOff })}`
  }));

  R.page('dlg-system', {
    'new-version': () => CSS + today({ overlay: win({
      title: '새 버전 1.11.0이 나왔어요',
      desc: '지금 쓰는 버전은 1.10.1이에요. 업데이트는 약 1분 걸려요.',
      body: `<div class="dsec"><h3>이번에 달라지는 것</h3><ul class="dlg-system-list">
          ${li('✓', '오늘의 업무 첫 화면에서 처리 대기를 바로 처리해요')}
          ${li('✓', '결재 카드에 ‘무슨 일이 생기는지’ 한 줄이 붙어요')}
          ${li('✓', '폰에서도 알림이 떠요')}</ul></div>
        <div class="hint">업데이트하면 앱이 한 번 다시 열려요. 직원이 하던 일과 작성 중인 글은 그대로 남아요.</div>
        ${R.adv(`<div class="small">자동 업데이트가 안 될 때 설치 파일을 받아 직접 설치할 수 있어요.</div><div>${btn('설치 파일 직접 받기', 'secondary', { icon: 'download' })}</div>`, '설치 파일 직접 받기')}`,
      left: btn('이 버전 건너뛰기', 'ghost'),
      actions: btn('지금 업데이트', 'primary')
    }) }),

    'update-confirm': () => CSS + settings(win({
      title: '업데이트하고 다시 열까요?',
      desc: '1.11.0 설치 파일을 받아 두었어요. 다시 열면 바로 새 버전이 돼요.',
      body: `<div><div class="progress"><i style="width:100%;background:var(--ok)"></i></div><div class="small" style="margin-top:4px;color:var(--ok);font-weight:600">✓ 설치 파일 받기 끝 · 84MB</div></div>
        <div class="dsec"><h3>다시 열 때 이렇게 돼요</h3><ul class="dlg-system-list">
          ${li('▶', '일하는 중인 직원 2명(채컬러, 백서버) — 잠깐 멈췄다가 이어서 해요')}
          ${li('✓', '작성 중인 업무 지시 1건 — 임시 저장됨 · 14:20', 'ok')}
          ${li('✓', '폰 연결 — 다시 열리면 저절로 이어져요', 'ok')}</ul></div>`,
      left: btn('나중에'), actions: btn('업데이트하고 다시 열기', 'primary')
    })),

    'whats-new': () => CSS + today({ overlay: win({
      cue: true, x: true, wide: true, title: '1.11.0에서 새로워진 점', desc: '12월 3일 업데이트 · 이 창은 버전마다 한 번만 떠요.',
      body: `<div class="dlg-system-notes stack">
          <div><h3>첫 화면이 ‘오늘의 업무’로 바뀌었어요</h3><p>대표님이 처리할 일이 급한 순서로 맨 위에 모여요. 사무실 지도는 오른쪽 현황과 ‘사무실 보기’에서 그대로 볼 수 있어요.</p>
            <div class="pvs"><div class="pv">${miniPC()}<div class="pv-cap"><b>PC 첫 화면</b><span>처리할 일 목록 + 고른 일의 내용</span></div></div><div class="pv">${miniPhone()}<div class="pv-cap"><b>폰 첫 화면</b><span>처리 대기 3건 먼저</span></div></div></div></div>
          <div><h3>결과는 ‘보고·결과물’ 한곳에</h3><p>업무별 결과·보고·첨부·관련 대화를 묶어 보여 줘요. 파일이 어느 기기에 있는지도 함께 보여요.</p></div>
          <div><h3>버튼 이름을 맞췄어요</h3><p>승인 · 반려 · 검토 완료 · 다시 요청 · 다시 시도처럼 같은 일은 어디서나 같은 이름이에요. 새 버전 창의 ‘나중에’는 실제 동작에 맞게 ‘이 버전 건너뛰기’로 바꿨어요.</p></div>
          <div><h3>고친 문제 12개</h3><p>폰에서 알림이 안 뜨던 문제, 데모데이 발표장이 위 막대를 가리던 문제, 직원 내보내기가 끝나면 경고창이 뜨던 문제 등을 고쳤어요.</p></div>
        </div>`,
      left: btn('전체 업데이트 이력', 'ghost'),
      actions: btn('확인', 'primary')
    }) }),

    levelup: () => CSS + today({ overlay: win({
      x: true, title: '회사가 Lv.5가 됐어요',
      desc: '이번 주 끝낸 업무 32건으로 경험치를 다 채웠어요.',
      body: `<div class="dlg-system-lv"><div class="n" aria-label="레벨 5"><small>LEVEL</small>5</div><b>★ AI Office 주식회사 · Lv.4 → Lv.5</b><span class="small muted">다음 레벨까지 업무 40건</span></div>
        <div class="dlg-system-gift">
          <div class="stat"><span>받은 보상</span><b>${ic('coin', 16)} 코인 +500,000</b></div>
          <div class="stat"><span>상점에 새로 열림</span><b>회의 테이블 · 화분 2종</b><button class="more-link" style="padding:4px 0 0">상점에서 보기 ›</button></div>
          <div class="stat"><span>사무실</span><b>유리벽 회의실이 생겼어요</b><button class="more-link" style="padding:4px 0 0">사무실에서 보기 ›</button></div></div>
        <div class="small muted">보상은 이미 받았어요. 상점·사무실은 나중에 메뉴에서 언제든 볼 수 있어요.</div>`,
      actions: btn('하던 업무 계속', 'primary')
    }) }),

    'phone-changed': () => CSS + today({ overlay: win({
      title: '휴대폰 연결이 바뀌었어요',
      desc: '더 안전한 연결 방식으로 바꿨어요. 폰 앱에서 새 QR을 한 번만 다시 찍어 주세요.',
      body: `${R.banner('wait', '⏳ 지금은 폰에서 이 PC를 볼 수 없어요', '갤럭시 폴드 · 마지막 연결 오늘 13:40')}
        <div class="hstack" style="gap:16px;align-items:flex-start">${qr('old')}<ol class="dlg-system-list grow" style="list-style:none">
          ${li('1', '아래 ‘QR 다시 만들기’를 눌러요')}
          ${li('2', '폰 앱에서 ‘새 QR 찍기’를 눌러요')}
          ${li('3', 'PC 화면의 새 QR을 비추면 끝이에요')}</ol></div>
        <div class="small muted">예전 QR(흐리게 보이는 것)은 더 이상 쓸 수 없어요.</div>`,
      left: btn('나중에'), actions: btn('QR 다시 만들기', 'primary', { icon: 'retry' })
    }) }),

    'pc-switch': () => CSS + today({
      actions: `<button class="btn secondary" aria-expanded="true">${ic('pc', 16)}사무실 맥북 ${ic('down', 16)}</button>${btn('새 업무', 'primary', { icon: 'plus' })}`,
      phoneActions: `<button class="iconbtn" aria-label="PC 바꾸기 · 지금 사무실 맥북" aria-expanded="true">${ic('pc')}</button><button class="iconbtn" aria-label="찾기">${ic('search')}</button>`,
      overlay: `<div class="dlg-system-veil"></div><div class="dlg-system-pop" role="menu" aria-label="PC 바꾸기">
          <div class="grab ph-only"></div>
          <div class="lbl-s" style="padding:4px 10px 0">어느 PC의 사무실을 볼까요?</div>
          <button class="dlg-system-mi on" role="menuitemradio" aria-checked="true">${ic('pc')}<span class="mm"><b>사무실 맥북 · 이 PC</b><span>✓ 지금 보는 중 · 처리 대기 3</span></span><span class="dlg-system-kbd pc-only">⌘0</span></button>
          <button class="dlg-system-mi" role="menuitemradio" aria-checked="false">${ic('pc')}<span class="mm"><b>집 윈도우 PC</b><span>⏳ 처리 대기 2 · 켜져 있음</span></span><span class="dlg-system-kbd pc-only">⌘1</span></button>
          <button class="dlg-system-mi" role="menuitemradio" aria-checked="false">${ic('pc')}<span class="mm"><b>디자인실 맥미니</b><span style="color:var(--err)">! 연결 끊김 · 어제 18:02부터</span></span><span class="dlg-system-kbd pc-only">⌘2</span></button>
          <hr class="divider" style="margin:4px 0">
          <button class="dlg-system-mi act" role="menuitem">${ic('plus', 18)}새 PC 연결</button>
          <button class="dlg-system-mi act" role="menuitem">${ic('gear', 18)}연결한 PC 관리</button>
        </div>`
    }),

    'device-wizard': () => CSS + settings(win({
      x: true, steps: [4, 4, '연결'],
      title: '새 PC 연결 · 집 윈도우 PC',
      desc: '집 윈도우 PC의 AI Office에서 아래 코드를 넣으면 연결돼요.',
      body: `<dl class="kv"><dt>연결할 것</dt><dd>다른 PC(직원이 그 PC에서 일해요)</dd><dt>그 PC 위치</dt><dd>집 · 다른 인터넷</dd><dt>연결한 PC</dt><dd>2대 / 최대 3대</dd></dl>
        <div class="card" style="display:flex;flex-direction:column;gap:8px"><div class="lbl-s" style="margin:0">연결 코드 · 남은 시간 4:32</div>
          <div class="between"><span class="dlg-system-code" aria-label="연결 코드 482 913">482 913</span>${btn('연결 정보 복사', 'secondary', { icon: 'link' })}</div>
          <div class="small muted">집 PC에서: AI Office › 설정 › 연결 › 받는 쪽 › 직접 입력</div></div>
        <div class="dsec"><h3>진행</h3><ul class="dlg-system-list">
          ${li('✓', '코드 만들기', 'ok')}${li('▶', '집 윈도우 PC가 코드를 넣기를 기다리는 중…')}${li('○', '연결 확인하고 이름 붙이기', 'dim')}</ul><div class="why">집 PC와 연결되면 ‘완료’를 누를 수 있어요.</div></div>`,
      left: btn('‹ 이전'),
      actions: btn('완료', 'primary', { disabled: true })
    })),

    'scene-export': () => CSS + R.shell({
      active: 'office', title: '사무실 보기', sub: '직원 4명 · 일하는 중 2 · 예시 자료',
      actions: `${btn('장면 내보내기', 'secondary', { icon: 'download', disabled: true })}`,
      body: `<div class="dlg-system-area"><span class="lab">● 녹화 중인 영역</span>${R.map('tall')}</div>
        <div class="hstack small muted"><span>▶ 일하는 중 2</span><span>⏳ 확인 필요 1</span><span>쉬는 중 1</span></div>`,
      overlay: `<div class="dlg-system-rec" role="status" aria-label="사무실 장면 녹화">
          <div class="between"><b><span class="dlg-system-recdot">● 녹화 중</span> 0:12 / 최대 1:00</b>${badge('neutral', '말풍선 글 가림')}</div>
          <div class="progress"><i style="width:20%;background:var(--err)"></i></div>
          <div class="small muted">저장 위치: 사진 › AI Office · 멈추면 영상으로 만들어요(약 10초)</div>
          <div class="hstack" style="justify-content:flex-end">${btn('그만두기', 'ghost')}${btn('멈추고 저장', 'primary', { icon: 'pause' })}</div>
        </div>`
    }),

    demoday: () => CSS + R.shell({
      active: 'office', title: '데모데이 발표장', sub: '오늘 끝낸 결과를 직원이 차례로 발표해요 · 예시 자료',
      back: '사무실', phoneTitle: '데모데이',
      actions: btn('사무실로 돌아가기', 'secondary', { icon: 'back' }),
      body: `<div class="dlg-system-stagewrap">
          <section class="dlg-system-stage" aria-label="발표 무대">
            <div class="between"><div><span class="badge info">▶ 2/5번째 발표</span><div class="muted2" style="margin-top:4px">채컬러 · 랜딩 시안 정리 · 오늘 14:05 완료</div></div>${btn('스크린 크게 보기', 'secondary', { icon: 'eye' })}</div>
            <div class="dlg-system-screen">${site()}</div>
            <div class="dlg-system-say">${face('chae', 48)}<div class="sb"><b>채컬러</b><div>시안 3종의 색과 글자 크기를 맞췄어요. 버튼 글자를 더 진하게 해서 잘 보이게 했고, 폰에서 제목이 두 줄로 넘어가지 않게 줄였어요.</div><div class="small muted" style="margin-top:4px">말 2/4</div></div></div>
            <div class="hstack">${btn('다음 말 보기', 'primary')}${btn('박수 👏 3', 'secondary')}${btn('오늘의 MVP ★', 'secondary')}</div>
          </section>
          <aside class="stack">
            <section class="pane dlg-system-order"><div class="sh"><h2>발표 순서 <span class="n">5</span></h2></div><div class="pane-pad" style="padding-top:4px">
              ${[['baek', '홈페이지 검토', '✓ 발표 끝'], ['chae', '랜딩 시안 정리', '▶ 발표 중'], ['ryu', '주간 매출 요약', '다음 차례'], ['pyo', '로그인 화면 검사', '기다리는 중'], ['baek', '서버 기록 정리', '기다리는 중']].map(([f, t, s]) => `<div class="mrow">${face(f, 28)}<div class="mm"><b>${t}</b><span>${NAME[f]} · ${s}</span></div></div>`).join('')}
            </div></section>
            <section class="pane pane-pad stack" style="gap:8px"><b>한마디 남기기</b><div class="inp"><span class="ph">예: 색 맞춘 거 좋아요</span></div><div class="between"><span class="small muted">발표가 끝나면 채컬러에게 전해져요</span>${btn('보내기', 'primary', { icon: 'send' })}</div></section>
          </aside></div>`
    }),

    feedback: () => CSS + today({ overlay: win({
      title: '피드백 보내기',
      desc: '최근 오류 기록 3건이 있어요. 함께 보내면 원인을 더 빨리 찾을 수 있어요.',
      body: `${ck(true, '오류 기록 함께 보내기 · 3건', '오류 이름과 시각만 보내요. 대화 글과 파일 내용은 보내지 않아요.')}
        <div class="dlg-system-errs card" style="padding:4px 16px">
          ${[['14:31', '연결 도구 확인 시간 초과 · 사내 위키'], ['13:53', '메일 보내기 멈춤 · 로그인 만료'], ['어제', '결과물 미리보기를 열지 못함 · 파일 없음']].map(([t, m]) => `<div class="mrow"><time>${t}</time><div class="mm"><b>${m}</b></div>${badge('err', '! 오류')}</div>`).join('')}</div>
        <div class="hint">‘피드백 쓰러 가기’를 누르면 인터넷 창에서 피드백 쓰는 곳이 열려요.</div>`,
      left: btn('닫기'), actions: btn('피드백 쓰러 가기', 'primary', { icon: 'send' })
    }) }),

    help: () => CSS + modal(R.shell({
      active: 'inbox', title: '결재함', sub: '승인 대기 4 · 예시 자료',
      actions: `<button class="iconbtn" aria-label="도움말" aria-expanded="true">${ic('help')}</button>`,
      body: R.sec('승인 대기', 4, '오래된 순', R.rows([PEND[0], { f: 'baek', t: '서버 재시작', k: '허락 요청', b: ['wait', '⏳ 승인 대기'], m: '백서버 · 40분 기다림' }])),
      overlay: `<div class="dlg-system-veil"></div><aside class="drawer dlg-system-drawer" role="dialog" aria-label="도움말">
          <div class="grab ph-only"></div>
          <div class="between"><h2>도움말</h2><button class="iconbtn" aria-label="닫기">${ic('close')}</button></div>
          <div class="card" style="background:var(--surface2);border:0"><div class="lbl-s">지금 화면 · 결재함</div><div>직원이 허락을 구하는 일이 모여요. ‘승인’하면 일이 이어지고, ‘반려’하면 이유와 함께 돌려보내요.</div></div>
          <div><div class="lbl-s">연습해 보기 · AI 사용량 없음</div>
            <div class="mrow">${ic('today')}<div class="mm"><b>업무 맡기기</b><span>약 2분</span></div>${badge('ok', '✓ 해 봤어요')}</div>
            <div class="mrow">${ic('meeting')}<div class="mm"><b>회의 열기</b><span>약 3분<span class="ph-only" style="color:var(--wait);font-weight:600"> · 폰에서는 할 수 없어요</span></span></div><span class="pc-only">${btn('시작', 'secondary')}</span><span class="dlg-system-prac ph-only">${btn('PC에서 이어 하기', 'secondary', { icon: 'pc' })}</span></div>
            <div class="why ph-only">‘PC에서 이어 하기’를 누르면 다음에 PC를 열 때 이 연습이 바로 떠요.</div></div>
          <div><div class="lbl-s">더 알아보기</div>
            <div class="mrow">${ic('eye')}<div class="mm"><b>화면 둘러보기</b><span>6곳 · 결과물·지식 포함</span></div>${ic('chev', 16)}</div>
            <div class="mrow">${ic('sparkle')}<div class="mm"><b>처음 힌트 다시 보기</b><span>꺼 둔 힌트를 다시 켜요</span></div>${ic('chev', 16)}</div>
            <div class="mrow">${ic('book')}<div class="mm"><b>처음 안내 다시 보기</b><span>환영 → 계정 연결 → 연습</span></div>${ic('chev', 16)}</div></div>
          ${CUE}
        </aside>`
    })),

    'path-sheet': () => CSS + modal(R.shell({
      active: 'staff', title: '백서버 · 작업 폴더', sub: '직원·조직 › 백서버 · 예시 자료', back: '직원',
      body: `<section class="pane pane-pad read"><div class="lbl-s">작업 폴더</div><div class="between"><span>지정 안 함</span>${btn('폴더 지정')}</div></section>`,
      overlay: win({
        x: true, title: '작업 폴더 고르기',
        desc: '백서버가 파일을 읽고 쓰는 폴더예요. 최근 폴더에서 고르거나 ‘다른 폴더 고르기’로 찾아 주세요.',
        body: `<div><div class="lbl-s">최근 폴더 · 사무실 맥북</div><div class="card" style="padding:4px 16px" role="radiogroup">
            ${[['homepage 폴더', '어제 백서버가 씀', true], ['landing-2027 폴더', '12월 1일 채컬러가 씀'], ['문서 폴더', '11월 28일']].map(([n, p, on]) => `<div class="mrow" role="radio" aria-checked="${!!on}">${ic('results')}<div class="mm"><b>${n}</b><span>${p}</span></div>${on ? badge('info', '✓ 고름') : ''}</div>`).join('')}
          </div></div>
          <div>${btn('다른 폴더 고르기', 'secondary', { icon: 'results' })}</div>
          ${R.adv(`${R.field('폴더 경로', '/Users/office/projects/homepage', { help: '✓ 있는 폴더예요 · 사무실 맥북' })}<div class="small muted">최근 폴더 경로: /Users/office/projects/homepage · /Users/office/projects/landing-2027 · /Users/office/Documents</div>`, '경로 직접 입력')}`,
        left: btn('취소'), actions: btn('homepage 폴더로 저장', 'primary')
      })
    })),

    // 레벨업 여러 단계 + 레벨표 바뀜(B4-③, 대조 1273·1275·1276)
    // 띄우는 규칙(그림 없음): 연습·화면 둘러보기 중이면 끝난 뒤 띄움, 업무 모드에서는 띄우지 않음(대조 1279·1280)
    // 레벨 이름·새로 생기는 것은 지금 앱 shared/officeLevel.ts LEVEL_TABLE 그대로
    'levelup-multi': () => CSS + today({ overlay: win({
      x: true, p16: true, title: '회사가 Lv.7이 됐어요',
      desc: '끝낸 업무가 쌓여 Lv.4 → Lv.7, 한꺼번에 3단계 올랐어요.',
      body: `${R.banner('info', '🏢 사무실이 새로 바뀌었어요', '회사 레벨이 20단계로 늘었어요. 산 물건·코인은 그대로예요.')}
        <div class="dsec dlg-system-lvs"><h3>단계별로 새로 생긴 것</h3><div class="card" style="padding:4px 16px">
          ${[['Lv.5', '회의실 독립 — 유리벽 회의실'], ['Lv.6', '2층 상가 입주 — 2층과 계단'], ['Lv.7', '탕비실·휴게실 — 쉬는 공간']].map(([l, t]) => `<div class="mrow">${badge('info', l)}<div class="mm"><b>${t}</b></div></div>`).join('')}</div></div>
        <div class="small muted">💡 사무실 모양이 바뀌면서 자리가 없어진 가구는 꾸미기 서랍에 들어갔어요. 서랍에서 다시 놓을 수 있어요.</div>`,
      left: btn('사무실에서 보기'),
      actions: btn('하던 업무 계속', 'primary')
    }) }),

    // 기기 추가 1단계(B7-②, 대조 1618·1620). 꽉 찼을 때 띠를 같은 칸에 그림
    'device-step1': () => CSS + devStep(1, `<h3 class="dlg-system-q">무엇을 연결할까요?</h3>
        <div class="dlg-system-pick" role="radiogroup" aria-label="연결할 기기">
          ${opt(false, 'phone', '휴대폰·태블릿', '밖에서 결재·보고 보기')}
          ${opt(true, 'pc', '다른 PC', '그 PC의 직원도 여기서 보기')}</div>
        ${R.banner('wait', 'PC는 3대까지 연결돼요. 지금 3대예요.', '', btn('목록에서 하나 빼고 계속'))}
        <div class="why">PC 하나를 목록에서 빼면 다음으로 갈 수 있어요.</div>`, { nextOff: true }),

    // 기기 추가 2단계: 어디에 있나요?
    'device-step2': () => CSS + devStep(2, `<dl class="kv"><dt>연결할 것</dt><dd>휴대폰·태블릿</dd></dl>
        <h3 class="dlg-system-q">어디에 있나요?</h3>
        <div class="dlg-system-pick" role="radiogroup" aria-label="기기 위치">
          ${opt(true, 'wifi', '같은 와이파이(집·사무실 안)', '')}
          ${opt(false, 'link', '다른 곳(밖에서)', '')}</div>
        <div class="hint">밖에서 쓰려면 Tailscale이 필요해요</div>`),

    // 기기 추가 3단계: 준비할 것. '준비했어요'를 체크해야 [다음 ›]이 켜짐
    'device-step3': () => CSS + devStep(3, `<dl class="kv"><dt>연결할 것</dt><dd>휴대폰·태블릿</dd><dt>위치</dt><dd>같은 와이파이</dd></dl>
        <h3 class="dlg-system-q">준비할 것</h3>
        <ul class="dlg-system-list">${li('•', '휴대폰에 AI Office 앱 설치')}${li('•', '같은 와이파이 연결')}</ul>
        <div>${btn('설치 방법 보기', 'secondary', { icon: 'help' })}</div>
        ${ck(false, '준비했어요')}
        <div class="why">‘준비했어요’에 체크하면 다음으로 갈 수 있어요.</div>`, { nextOff: true }),

    // 연결 코드·직접 입력(B7-③, 대조 1622·1623·1625). PC 왼쪽 보내는 쪽 / 오른쪽 받는 쪽, 폰은 위아래
    'pair-receive': () => CSS + settings(win({
      cue: true, x: true, p16: true, wide: true, title: '연결 코드로 PC 연결',
      desc: '한 PC에서 만든 코드를 다른 PC에 넣으면 두 PC가 연결돼요.',
      body: `<div class="dlg-system-pair">
          <section class="card"><div class="lbl-s" style="margin:0">보내는 쪽 · 이 PC의 연결 코드</div>
            <span class="dlg-system-code" aria-label="연결 코드 4821 7730">4821-7730</span>
            <div class="small muted">남은 시간 4:32</div>
            <div class="hstack">${btn('코드 복사', 'secondary', { icon: 'link' })}<span class="saved" role="status">✓ 복사했어요</span></div>
            <div class="hstack">${btn('새 코드 만들기', 'secondary', { icon: 'retry' })}${btn('코드 끄기', 'ghost')}</div></section>
          <section class="card"><div class="lbl-s" style="margin:0">받는 쪽 · 다른 PC의 코드 넣기</div>
            ${R.field('다른 PC의 연결 코드를 넣어 주세요', '4821-7730')}
            <div>${btn('연결하기', 'primary')}</div>
            ${R.banner('ok', '✓ 집 PC에 연결했어요', '', btn('다른 PC도 연결하기'))}
            <div class="small muted">연결하지 못했을 때는 이렇게 보여요</div>
            ${R.banner('err', '연결하지 못했어요 · 코드가 맞는지 확인해 주세요', '', btn('다시 시도', 'secondary', { icon: 'retry' }))}</section>
        </div>`,
      left: btn('닫기')
    })),

    // 휴대폰 연결 새 방식 안내(B7-④, 대조 1612) // 확인 필요: 지금 앱 '휴대폰 연결 새 옵션' 창의 실제 내용
    'phone-option': () => CSS + today({ overlay: win({
      p16: true, title: '휴대폰 연결을 더 쉽게 바꿀 수 있어요',
      desc: '켜 두면 앱을 열 때마다 휴대폰이 바로 들어올 수 있어요.',
      left: btn('지금처럼 두기'),
      actions: btn('바로 켜기', 'primary')
    }) }),

    // 데모데이 열기 확인(B8-②). 연 뒤 알림: "데모데이를 열었어요 · 발표장으로 가요". 업무 모드에서는 여는 버튼을 숨김
    'demoday-open': () => CSS + results(win({
      p16: true, title: '지금 데모데이를 열까요?',
      desc: '발표할 결과물 5개 · 직원 4명이 차례로 발표해요 · 약 10분',
      body: `<div class="dsec"><h3>발표 순서</h3><div class="card" style="padding:4px 16px">
          ${DEMO.slice(0, 3).map(([f, t], i) => `<div class="mrow"><b style="width:20px;text-align:center;flex:none">${i + 1}</b>${face(f, 28)}<div class="mm"><b>${t}</b><span>${NAME[f]}</span></div></div>`).join('')}
          <div class="mrow"><span class="small muted">외 2개</span></div></div></div>
        ${R.more('<div class="small">AI가 발표 글을 써요(AI 사용량 보통)</div>')}`,
      left: btn('닫기'),
      actions: btn('데모데이 열기', 'primary')
    })),

    // 발표할 결과물이 없을 때(B8-④, 대조 1636)
    'demoday-empty': () => CSS + results(win({
      p16: true, title: '데모데이 열기',
      body: R.empty({ title: '발표할 새 결과물이 없어요', desc: '지난 데모데이 뒤로 새로 끝난 결과물이 없어요. 일이 끝나면 다시 열어 보세요.' }),
      left: btn('닫기'),
      actions: btn('보고·결과물 보기', 'primary')
    }), { empty: true })
  });
})();
