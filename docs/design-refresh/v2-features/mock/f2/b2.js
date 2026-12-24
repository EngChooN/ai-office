// f2 B안 장면2 — 매뉴얼실 '능력' 칸의 서비스 연결: 왼쪽은 상태별 목록(연결됨·다시 로그인·연결할 수 있어요·준비 중), 오른쪽은 노션 자세히(권한·쓰기 전 묻기)
// 폰은 상태별 목록 전체 화면
(function () {
  function row(logo, bg, name, what, right, sel, dim) {
    return '<div class="mk-li' + (sel ? ' sel' : '') + '" style="' + (dim ? 'opacity:.6;' : '') + 'padding:10px 12px"><span class="mk-logo" style="background:' + bg + ';width:36px;height:36px;font-size:15px">' + logo + '</span>' +
      '<div style="flex:1;min-width:0"><div style="font-weight:600">' + name + '</div><div class="mk-s mk-muted">' + what + '</div></div>' + right + '</div>';
  }
  var list =
    '<div class="mk-grp">연결됨 1</div>' +
    row('N', '#191919', '노션', '문서 찾기 · 페이지 쓰기', '<span class="mk-chip ok">' + IC.check + ' 정상</span>', !PH) +
    '<div class="mk-grp">다시 로그인이 필요해요 1</div>' +
    row('G', '#24292F', '깃허브', '로그인이 풀렸어요 · 어제 18:20', '<span class="mk-btn s p">다시 로그인</span>') +
    '<div class="mk-grp">연결할 수 있어요 1</div>' +
    row('L', '#5E6AD2', 'Linear', '업무 표 찾기 · 새 업무 올리기', '<span class="mk-btn s">연결</span>') +
    '<div class="mk-grp">준비 중 6 <small>곧 열려요</small></div>' +
    row('M', '#D93025', '지메일 · 구글 드라이브 · 구글 캘린더', '구글 로그인만으로 되게 준비하고 있어요', '', false, true) +
    row('S', '#611F69', '슬랙 · Figma · 아틀라시안', '회사 관리자 허락이 필요해서 준비 중이에요', '', false, true) +
    '<div style="padding:12px 6px 0"><span class="mk-more">목록에 없는 서비스 직접 연결 (고급) ' + IC.chev + '</span></div>';
  if (PH) {
    fullPage('서비스 연결', '로그인해 두면 직원이 대신 찾고, 쓰고, 정리해요', list);
    return;
  }
  var left = '<div class="mk-tabs"><span class="mk-tab">매뉴얼 2</span><span class="mk-tab on">능력 5</span><span class="mk-tab">지식</span></div>' +
    '<div class="mk-tabs" style="margin-top:12px;display:flex"><span class="mk-tab" style="flex:1;text-align:center">업무 방법 3</span><span class="mk-tab on" style="flex:1;text-align:center">서비스 2</span></div>' + list;
  var right = '<div class="mk-s mk-muted">능력 › 서비스 › 노션</div>' +
    '<div class="mk-row" style="margin:8px 0 14px"><span class="mk-logo" style="background:#191919;width:52px;height:52px;font-size:22px;border-radius:15px">N</span><div><div style="font-size:22px;font-weight:700">노션</div>' +
    '<div class="mk-s" style="color:var(--ok);font-weight:600;display:flex;align-items:center;gap:4px">' + IC.check + ' 연결됨 · 오늘 09:12 점검 결과 정상</div></div></div>' +
    '<div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:24px"><div>' +
    '<div class="mk-sec">노션으로 시킬 수 있는 일</div><div class="mk-card"><div>· 회의록·기획서 페이지 찾아 읽기</div><div>· 새 페이지 쓰기, 할 일 표 정리</div><div>· 다 한 일을 표에 체크하기</div></div>' +
    '<div class="mk-sec">허락한 것</div>' +
    risk('ok', '읽기', '페이지와 표를 볼 수 있어요') +
    risk('yel', '쓰기 포함', '직원이 페이지를 고치거나 새로 만들 수도 있어요') +
    '</div><div>' +
    '<div class="mk-sec">쓰기 전에</div><div class="mk-card"><div class="mk-row" style="align-items:center"><div style="flex:1;min-width:0"><div style="font-weight:600">고치기 전에 항상 물어보기</div><div class="mk-s mk-muted">결재함에서 허락을 받고 써요</div></div><span class="mk-tog on"></span></div></div>' +
    '<div class="mk-sec">누가 쓰나요</div><div class="mk-seg"><span class="on">전체 직원</span><span>고른 직원</span></div>' +
    '<div style="display:flex;gap:10px;margin-top:24px;flex-wrap:wrap"><span class="mk-btn">연결 점검</span><span class="mk-btn" style="color:var(--err)">연결 끊기</span></div>' +
    '<div class="mk-s mk-muted" style="margin-top:10px">연결을 끊으면 이 컴퓨터에 저장된 노션 로그인 정보를 지워요</div></div></div>';
  manualsPage(left, right);
})();
