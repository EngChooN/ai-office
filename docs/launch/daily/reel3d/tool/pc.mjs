// PC 창 촬영 공통: 1280×792 창, 마우스 화살표, 대화 창 열기
import { p, size, wait, mark } from './act.mjs'
export const PW = 1280, PH = 792
export const pcSize = () => size(PW, PH, 2)
/** 화살표를 (x, y)로 옮긴다. down이면 누른 모양 */
export const cursor = (x, y, ms = 0, down = false) => p.evaluate(([x, y, ms, down]) => {
  let e = document.getElementById('pc-cursor')
  if (!e) {
    e = document.createElement('div'); e.id = 'pc-cursor'
    e.style.cssText = 'position:fixed;left:0;top:0;width:44px;height:52px;z-index:2147483647;pointer-events:none;transform-origin:0 0'
    e.innerHTML = '<i style="position:absolute;left:-27px;top:-27px;width:54px;height:54px;border-radius:50%;background:rgba(96,65,219,.38);opacity:0;transition:opacity .12s"></i><svg width="44" height="52" viewBox="0 0 22 26" style="position:absolute;left:-3px;top:-3px;filter:drop-shadow(0 2px 4px rgba(0,0,0,.4))"><path d="M2 2v18l4.6-4.2 3 7 3.6-1.5-3-6.8H17z" fill="#15171c" stroke="#fff" stroke-width="1.7" stroke-linejoin="round"/></svg>'
    document.documentElement.append(e)
  }
  e.firstChild.style.opacity = down ? 1 : 0
  e.style.transition = `transform ${ms}ms cubic-bezier(.4,0,.2,1)`
  e.style.transform = `translate(${x}px,${y}px) scale(${down ? 0.88 : 1})`
}, [x, y, ms, down])
export const clickAt = async (x, y, k, ms = 650) => {
  await cursor(x, y, ms); await wait(ms + 60)
  await cursor(x, y, 90, true); mark(k); await wait(110)
  await p.mouse.click(x, y); await cursor(x, y, 120)
}
export const clickOn = async (l, k, ms) => { const b = await l.boundingBox(); await clickAt(b.x + b.width / 2, b.y + b.height / 2, k, ms) }
export const enter = async () => { const g = p.getByText('들어가기', { exact: true }); if (await g.count()) { await g.click(); await wait(2500) } }
export const chat = p.locator('[data-office-window="chat"]')
export const openTeam = async (name) => {
  await p.locator('[data-tour="office-dock"]').getByText('대화', { exact: true }).click(); await wait(1200)
  const row = chat.locator('[data-room-item]').filter({ hasText: name }).filter({ hasNotText: '전체 방' }).first()
  if (!(await row.isVisible())) { await chat.getByRole('button', { name: /뒤로|목록/ }).first().click(); await wait(700) }
  await row.click(); await wait(1000)
  if (!(await chat.innerText()).includes(`${name}\n팀 ·`)) throw new Error('다른 방이 열림')
}
