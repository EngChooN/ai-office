// f3 B안 공용 — 따로 뜨는 '고장 도우미' 창. 왼쪽 멈춘 직원 목록 + 오른쪽 진단(폰은 위 직원 고르기 + 진단 시트)
function doctor(selIdx, detail, foot) {
  var people = [
    ['김버전', '시작 직후 계속 꺼져요', 'red', '35번'],
    ['한리뷰', '브라우저 기다리는 중', 'yel', ''],
    ['정리드', '로그인이 풀렸어요', 'red', ''],
  ];
  var list;
  if (PH) {
    list = '<div style="display:flex;gap:6px;margin-bottom:12px;overflow:hidden">' + people.map(function (p, i) {
      return '<span class="mk-chip' + (i === selIdx ? ' blue' : '') + '" style="padding:4px 10px 4px 4px;font-size:13.5px' + (i === selIdx ? ';box-shadow:inset 0 0 0 1.5px var(--primary)' : '') + '">' + av(p[0], 24) + p[0] + '</span>';
    }).join('') + '</div>';
    dialog({ title: '고장 도우미', sub: '멈춘 직원 3명 · 원인을 찾아 고칠 수 있게 도와요', body: list + detail, foot: foot });
    return;
  }
  list = people.map(function (p, i) {
    return '<div class="mk-li' + (i === selIdx ? ' sel' : '') + '" style="padding:10px 12px">' + av(p[0]) + '<div style="flex:1;min-width:0"><div style="font-weight:600">' + p[0] + '</div>' +
      '<div class="mk-s" style="color:var(--' + (p[2] === 'red' ? 'err' : 'wait') + ')">' + (p[2] === 'red' ? '멈춤' : '기다림') + ' · ' + p[1] + '</div></div></div>';
  }).join('') + '<div style="margin-top:auto;padding:12px 4px 0"><span class="mk-btn s" style="width:100%">전체 연결 점검</span></div>';
  dialog({
    title: '고장 도우미', sub: '멈춘 직원 3명 · 원인을 찾아 고칠 수 있게 도와요', w: 980,
    body: '<div style="display:grid;grid-template-columns:260px minmax(0,1fr);gap:20px;min-height:0"><div style="display:flex;flex-direction:column;border-right:1px solid var(--line);padding-right:16px">' + list + '</div><div>' + detail + '</div></div>',
    foot: foot,
  });
}
