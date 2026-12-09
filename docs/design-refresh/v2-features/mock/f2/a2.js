// f2 A안 장면2 — [능력 추가] 창 ② 서비스 연결 탭: 카드 격자. 1차 3개(노션·깃허브·Linear)만 연결 가능, 나머지는 준비 중
(function () {
  var head = '<div style="margin-top:14px" class="mk-tabs"><span class="mk-tab">업무 방법 가져오기</span><span class="mk-tab on">서비스 연결</span></div>' +
    '<div class="mk-s mk-muted" style="margin-top:12px">서비스에 로그인해 두면 직원이 대신 찾고, 쓰고, 정리해요</div>';
  function card(logo, bg, name, what, state) {
    var st = {
      on: '<span class="mk-chip ok">' + IC.check + ' 연결됨</span>',
      relog: '<span class="mk-chip red">다시 로그인이 필요해요</span>',
      new: '<span class="mk-chip">연결 안 됨</span>',
      soon: '<span class="mk-chip">준비 중</span>',
    }[state];
    var btn = {
      on: '<span class="mk-btn s">연결 점검</span>' + (PH ? '' : '<span class="mk-btn s t">연결 끊기</span>'),
      relog: '<span class="mk-btn s p">다시 로그인</span>',
      new: '<span class="mk-btn s p">로그인하고 연결</span>',
      soon: '',
    }[state];
    return '<div class="mk-card" style="display:flex;flex-direction:column;gap:8px;' + (state === 'soon' ? 'opacity:.6;' : '') + (state === 'relog' ? 'box-shadow:inset 0 0 0 1.5px var(--err);' : '') + '">' +
      '<div class="mk-row" style="gap:10px"><span class="mk-logo" style="background:' + bg + ';width:36px;height:36px;font-size:16px">' + logo + '</span><div style="min-width:0;flex:1"><div style="font-weight:700">' + name + '</div>' + st + '</div></div>' +
      '<div class="mk-s mk-muted">' + what + '</div>' + (btn ? '<div style="display:flex;gap:6px;flex-wrap:wrap">' + btn + '</div>' : '') + '</div>';
  }
  var cards = [
    card('N', '#191919', '노션', '문서 찾기 · 페이지 쓰기 · 할 일 표 정리', 'on'),
    card('G', '#24292F', '깃허브', '프로그램 저장소 보기 · 할 일 올리기', 'relog'),
    card('L', '#5E6AD2', 'Linear', '업무 표 찾기 · 새 업무 올리기 · 상태 바꾸기', 'new'),
    card('M', '#D93025', '지메일', '받은 메일 찾기 · 답장 초안 쓰기', 'soon'),
    card('D', '#1E8E3E', '구글 드라이브', '파일 찾기 · 내용 읽기', 'soon'),
    card('C', '#1A73E8', '구글 캘린더', '일정 보기 · 일정 잡기', 'soon'),
    card('S', '#611F69', '슬랙', '대화 찾기 · 메시지 초안 쓰기', 'soon'),
    card('F', '#A259FF', 'Figma', '디자인 파일 보기', 'soon'),
    card('A', '#0C66E4', '아틀라시안', '지라 업무 · 컨플루언스 문서 찾기', 'soon'),
  ].join('');
  var body = '<div style="display:grid;grid-template-columns:repeat(' + (PH ? 2 : 3) + ',minmax(0,1fr));gap:10px">' + cards + '</div>';
  var foot = '<span class="mk-more">목록에 없는 서비스 직접 연결 (고급) ' + IC.chev + '</span><span class="mk-s mk-muted" style="margin-left:auto">로그인 정보는 이 컴퓨터에만 저장돼요</span>';
  dialog({ title: '직원 능력 추가', w: 920, head: head, body: body, foot: foot });
})();
