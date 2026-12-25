// 12-28 릴스 "시켜 놓고 계속 들여다보세요?" 장면표 (녹화 use·excel)
export default ({ use: u, excel: x }) => {
  const r = [0, 1, 2, 3].map((i) => u.sendDone + 0.06 + 7.8 + 1.9 * i) // 보고 네 번이 올라오는 때 (record.mjs의 storyfirst·storygap)
  const fast = '예시 · 빨리 감기'
  return {
    scenes: [
      { id: 'hook', raw: 'use', bg: 'purple', chip: 'AI Office 2.0 · 예시 화면', from: r[1] - 0.5, to: r[1] + 1.8, freeze: 0.4, crop: [225, 480], fadeTop: true, pops: [r[1]], caps: [{ text: 'AI에게 일 맡겨 놓고\n계속 들여다보세요?' }] },
      { id: 'memo', raw: 'use', from: u.assign - 0.85, to: u.assign + 0.25, hold: 0.5, crop: [60, 299], taps: [u.assign], caps: [{ text: '메모 한 줄을\n시키면' }] },
      { id: 'staff', raw: 'use', from: u.staff - 0.75, to: u.staffDone + 0.25, crop: [290, 485], taps: [u.staff], caps: [{ text: '메모 한 줄을\n시키면' }] },
      { id: 'send', raw: 'use', from: u.send - 0.6, to: u.send + 0.25, crop: [490, 640], taps: [u.send], caps: [{ text: '메모 한 줄을\n시키면' }] },
      { id: 'start', raw: 'use', chip: fast, from: r[0] - 0.3, to: r[1] - 0.05, crop: [225, 480], fadeTop: true, pops: [r[0]], caps: [{ text: '시작할 때' }] },
      { id: 'step', raw: 'use', chip: fast, from: r[1] - 0.05, to: r[3] - 0.05, crop: [225, 480], fadeTop: true, pops: [r[1], r[2]], caps: [{ text: '단계가 끝날 때' }] },
      { id: 'final', raw: 'use', chip: fast, from: r[3] + 0.35, to: r[3] + 2.4, crop: [130, 480], dings: [r[3] + 0.4], caps: [{ text: '다 끝났을 때\n먼저 알려 줘요' }] },
      { id: 'excel', raw: 'excel', from: x.openDone + 1, to: x.openDone + 3.4, crop: [247, 520], caps: [{ text: '결과는\n엑셀 파일로' }] },
    ],
    ending: '먼저 보고하는\nAI 직원',
    cover: { raw: 'use', at: r[2] + 1.5, crop: [225, 480], title: '시켜 놓고\n딴 일 하세요' },
  }
}
