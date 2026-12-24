// 소개 사이트 카드 m1~m6 상세 창 사진 (card-detail-content.md §7-2). 형식은 ../../landing-readme-2.0/shots/tools/scenes.mjs와 같다
// 빌드: PC_SHELL=1 vite build ... --outDir /tmp/site2-shots/pc-a (build: 'pc-a'). 자를 영역은 모두 16:10 → 1120×700
// - PC 넓은 화면(m1·m2)은 560×350 배율 2
// - m3·m4·m6은 창 폭 800(앱의 좁은 화면, 글자 16px)으로 목록을 꽉 차게 띄워 688×430 배율 1120/688 — 폰에서 줄였을 때 560×350(14px)과 비슷하게 읽힌다
// - m5는 1120에서 창을 연 뒤 창을 560폭으로 줄여 아래에서 올라오는 창(시트)으로 찍는다 (560×350 배율 2)
// 위쪽 알림 띠·도움말(.app-top)은 기능과 상관없어 모든 장면에서 숨긴다
const W = 560, H = 350, NW = 688, NH = 430
const ADD_MANUAL = { ko: '매뉴얼 추가', en: 'Add manual', ja: 'マニュアルを追加', zh: '添加手册' }
// m5 '말로 설명해서 만들기' 칸에 적어 둘 예시 (기획 §7-2)
const ASK = { ko: '매주 월요일에 지난주 지출을 표로 정리해 줘', en: "Every Monday, put last week's expenses into a table", ja: '毎週月曜日に先週の支出を表にまとめて', zh: '每周一把上周的支出整理成表格' }
// 아래 글은 데모 자료(fakeShell.ts SEC · demoData.ts DEMO_LIVE)·앱 사전(dict)의 그 언어 글 — 자리를 찾는 데만 쓴다
const SEC_ASK = { ko: '결재 남은 거 있어?', en: 'Anything waiting for approval?', ja: '承認待ちはある？', zh: '还有待审批的吗？' }
const POSTER_Q = { ko: '포스터 시안 중 어느 쪽으로 갈까요?', en: 'Which poster design should we go with?', ja: 'ポスター案はどちらにしますか？', zh: '海报用哪一版？' }
const MEET_LOG = { ko: '회의 내용', en: 'Discussion', ja: '会議の内容', zh: '会议内容' } // v3meet.sec.log
const NEW_TEAM = { ko: '새 팀·프로젝트', en: 'New team or project', ja: '新しいチーム・プロジェクト', zh: '新团队·项目' } // v3org.new
const SCHED_LIST = { ko: '예약 업무', en: 'Scheduled', ja: '予約業務', zh: '定时任务' }
const KNOW_ALL = { ko: '모든 지식', en: 'All knowledge', ja: 'すべてのナレッジ', zh: '全部知识' } // v3know.knowledge.all

const hideTop = (p) => p.evaluate(() => document.querySelectorAll('.app-top').forEach((e) => e.style.setProperty('visibility', 'hidden', 'important')))
/** 글이 든 가장 안쪽 요소 (x가 maxX보다 왼쪽인 것만) */
const elOf = (t, maxX = 1e9) => {
  const tw = document.createTreeWalker(document.body, 4)
  while (tw.nextNode()) { const n = tw.currentNode; if (n.data.includes(t) && n.parentElement.getBoundingClientRect().width && n.parentElement.getBoundingClientRect().left < maxX) return n.parentElement }
  return null
}
const scrollerOf = (e) => { while (e && !(e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY))) e = e.parentElement; return e }
/** 자른 영역의 위·아래 끝에 걸쳐 잘리는 줄(버튼·목록 칸)은 숨긴다 — 반쯤 잘린 글자가 사진에 남지 않게 */
const hideCut = (p, c) => p.evaluate((c) => {
  for (const e of document.querySelectorAll('button,[role=button],li,a')) {
    const r = e.getBoundingClientRect()
    if (r.height < 30 || r.width < 150 || r.right < c.x || r.left > c.x + c.width) continue
    const cut = (y) => r.top < y - 2 && r.bottom > y + 2
    if (cut(c.y) || cut(c.y + c.height)) e.style.setProperty('visibility', 'hidden', 'important')
  }
}, c)
/** 좁은 화면(800폭)의 꽉 찬 판 하나를 688×430으로 — 판이 더 크면 위를 맞추고, 작으면 가운데 */
const panelClip = (p, t, l, alignTop) => p.evaluate(({ t, NW, NH, alignTop }) => {
  let e = (() => { const tw = document.createTreeWalker(document.body, 4); while (tw.nextNode()) if (tw.currentNode.data.trim().startsWith(t) && tw.currentNode.parentElement.getBoundingClientRect().width) return tw.currentNode.parentElement })()
  while (e && !(e.getBoundingClientRect().width > 600 && parseFloat(getComputedStyle(e).borderTopLeftRadius) >= 12)) e = e.parentElement
  const r = e.getBoundingClientRect()
  const y = alignTop ? r.top - 8 : r.top - (NH - r.height) / 2
  return { x: Math.round(r.left + r.width / 2 - NW / 2), y: Math.round(y), width: NW, height: NH }
}, { t: t[l], NW, NH, alignTop })

