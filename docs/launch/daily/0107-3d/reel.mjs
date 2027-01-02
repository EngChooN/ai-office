// 1-7 목요일 릴스 "사무실을 내 맘대로 꾸며요" (60fps). 2.1.0 앱 창(1100×1100)을 예시 카페 회사로 찍었다. (찍는 법: ../reel3d/README.md '꾸미기 편')
// 물건을 놓고, 벽지·바닥을 바꾸고, 빈 땅을 끌어 카페를 짓는 것을 실제로 눌러서 했다. 코인은 미리 넣어 둔 예시이고, 공사 3분은 실제로 기다린 뒤 기다린 부분만 잘라 냈다.
// view: [녹화 시각, 왼쪽, 위, 폭] (폭은 618까지)
const ROOM = [241, 0, 618]
export const raws = ['de-room', 'de-party', 'de-build', 'de-cafe', 'de-fin', 'de-open']
export default ({ 'de-room': r, 'de-build': b }) => {
  const put = (k, cap) => ({ id: k, raw: 'de-room', view: [[0, ...ROOM]], from: r[k + 'Tab'] + 0.12, to: r[k + 'On'] + 0.85, taps: [r[k], r[k + 'On']], cap, veil: 440 })
  return {
    bg: { raw: 'de-party', at: 2 },
    scenes: [
      { id: 'before', raw: 'de-room', view: [[0, 290, 0, 560]], brand: 'AI Office', from: 0, to: 1.25, cap: '밋밋한 사무실', veil: 440 },
      { id: 'after', raw: 'de-party', view: [[2, 262, 0, 560]], brand: 'AI Office', from: 2, to: 3.9, dings: [2.1], cap: '이렇게 꾸몄어요', veil: 440 },
      { id: 'wall', raw: 'de-room', view: [[0, ...ROOM]], from: r.tab1b + 0.15, to: r.wallOn + 1, taps: [r.wall, r.wallOn], cap: '벽지를 고르고\n방을 누르면 끝', veil: 530 },
      { id: 'floor', raw: 'de-room', view: [[0, ...ROOM]], from: r.tab2 + 0.15, to: r.floorOn + 0.9, taps: [r.floor, r.floorOn], cap: '바닥은 원목으로', veil: 440 },
      put('tent', '텐트 하나'), put('game', '오락기 하나'), put('cat', '고양이 한 마리'), put('dog', '강아지도 한 마리'),
      { id: 'party', raw: 'de-party', view: [[0, 200, 40, 540], [5, 290, 40, 540]], from: 0.3, to: 4.2, cap: '견학단이\n구경 왔어요', veil: 530 },
      { id: 'build', raw: 'de-build', view: [[0, 190, 0, 618]], from: b.tab1 + 0.15, to: b.drop + 0.9, taps: [b.cafe], pops: [b.drop], cap: '빈 땅을 쭉 끌면', veil: 440 },
      { id: 'work', raw: 'de-cafe', view: [[3.4, 240, 0, 618], [6, 250, 0, 600]], from: 3.6, to: 6, cap: '뚝딱뚝딱 3분', veil: 440 },
      { id: 'done', raw: 'de-fin', view: [[2, 230, 0, 600]], from: 3.1, to: 4.5, dings: [3.6], cap: '카페 완성!', veil: 440 },
      { id: 'cafe', raw: 'de-open', view: [[0, 250, 0, 600], [4.5, 262, 0, 560]], from: 0.2, to: 3.2, cap: '다들 커피 마시러\n왔네요', veil: 530 },
    ],
    ending: { title: '말로 일을 맡기는\nAI 직원 사무실', more: '꾸미는 코인은 일하면 모여요', len: 3 },
    cover: { raw: 'de-party', at: 3, view: [255, 0, 600], brand: 'AI Office', title: '내 사무실을\n내 맘대로', note: '예시 회사 화면' },
  }
}
