// 소개 사이트 상세 창 사진 m7~m12 (card-detail-content.md §7-2). 형식은 ../../landing-readme-2.0/shots/tools/scenes.mjs와 같다
// 모두 16:10. 빌드는 /tmp/site2-shots/pc-b (데모 자료 m7·m10을 고친 빌드)
// 'Codex' 글자·회사 로고 그림·돈 금액은 자르거나 그 요소만 숨긴다 — 글자를 바꿔 쓰지 않는다 (§7-3)

/** 16:10 영역: 왼쪽·위·폭을 받아 높이를 맞춘다 */
const box = (x, y, width) => ({ x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round((width * 10) / 16) })
const NEXT = /^(다음|Next|次へ|下一步)/
// 직원 추가 2단계에 적어 둘 이름 (데모 '작은 온라인 가게'의 포장 담당)
const HIRE_NAME = { ko: '한포장', en: 'Pat Pack', ja: '箱田パック', zh: '包装小韩' }
// 빠른 대화 질문 칸에 적어 둘 문장
const QUICK_ASK = { ko: '택배 상자 100개, 어디서 사면 제일 싸?', en: 'Where can I get 100 shipping boxes cheapest?', ja: '配送用の箱を100個、どこで買うと一番安い？', zh: '100个快递纸箱在哪儿买最便宜？' }
const QUICK_TAB = /^(빠른 대화|Quick chat|クイックチャット|快速对话)$/
const COPY = { ko: '보고서 복사', en: 'Copy report', ja: 'レポートをコピー', zh: '复制报告' }
/** 어떤 요소의 조상 줄만 남기고 나머지 화면은 숨긴다 (뒤 화면 글자가 잘린 채 비치지 않게 — 기존 scenes.mjs와 같은 방식) */
const isolate = (sel) => (p) => p.evaluate((sel) => { let n = document.querySelector(sel); while (n && n !== document.body) { for (const s of n.parentElement.children) if (s !== n && !['STYLE', 'SCRIPT', 'LINK'].includes(s.tagName)) s.style.setProperty('visibility', 'hidden', 'important'); n = n.parentElement } }, sel)

