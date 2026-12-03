// 보고서의 페이지·상황 목록 (세 안 공통). inventory.md 1·2·6·7번 표 기준.
// 상황 id는 S 의 열쇠를 쓰고, 창·안내 페이지는 자기 상황 목록을 따로 적는다.
// 이 파일을 고치면 세 안 모두 같은 칸을 채워야 한다(check.mjs가 빈칸을 찾는다).
window.MANIFEST = (() => {
  const S = {
    empty: '비어 있음', loading: '불러오는 중', progress: '진행 중', waiting: '승인 대기',
    done: '완료', error: '오류·실패', long: '글이 아주 긺', many: '항목이 아주 많음'
  };
  const ALL = Object.keys(S);
  const std = (ids) => ids.map((id) => [id, S[id]]);
  const without = (...drop) => std(ALL.filter((id) => !drop.includes(id)));

  const groups = [
    ['자주 쓰는 화면', [
      ['today', '오늘의 업무(첫 화면)', std(ALL), '사무실 첫 화면 자리. 처리 대기 → 이어서 하기 → 진행 중 → 최근 결과'],
      ['office', '사무실 보기(지도·꾸미기)', std(ALL), '사무실 지도, 층 이동, 꾸미기 서랍'],
      ['inbox', '결재함', std(ALL), '처리 대기와 완료·보관을 나눠 봄'],
      ['chat', '대화(단체방)', std(ALL), '실제 팀 단체방: 지시 → 기획안·배정 → 보고·결재 → 종합 보고, 모두 방 안에서'],
      ['staff-panel', '직원 패널(대화·결재)', std(ALL), '직원을 누르면 열리는 패널'],
      ['board', '업무 보드', std(ALL), '할 일 / 진행 중 / 검토 / 완료'],
      ['staff', '직원 목록', std(ALL), '직원 카드·상태'],
      ['secretary', '비서(+빠른 비서 ⌘K)', std(ALL), '비서 화면과 확인 카드']
    ]],
    ['기록·결과', [
      ['results', '보고·결과물', without('progress', 'waiting'), '결과 한곳 보기'],
      ['report', '하루 기록(보고)', without('waiting'), '날짜별 하루 기록'],
      ['payroll', '비용(급여)', without('waiting', 'long'), 'AI 사용 비용']
    ]],
    ['회사 운영', [
      ['org', '직원·조직(팀 구성)', std(ALL), '팀·프로젝트 카드'],
      ['meeting', '회의', std(ALL), '진행 중 / 지난 회의 / 새 회의'],
      ['quickchat', '빠른 대화', std(ALL), '가벼운 1:1 질문 방'],
      ['schedule', '일정(예약 업무)', without('waiting'), '정해진 시간에 하는 일'],
      ['manuals', '매뉴얼', without('progress', 'waiting'), '매뉴얼실'],
      ['knowledge', '지식', without('progress', 'waiting'), '회사 지식 창고'],
      ['staff-tools', '직원 도구·바뀐 파일·소개', without('waiting'), '직원 패널의 나머지 탭'],
      ['shop', '상점', std(ALL), '물건·미션·내역'],
      ['settings', '설정', std(['loading', 'done', 'error']), '일반 / AI·업무 / 사무실 / 연결'],
      ['updates', '업데이트 소식', std(ALL), '새 버전·바뀐 점']
    ]],
    ['틀·창·안내', [
      ['shell', '공통 틀(메뉴·알림·연결)', std(ALL), '위 막대·메뉴·알림·연결 끊김'],
      ['dlg-hire', '창: 직원 추가·마켓·내보내기', [
        ['step1', '직원 추가 1단계(직무)'], ['step2', '2단계(AI 연결)'], ['step3', '3단계(첫 일)'],
        ['checking', '연결 확인 중'], ['notlinked', '연결 안 됨'], ['market', '직원 마켓'],
        ['market-fail', '마켓 추가 실패'], ['export', '직원 내보내기']
      ], '위 막대 "직원 추가" 등'],
      ['dlg-work', '창: 업무 카드·결과물·되돌리기', [
        ['card', '업무 카드 상세'], ['plan', '기획 확인 대기'], ['subtasks', '하위 업무 많음'],
        ['waitlist', '대표 응답을 기다리는 일'], ['artifact', '결과물 상세'], ['viewer-loading', '결과물 보기 불러오는 중'],
        ['viewer-error', '결과물 열기 실패'], ['revert', '작업 전으로 되돌리기']
      ], '업무 보드·결과물·바뀐 파일에서 여는 창'],
      ['dlg-team', '창: 회의 결과·팀·단체방·빠른 대화', [
        ['meeting-result', '회의 결과 고르기'], ['meeting-long', '회의 결과(긴 회의록)'], ['team-new', '팀 만들기(단계)'],
        ['team-fail', '팀 만들기 실패'], ['assign', '팀에 일 시키기'], ['assign-noleader', '일 시키기(리더 없음)'],
        ['room-new', '단체방 만들기'], ['quick-start', '빠른 대화 시작(로그인 필요)'], ['quick-manage', '빠른 대화 관리(많음)']
      ], '회의·조직·대화에서 여는 창'],
      ['dlg-knowhow', '창: 매뉴얼·지식·연결 도구', [
        ['manual-new', '새 매뉴얼(초안 쓰는 중)'], ['manual-edit', '매뉴얼 편집기'], ['manual-warn', '빈칸 경고·안 저장 닫기'],
        ['manual-who', '쓸 사람 고르기'], ['knowledge-edit', '지식 남기기'], ['knowledge-fail', '지식 저장 실패'],
        ['tool-add', '연결 도구 추가'], ['tool-error', '연결 도구 오류']
      ], '매뉴얼실·지식·직원 도구에서 여는 창'],
      ['dlg-system', '창: 새 버전·폰 연결·기기·기타', [
        ['new-version', '새 버전 안내'], ['update-confirm', '업데이트 확인'], ['whats-new', '새로워진 점'],
        ['levelup', '레벨업'], ['phone-changed', '휴대폰 연결이 바뀌었어요'], ['pc-switch', 'PC 바꾸기 메뉴'],
        ['device-wizard', '기기 추가 마법사'], ['scene-export', '장면 내보내기(녹화 중)'], ['demoday', '데모데이 발표장'],
        ['feedback', '피드백 오류 창'], ['help', '도움말 서랍'], ['path-sheet', '경로 입력 시트']
      ], '상황별로 자동으로 뜨거나 버튼으로 여는 창'],
      ['onboarding', '첫 실행·안내', [
        ['welcome', '환영'], ['account', 'AI 계정 연결'], ['account-fail', '계정 확인 실패'],
        ['practice-pick', '연습 고르기'], ['practice-run', '연습 진행(안내 상자)'], ['practice-done', '해냈어요'],
        ['tour', '화면 둘러보기'], ['hint', '처음 힌트'], ['empty-office', '빈 사무실 띠'],
        ['account-banner', 'AI 계정 권유 띠'], ['alert-line', '요금제·문제 알림 줄']
      ], '처음 켤 때와 도움말'],
      ['phone-app', '폰 앱 연결(QR·PC 고르기)', [
        ['qr', 'QR 찍기'], ['pick-pc', 'PC 고르기'], ['connecting', '연결 중'], ['fail', '연결 실패']
      ], '폰 앱 시작 화면(안드로이드). 구성은 추정']
    ]]
  ];

  const pages = [];
  for (const [group, list] of groups) {
    for (const [id, label, states, note] of list) pages.push({ id, label, group, note, states: states.map(([sid, slabel]) => ({ id: sid, label: slabel })) });
  }
  return {
    widths: [390, 820, 1400],
    heights: { 390: 844, 820: 1180, 1400: 900 },
    plans: [
      { id: 'a', name: 'A 오늘의 데스크' },
      { id: 'b', name: 'B 함께 일하는 라운지' },
      { id: 'c', name: 'C 픽셀 컨트롤룸' }
    ],
    pages
  };
})();
