// 화면 옮기기: 단체방 열기, 창 닫기, 직원 자리 찾기
import { p, wait, ids } from './act.mjs'
export const closeAll = async () => {
  for (let i = 0; i < 4; i++) {
    const w = p.locator('[data-office-window],aside[data-staff-panel]')
    if (!(await w.count())) break
    const x = w.first().getByRole('button', { name: '닫기' }).first()
    if (await x.count()) await x.click().catch(() => {}); else await p.keyboard.press('Escape')
    await wait(500)
  }
}
export const openRoom = async (name) => {
  await closeAll()
  await p.locator('[data-tour="nav-more"]').click(); await wait(500)
  await p.getByText('대화', { exact: true }).last().click(); await wait(900)
  const w = p.locator('[data-office-window="chat"]')
  const back = w.getByRole('button', { name: /뒤로|목록/ }).first()
  if (await back.count() && await back.isVisible()) { await back.click(); await wait(600) }
  await w.locator('[data-room-item]').filter({ hasText: name }).filter({ hasNotText: '전체 방' }).first().click(); await p.mouse.move(20, 400); await wait(1000)
  if (!(await w.innerText()).includes(`${name}\n팀 ·`)) throw new Error('다른 방이 열림')
}
export const pointOf = (id) => p.evaluate((id) => {
  const q = window.office3d.staffPoint(id), r = window.office3d.canvas.getBoundingClientRect()
  return q && [q[0] + r.x, q[1] + r.y]
}, ids[id] ?? id)
