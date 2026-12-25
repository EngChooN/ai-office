// 4번 카드의 예시 화면 촬영. 앱 소스는 그대로 두고, 찍는 동안만 시트 뒤 화면을 숨긴다.
// 준비: cd app && npx vite build -c vite.mobile.config.mts --mode preview --outDir /tmp/teaser/v2-live → 그 폴더를 localhost로 띄우기
// 사용: node shoot-examples.mjs [주소=http://localhost:5488/mobile-preview.html]
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import pw from '/Users/joonyoung/gwanak-hiking/node_modules/@playwright/test/index.js'

const URL = process.argv[2] ?? 'http://localhost:5488/mobile-preview.html'
const OUT = join(dirname(fileURLToPath(import.meta.url)), 'shots')
const browser = await pw.chromium.launch({ channel: 'chrome', headless: true })
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, colorScheme: 'light' })
context.setDefaultTimeout(8000)
const p = await context.newPage()
await p.goto(`${URL}?lang=ko&demo=ko&tips=0&calm=1&view=today&mode=light`)
await p.waitForSelector('html[data-preview-ready="1"]')
await p.waitForTimeout(3000)
const island = p.locator('.isl-xb').first()
if (await island.isVisible().catch(() => false)) { await island.click(); await p.waitForTimeout(600) }
await p.getByRole('button', { name: '새 업무', exact: true }).first().click()
await p.waitForTimeout(1000)
await p.getByRole('button', { name: '전체 보기', exact: true }).first().click()
await p.waitForTimeout(1500)
// 시트(유리 판) 뒤로 비치는 화면 내용 숨기기: 시트와 그 조상만 남긴다
const kept = await p.evaluate(() => {
  const dialogs = [...document.querySelectorAll('[role="dialog"]')]
  const sheet = dialogs.find((e) => e.innerText.includes('이런 일 시켜 보세요'))
  if (!sheet) return null
  for (let n = sheet; n !== document.body; n = n.parentElement)
    for (const s of n.parentElement.children) if (s !== n) s.style.setProperty('visibility', 'hidden', 'important')
  return { cls: sheet.className, dialogs: dialogs.length }
})
if (!kept) throw new Error('예시 시트를 못 찾음')
await p.waitForTimeout(500)
await p.evaluate(() => document.fonts.ready)
await p.screenshot({ path: join(OUT, '04-v2-examples-phone.png') })
const text = await p.evaluate(() => document.body.innerText)
console.log(kept, text.match(/\/Users\/\S*|[\w.+-]+@(?!example\.com)[\w-]+\.\w+|joonyoung/gi) ?? '보이면 안 되는 글자 없음')
await browser.close()
