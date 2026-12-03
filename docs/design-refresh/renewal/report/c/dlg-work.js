// C · (A안과 같은 칸 구성, 모양은 c/kit.js·theme.css) 창: 업무 카드 상세·기획 확인·하위 업무·대표 응답 대기 목록·결과물 상세/보기·되돌리기.
// 긴 내용(카드 상세·기획·결과물)은 800 넓은 창, 확인 창은 560. 폰은 아래 시트, 행동은 아래 고정.
(() => {
  const { ic, face, badge, btn, toast, NAME } = R;

  const CSS = `<style>
  .dlg-work-meta{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:12px;line-height:18px;color:var(--muted)}
  .dlg-work-meta b{color:var(--text);font-weight:600}
  .dlg-work-tabs{border-bottom:1px solid var(--line)}
  .dlg-work-tabs .tabs{border-bottom:0;width:max-content;padding:0}
  .dlg-work-two{display:grid;grid-template-columns:minmax(0,1fr);gap:16px}
  @media (min-width:768px){ .dlg-work-two{grid-template-columns:minmax(0,1fr) 220px} }
  .dlg-work-sub{display:flex;gap:10px;align-items:center;min-height:52px;padding:8px 12px;border-top:1px solid var(--line);min-width:0;flex-wrap:wrap}
  .dlg-work-sub:first-child{border-top:0}
  .dlg-work-sub .mm{flex:1 1 180px;min-width:0}
  .dlg-work-sub .mm b{display:block;font-size:14px;line-height:20px;font-weight:600;overflow-wrap:anywhere}
  .dlg-work-sub .mm span{display:block;font-size:12px;line-height:18px;color:var(--muted)}
  .dlg-work-sub.done .mm b{color:var(--muted)}
  .dlg-work-box{border:1px solid var(--line);border-radius:8px;min-width:0}
  .dlg-work-num{flex:none;width:24px;height:24px;border-radius:50%;background:var(--surface2);display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700}
  .dlg-work-view{border:1px solid var(--line);border-radius:8px;background:var(--surface2);min-height:280px;display:flex;flex-direction:column;gap:8px;padding:16px;min-width:0}
  .dlg-work-view .pv-shot{aspect-ratio:16/9;border:1px solid var(--line);border-radius:6px}
  .dlg-work-file{font-family:ui-monospace,Menlo,monospace;font-size:12px;line-height:18px;overflow-wrap:anywhere}
  </style>`;

  // 뒤 화면: 업무 보드 몇 줄
  const board = (overlay, o = {}) => R.shell({
    active: o.active || 'board', title: o.title || '업무 보드', sub: o.sub || '할 일 / 진행 중 / 검토 / 완료 · 예시 자료',
    actions: btn('＋ 새 업무', 'primary'), counts: o.counts,
    body: `${CSS}${o.top || ''}${R.rows(o.rows || [
      { f: 'baek', t: '홈페이지 검토', b: ['info', '◎ 검토 대기'], m: '백서버 · 검토 칸' },
      { f: 'pyo', t: '출시 준비 기획', b: ['wait', '⏳ 기획 확인 대기'], m: '표테스트 · 할 일 칸' },
      { f: 'chae', t: '랜딩 시안 정리', b: ['info', '▶ 진행 중'], m: '채컬러 · 하위 2/3' }
    ])}`,
    overlay
  });

  const meta = (f, extra) => `<div class="dlg-work-meta">${face(f, 20)}<b>${NAME[f]}</b>${extra}</div>`;
  const tabs = (on, sub = 3) => `<div class="hscroll dlg-work-tabs">${R.tabs([['설명', null, on === '설명'], ['하위 업무', sub, on === '하위 업무'], ['보고', 2, on === '보고'], ['기획안', null, on === '기획안']])}</div>`;
  const facts = (rows) => `<dl class="kv" style="align-content:start">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;

  const SUBS = [
    ['done', '첫 화면 문구 목록 뽑기', '백서버 · 13:20 완료'], ['done', '쉬운 말로 바꾸기', '백서버 · 13:58 완료'], ['run', '폰 390 폭 확인', '표테스트 · 6분째'],
    ['fail', '영문 페이지 같이 바꾸기', '채컬러 · 번역 파일을 찾지 못함'], ['todo', 'PC 1440 폭 확인', '표테스트 · 대기'], ['todo', '바뀐 화면 캡처 올리기', '백서버 · 대기']
  ];
  const subRow = ([st, t, m], i) => `<div class="dlg-work-sub ${st}"><span class="dlg-work-num">${i + 1}</span><div class="mm"><b>${t}</b><span>${m}</span></div>${{
    done: badge('ok', '✓ 완료'), run: badge('info', '▶ 진행 중'), fail: `${badge('err', '! 실패')}${btn('다시 시도', 'ghost', { icon: 'retry' })}`, todo: badge('neutral', '○ 할 일')
  }[st]}</div>`;

  const WAIT = [
    ['pyo', '결제 모듈 설치', '권한 승인', '1시간 12분째', '승인'],
    ['baek', 'API 문서 갱신', '질문: 옛 주소도 남길까요?', '48분째', '답변 보내기'],
    ['pyo', '출시 준비 기획', '기획 확인', '35분째', '기획 보기'],
    ['chae', '배너 3종 색 확인', '결과 검토', '22분째', '결과 보기'],
    ['ryu', '고객 목록 내보내기', '권한 승인 · 외부로 보냄', '18분째', '승인'],
    ['baek', '서버 재시작', '권한 승인', '9분째', '승인'],
    ['ryu', '주간 매출 요약', '질문: 환불도 포함할까요?', '3분째', '답변 보내기']
  ];

  const artifactBody = (state) => {
    if (state === 'loading') {
      return `<div class="dlg-work-view" aria-hidden="true"><span class="sk t"></span><span class="sk" style="flex:1;min-height:200px"></span><span class="sk l"></span></div>
        ${R.loading('결과물을 불러오는 중… 사무실 맥북에서 받는 중이에요')}`;
    }
    if (state === 'error') {
      return `<div class="failbox" role="alert"><b>! 결과를 열지 못했어요</b><div class="small">사무실 맥북과 연결이 끊겨서 불러오지 못했어요. 업무는 완료 그대로이고, 파일도 그 기기에 남아 있어요. 맥북이 켜져 있는지 확인한 뒤 다시 시도해 주세요.</div>
          <div class="hstack" style="margin-top:8px">${btn('다시 시도', 'primary', { icon: 'retry' })}${btn('연결 상태 보기', 'ghost')}</div></div>
        <div class="dlg-work-box" style="padding:12px"><div class="lbl-s">기기 연결</div><div class="hstack"><span class="dev off">사무실 맥북 · ! 끊김 · 마지막 14:35</span><span class="dev">이 PC · 연결됨</span></div></div>
        <div class="dsec"><h3>보고 본문</h3><div class="quote">첫 화면 문구를 바꾸고 390·1440 폭에서 확인했어요. 바뀐 화면 2장과 정리 문서를 첨부합니다.</div></div>`;
    }
    return `<div class="dlg-work-view"><div class="pv-shot"><i class="n"></i><i class="h"></i><i class="l"></i><i class="l s"></i><i class="b"></i></div><span class="small muted">home-1440.png · 실제 화면</span></div>`;
  };
  const viewer = (state) => R.win({
    wide: true, title: '홈페이지 시안 (PC)',
    desc: '백서버 · 홈페이지 검토 · 오늘 14:32',
    body: `<div class="between"><div class="hscroll dlg-work-tabs" style="border-bottom:0">${R.tabs([['실제 화면', null, true], ['원본', null, false]])}</div><span style="display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:0 10px;border:1px solid var(--input);border-radius:8px;font-size:13px;font-weight:600">v2 · 오늘 14:32${ic('down', 14)}</span></div>${artifactBody(state)}`,
    left: btn('닫기'),
    actions: state === 'error' ? `${btn('브라우저로 열기', 'secondary', { disabled: true })}${btn('파일 위치 열기', 'secondary', { disabled: true })}` : `${btn('브라우저로 열기', 'secondary', { disabled: state === 'loading' })}${btn('파일 위치 열기', 'secondary', { disabled: state === 'loading' })}`
  });

  R.page('dlg-work', {
    card: () => board(R.win({
      wide: true, title: '홈페이지 검토',
      desc: '첫 화면 문구를 쉬운 말로 바꾸고 폰·PC에서 깨지지 않는지 확인',
      body: `${meta('baek', `${badge('info', '◎ 검토 대기')}<span>· 보고 도착 14:32 · 마감 오늘 18:00</span>`)}${tabs('설명')}
        <div class="dlg-work-two"><div class="stack">
          <div class="dsec"><h3>업무 원문</h3><div class="quote">첫 화면 문구를 쉬운 말로 바꾸고 폰·PC에서 깨지지 않는지 확인해 주세요. 영문 페이지는 이번엔 빼도 돼요.</div></div>
          <div class="dsec"><h3>완료 기준</h3><ul class="tl"><li>✓ 390·1440 폭 캡처 첨부</li><li>✓ 바뀐 문구 목록 문서</li><li>○ 대표 검토 완료</li></ul></div>
          <div class="dsec"><h3>첨부 3</h3><div class="fileline">${ic('file')}<div class="fm"><b>바뀐 문구 정리.md</b><span>문서 · 사무실 맥북</span></div>${btn('열기', 'ghost')}</div></div></div>
          ${facts([['담당', '백서버'], ['칸', '검토'], ['프로젝트', '홈페이지'], ['하위 업무', '6개 중 2개 완료'], ['비용', '₩1,240 · 토큰 31k'], ['관련 대화', '<button class="more-link" style="padding:0">개발팀 단체방 ›</button>']])}</div>`,
      left: `${btn('닫기')}${btn('멈추기', 'ghost', { icon: 'pause' })}`,
      actions: `${btn('다시 요청')}${btn('검토 완료', 'primary', { icon: 'check' })}`
    })),

    plan: () => board(R.win({
      wide: true, title: '출시 준비 기획',
      desc: '표테스트가 기획안을 올렸어요. 승인하면 하위 업무 4개를 직원에게 나눠 맡겨요.',
      body: `${meta('pyo', `${badge('wait', '⏳ 기획 확인 대기')}<span>· 35분째 기다림</span>`)}${tabs('기획안', 4)}
        <div class="dsec"><h3>목표</h3><div class="quote">12월 10일 출시 전에 결제·안내 메일·화면 점검을 끝내요.</div></div>
        <div class="dsec"><h3>나눌 일 4개</h3><div class="dlg-work-box">${[['pyo', '결제 흐름 테스트 20건', '12월 5일'], ['ryu', '고객 안내 메일 초안', '12월 6일'], ['chae', '출시 배너 2종', '12월 6일'], ['baek', '서버 점검·백업', '12월 8일']].map(([f, t, d], i) => `<div class="dlg-work-sub"><span class="dlg-work-num">${i + 1}</span>${face(f, 28)}<div class="mm"><b>${t}</b><span>${NAME[f]} · 마감 ${d}</span></div></div>`).join('')}</div></div>
        <div class="dsec"><h3>실행하면</h3><ul class="tl"><li>• 업무 보드에 카드 4장이 생기고 바로 시작해요</li><li>• 예상 비용 약 ₩18,000 · 외부로 보내는 일 없음</li></ul></div>
        ${R.field('의견 (선택)', '', { ph: '다시 요청할 때 고칠 점을 적어 주세요' })}`,
      left: btn('이 일 그만두기', 'ghost'),
      actions: `${btn('다시 요청')}${btn('승인하고 배정', 'primary')}`
    }), { counts: { inbox: 5 } }),

    subtasks: () => board(R.win({
      wide: true, title: '홈페이지 검토 · 하위 업무',
      desc: '24개 중 9개 완료 · 1개 실패',
      body: `<div><div class="progress"><i style="width:38%"></i></div><div class="small muted" style="margin-top:4px">하위 9/24 완료 · ▶ 진행 중 5 · ! 실패 1</div></div>
        <div class="between"><div class="hscroll"><div class="chips" style="flex-wrap:nowrap">${R.chip('전체 24', true)}${R.chip('! 실패 1')}${R.chip('▶ 진행 중 5')}${R.chip('○ 할 일 9')}${R.chip('✓ 완료 9')}</div></div></div>
        <div class="inp">${ic('search', 16)}<span class="ph">하위 업무 찾기</span></div>
        <div class="dlg-work-box">${[SUBS[3], SUBS[2], ...SUBS.slice(4), SUBS[0], SUBS[1]].map(subRow).join('')}</div>
        <button class="more-link" style="text-align:left">모두 보기 24건 (18건 더)</button>`,
      left: btn('닫기'), actions: btn('＋ 새 하위 업무')
    })),

    waitlist: () => board(R.win({
      title: '대표 응답을 기다리는 일', desc: '7건 · 오래 기다린 순. 누르면 그 일로 바로 가요.',
      body: `<div class="dlg-work-box">${WAIT.map(([f, t, k, w, a], i) => `<div class="dlg-work-sub">${face(f, 32)}<div class="mm"><b>${t}</b><span>${k} · ${w}</span></div>${btn(a, i === 0 ? 'primary' : 'secondary')}</div>`).join('')}</div>`,
      left: btn('닫기'), actions: btn('결재함에서 모두 보기', 'secondary')
    }), { top: R.banner('wait', '⏳ 대표 응답 대기 7건', '결제 모듈 설치 1시간 12분째 · API 문서 갱신 48분째 · +5건', btn('모두 보기')), counts: { inbox: 7 } }),

    artifact: () => board(R.win({
      wide: true, title: '홈페이지 시안 (PC)',
      desc: '홈페이지 검토의 결과물이에요.',
      body: `${meta('baek', `${badge('ok', '✓ 완료')}<span>· 오늘 14:32 · 화면</span>`)}
        <div class="dlg-work-two"><div class="stack">${artifactBody('ok')}
          <div class="dsec"><h3>요약</h3><div class="quote">첫 화면 문구 12곳을 쉬운 말로 바꿨어요. 390·1440 폭에서 줄바꿈과 버튼 크기를 확인했어요.</div></div></div>
          ${facts([['종류', '화면 · HTML'], ['버전', 'v2 (2개)'], ['출처 기기', '<span class="dev">사무실 맥북</span>'], ['파일', '<span class="dlg-work-file">~/projects/home/out/home-1440.html</span>'], ['관련 업무', '<button class="more-link" style="padding:0">홈페이지 검토 ›</button>'], ['관련 대화', '<button class="more-link" style="padding:0">개발팀 단체방 ›</button>']])}</div>`,
      left: btn('닫기'),
      actions: `${btn('파일 위치 열기')}${btn('결과 보기', 'primary', { icon: 'eye' })}`
    }), { active: 'results', title: '보고·결과물', sub: '최근 30일 · 예시 자료' }),

    'viewer-loading': () => board(viewer('loading'), { active: 'results', title: '보고·결과물', sub: '최근 30일 · 예시 자료' }),
    'viewer-error': () => R.shell({
      active: 'results', title: '보고·결과물', sub: '최근 30일 · 예시 자료', body: `${CSS}${R.rows([{ f: 'baek', t: '홈페이지 시안 (PC)', b: ['ok', '✓ 완료'], m: '백서버 · 오늘 14:32' }, { f: 'ryu', t: '주간 매출 요약', b: ['ok', '✓ 완료'], m: '류데이터 · 오늘 11:40' }])}`,
      overlay: `${viewer('error')}${toast({ kind: 'err', title: '결과를 열지 못했어요', desc: '사무실 맥북 연결 끊김 · 닫을 때까지 보여요', actions: btn('다시 시도', 'ghost') })}`
    }),

    revert: () => R.shell({
      active: 'staff-tools', title: '바뀐 파일', sub: '백서버 · ~/projects/home · 예시 자료',
      body: `${CSS}${R.rows(['src/home/Hero.tsx', 'src/home/copy.ko.json', 'src/home/Footer.tsx', 'src/styles/home.css', 'public/og-home.png'].map((p, i) => ({ t: p, b: ['info', i === 4 ? '＋ 새 파일' : '± 고침'], m: i === 4 ? '이미지' : `+${12 + i * 7} −${3 + i}` })))}`,
      overlay: R.win({
        title: '작업 전으로 되돌릴까요?',
        desc: '백서버가 ‘홈페이지 검토’에서 바꾼 파일 5개를 일을 시작하기 전 상태로 돌려요.',
        body: `<div class="failbox"><b>! 되돌리면 이 변경은 사라져요</b><div class="small">고친 파일 4개는 원래 내용으로, 새로 만든 파일 1개는 지워져요. 이미 확정(커밋)한 변경과 결과물에 올린 캡처는 남아요.</div></div>
          <div class="dlg-work-box">${['src/home/Hero.tsx', 'src/home/copy.ko.json', 'src/home/Footer.tsx', 'src/styles/home.css', 'public/og-home.png'].map((p, i) => `<div class="dlg-work-sub"><div class="mm"><b class="dlg-work-file">${p}</b><span>${i === 4 ? '새 파일 → 지움' : '고친 파일 → 원래대로'}</span></div></div>`).join('')}</div>
          <div class="kv"><dt>기기</dt><dd><span class="dev">사무실 맥북</span></dd><dt>폴더</dt><dd class="dlg-work-file">~/projects/home</dd></div>`,
        left: btn('취소'), actions: btn('되돌리기', 'danger', { icon: 'retry' })
      })
    })
  });
})();
