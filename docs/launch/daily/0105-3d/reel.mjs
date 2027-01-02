// 1-5 화요일 릴스 "목표를 고르면 건물이 자라요" (60fps). 2.1.0 앱 창(1100×1100)을 예시 카페 회사로 찍었다. (찍는 법: ../reel3d/README.md '목표 편')
// 다섯 가지 일은 AI 직원이 실제로 했고(홈페이지도 그 결과물), 자라는 장면은 끝낸 일을 '확인 대기'로 되돌려 두고 하나씩 다시 확인하며 한데 모아 찍었다.
// view: [녹화 시각, 왼쪽, 위, 폭] (폭은 618까지)
const FULL = [241, 0, 618], SITE = [245, 170, 520]
export const raws = ['gl-pick', 'gl-desk', 'gl-grow1', 'gl-look', 'gl-last']
export default ({ 'gl-pick': k, 'gl-grow1': g, 'gl-look': l, 'gl-last': e }) => {
  const grow = (n, cap) => ({ id: 'g' + n, raw: 'gl-grow1', view: [[g['g' + n], ...SITE]], from: g['g' + n] + GROW[0], to: g['g' + n] + GROW[1], dings: [g['g' + n] + GROW[2]], cap, veil: 480 })
  return {
    bg: { raw: 'gl-grow1', at: 21 },
    scenes: [
      { id: 'hook', raw: 'gl-grow1', view: [[g.g4, 245, 170, 520], [g.g4 + 3.9, 268, 190, 480]], brand: 'AI Office', from: g.g4 + 0.5, to: g.g4 + 3.6, dings: [g.g4 + GROW[2]], cap: '일을 끝내면\n건물이 자라요', veil: 530 },
      { id: 'goal', raw: 'gl-pick', view: [[0, ...FULL]], from: k.new + 0.15, to: k.app + 0.08, pops: [k.new + 0.2], taps: [k.app], cap: '올해 목표를\n하나 골라요', veil: 530 },
      { id: 'type', raw: 'gl-pick', view: [[0, ...FULL]], from: k.type - 0.1, to: k.who - 0.1, cap: '딸기 카페\n홈페이지 만들기', veil: 530 },
      { id: 'steps', raw: 'gl-pick', view: [[0, ...FULL]], from: k.steps - 0.9, to: k.make + 0.08, taps: [k.make], cap: '할 일 5개가\n준비돼요', veil: 530 },
      { id: 'go', raw: 'gl-pick', view: [[0, ...FULL]], from: k.ready - 0.3, to: k.go + 0.7, taps: [k.go], cap: '시작을 누르면', veil: 440 },
      { id: 'desk', raw: 'gl-desk', view: [[0, 385, 170, 450], [4.5, 410, 210, 400]], from: 1.6, to: 4.4, cap: '담당 직원이\n일을 시작해요', veil: 530 },
      grow(1, '하나 끝, 설계 창고'), grow(2, '둘 끝, 발사대'), grow(3, '셋 끝, 조립 탑'), grow(5, '다섯 끝, 관제소'),
      { id: 'site', raw: 'gl-look', view: [[0.5, 0, 0, 618], [1.7, 470, 0, 618], [l.pick, 470, 0, 618], [l.pick + 0.35, 302, 0, 618], [l.add, 302, 0, 618], [l.add + 0.4, 470, 0, 618], [l.note, 470, 0, 618], [l.note + 0.3, 241, 0, 618]], from: 0.3, to: 7.2, taps: [l.pick, l.add, l.note], cap: '홈페이지도 완성!', veil: 440 },
      { id: 'last', raw: 'gl-last', view: [[0, 265, 130, 520], [6, 280, 130, 490]], from: e.end6 + 0.6, to: 5.6, dings: [e.end6 + GROW[2]], cap: '다 이루면 발사!', veil: 480 },
    ],
    ending: { title: '말로 일을 맡기는\nAI 직원 사무실', more: '목표를 고르고 시작만 누르세요', len: 3 },
    cover: { raw: 'gl-last', at: 5, view: [265, 130, 520], brand: 'AI Office', title: '일을 끝내면\n건물이 자라요', note: '예시 회사 화면' },
  }
}
const GROW = [1, 2.8, 1.75]
