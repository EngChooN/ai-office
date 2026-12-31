// 1-1 릴스 "AI Office가 뭔가요?" PC 화면판. 2.1.0 앱 창 전체(1280×792)를 예시 카페 회사로 찍었다. (찍는 법: ../reel3d/README.md 'PC 창')
// 직원 누르기와 대화(office), 보내기부터 보고까지(room)는 각각 한 번에 이어 찍은 것이다: 보낸 뒤 약 7초 만에 보고가 왔고, 1,875,000원은 예시 지출 10건의 합과 같다.
// 책상 장면(work)은 같은 회사 직원들에게 다른 글쓰기 일을 맡겨 따로 찍었다. room에서 책상에 앉은 홍보팀도 글쓰기 일을 하는 중이다. (글에 밝혔다)
export const raws = ['pc-office', 'pc-room', 'pc-work']
export default ({ 'pc-office': o, 'pc-room': r }) => ({
  bg: { raw: 'work', at: 2 },
  scenes: [
    { id: 'hook', raw: 'pc-office', pc: true, brand: 'AI Office', from: 0, to: 3, cap: '내 컴퓨터에 AI 직원\n사무실이 생겼어요' },
    { id: 'tap', raw: 'pc-office', pc: true, from: 3, to: o.staff + 0.25, taps: [o.staff], cap: '직원 한 명을\n누르면' },
    { id: 'talk', raw: 'pc-office', pc: true, from: o.staff + 0.25, to: o.staff + 3.25, pops: [o.staff + 0.9], cap: '바로 대화가\n열려요', say: '“카페 지출 정리를\n맡기시면 됩니다”', sayAt: o.staff + 0.9 },
    { id: 'type', raw: 'pc-room', pc: true, from: r.focus - 0.6, to: r.send + 0.15, taps: [r.send], cap: '팀 단체방에\n한 줄 보내면', lens: [858, 722, 220, 34], sayAt: r.type },
    { id: 'sent', raw: 'pc-room', pc: true, from: r.send + 0.5, to: r.send + 2.1, pops: [r.send + 0.7], cap: '팀장 직원이\n받아서', say: '이리드 님이 받았어요.', sayAt: r.send + 0.7 },
    { id: 'work', raw: 'pc-work', pc: true, from: 0, to: 3.2, cap: '자리에서\n일하고' },
    { id: 'report', raw: 'pc-room', pc: true, from: r.came + 0.2, to: r.came + 4.2, dings: [r.came + 0.25], cap: '끝나면\n보고해요', say: '12월 지출은 모두\n1,875,000원', sayAt: r.came + 0.7 },
  ],
  ending: { title: '말로 일을 맡기는\nAI 직원 사무실', more: '게임·앱·웹사이트도 말해서 만들어요', len: 3.2 },
  cover: { raw: 'pc-office', at: o.staff + 2.6, pc: true, brand: '내 컴퓨터 속 AI 직원 사무실', title: 'AI Office가\n뭔가요?', note: '예시 회사 화면' },
})
