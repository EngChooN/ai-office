// f3 B안 장면1 — 고장 도우미 창: 김버전이 시작 직후 계속 꺼짐(분류 E, 이슈 #23 유형). 점검 결과 + 반복 안내로 [문제 알리기]를 앞으로, [자세히 보기] 펼침
(function () {
  var detail =
    '<div class="mk-row" style="margin-bottom:10px">' + av('김버전', 44) + '<div><div style="font-weight:700;font-size:17px">김버전이 시작 직후 계속 꺼져요</div><div class="mk-s mk-muted">오늘 35번 · 마지막 12:26 · 연결 표시는 "준비됨"이었어요</div></div></div>' +
    '<div class="mk-banner" style="padding:12px 16px"><div class="lbl">같은 문제가 계속돼요</div><div style="margin-top:2px">프로그램 파일이 깨졌거나 설정이 맞지 않을 수 있어요. 복구해도 안 되면 문제 알리기로 보내 주세요. 고칠 수 있어요.</div></div>' +
    '<div class="mk-sec" style="margin-top:14px">연결 점검 결과</div><div class="mk-card" style="padding:4px 14px">' +
    step('ok', '인터넷', '연결돼 있어요') +
    step('ok', '직원 프로그램', '이 컴퓨터에 있어요') +
    step('ok', '로그인', 'GPT 계정에 로그인돼 있어요') +
    step('bad', '짧은 시험 실행', '시작하자마자 꺼졌어요') +
    step('ok', '공용 브라우저', '아무도 쓰지 않아요') +
    '</div>' +
    '<div class="mk-sec" style="display:flex;align-items:center;gap:4px">자세히 보기 ' + IC.down + '</div>' +
    '<div class="mk-card mk-s" style="font-family:ui-monospace,Menlo,monospace;color:var(--text-2);padding:10px 14px;line-height:1.6">종료 번호 1 · 12:26:04<br>마지막 기록: 설정 파일을 읽지 못함 (/Users/●●●/.codex)<br><span style="font-family:inherit">이메일·키·사용자 이름은 가렸어요</span></div>';
  var foot = PH
    ? '<span class="mk-btn p" style="width:100%">문제 알리기 (자료 첨부)</span><span class="mk-btn" style="flex:1">프로그램 복구</span><span class="mk-btn" style="flex:1">다시 점검</span>'
    : '<span class="mk-btn p">문제 알리기 (자료 첨부)</span><span class="mk-btn">프로그램 복구</span><span class="mk-btn t">다시 점검</span>';
  doctor(0, detail, foot);
})();
