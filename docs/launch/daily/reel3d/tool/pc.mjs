// PC 창 촬영 공통: 1100×792 창 (세로 화면에 잘라 쓰므로 높이가 기준), 마우스 화살표, 대화 창 열기
import { p, size, wait, mark } from './act.mjs'
import { go } from './cam.mjs'
import { pointOf } from './nav.mjs'
export const PW = 1100, PH = +(process.env.REEL_PH ?? 792) // 신문처럼 큰 창은 1100으로 키워 찍는다 (장면표의 pc도 같이)
/** 잘라 확대해도 흐리지 않은 배율. 카메라가 움직이면 MOVE(창 높이 = 1920), 글을 크게 보일 때는 READ. 대화 칸은 앱에서 끌어 줄일 수 있는 가장 좁은 폭(340) */
export const MOVE = 1920 / PH, READ = 3
export const px = (scale) => [Math.round(PW * scale / 2) * 2, Math.round(PH * scale / 2) * 2]
export const pcSize = async (scale) => {
  await size(PW, PH, scale)
  const isNew = await p.evaluate(() => {
    const w = JSON.stringify({ talk: 340, chat: 340 })
    if (localStorage.getItem('office:staffPanelWidth') === '340' && localStorage.getItem('office:windowWidths') === w) return false
    localStorage.setItem('office:staffPanelWidth', '340'); localStorage.setItem('office:windowWidths', w); location.reload(); return true
  })
  if (isNew) await wait(6000)
}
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
  if (!(await chat.count())) await p.locator('[data-tour="office-dock"]').getByText('대화', { exact: true }).click()
  // 목록·다른 방·업무 대화방 어디에 있든 그 팀 방이 나올 때까지 뒤로 간다
  for (let i = 0; i < 4; i++) {
    await wait(1100)
    if ((await chat.innerText()).includes(`${name}\n팀 ·`)) return
    const row = chat.locator('[data-room-item]').filter({ hasText: name }).filter({ hasNotText: '전체 방' }).first()
    if (await row.isVisible()) await row.click(); else await chat.getByRole('button', { name: /뒤로|목록/ }).first().click()
  }
  throw new Error('다른 방이 열림')
}
/** 직원 k가 화면 가로 x에 오게 하는 카메라 자리 (잘라 낸 화면에서 대화 칸 옆에 걸쳐 보이게) */
export const beside = async (k, x, to) => {
  const look = async (q) => { await go(q); await wait(500); return (await pointOf(k))[0] }
  const yaw = await p.evaluate(() => window.office3d.yaw), right = (n) => ({ ...to, x: to.x + n * Math.cos(yaw), z: to.z - n * Math.sin(yaw) })
  const a = await look(to), b = await look(right(1))
  return right((x - a) / (b - a))
}
