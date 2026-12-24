// f2 A안 장면1 — [능력 추가] 창 ① 업무 방법 가져오기 → 2단계 살펴보기(승인) 화면. 위험 1·주의 2라 체크해야 [설치]가 켜짐
(function () {
  var head = '<div style="margin-top:14px" class="mk-tabs"><span class="mk-tab on">업무 방법 가져오기</span><span class="mk-tab">서비스 연결</span></div>' +
    '<div class="mk-s mk-muted" style="margin-top:12px;display:flex;align-items:center;gap:6px;flex-wrap:wrap"><span>1 가져오기</span>' + IC.chev + '<b style="color:var(--text)">2 살펴보고 설치</b></div>';
  var summary =
    '<div class="mk-card"><div class="mk-row"><span class="mk-logo" style="background:#5B4BD6">' + IC.book + '</span><div style="min-width:0"><div style="font-weight:700;font-size:16px">회의록 보고서 만들기</div>' +
    '<div class="mk-s mk-muted">회의 기록을 받아 정해진 양식의 보고서로 정리해요</div></div></div>' +
    '<div class="mk-s mk-muted" style="margin-top:10px">링크로 가져옴 · github.com/hana-lab/meeting-report · 파일 12개</div></div>' +
    '<div class="mk-sec">할 수 있는 일</div>' +
    '<div class="mk-card" style="padding:12px 16px"><div>· 회의 녹음 글을 읽고 결정·할 일을 뽑아요</div><div>· 회사 보고서 양식(제목·요약·다음 할 일)에 맞춰 써요</div><div>· 다 쓰면 보고·결과물에 올려요</div></div>';
  var risks =
    '<div class="mk-sec">조심할 점 <span class="mk-chip red" style="margin-left:6px">위험 1</span> <span class="mk-chip yel">주의 2</span></div>' +
    risk('red', '컴퓨터에서 직접 실행되는 프로그램이 들어 있어요', '설치 파일 2개 · 직원이 이 프로그램을 실행할 수 있어요') +
    risk('yel', '비밀번호나 키를 넣으라고 해요. 출처를 확인하세요') +
    risk('yel', '처음 보는 곳에서 가져왔어요');
  var who =
    '<div class="mk-sec">누가 쓰나요</div><div class="mk-seg"><span>전체 직원</span><span class="on">고른 직원 · 정리드, 김버전</span></div>' +
    '<div class="mk-sec">어디에 둘까요</div><div class="mk-seg"><span class="on">내 계정 전체</span><span>이 프로젝트만</span></div>';
  var body = PH
    ? summary + risks + who
    : '<div style="display:grid;grid-template-columns:1fr 1fr;gap:24px"><div>' + summary + who + '</div><div>' + risks + '</div></div>';
  var foot =
    '<div class="mk-chk" style="flex:1 1 260px;min-width:0"><span class="mk-box"></span><div><div style="font-weight:600">위험 내용을 읽었고 그래도 쓰겠어요</div><div class="mk-s mk-muted">설치를 누르기 전엔 직원에게 아무것도 넣지 않아요</div></div></div>' +
    '<div style="display:flex;gap:10px;margin-left:auto' + (PH ? ';width:100%' : '') + '"><span class="mk-btn"' + (PH ? ' style="flex:1"' : '') + '>뒤로</span><span class="mk-btn off"' + (PH ? ' style="flex:1"' : '') + '>설치</span></div>';
  dialog({ title: '직원 능력 추가', w: 920, head: head, body: body, foot: foot });
})();
