// A · 매뉴얼실. 처리 대기(아무도 안 쓰는 매뉴얼) → 팀이 쓰는 매뉴얼 → 직원 한 명이 쓰는 매뉴얼. 목록 + 읽기 상세.
// 폰: 목록 1칸(긴 글·초안 실패는 상세 화면) / 태블릿: 목록 42% + 상세 / PC: 목록 320 + 상세 (+ 넓은 PC 지식 바로가기 240)
(() => {
  const { ic, face, faces, badge, btn, tabs, empty, toast, NAME } = R;

  const CSS = `<style>
    .manuals-steps{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px;counter-reset:st}
    .manuals-steps li{display:flex;gap:10px;align-items:flex-start;padding:10px 12px;border:0;border-radius:var(--r-in);min-width:0;font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px);background:var(--surface2)}
    .manuals-steps li::before{counter-increment:st;content:counter(st);width:24px;height:24px;border-radius:50%;background:var(--fill);color:var(--text);font-size:max(var(--fs-min),12px);font-weight:700;display:flex;align-items:center;justify-content:center;flex:none}
    .manuals-steps li .sm{flex:1;min-width:0;overflow-wrap:anywhere}
    .manuals-steps li .sm span{display:block;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
    .manuals-scope{display:inline-flex;align-items:center;height:24px;padding:0 8px;border-radius:999px;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);font-weight:600;background:var(--fill);color:var(--text);white-space:nowrap}
    .manuals-who{display:flex;flex-wrap:wrap;gap:8px}
    .manuals-who>span{display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:0 12px 0 6px;border:0;border-radius:999px;font-size:max(var(--fs-min),13px);font-weight:600;background:var(--fill)}
    .manuals-who>span.on{background:var(--surface);box-shadow:inset 0 0 0 2px var(--primary);color:var(--text)}
  </style>`;

  // { id, t, team(여러 명), users:[직원], steps, scope }
  const M = [
    { id: 'launch', t: '출시 준비', team: true, users: ['pyo', 'baek', 'chae'], steps: '기획 → 개발 → 검사 → 공개', scope: '프로젝트 앱' },
    { id: 'review', t: '화면 검토', team: true, users: ['chae', 'pyo'], steps: '시안 확인 → 폭별 캡처 → 대표 확인', scope: '내 계정' },
    { id: 'weekly', t: '주간 매출 요약', users: ['ryu'], steps: '', scope: '내 계정' },
    { id: 'log', t: '서버 로그 정리', users: ['baek'], steps: '', scope: '프로젝트 서버' }
  ];
  const IDLE = [
    { id: 'mail', t: '고객 안내 메일 쓰기', users: [], steps: '', scope: '내 계정' },
    { id: 'sns', t: '인스타 게시물 초안', users: [], steps: '', scope: '내 계정' }
  ];
  const mrow = (m, sel) => `<div class="row${sel ? ' sel' : ''}" role="button" tabindex="0"><span class="av" style="width:32px;height:32px;display:flex;align-items:center;justify-content:center;color:var(--primary)">${ic('book', 18)}</span>
      <div class="rm"><div class="rt${m.clamp ? ' clamp2' : ''}"><b>${m.t}</b></div>
        <div class="rmeta">${m.users.length ? `${faces(m.users, 20)}<span>쓰는 곳 ${m.users.length}</span>` : badge('wait', '○ 쓰는 곳 없음')}<span class="manuals-scope">${m.scope}</span></div>
        ${m.steps ? `<div class="rmeta" style="margin-top:2px"><span>${m.steps}</span></div>` : ''}</div>
      ${m.users.length ? `<span class="go">${ic('chev', 16)}</span>` : `<span style="flex:none">${btn('쓸 수 있게 하기', 'secondary')}</span>`}</div>`;
  const grp = (title, n, note, items, sel, extra = '') => `<div class="sh" style="border-top:1px solid var(--line)"><h2>${title} <span class="n">${n}</span></h2><span class="note">${note}</span></div>
      <div class="rows" style="border-top:1px solid var(--line)">${items.map((m) => mrow(m, m.id === sel)).join('')}</div>${extra}`;
  const list = (sel, o = {}) => `<section class="pane">${tabs([['매뉴얼', o.n ?? 6, true], ['지식', null]])}
      ${o.idle === false ? '' : grp('처리 대기 · 쓰는 곳 없음', (o.idleItems || IDLE).length, '쓸 사람을 정해 주세요', o.idleItems || IDLE, sel)}
      ${grp('여러 명이 이어서 하는 업무', o.teamN ?? 2, '팀·프로젝트가 써요', o.team || M.slice(0, 2), sel)}
      ${grp('한 명이 하는 업무', o.oneN ?? 2, '직원이 써요', o.one || M.slice(2), sel, o.more ? `<div class="pane-pad" style="border-top:1px solid var(--line);padding-top:8px;padding-bottom:8px"><button class="more-link">${o.more}</button></div>` : '')}</section>`;

  const detail = (o) => `<section class="pane det">
      <div><div class="crumb">매뉴얼실 ${ic('chev', 12)} ${o.crumb || '여러 명이 이어서 하는 업무'}</div><h2 class="dt">${o.title}</h2>
        <div class="dmeta">${o.badge}<span>${o.meta}</span>${o.saved || ''}</div>
        ${o.actions ? `<div class="dact pc-only">${o.actions}</div>` : ''}</div>${o.body}</section>`;
  const who = (on) => `<div class="manuals-who">${R.STAFF.map((k) => `<span class="${on.includes(k) ? 'on' : ''}">${face(k, 28)}${on.includes(k) ? '✓ ' : ''}${NAME[k]}</span>`).join('')}</div>`;
  const steps = (list) => `<ol class="manuals-steps">${list.map(([t, s]) => `<li><div class="sm"><b>${t}</b>${s ? `<span>${s}</span>` : ''}</div></li>`).join('')}</ol>`;
  const launchDetail = () => detail({
    title: '출시 준비', badge: badge('ok', '✓ 쓰는 곳 3'), meta: '팀 매뉴얼 · 프로젝트 앱 · 12월 1일 고침',
    actions: `${btn('고치기', 'primary', { icon: 'edit' })}${btn('쓸 사람 고르기')}${btn('지우기', 'ghost', { icon: 'trash' })}`,
    body: `<div class="dsec"><h3>언제 쓰나요?</h3><div class="quote">새 기능을 사용자에게 공개하기 전, 기획부터 공개까지 순서대로 넘길 때 써요.</div></div>
      <div class="dsec"><h3>단계 4</h3>${steps([['기획', '표테스트 · 끝나면 대표 확인'], ['개발', '백서버'], ['검사', '표테스트 · 고쳐야 하면 개발로 되돌림'], ['공개', '채컬러 · 공개 문구와 화면 정리']])}</div>
      <div class="dsec"><h3>쓰는 직원</h3>${who(['pyo', 'baek', 'chae'])}</div>
      <div class="dsec"><h3>파일</h3><div class="fileline">${ic('file')}<div class="fm"><b>launch-ready.md</b><span>프로젝트 앱 폴더 · 사무실 맥북</span></div></div></div>`
  });

  const aside = () => `<div class="aside"><div class="card"><div class="between"><b>지식 창고</b><button class="more-link">지식 보기 ›</button></div><div class="small muted">매뉴얼에 넣기 전 배운 점·결정은 지식에 모여요.</div></div>
      <div class="card"><div class="lbl-s">최근 고친 매뉴얼</div><div class="mrow"><div class="mm"><b>출시 준비</b><span>12월 1일 · 단계 추가</span></div></div><div class="mrow"><div class="mm"><b>화면 검토</b><span>11월 28일</span></div></div></div></div>`;

  const head = { active: 'manuals', title: '매뉴얼실', sub: '매뉴얼·지식 › 매뉴얼 · 반복 업무의 순서를 정해 두는 곳 · 예시 자료', actions: `<div class="inp" style="width:220px;height:40px">${ic('search', 16)}<span class="ph">매뉴얼 찾기</span></div>${btn('＋ 새 매뉴얼', 'primary')}` };
  const page = (o) => CSS + R.shell({ ...head, ...o });

  R.page('manuals', {
    empty: () => page({
      // 빈 화면: 최근 목록은 숨기고 시작 버튼 하나 먼저. 만드는 방식은 누른 다음 고른다 (D11)
      actions: '',
      body: `<div class="split"><div class="list">
          ${empty({ f: 'pyo', title: '아직 매뉴얼이 없어요', desc: '자주 시키는 일의 순서를 매뉴얼로 정해 두면, 직원이 매번 같은 방법으로 일해요. 누르면 말로 설명하기·예시에서 고르기·직접 쓰기 중에서 골라요.', action: btn('＋ 첫 매뉴얼 만들기', 'primary', { lg: true }) })}</div>
        <div class="detail pc-only"><section class="pane det"><h2 class="ctitle">매뉴얼을 만들면 여기에서 읽고 고쳐요</h2><p class="muted" style="margin:0">언제 쓰는지, 단계, 쓰는 직원을 한 화면에서 봐요. 매뉴얼에 넣기 전 배운 점·결정은 지식 창고에 모여요.</p></section></div></div>`
    }),

    loading: () => page({
      body: `${R.loading('매뉴얼을 불러오는 중…')}<div class="split has-aside"><div class="list"><section class="pane">${tabs([['매뉴얼', '–', true], ['지식', null]])}<div class="sh"><h2>매뉴얼</h2></div>${R.skRows(5)}</section></div>
        <div class="detail"><section class="pane det" aria-hidden="true"><span class="sk t"></span><span class="sk l"></span><span class="sk" style="height:60px"></span><span class="sk" style="height:160px"></span></section></div>
        <div class="aside"><div class="card"><span class="sk" style="height:100px"></span></div></div></div>`
    }),

    done: () => page({
      back: '매뉴얼', phoneTitle: '매뉴얼',
      actbar: `${btn('나중에', 'secondary', { lg: true })}${btn('쓸 수 있게 하기', 'primary', { lg: true })}`,
      body: `<div class="split has-aside show-detail"><div class="list">${list('mail', { n: 7, idleItems: [{ ...IDLE[0], t: '고객 안내 메일 쓰기' }, IDLE[1]] })}</div>
        <div class="detail">${detail({ crumb: '처리 대기', title: '고객 안내 메일 쓰기', badge: badge('wait', '○ 쓰는 곳 없음'), meta: '직원 매뉴얼 · 내 계정', saved: '<span class="saved">✓ 저장했어요 · 14:20</span>',
          actions: `${btn('쓸 수 있게 하기', 'primary')}${btn('고치기', 'secondary', { icon: 'edit' })}`,
          body: `<div class="donebox"><div class="dh">✓ 저장했어요. 누가 쓰게 할까요?</div><div class="dd">고른 직원은 다음 지시부터 이 매뉴얼대로 일해요.</div><div style="margin-top:12px">${who(['ryu'])}</div></div>
            <div class="dsec"><h3>언제 쓰나요?</h3><div class="quote">고객에게 안내 메일을 보낼 때, 정해진 말투와 확인 순서를 지키게 해요.</div></div>
            <div class="dsec"><h3>절차</h3>${steps([['받는 사람 목록 확인'], ['초안 쓰기', '회사 말투 · 존댓말'], ['대표 확인 받기'], ['보내기']])}</div>` })}</div>${aside()}</div>`,
      overlay: toast({ title: '매뉴얼을 저장했어요', desc: '고객 안내 메일 쓰기 · 쓸 사람을 골라 주세요' })
    }),

    error: () => page({
      back: '매뉴얼', phoneTitle: '새 매뉴얼',
      actbar: `${btn('직접 쓰기', 'secondary', { lg: true })}${btn('다시 시도', 'primary', { lg: true, icon: 'retry' })}`,
      body: `<div class="split has-aside show-detail"><div class="list">${list(null)}</div>
        <div class="detail">${detail({ crumb: '새 매뉴얼', title: '새 매뉴얼 · 말로 설명해서 만들기', badge: badge('err', '! 초안 실패'), meta: '방금 · 류데이터가 초안을 쓰던 중',
          actions: `${btn('다시 시도', 'primary', { icon: 'retry' })}${btn('직접 쓰기')}`,
          body: `<div class="failbox"><b>! 초안을 만들지 못했어요</b><div class="small">AI 계정 사용 한도에 걸려 초안을 쓰다 멈췄어요. 적어 주신 설명은 그대로 남아 있어요. 17:00 이후 다시 시도하거나 직접 쓸 수 있어요.</div></div>
            ${R.field('어떤 일인가요? (남아 있는 내용)', '매달 1일에 지난달 매출을 상품별로 정리하고, 전달과 비교해서 크게 바뀐 상품 3개를 알려 주는 일', { area: true, help: '이 글로 초안을 다시 만들어요.' })}
            ${R.field('업무 종류', '한 명이 하는 업무')}` })}</div>${aside()}</div>`,
      overlay: toast({ kind: 'err', title: '초안을 만들지 못했어요', desc: '사용 한도 · 적은 내용은 남아 있어요', actions: btn('다시 시도', 'ghost') })
    }),

    long: () => {
      const longT = '고객 문의 응답 품질 개선을 위한 상담 기록 분류와 자주 묻는 질문 답변 초안 작성 및 법무 확인 절차';
      return page({
        back: '매뉴얼', phoneTitle: '매뉴얼',
        actbar: `${btn('쓸 사람 고르기', 'secondary', { lg: true })}${btn('고치기', 'primary', { lg: true })}`,
        body: `<div class="split has-aside show-detail"><div class="list">${list('long', { idle: false, team: [{ id: 'long', t: longT, team: true, users: ['ryu', 'pyo'], steps: '분류 → 초안 → 법무 확인 → 대표 확인 → 상담 화면 반영 → 1주 뒤 점검', scope: '프로젝트 고객 상담', clamp: true }, M[0]] })}</div>
          <div class="detail">${detail({ title: longT, badge: badge('ok', '✓ 쓰는 곳 2'), meta: '팀 매뉴얼 · 프로젝트 고객 상담 · 오늘 고침',
            actions: `${btn('고치기', 'primary', { icon: 'edit' })}${btn('쓸 사람 고르기')}${btn('지우기', 'ghost', { icon: 'trash' })}`,
            body: `<div class="dsec"><h3>언제 쓰나요?</h3><div class="quote read"><div class="clamp3">${R.LONG_TEXT}</div><button class="more-link">더 보기 (전체 8줄)</button></div></div>
              <div class="dsec"><h3>단계 6 <span class="small">줄이지 않고 모두 보여요</span></h3>${steps([['상담 기록을 문의 종류별로 나누기', '류데이터 · 지난 3개월 기록, 결제·환불 / 로그인 / 배송 / 기타'], ['자주 묻는 질문 12개의 답변 초안 쓰기', '류데이터 · 답변마다 근거 상담 번호 붙이기'], ['환불 문구 법무 확인', '표테스트 · 고쳐야 하면 2단계로 되돌림'], ['대표 확인 받기', '끝나면 내 확인'], ['상담 화면에 넣기', '표테스트'], ['1주 뒤 같은 질문이 줄었는지 점검', '류데이터']])}</div>
              <div class="dsec"><h3>파일</h3><div class="fileline">${ic('file')}<div class="fm"><b>customer-support/faq-quality-review-and-legal-check-process.md</b><span>프로젝트 고객 상담 폴더 · 사무실 맥북</span></div></div></div>` })}</div>${aside()}</div>`
      });
    },

    many: () => page({
      body: `<div class="hstack"><div class="inp ph-only" style="flex:1 1 200px">${ic('search', 16)}<span class="ph">매뉴얼 찾기</span></div>${R.chip('전체 48', true)}${R.chip('쓰는 곳 없음 3')}${R.chip('팀 업무 14')}${R.chip('한 명 업무 31')}${R.chip(`${ic('people', 16)} 직원: 전체`)}</div>
        <div class="split has-aside"><div class="list">${list('launch', {
          n: 48, idleItems: [...IDLE, { id: 'x', t: '견적서 만들기', users: [], steps: '', scope: '내 계정' }],
          teamN: 14, team: [...M.slice(0, 2), { id: 'y', t: '신규 직원 적응', team: true, users: ['ryu', 'baek'], steps: '안내 → 실습 → 점검', scope: '내 계정' }],
          oneN: 31, one: [...M.slice(2), { id: 'z', t: '광고 성과 확인', users: ['chae'], steps: '', scope: '내 계정' }],
          more: '모두 보기 48건 (38건 더) ›'
        })}</div><div class="detail">${launchDetail()}</div>${aside()}</div>`
    })
  });
})();
