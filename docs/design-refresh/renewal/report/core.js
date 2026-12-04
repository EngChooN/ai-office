// 칸 하나(안 × 페이지 × 상황)를 그리는 공통 실행 코드. A안(a/)이 쓴다.
// 페이지 파일은 R.page('id', { 상황id: () => html, ... }) 로 등록만 한다.
// 그리기: R.render(pageId, stateId) → document.body 를 채우고, 높이를 부모 창에 알린다.
window.R = window.R || {};
(() => {
  const R = window.R;
  R.pages = R.pages || {};
  R.page = (id, states) => { R.pages[id] = Object.assign(R.pages[id] || {}, states); };

  // 그림: 빌드본은 window.ASSETS(데이터 주소), 개발본은 report/assets/ 파일
  R.asset = (name) => (window.ASSETS && window.ASSETS[name]) || `assets/${name}`;

  R.render = (pageId, stateId) => {
    const page = R.pages[pageId];
    const fn = page && page[stateId];
    document.documentElement.dataset.page = pageId;
    document.documentElement.dataset.state = stateId;
    if (!fn) {
      document.body.innerHTML = `<div class="r-missing">이 칸은 아직 없어요<br><small>${pageId} · ${stateId}</small></div>`;
      document.body.dataset.missing = '1';
    } else {
      if (R._toasts) R._toasts.length = 0;
      document.body.innerHTML = fn();
      R.alignMsgStart();
    }
    R.reportHeight();
  };

  // 폰: data-msg-start 목록은 처음 열 때 맨 위에서 잘린 메시지의 시작점(얼굴·이름)부터 보이게 맞춘다
  R.alignMsgStart = () => {
    if (!matchMedia('(max-width:767px)').matches) return;
    for (const box of document.querySelectorAll('[data-msg-start]')) {
      const top = box.getBoundingClientRect().top;
      const cut = [...box.firstElementChild.children].find((el) => { const b = el.getBoundingClientRect(); return b.top < top && b.bottom > top; });
      if (cut) box.scrollTop -= top - cut.getBoundingClientRect().top;
    }
  };

  R.reportHeight = () => {
    const send = () => {
      const h = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight);
      try { parent.postMessage({ type: 'r-height', id: window.FRAME_ID, h }, '*'); } catch (e) { /* 단독으로 열었을 때 */ }
    };
    send();
    setTimeout(send, 60);
    window.addEventListener('load', send);
  };

  // 개발본: frame.html?k=a&p=inbox&s=empty
  R.boot = () => {
    const q = new URLSearchParams(location.search);
    const p = window.FRAME_PAGE || q.get('p');
    const s = window.FRAME_STATE || q.get('s');
    window.FRAME_ID = window.FRAME_ID || q.get('id');
    R.render(p, s);
  };
})();
