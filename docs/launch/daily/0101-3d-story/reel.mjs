// 1-1 릴스 "AI 직원들이 사는 사무실" 이야기 편 (60fps). 2.1.0 앱 창(1100×792)을 예시 카페 회사로 찍어 화면 가득 잘라 확대했다. (찍는 법: ../reel3d/README.md '이야기 편')
// 단체방에 게임을 부탁한 것부터 완료 보고까지(st-room → st-work·st-play3 → st-walk → st-final)는 한 번의 일을 차례로 이어 찍은 것이다. 보고·질문·승인·게임 모두 실제 AI 직원이 했다.
// 첫 장면(st-hook)은 일을 맡기기 전에 찍었다. 중간 보고 카드(st-cards)는 그 일의 업무 대화방에 남은 글을 일이 끝난 뒤 넘겨 가며 찍었고, 게임 해 보기(st-game)도 일이 끝난 뒤다.
// 확인 담당(st-check·st-cheer)은 만든 게임을 한 번 더 확인받으며 찍었다. 도우미가 게임을 실제로 돌려 보고(앞서 찾은 겹침 2건은 고친 뒤) 문제 0건을 알린 순간이다.
// 파일 위치(폴더 경로)는 찍을 때 회색 띠로 가렸다. 직원 머리 위 게임 보상(+3,000,000)은 돈으로 보일 수 있어 나오는 구간을 쓰지 않았다.
// view: [녹화 시각, 왼쪽, 위, 폭]. 빠르기(speed)는 1·2배만 쓴다 (장면이 고르게 이어지게)
const FULL = [327, 0, 445], CHAT = [655, 0, 445]
export const raws = ['st-hook', 'st-room', 'st-cards', 'st-work', 'st-play3', 'st-walk', 'st-check', 'st-cheer', 'st-final', 'st-game', 'st-rest']
export default ({ 'st-room': r, 'st-cards': c, 'st-walk': w, 'st-game': g }) => ({
  bg: { raw: 'st-hook', at: 3 },
  scenes: [
    { id: 'hook', raw: 'st-hook', view: [[0, ...FULL]], brand: 'AI Office', from: 1, to: 4, cap: 'AI 직원들의 하루', veil: 530 },
    { id: 'type', raw: 'st-room', view: [[r.type, ...CHAT], [r.send, 688, 64, 409]], from: r.type - 0.15, to: r.send + 0.1, taps: [r.send], cap: '게임 하나\n부탁해 봤어요', lens: [806, 707, 232, 34], sayAt: r.type },
    { id: 'start', raw: 'st-room', view: [[r.begin - 0.3, 690, 60, 410], [r.begin + 1.75, 775, 150, 325]], from: r.begin - 0.3, to: r.begin + 0.133, freeze: 1.6, pops: [r.begin], cap: '팀장이 받아\n착수 보고' }, // 읽을 시간을 주려고 글이 뜬 채로 잠깐 세웠다 (그 사이 움직이는 것은 없다)
    { id: 'ask', raw: 'st-room', view: [[r.ask + 0.45, 770, 66, 330], [r.answer + 0.55, 792, 98, 300]], from: r.ask + 0.45, to: r.answer + 0.55, pops: [r.ask + 0.5], taps: [r.answer], cap: '궁금한 건\n되물어요' },
    { id: 'step', raw: 'st-cards', view: [[c.step - 0.4, 810, 156, 266], [c.step + 1.8, 814, 166, 258]], from: c.move + 0.1, to: c.step + 1.6, dings: [c.step - 0.3], cap: '하는 중에도\n중간 보고' },
    { id: 'work', raw: 'st-work', view: [[0, ...FULL]], from: 0.9, to: 3.3, cap: '자리에서 만들고', veil: 480 },
    { id: 'play', raw: 'st-play3', view: [[0, ...FULL]], from: 0.5, to: 3, cap: '옆에선 노는 중', veil: 480 },
    { id: 'walk', raw: 'st-walk', view: [[0, ...FULL]], from: 0.3, to: 3.3, speed: 2, cap: '서류 들고 출발', veil: 480 },
    { id: 'come', raw: 'st-walk', view: [[0, ...FULL]], from: 8, to: w.there + 0.2, speed: 2, cap: '대표실로 가요', veil: 480 },
    { id: 'there', raw: 'st-walk', view: [[0, ...FULL]], from: w.staff - 1.2, to: w.staff + 0.1, taps: [w.staff], cap: '대표실로 왔어요', veil: 480 },
    { id: 'approve', raw: 'st-walk', view: [[w.panel + 1, 12, 0, 445], [w.approve - 0.45, 12, 365, 240]], from: w.panel + 0.3, to: w.approve + 0.09, taps: [w.approve], cap: '내용 보고\n승인했어요' },
    { id: 'check', raw: 'st-check', view: [[0, 287, 32, 378]], from: 7.7, to: 9, cap: '게임 확인 중', veil: 480 },
    { id: 'cheer', raw: 'st-cheer', view: [[0, 300, 50, 360]], from: 0.05, to: 1.633, dings: [0.3], cap: '게임 확인 통과!', veil: 480 },
    { id: 'final', raw: 'st-final', view: [[0.3, 655, 0, 445], [1.6, 775, 110, 325]], from: 0.1, to: 2.6, dings: [0.2], cap: '다 만들면\n완료 보고' },
    { id: 'open', raw: 'st-game', view: [[g.open + 0.1, ...CHAT], [g.open + 0.7, ...FULL]], from: g.open - 0.75, to: g.open + 1, taps: [g.open], cap: '만든 게임을\n바로 열어서' },
    { id: 'game', raw: 'st-game', view: [[0, ...FULL]], from: g.go - 0.7, to: g.go + 0.7, taps: [g.go], cap: '한 판 해 봐요', veil: 480 },
    { id: 'game2', raw: 'st-game', view: [[0, ...FULL]], from: g.s7 - 0.13, to: g.s7 + 2.97, pops: [g.s7, g.s9, g.s11], cap: '한 판 해 봐요', veil: 480 },
    { id: 'rest', raw: 'st-rest', view: [[0, ...FULL]], from: 0.6, to: 3.8, cap: '끝나면 보드게임!', veil: 480 },
  ],
  ending: { title: '말로 일을 맡기는\nAI 직원 사무실', more: '게임·앱·웹사이트도 말해서 만들어요', len: 3 },
  cover: { raw: 'st-hook', at: 3, view: FULL, brand: 'AI Office', title: 'AI 직원들이\n게임을 만들면?', note: '예시 회사 화면' },
})
