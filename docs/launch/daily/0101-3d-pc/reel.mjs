// 1-1 릴스 "AI Office가 뭔가요?" PC 화면판. 2.1.0 앱 창(1100×792)을 예시 카페 회사로 찍어 화면 가득 잘라 확대했다. (찍는 법: ../reel3d/README.md 'PC 창')
// 직원 누르기와 대화(office), 보내기부터 보고까지(room)는 각각 한 번에 이어 찍은 것이다: 보낸 뒤 약 7초 만에 보고가 왔고, 1,875,000원은 예시 지출 10건의 합과 같다.
// 책상 장면(work)은 같은 회사 직원들에게 다른 글쓰기 일을 맡겨 따로 찍었다. room에서 책상에 앉은 홍보팀도 글쓰기 일을 하는 중이다. (글에 밝혔다)
// 직원에게 다가가는 움직임(push)은 절반 속도로 찍어 2배로 돌렸다. 대화가 열리면 사무실이 왼쪽으로 170 밀리므로, 누른 직원이 제자리에 보이게 157에서 시작해 대화로 옮긴다.
// 표지(pc-cover)는 같은 날 같은 방법으로 찍은 pc-office의 다른 촬영본이다.
// view: [녹화 시각, 왼쪽, 위, 폭]. 대화는 x 760부터라, 왼쪽을 그보다 앞에 두어 3D 사무실이 걸치게 한다
export const raws = ['pc-office', 'pc-room', 'pc-work']
export default ({ 'pc-office': o, 'pc-room': r }) => {
  const pan = [[0, 410, 0, 445], [o.push, 395, 0, 445], [o.near, 327, 0, 445]]
  return {
    bg: { raw: 'work', at: 2 },
    scenes: [
      { id: 'hook', raw: 'pc-office', view: pan, brand: 'AI Office', from: 0, to: o.push, cap: '내 컴퓨터에 AI 직원\n사무실이 생겼어요' },
      { id: 'push', raw: 'pc-office', view: pan, from: o.push, to: o.near, speed: 2, cap: '직원 한 명을\n누르면' },
      { id: 'tap', raw: 'pc-office', view: pan, from: o.near, to: o.staff + 0.2, taps: [o.staff], cap: '직원 한 명을\n누르면' },
      { id: 'talk', raw: 'pc-office', view: [[o.side - 0.1, 157, 0, 445], [o.side + 0.8, 655, 0, 445], [o.side + 1.1, 655, 0, 445], [o.side + 2.1, 688, 60, 400]], from: o.side - 0.2, to: o.side + 3.7, pops: [o.side + 0.2], cap: '바로 대화가\n열려요' },
      { id: 'type', raw: 'pc-room', view: [[r.focus - 0.6, 655, 0, 445], [r.type + 0.3, 688, 64, 409]], from: r.focus - 0.6, to: r.send + 0.15, taps: [r.send], cap: '팀 단체방에\n한 줄 보내면', lens: [806, 707, 160, 34], sayAt: r.type },
      { id: 'sent', raw: 'pc-room', view: [[r.send, 688, 64, 409]], from: r.send + 0.5, to: r.send + 1.9, pops: [r.send + 0.7], cap: '팀장 직원이\n받아서' },
      { id: 'work', raw: 'pc-work', view: [[0, 327, 0, 445]], from: 0, to: 3.2, cap: '자리에서\n일하고' },
      { id: 'report', raw: 'pc-room', view: [[r.came + 0.5, 655, 0, 445], [r.came + 1.6, 700, 70, 390]], from: r.came + 0.2, to: r.came + 4.2, dings: [r.came + 0.25], cap: '끝나면\n보고해요' },
    ],
    ending: { title: '말로 일을 맡기는\nAI 직원 사무실', more: '게임·앱·웹사이트도 말해서 만들어요', len: 3.2 },
    cover: { raw: 'pc-cover', at: 4.95, view: [327, 0, 445], brand: '내 컴퓨터 속 AI 직원 사무실', title: 'AI Office가\n뭔가요?', note: '예시 회사 화면' },
  }
}
