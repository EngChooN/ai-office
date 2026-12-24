// f2 B안 장면1 — 매뉴얼실 안 '능력' 칸. 왼쪽 목록(살펴보는 중·가져온 것·연결한 서비스) + 오른쪽 살펴보기 결과(검사 6가지 신호등 표)
// 체크칸을 누른 뒤 [설치]가 켜진 상태. 폰은 목록에서 눌러 밀려 들어온 전체 화면
(function () {
  var verdict = '<div class="mk-banner" style="display:flex;gap:12px;align-items:flex-start"><span style="color:var(--err);flex:none">' + IC.stop + '</span><div><div class="tt">설치 전에 확인이 필요해요</div>' +
    '<div class="mk-s" style="margin-top:2px;color:var(--text-2)">살펴본 6가지 중 <b style="color:var(--err)">위험 1</b> · <b style="color:var(--wait)">주의 2</b> · <b style="color:var(--ok)">괜찮아요 3</b></div></div></div>';
  var checks = '<div class="mk-sec" style="margin-top:18px">살펴본 결과</div>' +
    risk('red', '컴퓨터에서 직접 실행되는 프로그램이 들어 있어요', '설치 파일 2개') +
    risk('yel', '비밀번호나 키를 넣으라고 해요. 출처를 확인하세요') +
    risk('yel', '처음 보는 곳에서 가져왔어요', 'github.com/hana-lab/meeting-report') +
    risk('ok', '파일을 지우는 내용은 없어요') +
    risk('ok', '파일 이름과 위치가 안전해요') +
    risk('ok', '용량이 적당해요 (120KB)');
  var can = '<div class="mk-sec" style="margin-top:18px">할 수 있는 일</div><div class="mk-muted">회의 녹음 글에서 결정·할 일을 뽑아 회사 보고서 양식으로 써요</div>';
  var who = '<div class="mk-sec" style="margin-top:18px">누가 · 어디에</div><div class="mk-seg"><span class="on">고른 직원 · 정리드, 김버전</span><span class="on">내 계정 전체</span><span>바꾸기</span></div>';
  var agree = '<div class="mk-chk"><span class="mk-box on">' + IC.check + '</span><div style="font-weight:600">위험 내용을 읽었고 그래도 쓰겠어요</div></div>';
  if (PH) {
    fullPage('회의록 보고서 만들기', '링크로 가져옴 · 파일 12개', verdict + checks + can,
      agree + '<div style="display:flex;gap:10px;margin-top:12px"><span class="mk-btn" style="flex:1">설치 안 함</span><span class="mk-btn p" style="flex:1">설치</span></div>');
    return;
  }
  function item(icon, bg, name, chips, sel) {
    return '<div class="mk-li' + (sel ? ' sel' : '') + '"><span class="mk-logo" style="background:' + bg + ';width:36px;height:36px;font-size:15px">' + icon + '</span><div style="flex:1;min-width:0"><div style="font-weight:600">' + name + '</div><div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:3px">' + chips + '</div></div><span class="mk-muted">' + IC.chev + '</span></div>';
  }
  var left = '<div class="mk-tabs"><span class="mk-tab">매뉴얼 2</span><span class="mk-tab on">능력 5</span><span class="mk-tab">지식</span></div>' +
    '<div class="mk-grp">살펴보는 중 1 <small>설치 전이에요</small></div>' +
    item(IC.book, '#5B4BD6', '회의록 보고서 만들기', '<span class="mk-chip red">위험 1</span><span class="mk-chip yel">주의 2</span>', true) +
    '<div class="mk-grp">가져온 업무 방법 2 <small>직원이 써요</small></div>' +
    item(IC.book, '#0B6DA1', '주간 보고 정리', '<span class="mk-chip">가져옴</span><span class="mk-chip ok">괜찮아요</span>') +
    item(IC.book, '#1B7A34', '엑셀 표 다듬기', '<span class="mk-chip">가져옴</span><span class="mk-chip blue">클로드 직원만</span>') +
    '<div class="mk-grp">연결한 서비스 2 <small>로그인해 둔 곳</small></div>' +
    item('N', '#191919', '노션', '<span class="mk-chip ok">연결됨</span>') +
    item('G', '#24292F', '깃허브', '<span class="mk-chip red">다시 로그인이 필요해요</span>') +
    '<div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap"><span class="mk-btn s">' + IC.plus + '링크·파일·폴더로</span><span class="mk-btn s">' + IC.plus + '서비스 연결</span></div>';
  var right = '<div class="mk-s mk-muted">능력 › 살펴보는 중</div><div style="font-size:22px;font-weight:700;margin:4px 0 2px">회의록 보고서 만들기</div>' +
    '<div class="mk-s mk-muted" style="margin-bottom:14px">링크로 가져옴 · 파일 12개 · 아직 직원에게 넣지 않았어요</div>' +
    '<div style="display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:24px"><div>' + verdict + checks + '</div><div>' + can + who +
    '<div style="margin-top:22px">' + agree + '</div><div style="display:flex;gap:10px;margin-top:14px"><span class="mk-btn p">설치</span><span class="mk-btn">설치 안 함</span></div></div></div>';
  manualsPage(left, right);
})();
