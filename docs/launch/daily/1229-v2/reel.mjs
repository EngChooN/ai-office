// 12-29 릴스 "단체방에 말해서 웹사이트 만들기" 장면표
// 녹화 원본: ~/ai-office-backups/web-demo-2026-12-28/rec → node reel/edit.mjs 1229-v2 --rec <그 폴더>
// 순서는 실제로 일어난 순서다: 말하기 → 질문 → 기획안 승인 → 만들기 → 결과물·완료 보고.
// 완성 페이지(site.html)는 직원이 만든 그대로다. 월요일에 찍어서 "준비 중"이 보인다(시계를 바꾸지 않음).
// 직원 작업 줄(명령·폴더 경로가 나옴)은 y 612 아래라서 잘라 낸다.
export const raws = ['chata', 'work', 'card', 'open', 'p-page']
export default ({ chata: a, work: w, card: c, open: o, 'p-page': g }) => {
  const team = '예시 팀 화면'
  const fast = '예시 팀 화면 · 빨리 감기'
  return {
    scenes: [
      { id: 'hook', raw: 'p-page', bg: 'purple', chip: 'AI Office 2.0', from: g.down - 0.9, to: g.menu + 1.3, crop: [0, 356], pops: [g.menu - 0.1], caps: [{ text: '이 웹사이트, 단체방에\n말해서 만들었어요' }] },
      { id: 'type', raw: 'chata', chip: team, from: a.send - 1.5, to: a.send + 0.15, crop: [492, 750], taps: [a.send], caps: [{ text: '어떤 가게인지\n적어 보내면' }] },
      { id: 'sent', raw: 'chata', chip: team, from: a.send + 0.7, to: a.send + 2.4, crop: [400, 640], caps: [{ text: '어떤 가게인지\n적어 보내면' }] },
      { id: 'ask', raw: 'chata', chip: team, from: a.a1 - 2.4, to: a.a1 + 0.5, crop: [280, 505], pops: [a.a1 - 2.3], taps: [a.a1], caps: [{ text: '모르는 건\n먼저 물어보고' }] },
      { id: 'answer', raw: 'chata', chip: team, from: a.answer - 1.7, to: a.answer + 0.15, crop: [262, 562], taps: [a.answer], caps: [{ text: '모르는 건\n먼저 물어보고' }] },
      { id: 'plan', raw: 'chata', chip: team, from: a.approve - 1.5, to: a.approve + 0.2, crop: [172, 476], taps: [a.approve], caps: [{ text: '기획안을\n승인하면' }] },
      { id: 'work', raw: 'work', bg: 'purple', chip: fast, from: 7, to: 79, speed: 20, freeze: 0.5, crop: [372, 612], caps: [{ text: '직원이 만들고\n확인까지 해요' }] },
      { id: 'card', raw: 'card', chip: team, from: c.report, to: c.report + 1.7, crop: [358, 682], dings: [c.report + 0.1], caps: [{ text: '다 되면\n결과물로 올려 줘요' }] },
      { id: 'open', raw: 'card', chip: team, from: c.open - 1.2, to: c.open + 0.2, crop: [196, 466], taps: [c.open], caps: [{ text: '다 되면\n결과물로 올려 줘요' }] },
      { id: 'inapp', raw: 'open', chip: team, from: o.open + 1.6, to: o.open + 3.4, crop: [195, 465], caps: [{ text: '열면 바로\n가게 페이지' }] },
      { id: 'belt', raw: 'p-page', bg: 'purple', chip: 'AI Office 2.0', from: g.belt + 0.2, to: g.belt + 2.2, crop: [0, 356], caps: [{ text: '말한 뒤 완성까지\n약 6분 30초' }] },
      { id: 'hours', raw: 'p-page', bg: 'purple', chip: 'AI Office 2.0', from: g.hours - 0.7, to: g.hours + 1.6, crop: [0, 356], dings: [g.hours], caps: [{ text: '말한 뒤 완성까지\n약 6분 30초' }] },
    ],
    ending: '다음은\n앱이에요',
    cover: { raw: 'p-page', at: g.hero + 0.2, crop: [32, 314], title: '말해서 만든\n웹사이트', note: 'AI 직원들이 약 6분 30초 만에 완성' },
  }
}
