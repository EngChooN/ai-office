// 12-26 릴스 "뭘 시킬지 모르겠다면" 장면표 (녹화 pick)
export default ({ pick: e }) => ({
  scenes: [
    { id: 'hook', raw: 'pick', bg: 'purple', chip: 'AI Office 2.0 · 예시 화면', from: 0.1, to: 2.8, crop: [10, 330], caps: [{ text: 'AI 직원에게\n뭘 맡길지 모르겠다면' }] },
    { id: 'all', raw: 'pick', from: e.swipe + 0.05, to: e.all + 0.25, crop: [10, 330], taps: [e.all], caps: [{ text: '예시부터 열어 봐요' }] },
    { id: 'card', raw: 'pick', from: e.list, to: e.card + 0.25, crop: [250, 540], taps: [e.card], caps: [{ text: '하나 골라요\n예: 일정표 만들기' }] },
    { id: 'form', raw: 'pick', from: e.form, to: e.typed + 0.5, crop: [185, 415], taps: [e.todos, e.day], caps: [{ text: '빈칸만 채우고' }] },
    { id: 'send', raw: 'pick', from: e.typed + 0.5, to: e.send + 0.1, freeze: 1.3, crop: [440, 640], taps: [e.send], caps: [{ text: '[맡기기] 누르면' }, { at: 1.3, text: '나머지는\nAI 직원이 해요' }] },
  ],
  ending: 'AI Office 2.0\n나왔어요',
  cover: { raw: 'pick', at: e.card - 0.6, crop: [351, 540], white: 236, title: '뭘 시킬지\n모르겠다면' },
})
