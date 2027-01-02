// 일이 끝난 뒤 업무 대화방에 남은 착수 보고·중간 보고 카드를 차례로 비춘다 (실제로 온 글 그대로, 스크롤만 부드럽게)
import { p, wait, record, mark } from './act.mjs'
import { closeAll } from './nav.mjs'
import { MOVE, px, pcSize, cursor, enter, openTeam, chat, PW } from './pc.mjs'
const text = process.argv[2] ?? '새해 복주머니 받기 게임 만들어 줘'
await pcSize(MOVE); await closeAll(); await enter(); await openTeam('게임 만들기 팀')
await chat.getByText(text).filter({ visible: true }).last().click(); await wait(1500)
await cursor(0, 0); await p.evaluate(() => { document.getElementById('pc-cursor').style.opacity = 0 }); await p.mouse.move(PW * 0.5, 60)
/** 글이 적힌 카드가 창 높이 y에 오게 스크롤한다 */
const show = async (word, y, ms) => {
  await p.evaluate(([word, y, ms]) => {
    const box = document.querySelector('[data-office-window="chat"]'), e = [...box.querySelectorAll('*')].find((e) => !e.children.length && e.textContent.trim().startsWith(word))
    let s = e; while (s && !(s.scrollHeight > s.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(s).overflowY))) s = s.parentElement
    const a = s.scrollTop, d = e.getBoundingClientRect().top - y, t0 = performance.now()
    const run = () => { const k = ms ? Math.min(1, (performance.now() - t0) / ms) : 1; s.scrollTop = a + d * k * k * (3 - 2 * k); if (k < 1) requestAnimationFrame(run) }; run()
  }, [word, y, ms]); await wait(ms + 50)
}
for (let i = 0; i < 3; i++) { await show('착수 보고', 380, 0); await wait(500) } // 앞 글을 불러오며 자리가 밀리므로 몇 번 맞춘다
await record('st-cards', ...px(MOVE), async () => { mark('start'); await wait(2600); mark('move'); await show('중간 보고', 380, 1000); mark('step'); await wait(3200) })
process.exit(0)
