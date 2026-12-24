// f3 B안 장면2 — 고장 도우미 창: 한리뷰가 공용 브라우저를 기다림(분류 G, 이슈 #22 유형). 쥐고 있는 직원이 쉬는 중이라 [풀기] 제안
(function () {
  var detail =
    '<div class="mk-row" style="margin-bottom:12px">' + av('한리뷰', 44) + '<div><div style="font-weight:700;font-size:17px">한리뷰가 브라우저를 기다리고 있어요</div><div class="mk-s mk-muted">12:09부터 · 로그인한 공용 브라우저는 한 번에 한 명만 써요</div></div></div>' +
    '<div class="mk-banner yel" style="padding:16px">' +
    '<div class="mk-row" style="gap:10px;flex-wrap:wrap"><span style="display:flex;align-items:center;gap:6px;font-weight:600">' + av('김버전', 32) + '김버전</span><span class="mk-chip">쉬는 중</span><span class="mk-muted mk-s">이 브라우저를 아직 잡고 있어요</span></div>' +
    '<div class="tt" style="margin-top:10px">김버전은 지금 쉬고 있어요. 풀어 줄까요?</div>' +
    '<div class="mk-s" style="color:var(--text-2);margin-top:2px">풀면 한리뷰가 바로 브라우저를 써요. 김버전이 다시 일할 땐 차례를 기다려요.</div>' +
    '<div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><span class="mk-btn s p">김버전에게서 풀기</span><span class="mk-btn s" style="background:var(--surface)">잠시 뒤 다시</span></div></div>' +
    '<div class="mk-sec" style="margin-top:16px">연결 점검 결과</div><div class="mk-card" style="padding:4px 14px">' +
    step('ok', '인터넷', '연결돼 있어요') +
    step('ok', '직원 프로그램', '이 컴퓨터에 있어요') +
    step('ok', '로그인', '클로드 계정에 로그인돼 있어요') +
    step('bad', '공용 브라우저', '쉬는 직원(김버전)이 잡고 있어요') +
    '</div>';
  var foot = '<span class="mk-more" style="color:var(--text-2)">자세히 보기 ' + IC.down + '</span><span class="mk-btn t" style="margin-left:auto">문제 알리기</span><span class="mk-btn">닫기</span>';
  doctor(1, detail, foot);
})();
