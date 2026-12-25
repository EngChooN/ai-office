// 12-27 카드의 항공권 비교 화면 촬영: 빈칸을 예시로 채우고, 시트 뒤 화면은 찍는 동안만 숨긴다 (앱 소스는 그대로)
// 준비는 ../reel/record.mjs와 같다. 사용: node shoot.mjs [주소]
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { homedir } from 'node:os'
const { default: pw } = await import(`${homedir()}/gwanak-hiking/node_modules/@playwright/test/index.js`)

const URL = process.argv[2] ?? 'http://localhost:5492/v2/mobile-preview.html'
const browser = await pw.chromium.launch({ channel: 'chrome', headless: true })
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, colorScheme: 'light' })
context.setDefaultTimeout(8000)
const p = await context.newPage()
await p.goto(`${URL}?lang=ko&demo=ko&tips=0&calm=1&view=today&mode=light`)
await p.waitForSelector('html[data-preview-ready="1"]')
await p.waitForTimeout(2000)
const island = p.locator('.isl-xb').first()
if (await island.isVisible().catch(() => false)) { await island.click(); await p.waitForTimeout(600) }
await p.getByRole('button', { name: '새 업무', exact: true }).first().click()
await p.waitForTimeout(800)
await p.getByRole('button', { name: '전체 보기', exact: true }).first().click()
await p.waitForTimeout(1200)
await p.getByText('항공권 3곳 비교표').last().click()
await p.waitForTimeout(1000)
await p.getByPlaceholder('예: 서울(인천)').fill('서울(인천)')
await p.getByPlaceholder('예: 오사카').fill('오사카')
await p.getByPlaceholder(/1월 10일 출발/).fill('1월 16일 출발, 1월 18일 돌아옴')
await p.evaluate(() => {
  document.activeElement?.blur()
  const sheet = [...document.querySelectorAll('[role="dialog"]')].find((e) => e.innerText.includes('항공권 3곳 비교표'))
  if (!sheet) throw new Error('시트를 못 찾음')
  for (let n = sheet; n !== document.body; n = n.parentElement)
    for (const s of n.parentElement.children) if (s !== n) s.style.setProperty('visibility', 'hidden', 'important')
})
await p.waitForTimeout(500)
await p.screenshot({ path: join(dirname(fileURLToPath(import.meta.url)), 'shots/02-errand-phone.png') })
await browser.close()
