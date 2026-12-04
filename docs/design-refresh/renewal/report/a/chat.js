// 단체방 = 여러 직원이 함께 있는 방. 팀·프로젝트마다 저절로 생기고 직접 만들 수도 있음
// A · 대화(단체방) — 그림은 그중 '팀 방' 한 예(실제 팀 단체방). 기준 그림: captures/team-room/team-room-pc-1400.png · team-room-phone-390.png
// 흐름: 대표 지시 → 리더 '이렇게 나눌게요' + 기획안 카드(방 안 승인) → 리더 @배정 → 구성원 시작·중간 보고·권한 결재 카드 → 완료 보고(첨부) → 리더 종합 보고 카드.
// 처리한 카드는 '✓ 대표 승인 · 시각' 한 줄로 접는다. 같은 결재를 고정 칸·오른쪽 칸에 되풀이하지 않는다(결재함은 모아 보기만).
// 폰: 방 하나가 화면 전체(위 막대 아래 구성원 한 줄 + 진행 요약), 입력창은 맨 아래 고정 / 768+: 방 목록 240 + 방 / 1400+: + 오른쪽 '이 방의 업무' 280
(() => {
  const { ic, face, badge, btn, NAME } = R;
  // 안마다 다른 값: PC에서 방 칸 높이 = 100vh - 위아래 여백(틀 메뉴·본문 여백). 768+ / 1024+ / 1400+
  const OFF = [32, 48, 48];

  const CSS = `<style>
    .chat-wrap{min-width:0}
    .chat-list,.chat-aside,.chat-rh{display:none}
    .chat-room{position:fixed;top:64px;left:0;right:0;bottom:0;z-index:5;display:flex;flex-direction:column;min-width:0;background:var(--surface)}
    .bnav{display:none!important}
    @media (max-width:767px){ .chat-room.pane{border:0;border-radius:0;box-shadow:none} }
    .chat-mem{flex:none;display:flex;align-items:center;gap:6px;padding:8px 16px;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);color:var(--muted);border-bottom:1px solid var(--line);min-width:0;flex-wrap:wrap}
    .chat-sum{flex:none;display:flex;align-items:center;gap:6px;width:100%;padding:8px 16px;border:0;border-bottom:1px solid var(--line);background:var(--waitbg);color:var(--text);font:inherit;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);font-weight:700;text-align:left;min-width:0}
    .chat-sum.calm{background:var(--surface2)}
    .chat-sum .grow{min-width:0}
    .chat-scroll{flex:1 1 auto;min-height:0;overflow-y:auto;display:flex;flex-direction:column-reverse;background:var(--page)}
    .chat-log{display:flex;flex-direction:column;gap:14px;padding:16px;min-width:0}
    .cm{display:flex;gap:10px;align-items:flex-start;min-width:0;max-width:640px}
    .cm .av{border-radius:50%}
    .cm-b{display:flex;flex-direction:column;gap:6px;align-items:flex-start;min-width:0;flex:1}
    .cm-who{display:flex;align-items:center;gap:6px;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted);flex-wrap:wrap}
    .cm-who b{color:var(--text);font-size:max(var(--fs-min),13px);font-weight:700}
    .chat-lead{display:inline-flex;align-items:center;height:20px;padding:0 8px;border-radius:999px;background:var(--sel);color:var(--press);font-size:max(var(--fs-min),11px);line-height:max(var(--lh-min),16px);font-weight:700}
    .cm-txt{background:var(--surface);border:0;border-radius:4px 18px 18px 18px;padding:8px 12px;font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),22px);overflow-wrap:anywhere;max-width:100%;box-shadow:var(--shadow-card)}
    .cm.me{margin-left:auto;justify-content:flex-end}
    .cm.me .cm-b{align-items:flex-end}
    .cm.me .cm-txt{background:var(--sel);border-radius:18px 4px 18px 18px;box-shadow:none}
    .chat-at{color:var(--primary);font-weight:700}
    .cc{padding:0;width:100%;max-width:520px;overflow:hidden}
    .cc-h{display:flex;align-items:center;gap:8px;padding:12px 14px 8px;min-width:0;flex-wrap:wrap}
    .cc-h .ic{color:var(--primary);flex:none}
    .cc-h b{font-size:max(var(--fs-min),15px);line-height:max(var(--lh-min),22px);flex:1;min-width:0}
    .cc-b{padding:0 14px 12px;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);display:flex;flex-direction:column;gap:6px;min-width:0}
    .cc-b ul{margin:0;padding-left:18px}
    .cc-b .muted{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px)}
    .cc-kv{display:grid;grid-template-columns:auto minmax(0,1fr);gap:4px 12px;margin:0;border-top:1px solid var(--line);padding-top:8px}
    .cc-kv dt{color:var(--muted);font-weight:600}
    .cc-kv dd{margin:0;overflow-wrap:anywhere}
    .cc-f{display:flex;gap:8px;flex-wrap:wrap;align-items:center;padding:0 14px 14px}
    .cc-f .btn{flex:1 1 120px}
    .cc-done{display:flex;align-items:center;gap:6px;margin:0 10px 10px;padding:6px 10px;border-radius:var(--r-in);background:var(--okbg);color:var(--ok);font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);font-weight:700;flex-wrap:wrap}
    .cc-done .grow{min-width:0}
    .cc-done .more-link{padding:0;font-size:max(var(--fs-min),12px)}
    .cc-err{background:var(--errbg);color:var(--err)}
    .cc.wait{box-shadow:inset 3px 0 0 var(--wait)}
    .chat-files{display:flex;gap:8px;flex-wrap:wrap;min-width:0}
    .chat-files .chip-file .ic{color:var(--primary)}
    .chat-line{align-self:center;display:inline-flex;align-items:center;gap:6px;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted);text-align:center;max-width:100%;flex-wrap:wrap;justify-content:center}
    .chat-day{align-self:center;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted);background:var(--fill);border:0;border-radius:999px;padding:2px 10px}
    /* 새 메시지: 줄을 차지하지 않고 대화 목록 맨 아래 가운데에 떠 있음 */
    .chat-newbar{position:absolute;left:0;right:0;bottom:calc(100% + 12px);display:flex;justify-content:center;pointer-events:none;z-index:6}
    .chat-scroll.has-float .chat-log{padding-bottom:76px}
    .chat-new{pointer-events:auto;display:inline-flex;align-items:center;gap:6px;background:var(--primary);color:var(--on-primary);border:0;border-radius:999px;padding:6px 14px;box-shadow:0 4px 16px rgba(0,0,0,.18);font-family:inherit;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);font-weight:700}
    .chat-hello{align-self:center;max-width:440px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:8px;padding:24px 8px}
    .chat-hello h3{margin:0;font-size:16px;line-height:24px}
    .chat-hello p{margin:0;font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px);color:var(--muted)}
    .chat-hello .chiprow{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}
    .chat-foot{flex:none;display:flex;flex-direction:column;gap:8px;padding:8px 12px 34px;border-top:1px solid var(--line);background:var(--surface)}
    .chat-comp{display:flex;align-items:center;gap:8px;min-width:0}
    .chat-comp .iconbtn{width:44px;height:44px;border:0;border-radius:50%;background:var(--fill)}
    .chat-inp{flex:1;min-width:0;display:flex;align-items:center;gap:6px;min-height:44px;padding:4px 6px 4px 14px;border:1px solid var(--input);border-radius:22px;background:var(--surface)}
    .chat-inp .ph{flex:1;min-width:0;color:var(--muted);font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px)}
    .chat-mode{flex:none;display:inline-flex;align-items:center;gap:2px;height:32px;padding:0 10px;border:0;border-radius:999px;background:var(--fill);color:var(--text);font:inherit;font-size:max(var(--fs-min),12px);font-weight:600;white-space:nowrap}
    .chat-send{flex:none;width:44px;height:44px;border:0;border-radius:50%;background:var(--primary);color:var(--on-primary);display:inline-flex;align-items:center;justify-content:center}
    .chat-send:disabled{background:var(--surface2);color:var(--muted)}
    .chat-rh .rm{flex:1;min-width:0}
    .chat-rh .rm b{display:block;font-size:16px;line-height:24px;overflow-wrap:anywhere}
    .chat-rh .rm span{display:block;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
    .chat-rh .hico{width:40px;height:40px;border-radius:50%;background:var(--sel);color:var(--primary);display:inline-flex;align-items:center;justify-content:center;flex:none}
    .chat-find{width:200px;height:36px;flex:none}
    .chat-tk{display:flex;align-items:flex-start;gap:10px;padding:10px 16px;border-top:1px solid var(--line);min-width:0}
    .chat-tk .rm{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
    .chat-tk .rm span{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
    .chat-tk .dot{flex:none;width:22px;height:22px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-size:max(var(--fs-min),12px);font-weight:800;margin-top:1px}
    .chat-tk .dot.ok{background:var(--ok);color:var(--surface)}
    .chat-tk .dot.info{background:var(--sel);color:var(--press)}
    .chat-tk .dot.wait{background:var(--waitbg);color:var(--wait)}
    .chat-tk .dot.err{background:var(--errbg);color:var(--err)}
    .chat-tk .dot.neutral{background:var(--surface2);color:var(--muted)}
    .chat-tkh{display:flex;align-items:center;gap:8px;padding:4px 16px 12px;min-width:0}
    .chat-tkh .ic{color:var(--primary);flex:none}
    .chat-aside .pad{padding:8px 16px 12px;border-top:1px solid var(--line);display:flex;flex-direction:column;align-items:flex-start}
    .chat-aside .pad .more-link{padding:6px 0}
    @media (min-width:768px){
      .chat-wrap{display:grid;grid-template-columns:240px minmax(0,1fr);gap:16px;height:calc(100vh - ${OFF[0]}px)}
      .chat-list{display:flex;flex-direction:column;min-height:0;overflow-y:auto}
      .chat-room{position:static;min-height:0;z-index:auto}
      .chat-rh{display:flex;flex:none;align-items:center;gap:10px;padding:10px 12px 10px 16px;border-bottom:1px solid var(--line);min-width:0}
      .chat-mem{display:none}
      .chat-foot{padding:12px 16px}
    }
    @media (min-width:1024px){ .chat-wrap{height:calc(100vh - ${OFF[1]}px)} }
    @media (min-width:1400px){
      .chat-wrap{grid-template-columns:240px minmax(0,1fr) 280px;height:calc(100vh - ${OFF[2]}px)}
      .chat-aside{display:flex;flex-direction:column;gap:16px;min-height:0;overflow-y:auto}
      .chat-sum{display:none}
    }
    @media (max-width:1023px){ .chat-find{display:none} }
    .chat-what{padding:0 16px 10px;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
    .chat-foot{position:relative}
    .chat-comp .iconbtn.on{background:var(--sel);color:var(--press);box-shadow:inset 0 0 0 2px var(--primary)}
    .chat-keys{font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),16px);color:var(--muted);padding:0 4px 0 52px}
    .chat-pm{position:absolute;left:12px;bottom:calc(100% - 4px);z-index:10;width:340px;max-width:calc(100% - 24px);background:var(--surface);border:0;border-radius:16px;box-shadow:var(--shadow-win);padding:6px}
    .chat-pmi{display:flex;align-items:center;gap:10px;width:100%;min-height:48px;padding:6px 14px;border:0;border-radius:10px;background:none;font:inherit;font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px);color:var(--text);text-align:left}
    .chat-pmi.on{background:var(--fill);color:var(--text);font-weight:600}
    .chat-pmi .al{display:inline-flex;align-items:center;height:22px;padding:0 8px;border-radius:999px;background:var(--surface2);color:var(--text);font-size:max(var(--fs-min),12px);font-weight:650}
    .chat-pmi .grow{flex:1;min-width:0}
    .chat-pdiv{height:1px;background:var(--line);margin:4px 0}
    .chat-cmds{margin:0 2px 4px;border:0;border-radius:var(--r-in);background:var(--surface2)}
    .chat-cmds .lbl{display:block;padding:6px 10px 0;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted);font-weight:700}
    .chat-cmd{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;min-height:40px;padding:8px 10px;border-top:1px solid var(--line);font-size:max(var(--fs-min),13px);line-height:max(var(--lh-min),20px)}
    .chat-cmd:first-of-type{border-top:0}
    .chat-cmd code{font:600 max(var(--fs-min),13px)/max(var(--lh-min),20px) ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--press)}
    .chat-cmd span{color:var(--muted);min-width:0}
    .chat-pnote{padding:6px 14px 8px;font-size:max(var(--fs-min),12px);line-height:max(var(--lh-min),18px);color:var(--muted)}
    /* 폰: 대화 글 16/24, 누르는 칸 48, 전달 방식은 입력칸 안 오른쪽 (단체방 검토 ②③④ → 12-04 대표 지시로 옮김) */
    @media (max-width:767px){
      .cm-txt{font-size:16px;line-height:24px}
      .cm-who{font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px)}
      .cm-who b{font-size:max(var(--fs-min),15px)}
      .cc-h b{font-size:16px;line-height:24px}
      .cc-b{font-size:16px;line-height:24px}
      .cc-b .muted{font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),22px)}
      .cc-done{font-size:max(var(--fs-min),15px);line-height:max(var(--lh-min),22px);min-height:44px}
      .chat-mem,.chat-sum{font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),22px)}
      .chat-sum{min-height:48px;margin-bottom:16px}
      .chat-scroll.is-under{opacity:.45}
      .chat-hello h3{font-size:18px;line-height:26px}
      .chat-hello p{font-size:16px;line-height:24px}
      .chat-line,.chat-day{font-size:max(var(--fs-min),14px);line-height:max(var(--lh-min),20px)}
      .chat-new{min-height:48px;font-size:max(var(--fs-min),14px)}
      .chip-file{min-height:48px}
      .chat-comp .iconbtn{width:48px;height:48px}
      .chat-send{width:48px;height:48px}
      .chat-inp{min-height:48px}
      .chat-inp .ph{font-size:16px;line-height:24px}
      /* 전달 방식: 입력칸 안 오른쪽 글자 버튼(누르는 칸 48) */
      .chat-inp{padding:0 0 0 14px}
      .chat-inp .chat-mode{height:48px;margin:-1px 0;padding:0 12px 0 8px;border-radius:0 24px 24px 0;background:none;font-size:max(var(--fs-min),14px);color:var(--muted)}
      .chat-foot{padding-bottom:26px}
      .chat-what{font-size:16px;line-height:24px}
      .chat-keys{font-size:16px;line-height:24px;padding-left:4px}
      .chat-pmi{font-size:16px;line-height:24px}
      .chat-cmds .lbl,.chat-pnote{font-size:16px;line-height:24px}
      .chat-cmd{min-height:48px;font-size:16px;line-height:24px}
      .chat-cmd code{font-size:16px;line-height:24px}
    }
  </style>`;

  /* ---------- 예시 자료 ---------- */
  const LEAD = 'baek';
  const ROOM = { t: '개발팀 방', task: '결제 화면 개선' };
  const ROOMS = [
    { id: 'dev', t: '개발팀 방', faces: ['baek', 'chae'], m: '백서버: 종합 보고 올렸어요 · 10:20' },
    { id: 'design', t: '디자인 방', faces: ['chae'], m: '채컬러: 배너 시안 3종 올렸어요 · 09:40', n: 2 },
    { id: 'all', t: '전체 방', faces: ['ryu', 'baek'], m: '류데이터: 주간 매출 요약 끝 · 08:50' }
  ];

  /* ---------- 부품 ---------- */
  const who = (k, time) => `<div class="cm-who"><b>${NAME[k]}</b>${k === LEAD ? '<span class="chat-lead">리더</span>' : ''}<span>${time}</span></div>`;
  const msg = (k, time, text, extra = '') => `<div class="cm">${face(k, 36)}<div class="cm-b">${who(k, time)}${text ? `<div class="cm-txt">${text}</div>` : ''}${extra}</div></div>`;
  const me = (time, text, extra = '') => `<div class="cm me"><div class="cm-b"><div class="cm-who"><b>대표</b><span>${time}</span></div><div class="cm-txt">${text}</div>${extra}</div></div>`;
  const at = (k) => `<span class="chat-at">@${NAME[k]}</span>`;
  const line = (t) => `<div class="chat-line">${t}</div>`;
  // 방 안 카드: { icon, title, badge, body, foot, done:'✓ 대표 승인 · 09:03'(접힘), wait }
  const card = (o) => `<div class="card cc${o.wait ? ' wait' : ''}"><div class="cc-h">${ic(o.icon || 'file', 18)}<b>${o.title}</b>${o.badge || ''}</div>
      ${o.done ? `<div class="cc-done${o.err ? ' cc-err' : ''}">${o.err ? '' : ic('check', 16)}<span class="grow">${o.done}</span>${o.err ? '' : '<button class="more-link">내용 펼치기 ▾</button>'}</div>` : `<div class="cc-b">${o.body}</div>${o.foot ? `<div class="cc-f">${o.foot}</div>` : ''}`}</div>`;
  const kv = (rows) => `<dl class="cc-kv">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
  const files = (list) => `<div class="chat-files">${list.map((f) => `<span class="chip-file">${ic('file', 16)}${f}</span>`).join('')}</div>`;

  const planCard = (o = {}) => card({ icon: 'file', title: `${ROOM.task} 기획안`, done: o.done,
    body: kv([['목표', '결제를 3단계에서 2단계로 줄이기'], ['담당', '채컬러 시안 / 표테스트 검수'], ['완료 기준', 'PC·폰 시안 2장, 검수 보고']]) + R.more('<div class="small">시안 크기: PC 1400px · 폰 390px</div>'),
    foot: `${btn('승인', 'primary')}${btn('수정 요청')}` });
  // 처리 뒤에는 대기 배지·노란 강조 없이 '✓ 대표 허용(이번만) · 시각' 한 줄만 (단체방 검토 ①)
  const permitCard = (o = {}) => card({ icon: 'download', title: '검수 도구 설치 요청', wait: !o.done, done: o.done,
    badge: o.done ? '' : badge('wait', '⏳ 허용 대기 · 12분'),
    body: `<div>화면 검수에 쓰는 도구를 프로젝트 폴더에 추가해요.</div>${R.impact(['폴더에 도구 1개 추가(약 12MB)', '돈·외부 전송 없음', '사무실 맥북'])}`,
    foot: `${btn('이번만 허용', 'primary')}${btn('반려')}` });
  const reportCard = (o = {}) => card({ icon: 'results', title: '종합 보고', done: o.done,
    body: `<ul><li>결제 화면 PC·폰 시안 2장과 검수를 마쳤어요.</li><li>결제 단계가 3단계에서 2단계로 줄었어요.</li></ul><button class="more-link" style="padding:0;align-self:flex-start">${ic('file', 16)} 결과 이미지 2장 보기 ›</button>`,
    foot: `${btn('확인했어요', 'primary')}${btn('수정 요청')}` });

  /* ---------- 흐름(대화 순서대로) ---------- */
  const F = {
    order: me('09:00', '결제 화면을 더 쉽게 고쳐 주세요. PC와 폰 시안으로 보고해 주세요.'),
    plan: (o) => msg(LEAD, '09:01', '확인했습니다. 이렇게 나눌게요.', planCard(o)),
    assign: msg(LEAD, '09:04', `${at('chae')} 시안 맡아 주세요. ${at('pyo')} 결제 흐름 검수 부탁해요.`),
    start: msg('chae', '09:05', '시작합니다. 결제 버튼을 한 화면에 모아 볼게요.'),
    mid: msg('pyo', '09:12', '중간 보고예요. 폰에서도 결제 버튼이 첫 화면에 보여요.'),
    permit: (o) => msg('pyo', '09:14', '', permitCard(o)),
    design: msg('chae', '10:10', '시안 완료했습니다. PC와 폰 2장 첨부해요.', files(['PC 시안.png', '폰 시안.png'])),
    qa: msg('pyo', '10:15', '검수 완료했습니다. 2단계 결제와 방 안 승인 흐름 확인했어요.'),
    report: (o) => msg(LEAD, '10:20', '', reportCard(o))
  };
  const PLAN_OK = '대표 승인 · 09:03';
  const PERMIT_OK = '대표 허용(이번만) · 09:16';

  /* ---------- 칸 ---------- */
  const roomRow = (r, sel) => `<div class="row${r.id === sel ? ' sel' : ''}" role="button" tabindex="0">${R.faces(r.faces.slice(0, 2), 28)}
      <div class="rm"><div class="rt"><b>${r.t}</b></div><div class="rmeta"><span class="clamp2">${r.m}</span></div></div>
      ${r.n ? R.count(r.n, '안 읽음') : ''}</div>`;
  // 상황마다 왼쪽 '개발팀 방' 미리보기를 그 상황의 마지막 대화와 맞춘다 (단체방 검토 ⑥)
  const withDev = (m) => [{ ...ROOMS[0], m }, ...ROOMS.slice(1)];
  const list = (rooms = ROOMS, o = {}) => `<section class="pane chat-list" aria-label="방 목록"><div class="sh"><h2>방 목록 <span class="n">${o.total ?? rooms.length}</span></h2><button class="more-link">＋ 새 방</button></div>
      <div class="chat-what">여러 직원이 함께 있는 방이에요. 팀·프로젝트마다 저절로 생기고, 직접 만들 수도 있어요.</div>
      ${o.tools || ''}<div class="rows" style="border-top:1px solid var(--line)">${rooms.map((r) => roomRow(r, o.sel ?? 'dev')).join('')}</div>
      ${o.more ? `<div class="pane-pad" style="border-top:1px solid var(--line)"><button class="more-link">${o.more}</button></div>` : ''}</section>`;

  const members = (o) => o.members || `리더 ${NAME[LEAD]} · ${NAME.chae} · ${NAME.pyo} · 대표`;
  // ＋ 메뉴(fill-spec §2 #1): 파일 붙이기 / 매뉴얼대로 시키기 / ─ / 고급: 명령어 목록. "/"를 쳐도 같은 목록. 직원 패널 입력창도 같음
  const CMDS = [['/compact', '지금까지 대화를 짧게 줄여 정리해요'], ['/clear', '대화를 비우고 새로 시작해요'], ['/review', '바뀐 내용을 검토해요'], ['/context', '지금 기억하고 있는 양을 보여 줘요']];
  const plusMenu = () => `<div class="chat-pm" role="menu" aria-label="더 하기">
      <button class="chat-pmi" role="menuitem">${ic('clip', 18)}<span class="grow">파일 붙이기</span></button>
      <button class="chat-pmi" role="menuitem">${ic('book', 18)}<span class="grow">매뉴얼대로 시키기</span></button>
      <div class="chat-pdiv" role="separator"></div>
      <button class="chat-pmi on" role="menuitem" aria-expanded="true"><span class="al">고급</span><span class="grow">명령어 목록</span>${ic('down', 16)}</button>
      <div class="chat-cmds" role="group" aria-label="명령어 목록"><span class="lbl">AI 명령 · 기본 명령</span>${CMDS.map(([c, d]) => `<div class="chat-cmd" role="menuitem"><code>${c}</code><span>${d}</span></div>`).join('')}</div>
      <div class="chat-pnote">명령어를 몰라도 말로 시키면 돼요</div></div>`;
  const comp = (o = {}) => `<div class="chat-foot">${o.menu ? plusMenu() : ''}${o.float ? `<div class="chat-newbar">${o.float}</div>` : ''}${o.above || ''}<div class="chat-comp"><button class="iconbtn${o.menu ? ' on' : ''}" aria-label="더 하기: 파일·매뉴얼·명령어" aria-haspopup="menu"${o.menu ? ' aria-expanded="true"' : ''}>${ic('plus')}</button>
      <div class="chat-inp"><span class="ph">${o.ph || '방에 메시지 보내기…'}</span><button class="chat-mode" aria-label="전달 방식 고르기">${o.mode || '지금 전달'} ${ic('down', 14)}</button></div>
      <button class="chat-send" aria-label="보내기"${o.disabled ? ' disabled' : ''}>${ic('send')}</button></div>
      ${o.hint ? '<div class="chat-keys"><span class="pc-only">Enter 보내기 · ⌘+Enter 줄바꿈 (윈도우는 Ctrl)</span><span class="ph-only">줄바꿈은 Enter, 보내기는 버튼</span></div>' : ''}</div>`;
  // foot: { mode, hint, menu(＋ 메뉴 열림), above(입력칸 위 띠), float(목록 아래 떠 있는 버튼) }
  // o: { title, members, sum:[글, calm], log, foot(comp 옵션), readPos(읽던 자리에서 열림: 맨 위 메시지 시작점에 맞춤) }
  const room = (o) => `<section class="pane chat-room" aria-label="${o.title || ROOM.t}">
      <div class="chat-rh"><span class="hico">${ic('people')}</span><div class="rm"><b>${o.title || ROOM.t}</b><span>${members(o)}</span></div>
        <div class="inp chat-find">${ic('search', 16)}<span class="ph">방에서 검색</span></div><button class="iconbtn" aria-label="방 설정">${ic('more')}</button></div>
      <div class="chat-mem">${members(o)}</div>
      ${o.sum ? `<button class="chat-sum${o.sum[1] ? ' calm' : ''}"><span class="grow">${o.sum[0]}</span>${ic('down', 16)}</button>` : ''}
      <div class="chat-scroll${o.foot && o.foot.float ? ' has-float' : ''}${o.foot && o.foot.menu ? ' is-under" aria-hidden="true' : ''}"${o.readPos ? ' data-msg-start' : ''}><div class="chat-log">${o.log}</div></div>${comp(o.foot)}</section>`;

  // 이 방의 업무: rows [kind, 기호, 이름, 담당·상태]
  const aside = (rows, o = {}) => `<aside class="chat-aside"><section class="pane"><div class="sh"><h2>이 방의 업무</h2>${o.n ? `<span class="note">${o.n}</span>` : ''}</div>
      ${rows.length ? `<div class="chat-tkh">${ic('file', 18)}<b>${o.task || ROOM.task}</b></div>
      ${rows.map(([k, s, t, m]) => `<div class="chat-tk"><span class="dot ${k}">${s}</span><div class="rm"><b>${t}</b><span>${m}</span></div></div>`).join('')}` : `<div class="pane-pad small muted">지시를 보내면 리더가 나눈 하위 업무가 여기에 생겨요.</div>`}
      <div class="pad">${o.more ? `<button class="more-link">${o.more}</button>` : ''}${o.report ? `<button class="more-link">${ic('chat', 16)} 대화 속 종합 보고로 이동 ›</button>` : ''}<button class="more-link">결재함에서 모아 보기 ›</button></div></section></aside>`;

  const page = (o) => R.shell({ active: 'chat', title: '대화', noHead: true, back: '대화', phoneTitle: o.phoneTitle || ROOM.t,
    phoneActions: `<button class="iconbtn" aria-label="방에서 검색">${ic('search')}</button>`, counts: { chat: 2, ...(o.counts || {}) },
    body: CSS + `<div class="chat-wrap">${o.list ?? list()}${o.room}${o.aside ?? ''}</div>`, overlay: o.overlay });

  R.page('chat', {
    empty: () => page({
      list: list([{ id: 'dev', t: '개발팀 방', faces: ['baek', 'chae'], m: '방을 만들었어요 · 방금' }, ...ROOMS.slice(1)]),
      room: room({ sum: ['아직 업무가 없어요 · 지시를 보내 주세요', true], log: `<div class="chat-day">오늘 12월 3일</div>${line(`대표가 방을 만들었어요 · 리더 ${NAME[LEAD]} · 구성원 2명`)}
        <div class="chat-hello">${face(LEAD, 48)}<h3>이 방에 지시를 적어 주세요</h3><p>리더 ${NAME[LEAD]}가 기획안으로 나눠 보여 드리고, 승인하시면 구성원에게 맡겨요. 승인·보고도 모두 이 방에서 이어져요.</p>
          <div class="chiprow">${R.chip('결제 화면을 쉽게 고쳐 주세요')}${R.chip('이번 주 할 일 정리해 줘')}</div></div>` }),
      aside: aside([])
    }),
    loading: () => page({
      list: `<section class="pane chat-list"><div class="sh"><h2>방 목록</h2></div>${R.skRows(3)}</section>`,
      room: `<section class="pane chat-room" aria-busy="true"><div class="chat-rh"><span class="sk av"></span><span class="sk" style="width:40%"></span></div><div class="chat-mem">${R.loading('대화를 불러오는 중…')}</div>
        <div class="chat-scroll"><div class="chat-log" aria-hidden="true"><div class="hstack" style="justify-content:flex-end"><span class="sk" style="width:55%;height:40px"></span></div>
          <div class="hstack"><span class="sk av"></span><span class="sk" style="width:45%;height:40px"></span></div><div class="hstack"><span class="sk av"></span><span class="sk" style="width:65%;height:120px"></span></div>
          <div class="hstack"><span class="sk av"></span><span class="sk" style="width:60%;height:40px"></span></div></div></div>${comp({ ph: '불러오는 중…', disabled: true })}</section>`,
      aside: `<aside class="chat-aside"><div class="card">${R.loading('불러오는 중…')}<span class="sk l" style="margin-top:10px"></span><span class="sk s" style="margin-top:10px"></span></div></aside>`
    }),
    progress: () => page({
      list: list(withDev('채컬러: 시안 작업 중 · 25분째 · 09:30')),
      room: room({ sum: [`${ROOM.task} · 2명 진행 중 · 승인 기다림 없음`, true], log: `${F.order}${F.plan({ done: PLAN_OK })}${F.assign}${F.start}${F.mid}
        ${msg('chae', '09:30', '', `<div class="hstack small">${badge('info', '▶ 진행 중')}<span class="muted">채컬러 · 시안 25분째 · 최근 09:30</span></div>`)}
        ${line(`${face('pyo', 20)} 표테스트가 쓰는 중…`)}`, foot: { mode: '끝나면 전달', hint: true } }),
      aside: aside([['info', '▶', '시안', '채컬러 · 진행 중'], ['info', '▶', '검수', '표테스트 · 진행 중'], ['neutral', '·', '종합 보고', `${NAME[LEAD]} · 시작 전`]])
    }),
    // ＋ 메뉴 열림 + 고급 '명령어 목록' 펼침(fill-spec §2 #1·#2)
    'plus-menu': () => page({
      list: list(withDev('채컬러: 시안 작업 중 · 25분째 · 09:30')),
      room: room({ sum: [`${ROOM.task} · 2명 진행 중 · 승인 기다림 없음`, true], log: `${F.order}${F.plan({ done: PLAN_OK })}${F.assign}${F.start}${F.mid}`, foot: { mode: '끝나면 전달', hint: true, menu: true } }),
      aside: aside([['info', '▶', '시안', '채컬러 · 진행 중'], ['info', '▶', '검수', '표테스트 · 진행 중'], ['neutral', '·', '종합 보고', `${NAME[LEAD]} · 시작 전`]])
    }),
    waiting: () => page({
      counts: { inbox: 5 },
      list: list(withDev('표테스트: 검수 도구 설치 허용을 기다려요 · 09:14')),
      room: room({ sum: [`${ROOM.task} · 승인 1건 기다림`], log: `${F.order}${F.plan({ done: PLAN_OK })}${F.assign}${F.start}${F.mid}${F.permit()}` }),
      aside: aside([['info', '▶', '시안', '채컬러 · 진행 중'], ['wait', '⏳', '검수', '표테스트 · 설치 허용 기다림'], ['neutral', '·', '종합 보고', `${NAME[LEAD]} · 시작 전`]])
    }),
    done: () => page({
      room: room({ sum: [`${ROOM.task} · 시안·검수 완료 · 보고 확인 기다림`], log: `${F.order}${F.plan({ done: PLAN_OK })}${F.assign}${F.start}${F.mid}${F.permit({ done: PERMIT_OK })}
        ${msg('pyo', '09:17', '도구 설치했어요. 결제 흐름 검수를 시작합니다.')}${F.design}${F.qa}${F.report()}` }),
      aside: aside([['ok', '✓', '시안', '채컬러 · 완료'], ['ok', '✓', '검수', '표테스트 · 완료'], ['ok', '✓', '종합 보고', `${NAME[LEAD]} · 보고 완료`]], { report: true })
    }),
    error: () => page({
      list: list(withDev('! 보내지 못한 메시지 1개 · 검수 멈춤 · 09:22')),
      room: room({ sum: [`${ROOM.task} · ! 검수 멈춤 · 연결 끊김`], log: `${F.order}${F.plan({ done: PLAN_OK })}${F.assign}${F.start}${F.mid}
        ${msg('pyo', '09:20', '', card({ icon: 'alert', title: '검수가 멈췄어요', done: '! 사무실 맥북 연결 끊김 · 09:20 · 연결되면 이어서 해요', err: true }))}
        ${me('09:22', `${at('pyo')} 연결되면 남은 검수 이어서 해 주세요. 설정 파일도 같이요.`, `<div class="failbox"><b>! 보내지 못했어요</b><div class="small">연결이 끊겨 전달되지 않았어요. 적은 글은 그대로 있어요. 첨부 <b>server-config.zip (24MB)</b>은 20MB를 넘어 빠졌어요.</div><div class="hstack" style="margin-top:8px">${btn('다시 보내기', 'primary', { icon: 'retry' })}${btn('첨부 빼고 보내기', 'ghost')}</div></div>`)}`,
        foot: { above: R.banner('err', '! 사무실 맥북 연결 끊김 · 3분째', '연결되면 멈춘 일을 이어서 해요.', btn('다시 연결', 'secondary')) } }),
      aside: aside([['info', '▶', '시안', '채컬러 · 진행 중'], ['err', '!', '검수', '표테스트 · 연결 끊김으로 멈춤'], ['neutral', '·', '종합 보고', `${NAME[LEAD]} · 시작 전`]])
    }),
    long: () => {
      const t = '2027년 1분기 결제·환불 화면 개선과 고객 문의 응답 품질 개선 전담 방';
      return page({
        phoneTitle: `<span class="clamp2">${t}</span>`,
        list: list([{ ...ROOMS[0], t, m: '류데이터: 상담 기록 분류표 올렸어요 · 기획안 승인 기다림 · 09:02' }, ...ROOMS.slice(1)]),
        room: room({ title: t, sum: [`<span class="clamp2">${R.LONG_TITLE} · 승인 1건 기다림</span>`], log: `${me('09:00', `<div class="clamp3">${R.LONG_TEXT}</div><button class="more-link" style="padding:0">더 보기 (전체 9줄)</button>`)}
          ${msg(LEAD, '09:01', '확인했습니다. 이렇게 나눌게요.', card({ icon: 'file', title: R.LONG_TITLE,
            body: kv([['목표', '결제·환불 문의를 줄이고, 자주 묻는 질문 답변 12개를 상담 화면과 안내 메일에 넣기'], ['담당', '채컬러 시안 / 표테스트 검수 / 류데이터 상담 기록 분류'], ['완료 기준', 'PC·폰 시안 2장, 답변 초안 12개, 법무 확인 문구 3개 표시, 검수 보고']])
              + R.more('<div class="small">문의 줄이기 목표: 결제·환불 문의 비율 38% → 20% 아래<br>시안 크기: PC 1400px · 폰 390px<br>법무 확인: 환불 조건이 들어간 문구 3개는 확인 전까지 ‘확인 필요’ 표시</div>') + '<button class="more-link" style="padding:0;align-self:flex-start;margin-top:8px">기획안 전체 보기 ›</button>',
            foot: `${btn('승인', 'primary')}${btn('수정 요청')}` }))}
          ${msg('ryu', '09:02', '상담 기록 분류표 먼저 올려요.', files(['상담 기록 분류표_2027년1분기_최종_검토본_v3.xlsx', '자주 묻는 질문 답변 초안.docx']))}` }),
        aside: aside([['neutral', '·', '상담 기록 분류 기준 정리와 자주 묻는 질문 답변 초안', '류데이터 · 기획안 승인 뒤 시작'], ['neutral', '·', '시안', '채컬러 · 기획안 승인 뒤 시작'], ['neutral', '·', '검수', '표테스트 · 기획안 승인 뒤 시작']], { task: `<span class="clamp2">${R.LONG_TITLE}</span>` })
      });
    },
    many: () => {
      const more = [
        { id: 'r4', t: '출시 준비 방', faces: ['pyo', 'ryu'], m: '표테스트: 기존 기능 다시 확인 41/120 · 10:02', n: 12 },
        { id: 'r5', t: '고객 문의 방', faces: ['ryu'], m: '류데이터: 문의 분류 끝 · 09:20', n: 99 },
        { id: 'r6', t: '배너 작업 방', faces: ['chae', 'baek'], m: '채컬러: 색 확인 부탁해요 · 08:58' }
      ];
      const tk = [['ok', '✓', '시안', '채컬러 · 완료'], ['ok', '✓', '검수', '표테스트 · 완료'], ['info', '▶', '결제 서버 연결', '백서버 · 진행 중'], ['info', '▶', '환불 문구', '류데이터 · 진행 중'],
        ['wait', '⏳', '결제 기능에 필요한 도구 설치', '백서버 · 허용 대기'], ['wait', '?', '보관 기간 질문', '류데이터 · 답 기다림'], ['neutral', '·', '영수증 화면', '채컬러 · 시작 전'], ['neutral', '·', '기존 기능 다시 확인', '표테스트 · 시작 전']];
      return page({
        counts: { chat: 128 },
        list: list([...withDev('표테스트: 기존 기능 다시 확인 41/120 통과 · 10:18'), ...more], { total: 46, more: '모두 보기 46개 ›', tools: `<div class="pane-pad" style="padding-top:0"><div class="inp" style="height:40px">${ic('search', 16)}<span class="ph">방 이름·직원 찾기</span></div></div>` }),
        room: room({ readPos: true, members: `리더 ${NAME[LEAD]} · ${NAME.chae} · ${NAME.pyo} · ${NAME.ryu} 외 5명 · 대표`, sum: [`${ROOM.task} · 하위 업무 12 · 승인 2건 기다림`],
          log: `<button class="more-link" style="align-self:center">이전 대화 더 보기 (1,240개)</button>${F.design}${F.qa}
            ${msg('ryu', '10:16', '환불 문구 3개 중 2개 정리했어요.')}${msg(LEAD, '10:17', `${at('ryu')} 남은 1개는 법무 확인 뒤에 넣어 주세요.`)}
            ${msg('pyo', '10:18', '기존 기능 다시 확인 120개 중 41개 통과했어요.')}`,
          foot: { float: `<button class="chat-new">${ic('down', 14)} 새 메시지 23 · 맨 아래로</button>` } }),
        aside: aside(tk, { n: '12개 중 8개', more: '하위 업무 모두 보기 12개 ›', report: true })
      });
    }
  });
})();
