// 1-4 월요일 릴스 "우리 회사 신문이 나왔어요" (60fps). 2.1.0 앱 창(폭 1100)을 예시 카페 회사로 찍었다. (찍는 법: ../reel3d/README.md '신문 편')
// 신문 네 부와 이달의 직원은 앱이 업무 기록을 세어 스스로 만든 것이다. 그 업무 기록(지난 4주, 28건)은 미리 넣은 예시이고, 앱의 날짜를 월요일로 옮겨 가며 켰다.
// 마지막 일하는 장면은 직원 다섯에게 실제로 글쓰기를 맡기고 찍었다.
// view: [녹화 시각, 왼쪽, 위, 폭] (폭은 창 높이의 9/16까지: nw-open 697, 나머지 618)
const PAPER = [241, 0, 618]
export const raws = ['nw-open', 'nw-star', 'nw-shelf', 'nw-work']
export default ({ 'nw-open': o, 'nw-star': s, 'nw-shelf': h }) => ({
  bg: { raw: 'nw-open', at: 1 },
  scenes: [
    { id: 'hook', raw: 'nw-open', view: [[0, 202, 0, 697], [3.9, 262, 130, 620]], brand: 'AI Office', from: 0.9, to: 3.9, cap: '월요일 아침\n회사 신문이 왔어요', veil: 530 },
    { id: 'pick', raw: 'nw-open', view: [[3.9, 262, 130, 620], [o.paper, 300, 200, 480]], from: 3.9, to: o.paper + 0.08, taps: [o.paper], cap: '데스크에서 집어', veil: 480 },
    { id: 'open', raw: 'nw-open', view: [[o.paper + 1.4, 230, 0, 640], [o.paper + 2.6, 236, 30, 628]], from: o.paper + 0.15, to: o.paper + 3.6, pops: [o.paper + 0.2], cap: '한 주가 한 장에', veil: 440 },
    { id: 'chart', raw: 'nw-open', view: [[o.paper + 4.4, 250, 160, 600], [o.paper + 6.6, 256, 190, 588]], from: o.paper + 3.6, to: o.paper + 6.7, cap: '일주일에 16건\n신기록이래요', veil: 530 },
    { id: 'best', raw: 'nw-star', view: [[0.9, 420, 120, 500]], from: 0.5, to: s.best + 0.08, taps: [s.best], cap: '로비에는\n이달의 직원', veil: 530 },
    { id: 'stand', raw: 'nw-star', view: [[s.best + 1, 290, 75, 520], [s.best + 2.6, 320, 110, 460]], from: s.best + 0.12, to: s.best + 3, dings: [s.best + 0.3], cap: '1등은 오친절!', veil: 480 },
    { id: 'clap', raw: 'nw-star', view: [[s.clap - 0.3, 290, 75, 520]], from: s.clap - 0.3, to: s.clap3 + 1, taps: [s.clap, s.clap2, s.clap3], cap: '박수도 보내요', veil: 480 },
    { id: 'shelf', raw: 'nw-shelf', view: [[0, 482, 0, 618], [0.5, 640, 230, 460]], from: 0, to: 0.5, freeze: 1.3, pops: [0.05], cap: '지난 신문도\n모여 있어요', veil: 530 }, // 표지를 볼 시간을 주려고 잠깐 세웠다
    { id: 'photo', raw: 'nw-shelf', view: [[0, ...PAPER]], from: h.photo + 0.15, to: h.prev + 0.05, pops: [h.photo + 0.2], cap: '사무실을 꾸민 주', veil: 440 },
    { id: 'face', raw: 'nw-shelf', view: [[0, 262, 195, 508]], from: h.prev + 0.1, to: h.prev2 + 0.05, pops: [h.prev + 0.15], cap: '새 얼굴이 온 주', veil: 440 },
    { id: 'album', raw: 'nw-shelf', view: [[h.album0, 640, 120, 460]], from: h.album0 + 0.2, to: h.album - 0.1, pops: [h.album0 + 0.3], cap: '회사 앨범엔\n자라 온 모습', veil: 530 },
    { id: 'work', raw: 'nw-work', view: [[0, 190, 60, 585], [2.6, 205, 90, 560]], from: 0, to: 2.6, cap: '이번 주 이야기는\n다음 신문에!', veil: 530 },
  ],
  ending: { title: '말로 일을 맡기는\nAI 직원 사무실', more: '월요일마다 회사 신문이 나와요', len: 3 },
  cover: { raw: 'nw-open', at: 7.5, view: [245, 0, 610], brand: 'AI Office', title: '월요일 아침\n회사 신문이 왔다', note: '예시 회사 화면' },
})
