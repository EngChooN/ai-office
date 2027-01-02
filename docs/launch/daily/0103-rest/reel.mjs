// 1-3 새벽 릴스 "AI 직원들은 쉴 때 뭐 할까?" (60fps). 2.1.0 앱 창(1100×792)을 예시 카페 회사로 찍은 녹화(이야기 편 원본)에서 쉬는 장면만 모았다.
// 놀이 기구 배치와 방침 '쉼'은 미리 해 뒀다. 직원의 움직임과 말풍선은 앱이 스스로 한 것이다.
// view: [녹화 시각, 왼쪽, 위, 폭]
export const raws = ['st-hook', 'st-play3', 'st-rest', 'st-work']
export default () => ({
  bg: { raw: 'st-hook', at: 3 },
  scenes: [
    { id: 'hook', raw: 'st-hook', view: [[0.2, 360, 55, 370], [2.8, 380, 100, 345]], brand: 'AI Office', from: 0.2, to: 2.8, cap: '쉬는 시간의\nAI 직원들', veil: 530 },
    { id: 'claw', raw: 'st-hook', view: [[3, 340, 70, 270], [5.6, 352, 95, 245]], from: 3, to: 5.6, pops: [3.05], cap: '인형 뽑기 하고', veil: 480 },
    { id: 'drum', raw: 'st-play3', view: [[0, 285, 130, 270]], from: 0.2, to: 2.3, pops: [0.25], cap: '누구는 드럼 치고', veil: 480 },
    { id: 'dance', raw: 'st-play3', view: [[0, 515, 160, 270]], from: 2.3, to: 4.5, pops: [2.35], cap: '누구는 춤추고', veil: 480 },
    { id: 'hockey', raw: 'st-hook', view: [[0, 355, 220, 270]], from: 1.2, to: 3.6, pops: [1.25], cap: '에어하키 한 판', veil: 480 },
    { id: 'board', raw: 'st-rest', view: [[0.8, 350, 150, 290], [3.4, 370, 180, 260]], from: 0.8, to: 3.4, pops: [0.85], cap: '보드게임도 해요', veil: 480 },
    { id: 'sofa', raw: 'st-rest', view: [[6.4, 670, 90, 340]], from: 6.4, to: 9.4, pops: [6.45], cap: '소파에선 수다', veil: 480 },
    { id: 'work', raw: 'st-work', view: [[0.4, 340, 0, 320], [3.4, 370, 10, 270]], from: 0.4, to: 3.4, dings: [0.45], cap: '일 맡은 직원은\n자리에서 일해요' },
  ],
  ending: { title: '말로 일을 맡기는\nAI 직원 사무실', more: '쉬는 직원은 알아서 놀러 가요', len: 3 },
  cover: { raw: 'st-hook', at: 3, view: [360, 55, 370], brand: 'AI Office', title: 'AI 직원들은\n쉴 때 뭐 할까?', note: '예시 회사 화면' },
})
