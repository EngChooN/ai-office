// 첫 글 릴스 "단체방에 말해서 게임 만들기" 장면표
// 녹화 원본: ~/ai-office-backups/game-demo-2026-12-28/rec → node reel/edit.mjs 1228-v2 --rec <그 폴더>
// 순서는 실제로 일어난 순서다: 말하기 → 질문 → 기획안 승인 → 만들기 → 결과물.
// 직원 작업 줄(명령·폴더 경로가 나옴)은 y 612 아래라서 잘라 낸다.
export const raws = ['chata', 'chatb', 'card', 'open', 't-win']
export default ({ chata: a, chatb: b, card: c, open: o, 't-win': g }) => {
  const team = '예시 팀 화면'
  const fast = '예시 팀 화면 · 빨리 감기'
  const win = g.win7
  return {
    scenes: [
      { id: 'hook', raw: 't-win', bg: 'purple', chip: 'AI Office 2.0', from: g.coffee4 - 2.2, to: g.coffee4 + 0.9, crop: [238, 590], pops: [g.coffee4], caps: [{ text: '이 게임, 단체방에\n말해서 만들었어요' }] },
      { id: 'type', raw: 'chata', chip: team, from: a.send - 1.5, to: a.send + 0.15, crop: [490, 745], taps: [a.send], caps: [{ text: '만들고 싶은 걸\n적어 보내면' }] },
      { id: 'sent', raw: 'chata', chip: team, from: a.send + 0.7, to: a.send + 2.4, crop: [330, 612], caps: [{ text: '만들고 싶은 걸\n적어 보내면' }] },
      { id: 'ask', raw: 'chata', chip: team, from: a.a1 - 2.4, to: a.a1 + 0.5, crop: [160, 500], pops: [a.a1 - 2.3], taps: [a.a1], caps: [{ text: '모르는 건\n먼저 물어보고' }] },
      { id: 'answer', raw: 'chata', chip: team, from: a.answer - 1.7, to: a.answer + 0.15, crop: [300, 600], taps: [a.answer], caps: [{ text: '모르는 건\n먼저 물어보고' }] },
      { id: 'plan', raw: 'chata', chip: team, from: a.approve - 1.5, to: a.approve + 0.2, crop: [160, 510], taps: [a.approve], caps: [{ text: '기획안을\n승인하면' }] },
      { id: 'work', raw: 'chatb', bg: 'purple', chip: fast, from: 0.2, to: b.m34 - 0.5, speed: 4, crop: [340, 612], caps: [{ text: '직원이 만들고\n확인까지 해요' }] },
      { id: 'done', raw: 'card', chip: team, from: 0, to: 0.1, hold: 1.6, crop: [350, 612], dings: [0], caps: [{ text: '다 되면\n결과물로 올려 줘요' }] },
      { id: 'open', raw: 'card', chip: team, from: c.open - 1, to: c.open + 0.2, crop: [160, 480], taps: [c.open], caps: [{ text: '다 되면\n결과물로 올려 줘요' }] },
      { id: 'inapp', raw: 'open', chip: team, from: o.open + 1.6, to: o.open + 3.6, crop: [55, 405], caps: [{ text: '열면 바로\n게임 시작' }] },
      { id: 'win', raw: 't-win', bg: 'purple', chip: 'AI Office 2.0', from: win - 0.7, to: win + 2.3, freeze: 0.8, crop: [140, 492], dings: [win], caps: [{ text: '말한 뒤 완성까지\n약 7분 걸렸어요' }] },
    ],
    ending: '웹사이트와 앱은\n다음에 보여 드릴게요',
    endingSize: 88,
    cover: { raw: 't-win', at: g.coffee4 - 0.45, crop: [322, 592], title: '말해서 만든\n게임', note: 'AI 직원들이 약 7분 만에 완성' },
  }
}