export const SCENES = {
  // m7 서비스: 창 860(격자 2칸) · 개발 도구 카드(깃허브·Linear)를 빼 노션·캔바를 한 줄로 · 머리글자 칸(회사 상징 대신 쓰는 색 네모)은 숨김
  // 둘째 줄부터('준비 필요'·'연결 불가' 포함)는 숨김, 위 알림 띠도 숨김
  'more-service': {
    build: 'pc-b', q: 'view=services', w: 860, h: 600,
    act: async (p) => {
      await p.evaluate(() => {
        const grid = [...document.querySelectorAll('div.grid')].find((g) => g.children.length >= 8 && /grid-cols-3/.test(g.className))
        const cards = [...grid.children]
        // 서비스 목록 순서: notion, github, linear, canva, atlassian, gmail, …
        cards[1].style.setProperty('display', 'none', 'important')
        cards[2].style.setProperty('display', 'none', 'important')
        cards.slice(4).forEach((c) => c.style.setProperty('visibility', 'hidden', 'important'))
        for (const c of cards) { const ic = c.querySelector('span.grid.shrink-0'); if (ic) ic.style.setProperty('display', 'none', 'important') }
        document.querySelector('div.island')?.style.setProperty('visibility', 'hidden', 'important')
      })
      await p.waitForTimeout(400)
    },
    out: {
      'more-service': async (p) => {
        const b = await p.evaluate(() => { const g = [...document.querySelectorAll('div.grid')].find((g) => g.children.length >= 8 && /grid-cols-3/.test(g.className)).getBoundingClientRect(); const h = document.querySelector('h1').getBoundingClientRect(); return { x: g.x, w: g.width, top: h.y } })
        return box(b.x - 8, b.top - 16, b.w + 16)
      },
    },
  },
  // m8 직원 추가 2단계: 이름 + 얼굴 + '어떤 AI로 일할까요?' + Claude 카드. GPT 카드는 이름이 'Codex'로 나와(HireDialog가 PROVIDER_NAME을 씀) 아래로 잘라 냄
  'more-hire': {
    build: 'pc-b', q: 'view=org&hire=1',
    act: async (p, lang) => {
      await p.locator('[role=dialog] button').filter({ hasText: NEXT }).last().click(); await p.waitForTimeout(900)
      await p.locator('[role=dialog] input').first().fill(HIRE_NAME[lang]); await p.waitForTimeout(300)
      await isolate('[role=dialog]')(p)
      // 제목 위의 단계 막대·닫기 버튼은 영역 끝에 조금 걸치므로 숨김
      await p.evaluate(() => { const d = document.querySelector('[role=dialog]'), top = d.querySelector('h2').getBoundingClientRect().y; for (const e of d.querySelectorAll('*')) { const r = e.getBoundingClientRect(); if (r.height && r.bottom <= top + 1 && !e.querySelector('h2')) e.style.setProperty('visibility', 'hidden', 'important') } })
      await p.waitForTimeout(300)
    },
    out: {
      'more-hire': async (p) => {
        // 위: 제목 '직원 추가' 12px 위 · 아래: Claude 카드 8px 아래(GPT 카드는 그 아래라 범위 밖) · 폭은 16:10에 맞춰 창 가운데 기준
        const b = await p.evaluate(() => { const d = document.querySelector('[role=dialog]').getBoundingClientRect(); const h = document.querySelector('[role=dialog] h2').getBoundingClientRect(); const r = [...document.querySelectorAll('[role=dialog] [role=radiogroup]')].at(-1).firstElementChild.getBoundingClientRect(); return { cx: d.x + d.width / 2, top: h.y - 12, bottom: r.bottom + 8 } })
        const hgt = b.bottom - b.top, w = (hgt * 16) / 10; return { x: Math.round(b.cx - w / 2), y: Math.round(b.top), width: Math.round(w), height: Math.round(hgt) }
      },
    },
  },
  // m9 빠른 대화 시작: AI 고르기(Claude / GPT) + 예시 + 질문 칸. 모델 칸은 이 화면에 없음
  'more-quick': {
    build: 'pc-b', q: 'view=chat',
    act: async (p, lang) => {
      await p.getByText(QUICK_TAB).first().click(); await p.waitForTimeout(1200)
      await p.locator('textarea').last().fill(QUICK_ASK[lang]); await p.waitForTimeout(400)
    },
    out: {
      'more-quick': async (p) => {
        const b = await p.evaluate(() => { const ta = [...document.querySelectorAll('textarea')].at(-1); let n = ta; while (n && n.getBoundingClientRect().height < 250) n = n.parentElement; const r = n.getBoundingClientRect(); return { cx: r.x + r.width / 2, cy: r.y + r.height / 2, w: r.width } })
        const w = Math.max(560, Math.round(b.w + 20)); const c = box(0, 0, w); c.x = Math.round(b.cx - w / 2); c.y = Math.round(b.cy - c.height / 2); return c
      },
    },
  },
  // m10 하루 기록: 창 664(한 칸 배치) — 날짜 + '보고서 복사' 줄 + 직원별 기록
  // 고른 줄은 시각이 굵어져 ja에서 '14:2/6'처럼 꺾이므로(앱 문제), 사진 범위 밖의 아래 줄(13:20)을 골랐다가 뒤로 돌아온다
  'more-daily': {
    build: 'pc-b', q: 'view=report', w: 664, h: 900,
    act: async (p) => {
      await p.getByText('13:20', { exact: true }).first().click(); await p.waitForTimeout(800)
      await p.mouse.click(40, 32); await p.waitForTimeout(1000) // 좁은 창에선 상세 화면이 열림 → 왼쪽 위 '뒤로'
    },
    out: {
      'more-daily': async (p, lang) => {
        const b = await p.evaluate((label) => {
          const btn = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === label && x.getBoundingClientRect().width)
          const r = btn.getBoundingClientRect(); return { right: r.right, top: r.y }
        }, COPY[lang])
        return box(92, b.top - 14, b.right + 8 - 92)
      },
    },
  },
  // m11 AI 사용 비용: 창 760(한 칸 배치) — 돈 금액이 있는 위 카드 줄과 'GPT(Codex)' 묶음은 숨김 → 직원별 사용량 + Claude 사용률 막대
  'more-usage': {
    build: 'pc-b', q: 'view=payroll', w: 760, h: 900,
    act: async (p) => {
      await p.evaluate(() => {
        const tw = document.createTreeWalker(document.body, 4)
        while (tw.nextNode()) {
          const n = tw.currentNode, el = n.parentElement
          if (/^\s*\$\d/.test(n.data) && el.tagName === 'B') el.parentElement.parentElement.style.setProperty('display', 'none', 'important')
        }
        for (const h of document.querySelectorAll('h3')) if (/codex/i.test(h.textContent)) h.parentElement.style.setProperty('display', 'none', 'important')
        // 폰에서도 읽히게(창 760 · 한 칸 배치): 직원 2명 + Claude '최근 5시간'만 남기고 나머지 줄은 숨김
        const hide = (e) => e && e.style.setProperty('display', 'none', 'important')
        const [s1, s2] = [...document.querySelectorAll('section')].filter((x) => x.getBoundingClientRect().width > 200)
        ;[...s1.querySelectorAll('ul > li')].slice(2).forEach(hide); hide(s1.querySelector(':scope > div.border-t'))
        hide(s2.querySelectorAll('h3 ~ div')[1]); hide(s2.querySelector(':scope > p')); hide(s2.querySelector(':scope > div.mt-3'))
        for (const d of document.querySelectorAll('main details')) if (!s1.contains(d) && !s2.contains(d)) hide(d.closest('section') ?? d)
      })
      await p.waitForTimeout(500)
    },
    out: {
      'more-usage': async (p) => {
        const b = await p.evaluate(() => { const s = [...document.querySelectorAll('section')].filter((x) => x.getBoundingClientRect().width > 200 && x.getBoundingClientRect().height); const r = s.map((x) => x.getBoundingClientRect()); return { x: Math.min(...r.map((q) => q.x)), right: Math.max(...r.map((q) => q.right)), top: Math.min(...r.map((q) => q.y)) } })
        return box(b.x - 10, b.top - 10, b.right - b.x + 20)
      },
    },
  },
  // m12 꾸미기 상점: 창 860(한 줄 3칸) · '가구·소품' 탭 — 분류 고르기 칸·찾기 칸·등급 고르기 줄은 숨김 → 가진 코인 + 탭 + 가구 4칸(아랫줄 일부)
  'more-shop': {
    build: 'pc-b', q: 'view=shop', w: 860, h: 900, // 한 줄 3칸 — 폰에서 글자가 덜 작아지게
    act: async (p) => {
      await p.evaluate(() => [...document.querySelectorAll('main div.w-max > button')].filter((b) => b.getBoundingClientRect().width)[1].click())
      await p.waitForTimeout(1200)
      await p.evaluate(() => {
        const s = document.querySelector('label.glass-field select'); if (s) s.closest('label').style.setProperty('display', 'none', 'important')
        const grid = [...document.querySelectorAll('main div.grid')].find((g) => /auto-fill/.test(g.className))
        for (const c of grid.parentElement.children) if (c !== grid) c.style.setProperty('display', 'none', 'important')
      })
      await p.mouse.move(2, 2); await p.waitForTimeout(800)
    },
    out: {
      'more-shop': async (p) => {
        const b = await p.evaluate(() => { const grid = [...document.querySelectorAll('main div.grid')].find((g) => /auto-fill/.test(g.className)).getBoundingClientRect(); const coin = [...document.querySelectorAll('main div.mb-4')][0].getBoundingClientRect(); return { x: grid.x, w: grid.width, top: coin.y } })
        return box(b.x - 10, b.top - 10, b.w + 20)
      },
    },
  },
}
