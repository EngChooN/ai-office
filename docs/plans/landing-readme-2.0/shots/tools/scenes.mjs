// 장면: build(pc 1400×885 배율 2 / phone 390×844 배율 3) · q(주소) · w·h·dpr(창) · act(조작) · out{파일 이름: 자를 영역(CSS px) 또는 null=전체}
// 출력 크기는 encode.py의 SIZE가 정한다 (design.md '촬영표 교체안'). 영역이 출력과 다르면 encode.py가 같은 비율로 줄인다
import fs from 'node:fs'
import { ROOT } from './lib.mjs'
const clickText = (t) => async (p) => { await p.getByText(t, { exact: false }).last().click({ force: true }); await p.waitForTimeout(1500) }
const PLAN = { ko: '연말 할인 행사 기획', en: 'Year-end sale plan', ja: '年末セールの企画', zh: '年末促销方案' }
// demoStory.ts의 결과 파일 이름
const XLSX = { ko: '12월-지출-정리.xlsx', en: 'december-expenses.xlsx', ja: '12月の支出まとめ.xlsx', zh: '12月支出整理.xlsx' }
/** 어떤 요소의 조상 줄만 남기고 나머지 화면은 숨긴다 (뒤 화면 글자가 잘린 채 비치지 않게) */
const isolate = (sel) => (p) => p.evaluate((sel) => { let n = document.querySelector(sel); while (n && n !== document.body) { for (const s of n.parentElement.children) if (s !== n && !['STYLE', 'SCRIPT', 'LINK'].includes(s.tagName)) s.style.setProperty('visibility', 'hidden', 'important'); n = n.parentElement } }, sel)

export const SCENES = {
  // 1. 오늘의 업무 전체 + 리드미용(왼쪽 목록 + 가운데 질문 칸, 16:9)
  today: { build: 'pc', q: 'view=today', out: { today: null, 'today-readme': { x: 232, y: 180, width: 896, height: 504 } } },
  // 2. 결과물: 엑셀 미리보기 [열기]·[내려받기] — 창을 800×500으로 열어 통째로 (배율 1.8 → 1440×900)
  docs: { build: 'pc', q: 'view=gallery', w: 800, h: 500, dpr: 1.8, act: (p, l) => clickText(XLSX[l])(p), out: { docs: null } },
  // 3. 메모: 창 폭 988이면 편집 칸이 560폭 — 제목·할 일 4줄·진행/완료·[시키기]
  memo: { build: 'pc', q: 'view=memo', w: 988, h: 625, out: { memo: { x: 404, y: 128, width: 560, height: 350 } } },
  // 4. 폰 결재함: 기획 확인을 열어 검토할 글과 [다시 요청]·[승인]이 함께 보이게
  'phone-inbox': { build: 'phone', q: 'view=inbox', act: async (p, l) => { await p.getByText(PLAN[l]).first().click(); await p.waitForTimeout(1500) }, out: { 'phone-inbox': null } },
  // 5. 펼친 사무실 알림: 카드 가운데 560×350, 뒤 화면 숨김
  island: {
    build: 'pc', q: 'view=today&isl=open',
    act: async (p) => { await p.waitForTimeout(1500); await isolate('.isl-card')(p); await p.waitForTimeout(300) },
    out: { island: async (p) => { const b = await p.locator('.isl-card').boundingBox(); return { x: Math.round(b.x + b.width / 2 - 280), y: 0, width: 560, height: 350 } } },
  },
  // 6. 업무 대화: 대표 요청 → 착수 → 1/3 → 2/3 보고 (좁으면 보고 우선, 784×490 → 1440×900)
  thread: { build: 'pc', q: 'openthread=ds1', w: 1280, h: 800, out: { thread: { x: 476, y: 170, width: 784, height: 490 } } },
  // 7. 사무실 안: 이름표·말풍선 숨기고 2.5배 확대 — 글자가 없어 언어 공용(ko로 찍어 복사, shoot.mjs의 shared)
  office: {
    build: 'pc', q: 'view=map&inside=1', shared: true,
    act: async (p) => {
      await p.waitForTimeout(1500)
      const js = '/pc/assets/' + fs.readdirSync(`${ROOT}/pc/assets`).find((f) => /^officeStage-.*\.js$/.test(f))
      await p.evaluate(async (js) => { const { officeStage } = await import(js); const sc = officeStage.mainScene(); for (const a of sc.actors.values()) { a.label.setAlpha(0); a.mark.setAlpha(0) } sc.zoomBy(2.5); sc.cameras.main.centerOn(820, 400) }, js)
      await p.evaluate(() => [...document.querySelectorAll('button')].filter((b) => { const r = b.getBoundingClientRect(); return (r.width === 40 || r.width === 44) && r.left > 900 && r.top > 600 }).forEach((b) => (b.style.visibility = 'hidden')))
      await p.mouse.move(2, 2); await p.waitForTimeout(1200)
    },
    out: { office: async (p) => { const b = await p.evaluate(() => { const r = document.querySelector('canvas').parentElement.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height } }); return { x: Math.round(b.x + b.w / 2 - 400), y: Math.round(b.y + b.h / 2 - 250), width: 800, height: 500 } } },
  },
  // 8. 심부름 예시: 예시 모음 › 리서처 탭의 2×2 카드(항공권·최저가·공고·요약), 16:10
  errands: {
    build: 'pc', q: 'view=today&examples=all',
    act: async (p) => { await p.locator('[role=dialog] [role=tab]').nth(2).click(); await p.mouse.move(2, 2); await p.waitForTimeout(800) },
    out: {
      errands: async (p) => {
        const c = await p.evaluate(() => [...document.querySelectorAll('[role=dialog] .grid.grid-cols-3 > *')].slice(0, 2).map((e) => { const b = e.getBoundingClientRect(); return [b.x, b.y, b.width] }))
        const pad = 14, x = c[0][0] - pad, y = c[0][1] - pad, w = c[1][0] + c[1][2] + pad - x
        return { x, y, width: w, height: (w * 10) / 16 }
      },
    },
  },
}
