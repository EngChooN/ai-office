// 1-3 21:00 릴스 "AI 직원에게 일 맡기는 법 4단계" (60fps). 2.1.0 앱 창(1100×792)을 예시 카페 회사로 찍은 이야기 편(0101-3d-story) 녹화를 네 단계로 다시 엮었다.
// 부탁 → 되묻기에 답 → 대표실 결재 → 완료 보고·결과물 열기는 한 번의 일을 이어 찍은 것이고, 중간 보고 카드와 게임 해 보기는 일이 끝난 뒤 찍었다.
// view: [녹화 시각, 왼쪽, 위, 폭]. 빠르기(speed)는 1·2배만 쓴다
const FULL = [327, 0, 445], CHAT = [655, 0, 445], NEAR = [350, 0, 400]
export const raws = ['st-hook', 'st-room', 'st-cards', 'st-walk', 'st-final', 'st-game']
export default ({ 'st-room': r, 'st-cards': c, 'st-walk': w, 'st-game': g }) => ({
  bg: { raw: 'st-hook', at: 3 },
  scenes: [
    { id: 'hook', raw: 'st-walk', view: [[0, ...NEAR]], brand: 'AI Office', from: 9, to: 11.4, speed: 2, cap: 'AI 직원에게\n일 맡기는 법', veil: 530 },
    { id: 'type', raw: 'st-room', view: [[r.type, ...CHAT], [r.send, 688, 64, 409]], from: r.type - 0.15, to: r.send + 0.1, taps: [r.send], cap: '1. 단체방에\n말로 부탁해요', lens: [806, 707, 232, 34], sayAt: r.type },
    { id: 'start', raw: 'st-room', view: [[r.begin - 0.3, 690, 60, 410], [r.begin + 1.75, 775, 150, 325]], from: r.begin - 0.3, to: r.begin + 0.133, freeze: 1.6, pops: [r.begin], cap: '팀장이 받아\n착수 보고' },
    { id: 'ask', raw: 'st-room', view: [[r.ask + 0.45, 770, 66, 330], [r.answer + 0.55, 792, 98, 300]], from: r.ask + 0.45, to: r.answer + 0.55, pops: [r.ask + 0.5], taps: [r.answer], cap: '2. 되물으면\n골라 주세요' },
    { id: 'step', raw: 'st-cards', view: [[c.step - 0.4, 810, 156, 266], [c.step + 1.8, 814, 166, 258]], from: c.move + 0.1, to: c.step + 1.6, dings: [c.step - 0.3], cap: '하는 중에도\n중간 보고' },
    { id: 'there', raw: 'st-walk', view: [[0, ...NEAR]], from: w.there - 1.6, to: w.staff + 0.1, speed: 2, taps: [w.staff], cap: '3. 승인할 일은\n들고 와요', veil: 480 },
    { id: 'approve', raw: 'st-walk', view: [[w.panel + 1, 12, 0, 445], [w.approve - 0.45, 12, 365, 240]], from: w.panel + 0.3, to: w.approve + 0.09, taps: [w.approve], cap: '내용 보고\n승인해요' },
    { id: 'final', raw: 'st-final', view: [[0.3, 655, 0, 445], [1.6, 775, 110, 325]], from: 0.1, to: 2.8, dings: [0.2], cap: '4. 다 되면\n완료 보고' },
    { id: 'open', raw: 'st-game', view: [[g.open + 0.1, ...CHAT], [g.open + 0.7, ...FULL]], from: g.open - 0.75, to: g.open + 1, taps: [g.open], cap: '결과물을\n바로 열어요' },
    { id: 'game', raw: 'st-game', view: [[0, ...FULL]], from: g.s7 - 0.13, to: g.s7 + 2.47, pops: [g.s7, g.s9], cap: '부탁한 게임이\n나왔어요', veil: 530 },
  ],
  ending: { title: '부탁하고 답하고\n승인하면 끝', more: '게임·앱·웹사이트도 말해서 만들어요', len: 3 },
  cover: { raw: 'st-walk', at: 17, view: NEAR, brand: 'AI Office', title: 'AI 직원에게\n일 맡기는 법', note: '예시 회사 화면' },
})
