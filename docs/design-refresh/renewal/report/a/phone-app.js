// A · 폰 앱 연결(QR·PC 고르기). 안드로이드 앱 시작 화면은 지금 구성을 확인하지 못해 시안으로 새로 그림.
// 폰(390): 폰 앱 화면 그대로(아래 메뉴 없음, 아래 고정 행동). 태블릿·PC: 같은 순간 PC 쪽 화면(설정 › 연결의 QR·연결 기기 관리).
(() => {
  const { ic, face, badge, btn } = R;

  const CSS = `<style>
  .phone-app-scr{min-height:100vh;display:flex;flex-direction:column;background:var(--surface)}
  .phone-app-top{height:56px;display:flex;align-items:center;gap:8px;padding:0 4px 0 16px;border-bottom:1px solid var(--line);position:sticky;top:0;background:var(--surface);z-index:5}
  .phone-app-top h1{flex:1;min-width:0;font-size:18px;line-height:26px;margin:0}
  .phone-app-body{flex:1;padding:16px;display:flex;flex-direction:column;gap:16px;padding-bottom:calc(140px + 34px)}
  .phone-app-foot{position:fixed;left:0;right:0;bottom:0;padding:12px 16px 34px;border-top:1px solid var(--line);display:flex;flex-direction:column;gap:8px;background:var(--surface);z-index:5}
  .phone-app-foot .btn{min-height:48px}
  .phone-app-sub{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
  .phone-app-cam{background:#0F1524;border-radius:var(--r-card);aspect-ratio:1/1;position:relative;display:flex;align-items:center;justify-content:center;overflow:hidden}
  .phone-app-cam .frm{width:64%;aspect-ratio:1/1;position:relative;display:flex;align-items:center;justify-content:center}
  .phone-app-cam .frm>b{position:absolute;width:28px;height:28px;border:4px solid #fff}
  .phone-app-cam .frm>b:nth-child(1){top:0;left:0;border-right:0;border-bottom:0;border-radius:var(--r-in) 0 0 0}
  .phone-app-cam .frm>b:nth-child(2){top:0;right:0;border-left:0;border-bottom:0;border-radius:0 8px 0 0}
  .phone-app-cam .frm>b:nth-child(3){bottom:0;left:0;border-right:0;border-top:0;border-radius:0 0 0 8px}
  .phone-app-cam .frm>b:nth-child(4){bottom:0;right:0;border-left:0;border-top:0;border-radius:0 0 8px 0}
  .phone-app-cam .frm .phone-app-qr{width:72%;opacity:.55}
  .phone-app-cam .cap{position:absolute;left:12px;right:12px;bottom:12px;color:#fff;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);text-align:center;background:rgba(0,0,0,.45);border-radius:var(--r-in);padding:6px 8px}
  .phone-app-qr{display:grid;grid-template-columns:repeat(21,1fr);aspect-ratio:1/1;background:#fff;padding:6px;border-radius:var(--r-in);width:200px;flex:none}
  .phone-app-qr i{display:block}
  .phone-app-qr i.b{background:#172033}
  .phone-app-qr.old{opacity:.3}
  .phone-app-pc{display:flex;gap:12px;align-items:flex-start;padding:14px 16px;border:0;border-radius:var(--r-card);min-width:0;background:var(--surface);box-shadow:var(--shadow-card)}
  .phone-app-pc.sel{box-shadow:inset 0 0 0 2px var(--primary)}
  .phone-app-pc .pm{flex:1;min-width:0}
  .phone-app-pc .pm b{display:block;font-size:16px;line-height:24px}
  .phone-app-pc .pm span{display:block;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);color:var(--muted)}
  .phone-app-dot{width:22px;height:22px;border-radius:50%;border:1.5px solid var(--input);flex:none;margin-top:1px;background:var(--surface)}
  .phone-app-pc.sel .phone-app-dot{border:7px solid var(--primary)}
  .phone-app-big{display:flex;flex-direction:column;align-items:center;text-align:center;gap:12px;padding:24px 0 8px}
  .phone-app-ring{width:72px;height:72px;border-radius:50%;border:6px solid var(--surface2);border-top-color:var(--primary)}
  .phone-app-mk{width:72px;height:72px;border-radius:50%;background:var(--errbg);color:var(--err);font-size:36px;font-weight:800;display:flex;align-items:center;justify-content:center}
  .phone-app-steps{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:10px;font-size:max(var(--fs-min),15px);line-height:max(var(--lh-min),22px)}
  .phone-app-steps li{display:flex;gap:10px;min-width:0}
  .phone-app-steps li>span:first-child{flex:none;width:22px;text-align:center;font-weight:700}
  .phone-app-steps li.ok>span:first-child{color:var(--ok)}
  .phone-app-steps li.now{font-weight:650}
  .phone-app-steps li.now>span:first-child{color:var(--primary)}
  .phone-app-steps li.err{color:var(--err);font-weight:650}
  .phone-app-steps li.dim{color:var(--muted)}
  .phone-app-pair{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;align-items:start}
  @media (min-width:1024px){.phone-app-pair{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:24px}}
  .phone-app-qrcard{display:flex;gap:20px;align-items:flex-start;flex-wrap:wrap}
  .phone-app-qrcard .qm{flex:1;min-width:220px;display:flex;flex-direction:column;gap:8px}
  .phone-app-qrbox{position:relative;flex:none}
  .phone-app-qrbox .lab{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);background:var(--surface);border:1px solid var(--err);color:var(--err);font-weight:700;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);border-radius:var(--r-in);padding:4px 10px;white-space:nowrap}
  .phone-app-code{font-size:22px;line-height:30px;font-weight:800;letter-spacing:3px}
  /* 설정 분류 5개(일반 / AI·업무 / 사무실 / 연결 / 고급 설정): PC 왼쪽 목록, 태블릿 가로 칩 (fill-spec §3-4) */
  .phone-app-set{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;align-items:start}
  .phone-app-snav{display:none}
  @media (min-width:1024px){
    .phone-app-set{grid-template-columns:176px minmax(0,1fr);gap:24px}
    .phone-app-snav{display:flex;flex-direction:column;gap:4px;background:var(--surface);border:0;border-radius:var(--r-card);padding:8px;box-shadow:var(--shadow-card)}
    .phone-app-schips{display:none}
  }
  .phone-app-snav button{display:flex;align-items:center;gap:8px;min-height:44px;padding:0 12px;border:0;border-radius:var(--r-in);background:none;font:inherit;font-size:max(var(--fs-min),14px);font-weight:600;color:var(--text);text-align:left}
  .phone-app-snav button.on{background:var(--fill);color:var(--text);font-weight:700}
  .phone-app-schips .chips{flex-wrap:nowrap}
  </style>`;

  const qr = (cls = '') => {
    const n = 21, F = [[0, 0], [n - 7, 0], [0, n - 7]];
    let s = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const f = F.find(([fx, fy]) => x - fx >= -1 && y - fy >= -1 && x - fx <= 7 && y - fy <= 7);
      let on;
      if (f) {
        const dx = x - f[0], dy = y - f[1];
        on = dx >= 0 && dy >= 0 && dx <= 6 && dy <= 6 && (dx === 0 || dy === 0 || dx === 6 || dy === 6 || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4));
      } else on = ((x * 7 + y * 13 + x * y) % 5) < 2;
      s += `<i${on ? ' class="b"' : ''}></i>`;
    }
    return `<div class="phone-app-qr ${cls}" role="img" aria-label="휴대폰 연결용 QR 코드(예시)">${s}</div>`;
  };
  const li = (mark, text, cls = '') => `<li class="${cls}"><span aria-hidden="true">${mark}</span><span>${text}</span></li>`;

  /* ---------- 폰 앱 화면 ---------- */
  const phone = (o) => `<div class="ph-only phone-app-scr">
      <header class="phone-app-top">${o.back ? `<button class="backbtn" style="margin-left:-12px">${ic('back')}${o.back}</button>` : ''}<h1>${o.title}</h1><button class="iconbtn" aria-label="도움말">${ic('help')}</button></header>
      <div class="phone-app-body"><div class="phone-app-sub">AI Office 폰 앱 · 시안(지금 앱 구성 확인 못 함) · 예시 자료</div>${o.body}</div>
      ${o.foot ? `<div class="phone-app-foot">${o.foot}</div>` : ''}</div>`;

  /* ---------- PC 쪽 화면(설정 › 연결) ---------- */
  const PHONES = (o = {}) => R.rows([
    { t: '갤럭시 폴드', k: '대표님 폰', b: o.foldBadge || ['ok', '✓ 연결됨'], m: o.foldMeta || '마지막 연결 오늘 14:20 · 같은 와이파이', right: btn('연결 끊기', 'ghost') },
    { t: '갤럭시 탭', k: '회의실 태블릿', b: ['neutral', '꺼져 있음'], m: '마지막 연결 어제 18:02', right: btn('연결 끊기', 'ghost') }
  ]);
  const SCATS = [['일반', 'gear'], ['AI·업무', 'sparkle'], ['사무실', 'office'], ['연결', 'link'], ['고급 설정', 'lock']];
  const pc = (o) => `<div class="pc-only">${R.shell({
    active: 'settings', title: '휴대폰 연결', sub: '설정 › 연결 · 이 PC: 사무실 맥북 · 예시 자료',
    actions: btn('QR 새로 만들기', 'secondary', { icon: 'retry' }),
    body: `<div class="phone-app-set"><nav class="phone-app-snav" aria-label="설정 분류">${SCATS.map(([l, i]) => `<button class="${l === '연결' ? 'on' : ''}">${ic(i, 18)}${l}</button>`).join('')}</nav>
      <div class="stack"><div class="phone-app-schips hscroll"><div class="chips">${SCATS.map(([l]) => R.chip(l, l === '연결')).join('')}</div></div>
      ${o.top || ''}<div class="phone-app-pair">${o.body}</div></div></div>`,
    overlay: o.overlay
  })}</div>`;
  const qrCard = (o = {}) => `<section class="card stack" style="gap:12px"><div class="between"><h3 class="ctitle" style="font-size:16px;line-height:24px">폰 앱으로 이 QR을 찍어 주세요</h3>${o.badge || badge('info', '◎ 기다리는 중')}</div>
      <div class="phone-app-qrcard"><div class="phone-app-qrbox">${qr(o.old ? 'old' : '')}${o.old ? '<span class="lab">! 만료됨</span>' : ''}</div>
        <div class="qm"><ol class="phone-app-steps" style="font-size:max(var(--fs-min),14px)">${li('1', '폰에서 AI Office 앱을 열어요')}${li('2', '‘QR 코드 찍기’를 눌러요')}${li('3', '이 QR을 비추면 연결돼요')}</ol>
          <div class="small muted">${o.old ? '! 5분이 지나 이 QR은 쓸 수 없어요.' : 'QR은 4:32 뒤에 바뀌어요.'} 카메라를 못 쓰면 코드를 직접 넣어 주세요.</div>
          <div><div class="lbl-s" style="margin:0">직접 입력 코드</div><span class="phone-app-code" aria-label="코드 ${o.old ? '없음' : '731 205'}">${o.old ? '— — —' : '731 205'}</span></div></div></div>
      ${o.act || ''}</section>`;
  const devices = (o = {}) => R.sec('연결한 휴대폰·태블릿', 2, '최대 5대', PHONES(o));

  R.page('phone-app', {
    qr: () => CSS + phone({
      title: 'PC와 연결하기',
      body: `<div class="phone-app-cam" role="img" aria-label="카메라 화면: QR을 비추는 중"><div class="frm"><b></b><b></b><b></b><b></b>${qr()}</div><div class="cap">QR을 네모 안에 맞춰 주세요</div></div>
        <ol class="phone-app-steps">${li('1', 'PC에서 AI Office › 설정 › 연결 › 휴대폰 연결을 열어요', 'ok')}${li('2', 'PC 화면의 QR을 위 네모에 비춰요', 'now')}</ol>
        <div class="hint">폰과 PC가 다른 인터넷에 있어도 연결돼요. 카메라를 못 쓰면 ‘코드 직접 입력’을 눌러 주세요.</div>`,
      foot: `${btn('코드 직접 입력', 'secondary', { block: true })}${btn('나중에 할게요', 'ghost', { block: true })}`
    }) + pc({ body: `${qrCard()}${devices()}` }),

    'pick-pc': () => CSS + phone({
      title: '어느 PC에 연결할까요?',
      body: `<div class="phone-app-sub" style="font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),22px);color:var(--text)">이 폰에 연결한 적 있는 PC예요. 고르면 그 PC의 사무실이 열려요.</div>
        <div class="stack" style="gap:8px" role="radiogroup" aria-label="PC 고르기">
          <div class="phone-app-pc sel" role="radio" aria-checked="true"><span class="phone-app-dot"></span><div class="pm"><b>사무실 맥북</b><span>● 켜져 있음 · 처리 대기 3</span><span>마지막 연결 오늘 14:20</span></div></div>
          <div class="phone-app-pc" role="radio" aria-checked="false"><span class="phone-app-dot"></span><div class="pm"><b>집 윈도우 PC</b><span>● 켜져 있음 · 처리 대기 2</span><span>마지막 연결 어제 22:10</span></div></div>
          <div class="phone-app-pc" role="radio" aria-checked="false"><span class="phone-app-dot"></span><div class="pm"><b>디자인실 맥미니</b><span style="color:var(--err)">○ 꺼져 있음 · 연결할 수 없어요</span><span>마지막 연결 11월 28일</span></div></div>
        </div>`,
      foot: `${btn('사무실 맥북과 연결', 'primary', { block: true })}${btn('새 QR 찍기', 'secondary', { block: true, icon: 'plus' })}`
    }) + pc({
      body: `<section class="card stack" style="gap:12px"><h3 class="ctitle" style="font-size:16px;line-height:24px">폰에서 보이는 이 PC</h3>
          ${R.field('PC 이름', '사무실 맥북', { help: '폰 앱의 ‘PC 고르기’ 목록에 이 이름으로 보여요.' })}
          <dl class="kv"><dt>상태</dt><dd>● 켜져 있음 · 폰에서 연결 가능</dd><dt>연결 방식</dt><dd>같은 와이파이 → 안 되면 인터넷으로</dd><dt>처리 대기</dt><dd>3건 (폰 목록에 숫자로 보여요)</dd></dl>
          <div>${btn('저장', 'primary')}</div></section>
        ${devices()}`
    }),

    connecting: () => CSS + phone({
      title: '연결하는 중', back: 'PC',
      body: `<div class="phone-app-big" role="status"><div class="phone-app-ring" aria-hidden="true"></div><b style="font-size:18px;line-height:26px">사무실 맥북에 연결하는 중…</b><span class="muted">보통 10초 안에 끝나요</span></div>
        <ol class="phone-app-steps">${li('✓', 'QR 확인', 'ok')}${li('✓', '사무실 맥북 찾음 · 같은 와이파이', 'ok')}${li('▶', 'PC에서 허락 기다리는 중 — PC 화면에서 ‘승인’을 눌러 주세요', 'now')}${li('○', '사무실 열기', 'dim')}</ol>`,
      foot: btn('연결 그만두기', 'secondary', { block: true })
    }) + pc({
      body: `${qrCard({ badge: badge('wait', '⏳ 승인 대기') })}${devices({ foldBadge: ['wait', '⏳ 승인 대기'], foldMeta: '방금 QR을 찍음 · 14:31' })}`,
      overlay: R.win({
        title: '휴대폰이 연결하려고 해요',
        desc: '승인하면 이 폰에서 사무실 맥북의 업무·결재·대화를 볼 수 있어요.',
        body: `<div class="fileline">${ic('phone')}<div class="fm"><b>갤럭시 폴드 · 대표님 폰</b><span>방금 QR을 찍음 · 같은 와이파이 · 14:31</span></div>${badge('wait', '⏳ 승인 대기')}</div>
          ${R.impact(['이 폰에서 업무·결재·대화 보기', '돈 나가는 일 없음', '언제든 연결 끊기 가능'])}
          <div class="hint">내가 찍은 게 아니면 반려해 주세요. 반려하면 QR을 새로 만들어요.</div>`,
        actions: `${btn('반려')}${btn('승인', 'primary')}`
      })
    }),

    fail: () => CSS + phone({
      title: '연결하지 못했어요', back: 'PC',
      body: `<div class="phone-app-big"><div class="phone-app-mk" aria-hidden="true">!</div><b style="font-size:18px;line-height:26px">사무실 맥북에 연결하지 못했어요</b></div>
        <div class="failbox" role="alert"><b>! QR이 만료됐어요</b><div class="small">찍은 QR은 5분이 지나 쓸 수 없어요(14:36). PC 화면에서 ‘QR 새로 만들기’를 누른 뒤 새 QR을 찍어 주세요.</div></div>
        <ol class="phone-app-steps">${li('✓', 'QR 찍기', 'ok')}${li('!', 'PC 확인 — QR 만료', 'err')}${li('○', '사무실 열기', 'dim')}</ol>
        <div class="hint">다른 이유일 수도 있어요: PC가 잠자기 상태이거나 AI Office가 꺼져 있으면 연결되지 않아요.</div>`,
      foot: `${btn('새 QR 찍기', 'primary', { block: true, icon: 'retry' })}${btn('이전 연결로 돌아가기', 'secondary', { block: true })}`
    }) + pc({
      top: R.banner('err', '! 갤럭시 폴드가 연결하지 못했어요 · 14:36', 'QR이 만료됐어요(5분). 아래에서 새 QR을 만들어 폰으로 다시 찍어 주세요.'),
      body: `${qrCard({ old: true, badge: badge('err', '! 만료됨'), act: `<div>${btn('QR 새로 만들기', 'primary', { icon: 'retry' })}</div>` })}${devices({ foldBadge: ['err', '! 연결 실패'], foldMeta: '14:36 QR 만료 · 마지막 연결 오늘 14:20' })}`
    })
  });
})();
