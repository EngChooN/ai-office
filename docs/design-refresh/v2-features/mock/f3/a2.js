// f3 A안 장면2 — 직원 패널 맨 위 고장 카드: [연결 점검]을 누른 뒤 단계별 결과. 로그인에서 ✕ → 그 줄에 [다시 로그인] (분류 A)
(function () {
  var tabBtn = [...document.querySelectorAll('button')].find(function (e) { return e.textContent.trim() === '정보'; });
  var aside = tabBtn && tabBtn.closest('aside');
  if (!aside) return;
  // 머리 상태 '일하는 중' → '멈춤'
  var stEl = [...aside.querySelectorAll('span,div,p')].find(function (e) { return e.children.length <= 1 && /일하는 중/.test(e.textContent) && e.textContent.length < 20; });
  if (stEl) { var pe = stEl.parentElement; [pe, pe.parentElement].forEach(function (x) { x && x.querySelectorAll('svg').forEach(function (s) { if (!s.closest('button')) s.style.display = 'none'; }); }); stEl.innerHTML = '<span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:var(--err);margin-right:5px"></span><b style="color:var(--err)">멈춤</b>'; }
  var tabsRow = tabBtn.closest('aside > *');
  var card = h('<div class="mk" style="padding:4px 16px 8px' + (PH ? ';padding:4px 12px 8px' : '') + '"><div class="mk-banner" style="padding:14px 16px">' +
    '<div class="lbl">고장 · 12:26부터 멈춤</div>' +
    '<div class="tt" style="margin-top:2px">클로드 계정 로그인이 풀렸어요</div>' +
    '<div style="color:var(--text-2);margin-top:2px">다시 로그인하면 하던 일을 이어서 해요.</div>' +
    '<div class="mk-card" style="background:var(--surface);margin-top:10px;padding:6px 14px">' +
    step('ok', '인터넷', '연결돼 있어요') +
    step('ok', '직원 프로그램', '이 컴퓨터에 있어요') +
    step('bad', '로그인', '로그인이 풀렸어요', '<span class="mk-btn s p" style="align-self:center">다시 로그인</span>') +
    step('wait', '짧은 시험 실행', '로그인 뒤에 해요') +
    step('wait', '공용 브라우저', '로그인 뒤에 해요') +
    '</div>' +
    '<div style="display:flex;gap:8px;margin-top:10px;align-items:center;flex-wrap:wrap"><span class="mk-btn s" style="background:var(--surface)">나중에</span><span class="mk-more" style="margin-left:auto;color:var(--text-2)">자세히 보기 ' + IC.down + '</span></div>' +
    '</div></div>');
  tabsRow.after(card);
})();
