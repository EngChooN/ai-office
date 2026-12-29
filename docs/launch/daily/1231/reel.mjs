// 12-31 릴스 "12월 지출 정리, 아직도 안 했다면" 장면표 (녹화 use·excel)
export default ({ use: u, excel: x }) => {
  const r = [0, 1, 2, 3].map((i) => u.sendDone + 0.06 + 7.8 + 1.9 * i)
  return {
    scenes: [
      { id: 'hook', raw: 'use', bg: 'purple', chip: 'AI Office 2.0 · 예시 화면', from: u.assign - 1.1, to: u.assign - 0.6, hold: 2.2, crop: [60, 299], caps: [{ text: '12월 지출 정리\n아직도 안 했다면' }] },
      { id: 'assign', raw: 'use', from: u.assign - 0.6, to: u.assign + 0.25, hold: 0.6, crop: [60, 299], taps: [u.assign], caps: [{ text: '적어 둔 한 줄에서\n[시키기]' }] },
      { id: 'staff', raw: 'use', from: u.staff - 0.95, to: u.staffDone + 0.45, crop: [290, 485], taps: [u.staff], caps: [{ text: '맡길 직원을 고르고' }] },
      { id: 'send', raw: 'use', from: u.send - 0.7, to: u.send + 0.25, crop: [490, 640], taps: [u.send], caps: [{ text: '한 번 더 [시키기]' }] },
      { id: 'work', raw: 'use', chip: '예시 · 빨리 감기', from: r[0] - 0.2, to: r[3] - 0.05, speed: 1.7, crop: [225, 480], fadeTop: true, pops: r.slice(0, 3), caps: [{ text: '직원이 정리하고' }] },
      { id: 'final', raw: 'use', chip: '예시 · 빨리 감기', from: r[3] + 0.35, to: r[3] + 2.2, crop: [130, 480], dings: [r[3] + 0.4], caps: [{ text: '다 되면 알려 줘요' }] },
      { id: 'excel', raw: 'excel', from: x.openDone + 1, to: x.openDone + 3.9, freeze: 0.8, crop: [247, 520], caps: [{ text: '엑셀 파일로\n돌아와요' }] },
    ],
    ending: '내년엔\nAI 직원과 함께',
    cover: { raw: 'excel', at: x.openDone + 3, crop: [247, 520], title: '12월 지출 정리\n아직이라면' },
  }
}
