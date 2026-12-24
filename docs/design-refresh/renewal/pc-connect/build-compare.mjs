// 5개 안을 한 파일로 모으기: node build-compare.mjs → compare.html (그림은 jpg로 줄여 안에 넣음)
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const dir = path.dirname(fileURLToPath(import.meta.url))
const tmp = path.join(dir, 'shots', 'jpg')
fs.mkdirSync(tmp, { recursive: true })

const img = (src) => {
  const out = path.join(tmp, path.basename(src).replace(/\.png$/, '.jpg'))
  execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '82', src, '--out', out], { stdio: 'ignore' })
  return 'data:image/jpeg;base64,' + fs.readFileSync(out).toString('base64')
}
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')

const plans = [
  ['a', 'A안 — 아일랜드 표시', '맨 위 검은 알림 알약 왼쪽에 PC 이름 칸을 늘 붙여 둡니다.'],
  ['b', 'B안 — 맨 위 줄 칩', '신호등 바로 옆에 PC 색 칩 하나. 누르면 PC 고르기·돌아가기 메뉴.'],
  ['c', 'C안 — 메뉴판 이름 카드', '메뉴판 맨 위에 PC 카드 한 장과 [이 PC로] 버튼.'],
  ['d', 'D안 — 화면공유식 색 틀', '줌 화면 공유처럼 창 전체에 PC 색 틀 + 오른쪽 위 이름표.'],
  ['e', 'E안 — 바탕 색 물들이기', '창 바탕이 위쪽부터 PC 색으로 은은하게 물듭니다.'],
]

const notesOf = (name) => {
  const html = fs.readFileSync(path.join(dir, `${name}.html`), 'utf8')
  const m = html.match(/<dl class="notes"[^>]*>([\s\S]*?)<\/dl>/)
  return m ? m[1] : ''
}

const sections = plans.map(([k, title, one]) => `
<section class="plan" id="${k}">
  <h2>${esc(title)}</h2>
  <p class="one">${esc(one)}</p>
  <h3>평소 (다크 · 긴 PC 이름)</h3>
  <img src="${img(path.join(dir, 'shots', `${k}-pc.png`))}" alt="${esc(title)} 큰 그림">
  <h3>상태: 다시 연결 중 · 끊겼을 때 · 라이트 모드</h3>
  <img src="${img(path.join(dir, 'shots', `${k}-states.png`))}" alt="${esc(title)} 상태">
  <h3>이 PC 창과 나란히</h3>
  <img src="${img(path.join(dir, 'shots', `${k}-side.png`))}" alt="${esc(title)} 나란히">
  <dl class="notes">${notesOf(k)}</dl>
</section>`).join('\n')

const page = `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><title>다른 PC 연결 표시 — 새 시안 5개</title>
<style>
body { margin: 0; background: #16181d; color: #e8eaee; font: 15px/1.6 -apple-system, "Apple SD Gothic Neo", sans-serif; word-break: keep-all; }
.wrap { max-width: 1440px; margin: 0 auto; padding: 32px 20px 80px; }
h1 { font-size: 26px; margin: 0 0 6px; }
.sub { color: #a3a9b4; margin: 0 0 18px; }
nav { position: sticky; top: 0; z-index: 2; display: flex; gap: 8px; flex-wrap: wrap; padding: 10px 0; background: #16181d; }
nav a { color: #e8eaee; text-decoration: none; padding: 6px 14px; border-radius: 999px; background: #252932; font-size: 14px; }
nav a:hover { background: #323845; }
.plan, .now { margin-top: 40px; padding-top: 8px; border-top: 1px solid #2c313b; }
h2 { font-size: 22px; margin: 16px 0 4px; }
h3 { font-size: 14px; color: #a3a9b4; font-weight: 600; margin: 18px 0 8px; }
.one { margin: 0; color: #c9ced7; }
img { display: block; max-width: 100%; height: auto; border-radius: 10px; }
.notes { display: grid; grid-template-columns: 80px 1fr; gap: 8px 14px; margin: 18px 0 0; padding: 16px 18px; background: #1f232a; border-radius: 12px; }
.notes dt { font-weight: 700; color: #8fb6ff; }
.notes dd { margin: 0; }
ul.prob { margin: 6px 0 0; padding-left: 20px; color: #c9ced7; }
</style></head><body><div class="wrap">
<h1>다른 PC 연결 표시 — 새 시안 5개</h1>
<p class="sub">다른 PC 창을 열었을 때 '이건 내 PC가 아니라 다른 PC 창'임을 알리는 표시입니다. 지금 화면의 문제를 풀려고 5가지 방식으로 그렸어요. 모두 시안이고 앱은 아직 그대로예요.</p>
<nav><a href="#now">지금 화면</a>${plans.map(([k, t]) => `<a href="#${k}">${esc(t.split(' — ')[0])} ${esc(t.split(' — ')[1])}</a>`).join('')}</nav>
<section class="now" id="now">
  <h2>지금 화면</h2>
  <img src="${img(path.join(dir, 'now', 'now-dark.png'))}" alt="지금 화면">
  <ul class="prob">
    <li>진한 파란 띠가 경고처럼 튀고, 맨 위 알림과 시선을 다퉈요.</li>
    <li>PC 이름이 한 화면에 4번 나와요. 긴 이름이면 문장이 지저분해져요.</li>
    <li>띠가 본문 위에만 있어 메뉴판과 줄이 안 맞고, 제목을 아래로 밀어요.</li>
    <li>2px 파란 테두리가 '선택된 칸'이나 오류처럼 보여요.</li>
    <li>'이 PC로 돌아가기'가 끊겼을 때만 보여요.</li>
  </ul>
</section>
${sections}
</div></body></html>
`
fs.writeFileSync(path.join(dir, 'compare.html'), page)
console.log('만듦:', path.join(dir, 'compare.html'), Math.round(page.length / 1024) + 'KB')
