// 12-31 릴스 "단체방에 말해서 새해 목표 체크 앱 만들기" 장면표
// 녹화 원본: ~/ai-office-backups/app-demo-2026-12-28/rec → node reel/edit.mjs 1231-v2 --rec <그 폴더>
// 순서는 실제로 일어난 순서다: 말하기 → 질문 → 기획안 승인 → 만들기 → 한 번 더 말해서 결과물로 받기 → 브라우저로 열기.
// 앱(app.html)은 직원이 만든 그대로다. p-use를 찍고 크롬을 완전히 끈 뒤 다시 켜서 찍은 것이 p-again이다.
// 결과물 창 안에서는 [더하기]가 먹지 않아(2.0.0) 쓰는 장면은 모두 브라우저에서 찍었다.
// 직원 작업 줄(명령·폴더 경로가 나옴)은 y 612 아래라서 잘라 낸다.
export const raws = ['chata', 'work', 'again', 'card', 'browse', 'p-use', 'p-again']
export default ({ chata: a, work: w, again: q, card: c, browse: b, 'p-use': u, 'p-again': g }) => {
  const team = '예시 팀 화면'
  const fast = '예시 팀 화면 · 빨리 감기'
  const app = 'AI Office 2.0'
  return {
    scenes: [
      { id: 'hook', raw: 'p-again', bg: 'purple', chip: app, from: g.h2 - 0.5, to: g.full + 1.9, crop: [44, 396], taps: [g.h2, g.h3], dings: [g.full], caps: [{ text: '이 앱, 단체방에\n말해서 만들었어요' }] },
      { id: 'type', raw: 'chata', chip: team, from: a.send - 1.5, to: a.send + 0.15, crop: [492, 750], taps: [a.send], caps: [{ text: '어떤 앱인지\n적어 보내면' }] },
      { id: 'sent', raw: 'chata', chip: team, from: a.send + 0.7, to: a.send + 2.3, crop: [400, 640], caps: [{ text: '어떤 앱인지\n적어 보내면' }] },
      { id: 'ask', raw: 'chata', chip: team, from: a.a1 + 0.3, to: a.a1 + 1, freeze: 0.9, crop: [262, 510], pops: [a.a1 + 0.35], caps: [{ text: '모르는 건\n먼저 물어보고' }] },
      { id: 'pick', raw: 'chata', chip: team, from: a.a1 + 0.9, to: a.a1 + 1.5, freeze: 1.1, taps: [a.a1 + 0.95], crop: [380, 514], x: [66, 314], caps: [{ text: '고른 답:\n목표만 남기고 새로' }] },
      { id: 'plan', raw: 'chata', chip: team, from: a.approve - 1.4, to: a.approve + 0.2, crop: [194, 524], taps: [a.approve], caps: [{ text: '기획안을\n승인하면' }] },
      { id: 'work', raw: 'work', bg: 'purple', chip: fast, from: 8, to: 205, speed: 55, crop: [372, 612], caps: [{ text: '직원이 만들고\n눌러 보며 확인해요' }] },
      { id: 'again', raw: 'again', chip: team, from: q.send2 + 0.9, to: q.send2 + 2.7, crop: [400, 640], pops: [q.send2 + 1], caps: [{ text: '파일도 달라고\n한 번 더 말하고' }] },
      { id: 'open', raw: 'card', chip: team, from: c.open - 1.3, to: c.open + 0.2, crop: [372, 463], x: [60, 312], taps: [c.open], caps: [{ text: '결과물까지\n약 7분 30초' }] },
      { id: 'browse', raw: 'browse', chip: team, from: b.browser - 1.3, to: b.browser + 0.3, crop: [50, 392], taps: [b.browser], caps: [{ text: '브라우저로 열면\n바로 쓸 수 있어요' }] },
      { id: 'write', raw: 'p-use', bg: 'purple', chip: app, from: u.type - 0.1, to: u.ok + 0.3, crop: [44, 396], taps: [u.ok], caps: [{ text: '새해 목표를\n적고' }] },
      { id: 'check', raw: 'p-use', bg: 'purple', chip: app, from: u.d0 - 0.35, to: u.d2 + 0.7, crop: [44, 396], taps: [u.d0, u.d1, u.d2], caps: [{ text: '한 날은\n콕 눌러 표시' }] },
      { id: 'back', raw: 'p-again', bg: 'purple', chip: app, from: g.back - 0.3, to: g.back + 1.6, crop: [44, 396], dings: [g.back], caps: [{ text: '같은 브라우저에\n목표가 저장돼요' }] },
    ],
    ending: '새해 목표,\n뭐 적을까요?',
    cover: { raw: 'p-again', at: g.full + 1.55, crop: [50, 312], title: '말해서 만든\n새해 목표 앱', note: 'AI 직원들이 약 7분 30초 만에 완성' },
  }
}
