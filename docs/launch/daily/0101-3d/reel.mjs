// 1-1 릴스 "AI Office가 뭔가요?" 장면표. 2.1.0 앱의 3D 사무실을 예시 카페 회사로 찍었다. (찍는 법: ../reel3d/README.md)
// 단체방 장면은 실제로 보내고 받은 것이다: 보낸 뒤 약 7초 만에 보고가 왔고, 합계 1,875,000원은 예시 지출 10건의 합과 같다.
// 일하는 장면(work)은 같은 회사 직원들에게 다른 글쓰기 일을 맡겨 따로 찍었다 (이리드도 앉아 있다. 글에 밝혔다). 진행 줄의 폴더 경로는 잘라 냈다.
export const raws = ['office', 'panel', 'room', 'work']
export default ({ office: o, room: r }) => ({
  bg: { raw: 'work', at: 2 },
  scenes: [
    { id: 'hook', raw: 'office', full: true, brand: 'AI Office', from: 0, to: 3.4, cap: '내 컴퓨터에 AI 직원\n사무실이 생겼어요' },
    { id: 'tap', raw: 'office', full: true, from: 3.4, to: o.staff + 0.2, taps: [o.staff], cap: '직원 한 명을\n누르면' },
    { id: 'talk', raw: 'panel', from: 0.1, to: 2.6, crop: [332, 472], pops: [0.15], cap: '바로 대화가\n열려요', say: '“카페 지출 정리를\n맡기시면 됩니다”' },
    { id: 'type', raw: 'room', from: r.type - 0.6, to: r.send + 0.15, crop: [440, 606], right: 14, taps: [r.send], cap: '팀 단체방에\n한 줄 보내면' },
    { id: 'sent', raw: 'room', from: r.send + 0.5, to: r.send + 1.7, crop: [300, 490], pops: [r.send + 0.5], cap: '팀장 직원이\n받아서' },
    { id: 'work', raw: 'work', full: true, dy: 230, from: 0, to: 3.1, cap: '자리에서\n일하고' },
    { id: 'report', raw: 'room', from: r.came + 0.5, to: r.end - 0.2, crop: [240, 430], x: [92, 336], dings: [r.came + 0.55], cap: '끝나면\n보고해요' },
  ],
  ending: { title: '말로 일을 맡기는\nAI 직원 사무실', more: '게임·앱·웹사이트도 말해서 만들어요' },
  cover: { raw: 'office', at: 2.5, dy: 150, brand: '내 컴퓨터 속 AI 직원 사무실', title: 'AI Office가\n뭔가요?', note: '예시 회사 화면' },
})
