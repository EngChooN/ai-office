// 1-8 금요일 릴스 "폰에서도 내 사무실" (60fps). 2.1.0 앱이 PC에 띄우는 작은 창(휴대폰과 같은 화면, 412×720)을 예시 카페 회사로 찍어 폰 그림 틀에 넣었다. (찍는 법: ../reel3d/README.md '폰 편')
// 질문·답·답장은 실제로 맡기고 답해서 나온 것이다. 마지막은 같은 대화가 보이는 PC 창(1100×1100)이다.
// view: [녹화 시각, 왼쪽, 위, 폭]. -f로 끝나는 녹화는 폰 틀까지 그린 1080×1920이라 통째로 비춘다
const ALL = [[0, 0, 0, 1080]]
export const raws = ['pr-look-f', 'pr-ask-f', 'pr-walk-f', 'pr-answer-f', 'pr-done-f', 'pr-pc']
export default ({ 'pr-ask-f': a, 'pr-answer-f': r, 'pr-done-f': d, 'pr-pc': c }) => ({
  bg: { raw: 'pr-pc', at: 0.4 },
  scenes: [
    { id: 'hook', raw: 'pr-look-f', view: ALL, brand: 'AI Office', from: 0.2, to: 3.4, cap: '폰 속에 내 사무실', veil: 440 },
    { id: 'staff', raw: 'pr-ask-f', view: ALL, from: 0.3, to: a.staff + 1, taps: [a.staff], cap: '직원을 누르고', veil: 440 },
    { id: 'type', raw: 'pr-ask-f', view: ALL, from: a.type - 0.05, to: a.send + 0.42, freeze: 0.5, taps: [a.send], cap: '할 일을 적어 보내요', veil: 440 },
    { id: 'walk', raw: 'pr-walk-f', view: ALL, from: 0, to: 3.2, dings: [0.15], cap: '물어보러 오네요', veil: 440 },
    { id: 'open', raw: 'pr-answer-f', view: ALL, from: 0.5, to: r.open + 1.3, taps: [r.open], cap: '눌러서 질문을 봐요', veil: 440 },
    { id: 'pick', raw: 'pr-answer-f', view: ALL, from: r.open + 1.3, to: r.send + 1.5, taps: [r.pick, r.send], dings: [r.send + 0.5], cap: '고르고 보내면 끝', veil: 440 },
    { id: 'done', raw: 'pr-done-f', view: ALL, from: 0.7, to: 4.8, taps: [d.staff], cap: '답장이 완성됐어요', veil: 440 },
    { id: 'pc', raw: 'pr-pc', view: [[1.2, 130, 0, 618], [1.6, 130, 0, 618], [2.5, 482, 0, 618]], from: 0.4, to: 4.6, taps: [c.staff], cap: 'PC에도 그대로', veil: 440 },
  ],
  ending: { title: '말로 일을 맡기는\nAI 직원 사무실', more: '폰은 안드로이드 · PC는 켜 두세요', len: 3 },
  cover: { raw: 'pr-walk-f', at: 1.2, view: [0, 0, 1080], brand: 'AI Office', title: '폰 속에\n내 사무실', note: '예시 회사 화면' },
})