export const SCENES = {
  // m1 비서: 내 질문 + 비서 답 + 확인 카드 1장. 대화를 올려 질문을 판 위쪽에 두고, 아래 걸리는 두 번째 카드는 숨긴다
  'more-secretary': {
    build: 'pc-a', q: 'view=secretary', w: 1120, h: 700,
    act: async (p, l) => {
      await hideTop(p)
      await p.evaluate(({ ask, poster, elOf, scrollerOf }) => {
        const find = eval(elOf), sc = eval(scrollerOf)
        const me = find(ask, 760), s = sc(me), top = s.getBoundingClientRect().top
        s.scrollTop += me.getBoundingClientRect().top - (top + 44)
        let card = find(poster, 760); while (card && card.getBoundingClientRect().height < 100) card = card.parentElement
        card.style.setProperty('visibility', 'hidden', 'important')
        // 질문 위(밤사이 정리 끝부분)는 판 위 끝에 잘려 비치므로 숨긴다
        const limit = me.getBoundingClientRect().top - 26
        for (const e of s.querySelectorAll('*')) if (e.getBoundingClientRect().bottom <= limit) e.style.setProperty('visibility', 'hidden', 'important')
      }, { ask: SEC_ASK[l], poster: POSTER_Q[l], elOf: elOf.toString(), scrollerOf: scrollerOf.toString() })
      await p.waitForTimeout(500)
    },
    out: {
      'more-secretary': async (p, l) => {
        const r = await p.evaluate(({ ask, elOf, scrollerOf }) => { const s = eval(scrollerOf)(eval(elOf)(ask, 760)).getBoundingClientRect(); return { x: s.left, y: s.top, w: s.width } }, { ask: SEC_ASK[l], elOf: elOf.toString(), scrollerOf: scrollerOf.toString() })
        return { x: Math.round(r.x + r.w / 2 - W / 2), y: Math.round(r.y - 12), width: W, height: H }
      },
    },
  },
  // m2 회의: '연말 행사 회의'의 회의 내용(직원 발언). 창 960이면 회의 상세가 목록 아래 넓게(572폭) 놓인다
  'more-meeting': {
    build: 'pc-a', q: 'view=meeting', w: 960, h: 700,
    act: async (p, l) => {
      await hideTop(p)
      await p.evaluate(({ t, elOf, scrollerOf }) => { const h = eval(elOf)(t); const s = eval(scrollerOf)(h); s.scrollTop += h.getBoundingClientRect().top - 230 }, { t: MEET_LOG[l], elOf: elOf.toString(), scrollerOf: scrollerOf.toString() })
      await p.waitForTimeout(500)
    },
    out: {
      'more-meeting': async (p, l) => {
        const r = await p.evaluate(({ t, elOf }) => { const h = eval(elOf)(t); let s = h; while (s && s.tagName !== 'SECTION') s = s.parentElement; const a = s.getBoundingClientRect(), b = h.getBoundingClientRect(); return { cx: a.left + a.width / 2, y: b.top } }, { t: MEET_LOG[l], elOf: elOf.toString() })
        const c = { x: Math.round(r.cx - W / 2), y: Math.round(r.y - 22), width: W, height: H }
        await hideCut(p, c)
        return c
      },
    },
  },
  // m3 팀 구성: 팀 2개(리더 ★) + 프로젝트 + '새 팀·프로젝트'. 좁은 화면이라 상세(작업 폴더)는 안 열린다
  'more-team': {
    build: 'pc-a', q: 'view=org', w: 800, h: 700, dpr: 1120 / NW,
    act: hideTop,
    out: {
      'more-team': async (p, l) => {
        const b = await p.evaluate((t) => { const e = [...document.querySelectorAll('button')].find((x) => x.textContent.includes(t) && x.getBoundingClientRect().width > 300); return e.getBoundingClientRect().toJSON() }, NEW_TEAM[l])
        const c = { x: Math.round(b.left + b.width / 2 - NW / 2), y: Math.round(b.bottom + 10 - NH), width: NW, height: NH }
        await hideCut(p, c)
        return c
      },
    },
  },
  // m4 일정: 예약 3줄(시각·요일·다음 실행). 좁은 화면 목록 판
  // ja·zh: lib.mjs의 글꼴 덮어쓰기(-apple-system, Hiragino/PingFang) 뒤에 BlinkMacSystemFont(SF)를 넣는다 — 촬영용 크롬은 -apple-system을 못 찾아
  //   숫자가 히라기노로 넓어져(51px) 48px 시각 칸에서 '09:0 / 0'으로 꺾인다. 실제 맥 앱은 숫자가 SF(46px)라 안 꺾인다
  'more-schedule': {
    build: 'pc-a', q: 'view=schedule', w: 800, h: 700, dpr: 1120 / NW,
    act: async (p, l) => {
      await hideTop(p)
      const f = { ja: "'Hiragino Sans'", zh: "'PingFang SC'" }[l]
      if (f) await p.evaluate((f) => { const s = document.createElement('style'); s.textContent = `:root,body{--font-sans:-apple-system,BlinkMacSystemFont,${f}!important}`; document.head.append(s) }, f)
      await p.waitForTimeout(400)
    },
    out: { 'more-schedule': async (p, l) => { const c = await panelClip(p, SCHED_LIST, l, true); await hideCut(p, c); return c } },
  },
  // m5 매뉴얼 추가 › 말로 설명해서 만들기: 예시 문장을 적고 창을 560폭으로 줄여 시트로. 제목~'초안 만들기'가 350 안에 들게 창 높이를 맞춘다
  'more-manual': {
    build: 'pc-a', q: 'view=manuals', w: 1120, h: 700,
    act: async (p, l) => {
      await p.getByRole('button', { name: ADD_MANUAL[l] }).first().click(); await p.waitForTimeout(1200)
      await p.locator('[role=dialog] textarea').first().fill(ASK[l]); await p.waitForTimeout(300)
      // 창 높이를 2px씩 줄이며 찾는다: 자른 영역(높이 350, 창 아래 끝 안)이 위 '1/2 시작 방법' 줄 아래~제목 사이에서 시작하고 '초안 만들기'를 담게
      for (let h = 480; h >= 380; h -= 2) {
        await p.setViewportSize({ width: W, height: h }); await p.waitForTimeout(500)
        // '어떤 일을 …?' 묶음(이름표+칸)을 스크롤 영역 맨 위에 — 위 선택지 카드가 반쯤 걸리지 않게
        const m = await p.evaluate(({ sc, t }) => {
          const d = document.querySelector('[role=dialog]'), ta = d.querySelector('textarea'), g = ta.parentElement, s = eval(sc)(ta)
          s.scrollTop += g.getBoundingClientRect().top - s.getBoundingClientRect().top - 1
          const title = [...d.querySelectorAll('*')].find((e) => e.children.length === 0 && e.textContent.trim() === t).getBoundingClientRect().top
          const step = Math.max(0, ...[...d.querySelectorAll('*')].filter((e) => !e.children.length && e.textContent.trim()).map((e) => e.getBoundingClientRect().bottom).filter((y) => y <= title + 1))
          const btn = [...d.querySelectorAll('button')].filter((x) => x.getBoundingClientRect().width > 300).at(-1).getBoundingClientRect().bottom
          const below = g.nextElementSibling ? g.nextElementSibling.getBoundingClientRect().top - s.getBoundingClientRect().bottom : 99
          return { title, step, btn, below }
        }, { sc: scrollerOf.toString(), t: ADD_MANUAL[l] })
        const lo = Math.max(m.step + 1, m.btn + 6 - H), hi = Math.min(m.title - 1, h - H)
        if (lo <= hi) { p.m5y = Math.round((lo + hi) / 2); break }
      }
      if (p.m5y == null) throw new Error('m5: 맞는 창 높이 없음')
      // 칸 아래 '업무 종류' 묶음은 '아래로 더 있어요' 흐림 밑에 반쯤 비쳐 글자가 잘려 보인다 — 숨긴다
      await p.evaluate(() => { const nx = document.querySelector('[role=dialog] textarea').parentElement.nextElementSibling; if (nx) nx.style.setProperty('visibility', 'hidden', 'important') })
      await hideTop(p)
      // 시트가 반투명이라 뒤 매뉴얼 목록(work-flow 같은 이름)이 비친다 — 시트만 남기고 뒤 화면은 숨긴다
      await p.evaluate(() => { let n = document.querySelector('[role=dialog]'); while (n && n !== document.body) { for (const s of n.parentElement.children) if (s !== n && !['STYLE', 'SCRIPT', 'LINK'].includes(s.tagName)) s.style.setProperty('visibility', 'hidden', 'important'); n = n.parentElement } })
      await p.mouse.move(2, 2); await p.waitForTimeout(800)
    },
    out: {
      'more-manual': async (p) => ({ x: 0, y: p.m5y, width: W, height: H }),
    },
  },
  // m6 지식 창고: 위 줄(매뉴얼·지식·서비스, 종류, + 지식 남기기) + 지식 목록. 잘리는 줄은 숨김
  'more-knowledge': {
    build: 'pc-a', q: 'view=knowledge', w: 800, h: 700, dpr: 1120 / NW,
    act: hideTop,
    out: {
      'more-knowledge': async (p, l) => {
        const top = await p.evaluate(() => Math.min(...[...document.querySelectorAll('[role=tab],[role=tablist] button')].map((e) => e.getBoundingClientRect()).filter((r) => r.width).map((r) => r.top)))
        const c = await panelClip(p, KNOW_ALL, l, true)
        c.y = Math.round((Number.isFinite(top) ? top : c.y) - 10)
        await hideCut(p, c)
        return c
      },
    },
  },
}
