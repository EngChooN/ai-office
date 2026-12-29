// 1-3 릴스 "단체방에 말해서 고치기" 장면표. 12-29에 만든 빵집 웹사이트를 같은 단체방에 말해서 고쳤다.
// 녹화 원본: ~/ai-office-backups/fix-demo-2026-12-28/rec 를 복사한 폴더에서
//   node 0103-v2/record-compare.mjs <그 폴더> (첫 장면·표지의 비교 화면) → node reel/edit.mjs 0103-v2 --rec <그 폴더>
// 순서는 실제로 일어난 순서다: 말하기(said.txt) → 기획안 승인 → 고치기 → 결과물 열기. 직원이 물어본 것은 없었다.
// 잰 시간: 보낸 때 18:27:38 → 완료 보고 18:36:09 (8분 31초).
// site.html은 직원이 고친 그대로다. 고치기 전은 1229-v2/site.html. 비교 화면은 같은 배율로 나란히 배치했고 좌우 여백을 똑같이 잘랐다. '고치기 전·고친 뒤' 표시와 보라 선만 찍을 때 얹었다.
// 중요한 단추·글은 y 1240 안에 들어오게 잘랐다. 허락 요청에 나오는 명령 글은 잘라 냈다.
export const raws = ['chata', 'plan', 'work', 'card', 'open', 'p-side', 'p-salt', 'p-form']
export default ({ chata: a, plan: p, card: c, open: o, 'p-side': m, 'p-salt': s, 'p-form': f }) => {
  const team = '예시 팀 화면'
  const fast = '예시 팀 화면 · 빨리 감기'
  const app = 'AI Office 2.0'
  const x = [58, 322]
  const say = [{ text: '같은 단체방에\n다시 말하고' }]
  const plan = [{ text: '기획안을\n승인하면' }]
  const work = [{ text: '직원들이\n나눠서 고쳐요' }]
  return {
    scenes: [
      { id: 'hook', raw: 'p-side', bg: 'purple', chip: app, from: m.start, to: m.start + 3.3, crop: [0, 250], caps: [{ text: '말해서 고친\n빵집 웹사이트' }] },
      { id: 'type', raw: 'chata', chip: team, from: a.send - 1.4, to: a.send + 0.1, crop: [606, 752], taps: [a.send], caps: say },
      { id: 'sent', raw: 'chata', chip: team, from: a.send + 0.8, to: a.send + 2, crop: [412, 606], x: [22, 350], caps: [{ ...say[0] }] },
      { id: 'plan', raw: 'plan', chip: team, from: p.approve - 1.9, to: p.approve - 0.7, crop: [174, 334], x, caps: plan },
      { id: 'approve', raw: 'plan', chip: team, from: p.approve - 0.7, to: p.approve + 0.2, crop: [336, 516], x, taps: [p.approve], caps: [{ ...plan[0] }] },
      { id: 'work1', raw: 'work', bg: 'purple', chip: fast, from: 12, to: 76, speed: 55, crop: [450, 604], x, caps: work },
      { id: 'work2', raw: 'work', bg: 'purple', chip: fast, from: 130, to: 210, speed: 60, crop: [225, 405], x, caps: [{ ...work[0] }] },
      { id: 'card', raw: 'card', chip: team, from: c.open - 0.25, to: c.open + 0.15, hold: 1.1, crop: [306, 438], x, taps: [c.open], caps: [{ text: '고치는 데\n약 8분 30초' }] },
      { id: 'open', raw: 'open', chip: team, from: o.browser - 1.3, to: o.browser + 0.3, crop: [66, 312], taps: [o.browser], caps: [{ text: '브라우저로 열어\n확인했어요' }] },
      { id: 'salt', raw: 'p-salt', bg: 'purple', chip: app, from: s.go - 0.9, to: s.after + 1.1, crop: [4, 164], x: [10, 240], pops: [s.go + 0.3], caps: [{ text: '프레첼 그림은\n소금빵으로' }] },
      { id: 'write', raw: 'p-form', bg: 'purple', chip: app, from: f.text - 0.3, to: f.typed + 0.3, crop: [8, 250], taps: [f.text], caps: [{ text: "'문의 남기기' 칸도\n생겼어요" }] },
      { id: 'got', raw: 'p-form', bg: 'purple', chip: app, from: f.ok - 0.6, to: f.got + 1.7, crop: [4, 246], taps: [f.ok], dings: [f.ok + 0.2], caps: [{ text: '모양만 있고\n실제 전송은 안 돼요' }] },
    ],
    ending: '마음에 안 들면\n다시 말하면 돼요',
    endingSize: 104,
    cover: { raw: 'p-side', at: 2, crop: [0, 250], title: '말해서 고친\n빵집 웹사이트', note: '예시 팀 화면 · 고치는 데 약 8분 30초' },
  }
}
