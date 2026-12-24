// A · 지식 창고. 종류 탭(전체/배운 점/피드백/결정) + 찾기 → 지식 목록 + 읽기 상세 + (넓은 PC) 태그·매뉴얼 바로가기.
// 폰: 목록 1칸(저장 직후·긴 글은 상세 화면) / 태블릿: 목록 42% + 상세 / PC: 목록 320 + 상세 (+ 넓은 PC 240)
(() => {
  const { ic, face, badge, btn, tabs, empty, toast, NAME } = R;

  const CSS = `<style>
    .knowledge-kind{display:inline-flex;align-items:center;height:24px;padding:0 10px;border-radius:999px;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);font-weight:600;white-space:nowrap}
    .knowledge-kind.learn{background:var(--sel);color:var(--press)}
    .knowledge-kind.fb{background:var(--waitbg);color:var(--wait)}
    .knowledge-kind.dec{background:var(--okbg);color:var(--ok)}
    .knowledge-tags{display:flex;flex-wrap:wrap;gap:6px}
    .knowledge-tags span{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);padding:3px 10px;border-radius:999px;background:var(--fill);color:var(--text);overflow-wrap:anywhere;max-width:100%}
    .knowledge-sum{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted);margin-top:4px}
    .knowledge-search{display:flex;gap:8px;align-items:center;flex-wrap:wrap;min-width:0}
    .knowledge-search .inp{flex:1 1 220px;max-width:420px}
  </style>`;

  const KIND = { learn: ['learn', '배운 점'], fb: ['fb', '피드백'], dec: ['dec', '결정'] };
  const kind = (k) => `<span class="knowledge-kind ${KIND[k][0]}">${KIND[k][1]}</span>`;
  // { id, k, t, sum, by, when }
  const KN = [
    { id: 'refund', k: 'dec', t: '환불 문구는 법무 확인 뒤에 쓴다', sum: '고객 안내에 환불 조건을 쓸 때는 법무 확인을 먼저 받기로 했어요.', by: 'me', when: '오늘' },
    { id: 'font', k: 'fb', t: '폰 화면 글자는 너무 작게 줄이지 않기', sum: '대표 피드백: 폰에서 작은 글자는 읽기 어렵다.', by: 'chae', when: '어제' },
    { id: 'log', k: 'learn', t: '서버 로그는 오류 종류별로 먼저 센다', sum: '전체를 읽기 전에 종류별 수를 세면 AI 사용량을 70% 아껴요.', by: 'baek', when: '12월 1일' },
    { id: 'sales', k: 'learn', t: '매출 표는 바뀐 줄만 다시 읽는다', sum: '지난 표와 비교해 바뀐 줄만 읽어도 결과가 같았어요.', by: 'ryu', when: '11월 28일' }
  ];
  const who = (by) => (by === 'me' ? '대표' : NAME[by]);
  const krow = (n, sel) => `<div class="row${sel ? ' sel' : ''}" role="button" tabindex="0">${n.by === 'me' ? `<span class="av" style="width:32px;height:32px;display:flex;align-items:center;justify-content:center;font-size:max(var(--fs-min),12px);font-weight:700;color:var(--press)">대표</span>` : face(n.by, 32)}
      <div class="rm"><div class="rt clamp2"><b>${n.t}</b></div><div class="knowledge-sum clamp2">${n.sum}</div>
        <div class="rmeta">${kind(n.k)}${n.st ? badge(...n.st) : ''}<span>${who(n.by)} · ${n.when}</span></div></div><span class="go">${ic('chev', 16)}</span></div>`;
  const list = (items, sel, o = {}) => `<section class="pane">${tabs([['매뉴얼', null], ['지식', o.n ?? items.length, true]])}
      <div class="sh"><h2>${o.title || '모든 지식'} <span class="n">${o.n ?? items.length}</span></h2><span class="note">${o.note || '최근 것이 위'}</span></div>
      <div class="rows" style="border-top:1px solid var(--line)">${items.map((n) => krow(n, n.id === sel)).join('')}</div>
      ${o.more ? `<div class="pane-pad" style="border-top:1px solid var(--line);padding-top:8px;padding-bottom:8px"><button class="more-link">${o.more}</button></div>` : ''}</section>`;
  const filters = (o = {}) => `<div class="knowledge-search${o.hidePhone ? ' pc-only' : ''}"><div class="inp">${ic('search', 16)}${o.q ? `<span>${o.q}</span>` : '<span class="ph">지식 찾기 (제목·내용·#태그)</span>'}</div>
      ${R.chip(`전체${o.all ? ` ${o.all}` : ''}`, !o.on)}${R.chip(`배운 점${o.learn ? ` ${o.learn}` : ''}`)}${R.chip(`피드백${o.fb ? ` ${o.fb}` : ''}`)}${R.chip(`결정${o.dec ? ` ${o.dec}` : ''}`, o.on === 'dec')}</div>`;

  const detail = (o) => `<section class="pane det">
      <div><div class="crumb">지식 창고 ${ic('chev', 12)} ${o.crumb}</div><h2 class="dt">${o.title}</h2>
        <div class="dmeta">${o.kind}${o.f === 'me' ? '<b>대표</b>' : `${face(o.f, 20)}<b>${NAME[o.f]}</b>`}<span>· ${o.meta}</span>${o.saved || ''}</div>
        ${o.actions ? `<div class="dact pc-only">${o.actions}</div>` : ''}</div>${o.body}</section>`;
  const acts = `${btn('고치기', 'primary', { icon: 'edit' })}${btn('매뉴얼에 넣기')}${btn('지우기', 'ghost', { icon: 'trash' })}`;
  const refundDetail = (o = {}) => detail({
    crumb: '결정', title: '환불 문구는 법무 확인 뒤에 쓴다', kind: kind('dec'), f: 'me', meta: o.meta || '오늘 11:20', saved: o.saved, actions: acts,
    body: `${o.top || ''}<div class="dsec"><h3>내용</h3><div class="quote read">고객 안내 메일이나 상담 화면에 환불 조건을 쓸 때는 법무 확인을 먼저 받아요. 확인 전 초안에는 ‘확인 필요’ 표시를 붙이고, 확인이 끝나면 표시를 지워요.</div></div>
      <div class="dsec"><h3>태그</h3><div class="knowledge-tags"><span>#환불</span><span>#고객안내</span><span>#법무</span></div></div>
      <div class="dsec"><h3>연결 문서</h3><div class="fileline">${ic('file')}<div class="fm"><b>환불 정책 2026.pdf</b><span>사무실 맥북 · 회사 문서 폴더</span></div>${btn('열기', 'ghost')}</div></div>
      <div class="dsec"><h3>쓰이는 곳</h3><div class="small muted">매뉴얼 ‘고객 안내 메일 쓰기’ · 직원 2명이 일할 때 참고해요.</div></div>`
  });
  const aside = (o = {}) => `<div class="aside"><div class="card"><div class="lbl-s">자주 쓰는 태그</div><div class="knowledge-tags">${(o.tags || ['#고객안내 12', '#서버 9', '#디자인 7', '#매출 5', '#법무 3']).map((t) => `<span>${t}</span>`).join('')}</div></div>
      <div class="card"><div class="between"><b>매뉴얼실</b><button class="more-link">매뉴얼 보기 ›</button></div><div class="small muted">자주 쓰는 지식은 매뉴얼 단계로 옮기면 직원이 매번 따라요.</div></div></div>`;

  const head = { active: 'knowledge', title: '지식 창고', sub: '매뉴얼·지식 › 지식 · 배운 점·피드백·결정을 모아 두는 곳 · 예시 자료', actions: btn('＋ 새 지식', 'primary') };
  const page = (o) => CSS + R.shell({ ...head, ...o });

  R.page('knowledge', {
    empty: () => page({
      // 빈 화면: 찾기·태그·예시 칩 대신 시작 버튼 하나 먼저(D11과 같은 위계)
      actions: '',
      body: `<div class="split"><div class="list">
          ${empty({ f: 'ryu', title: '아직 쌓인 지식이 없어요', desc: '직원이 일하며 배운 점과 대표님의 피드백·결정이 여기에 모여요. 예: “환불 문구는 법무 확인 뒤에 쓴다” 같은 결정을 먼저 하나 남겨 보세요.', action: btn('＋ 첫 지식 남기기', 'primary', { lg: true }) })}</div>
        <div class="detail pc-only"><section class="pane det"><h2 class="ctitle">지식을 남기면 여기에 전체 내용이 보여요</h2><p class="muted" style="margin:0">쌓이면 제목·내용·#태그로 찾고, 자주 쓰는 지식은 매뉴얼로 옮길 수 있어요.</p></section></div></div>`
    }),

    loading: () => page({
      body: `${filters()}${R.loading('지식을 불러오는 중…')}<div class="split has-aside"><div class="list"><section class="pane">${tabs([['매뉴얼', null], ['지식', '–', true]])}<div class="sh"><h2>모든 지식</h2></div>${R.skRows(4)}</section></div>
        <div class="detail"><section class="pane det" aria-hidden="true"><span class="sk t"></span><span class="sk l"></span><span class="sk" style="height:120px"></span></section></div>
        <div class="aside"><div class="card"><span class="sk" style="height:80px"></span></div></div></div>`
    }),

    done: () => page({
      back: '지식', phoneTitle: '지식',
      actbar: `${btn('매뉴얼에 넣기', 'secondary', { lg: true })}${btn('고치기', 'primary', { lg: true })}`,
      body: `${filters({ hidePhone: true })}<div class="split has-aside show-detail"><div class="list">${list([{ ...KN[0], st: ['ok', '✓ 방금 저장'] }, ...KN.slice(1)], 'refund', { n: 5 })}</div>
        <div class="detail">${refundDetail({ meta: '방금 14:20', saved: '<span class="saved">✓ 저장했어요 · 14:20</span>', top: `<div class="donebox"><div class="dh">✓ 지식을 저장했어요</div><div class="dd">직원들이 다음 일부터 이 내용을 참고해요. 결정 1건이 늘었어요.</div></div>` })}</div>${aside()}</div>`,
      overlay: toast({ title: '지식을 저장했어요', desc: '결정 · 환불 문구는 법무 확인 뒤에 쓴다' })
    }),

    error: () => page({
      body: `${filters()}<div class="split has-aside"><div class="list"><div class="failbox"><b>! 지식을 불러오지 못했어요</b><div class="small">지식 파일이 있는 사무실 맥북과 연결이 끊겼어요. 남긴 지식은 지워지지 않았어요. 연결을 확인한 뒤 다시 시도해 주세요.</div><div class="dact">${btn('다시 시도', 'primary', { icon: 'retry' })}${btn('기기 연결 보기', 'ghost')}</div></div>
          <section class="pane">${tabs([['매뉴얼', null], ['지식', '–', true]])}<div class="pane-pad small muted">마지막으로 받은 목록(어제 18:00)도 아직 없어요. 다시 시도하면 여기에 채워져요.</div></section></div>
        <div class="detail pc-only"><section class="pane det"><h2 class="ctitle">연결 상태</h2><div class="mrow"><div class="mm"><b>사무실 맥북</b><span class="dev off">연결 끊김 · 1분 전</span></div></div><div class="mrow"><div class="mm"><b>집 PC</b><span class="dev">연결됨 · 지식 파일 없음</span></div></div></section></div>${aside({ tags: ['다시 시도하면 보여요'] })}</div>`,
      overlay: toast({ kind: 'err', title: '지식을 불러오지 못했어요', desc: '사무실 맥북 연결 끊김 · 닫을 때까지 보여요', actions: btn('다시 시도', 'ghost') })
    }),

    long: () => {
      const longT = '2027년 1분기 고객 문의 응답 품질 개선 회의에서 정한 상담 기록 분류 기준과 환불 안내 문구 작성 원칙';
      const tags = ['#고객문의응답품질개선', '#상담기록분류기준_2027년1분기', '#환불', '#법무확인필요', '#자주묻는질문', '#고객안내메일'];
      return page({
        back: '지식', phoneTitle: '지식',
        actbar: `${btn('원문 복사', 'secondary', { lg: true })}${btn('고치기', 'primary', { lg: true })}`,
        body: `${filters({ hidePhone: true })}<div class="split has-aside show-detail"><div class="list">${list([{ id: 'l', k: 'dec', t: longT, sum: R.LONG_TEXT, by: 'ryu', when: '오늘' }, ...KN], 'l', { n: 5 })}</div>
          <div class="detail">${detail({ crumb: '결정', title: longT, kind: kind('dec'), f: 'ryu', meta: '오늘 15:10 · 회의에서 정함', actions: `${btn('고치기', 'primary', { icon: 'edit' })}${btn('원문 복사')}${btn('지우기', 'ghost', { icon: 'trash' })}`,
            body: `<div class="dsec"><h3>내용 <span class="small">8줄</span></h3><div class="quote read"><div class="clamp3">${R.LONG_TEXT}</div><button class="more-link">더 보기 (전체 8줄)</button></div></div>
              <div class="dsec"><h3>태그 6</h3><div class="knowledge-tags">${tags.map((t) => `<span>${t}</span>`).join('')}</div></div>
              <div class="dsec"><h3>연결 문서 2</h3>${['고객지원/2027년_1분기/상담기록_분류기준_회의록_최종본(대표확인완료).md', '법무/환불정책/환불_안내문구_원칙_v2.pdf'].map((n) => `<div class="fileline" style="margin-top:8px">${ic('file')}<div class="fm"><b>${n}</b><span>사무실 맥북</span></div>${btn('열기', 'ghost')}</div>`).join('')}</div>` })}</div>${aside()}</div>`
      });
    },

    many: () => page({
      body: `${filters({ q: '환불', all: 23, learn: 9, fb: 6, dec: 8 })}
        <div class="hstack small muted"><b style="color:var(--text)">1,284건 중 23건</b><span>· ‘환불’ 찾기 · 제목·내용·태그</span><button class="more-link">찾기 지우기</button></div>
        <div class="split has-aside"><div class="list">${list([KN[0], { id: 'a', k: 'fb', t: '환불 안내 메일은 첫 줄에 결론부터', sum: '대표 피드백: 길게 설명하기 전에 환불 가능 여부를 먼저 쓰기.', by: 'me', when: '어제' }, { id: 'b', k: 'learn', t: '환불 문의는 월요일 오전에 몰린다', sum: '지난 3개월 상담 기록에서 월요일 오전이 38%였어요.', by: 'ryu', when: '11월 30일' }, { id: 'c', k: 'dec', t: '부분 환불은 대표 승인 뒤 처리', sum: '금액이 정해지지 않은 부분 환불은 결재함에 올려요.', by: 'me', when: '11월 20일' }], 'refund', { n: 23, title: '찾은 지식', note: '관련도 순', more: '20건 더 보기 ›' })}</div>
        <div class="detail">${refundDetail()}</div>${aside({ tags: ['#환불 23', '#고객안내 412', '#서버 301', '#디자인 188', '#매출 97', '#법무 41', '#회의 245'] })}</div>`
    })
  });
})();
