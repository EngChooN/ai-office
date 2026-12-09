// f3 A안 장면1 — 업무 카드 안 안내 띠: 김버전이 멈춤(분류 D 강제 종료, #22 유형). 띠 안에 원인·버튼 3개·[자세히 보기]
(function () {
  var d = document.querySelector('[role=dialog]');
  if (!d) return;
  // 상태 꼬리표 '검토' → '멈춤'
  var chip = [...d.querySelectorAll('span,div')].find(function (e) { return e.children.length === 0 && e.textContent.trim() === '검토'; });
  if (chip) { chip.textContent = '멈춤'; chip.style.background = 'var(--err-bg)'; chip.style.color = 'var(--err)'; }
  var meta = [...d.querySelectorAll('span,div,p')].find(function (e) { return e.children.length === 0 && /보고 도착/.test(e.textContent); });
  if (meta) meta.textContent = '· 12:09 멈춤';
  var head = d.children[1];
  var b = h('<div class="mk" style="padding:14px 24px 0' + (PH ? ';padding:12px 16px 0' : '') + '"><div class="mk-banner">' +
    '<div style="display:flex;gap:10px;align-items:flex-start"><span style="color:var(--err);flex:none;margin-top:1px">' + IC.stop + '</span><div style="flex:1;min-width:0">' +
    '<div class="lbl">직원이 멈췄어요 · 원인 찾음</div>' +
    '<div class="tt" style="margin-top:2px">직원 프로그램이 도중에 꺼졌어요</div>' +
    '<div style="color:var(--text-2);margin-top:2px">컴퓨터를 끄거나 보안 프로그램이 막았을 수 있어요. 하던 일은 그대로 남아 있어요.</div>' +
    '<div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap;align-items:center"><span class="mk-btn s p">다시 시작</span><span class="mk-btn s" style="background:var(--surface)">연결 점검</span><span class="mk-btn s t">문제 알리기</span>' +
    '<span class="mk-more" style="margin-left:auto;color:var(--text-2)">자세히 보기 ' + IC.down + '</span></div>' +
    '</div></div></div></div>');
  head.after(b);
})();
