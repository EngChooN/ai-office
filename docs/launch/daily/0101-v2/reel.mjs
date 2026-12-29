// 1-1 릴스 "단체방에 말해서 새해 덕담 뽑기 만들기" 장면표
// 녹화 원본: ~/ai-office-backups/luck-demo-2026-12-28/rec → node reel/edit.mjs 0101-v2 --rec <그 폴더>
// 순서는 실제로 일어난 순서다: 말하기 → 기획안 승인 → 만들기 → 덕담 다섯 개를 말해서 고치기 → 결과물 열기. 직원이 물어본 것은 없었다.
// 잰 시간: 보낸 때 18:04:35 → 첫 완료 보고 18:13:17(8분 42초), 고쳐 달라고 한 때 18:13:39 → 완료 보고 18:15:08(1분 29초).
// app.html은 직원이 만든 그대로다. 덕담은 무작위로 나온 것을 그대로 찍었다.
// p-low는 같은 app.html을 낮은 창(432×368)에서 다시 찍은 것: [다시 뽑기] 단추가 y 1240 안에 들어온다(12-28 이디자 검수). 한 줄짜리 덕담이 나온 차례만 이어 붙였다.
// 직원 작업 줄(명령·폴더 경로가 나옴)은 y 612 아래라서 잘라 낸다.
export const raws = ['chata', 'work', 'again', 'card', 'open', 'p-use', 'p-low']
export default ({ chata: a, work: w, again: q, card: c, open: o, 'p-use': u, 'p-low': l }) => {
  const team = '예시 팀 화면'
  const app = 'AI Office 2.0'
  const crop = [32, 302]
  const hook = [{ text: '말해서 만든\n새해 덕담 뽑기' }]
  return {
    scenes: [
      { id: 'hook1', raw: 'p-low', bg: 'purple', chip: app, from: l.open1 - 0.35, to: l.again1 + 0.15, crop, taps: [l.open1, l.again1], dings: [l.open1 + 0.45], caps: hook },
      { id: 'hook2', raw: 'p-low', bg: 'purple', chip: app, from: l.again3 + 0.3, to: l.card4 + 1.1, crop, taps: [l.open4], dings: [l.open4 + 0.45], caps: [{ ...hook[0] }] },
      { id: 'type', raw: 'chata', chip: team, from: a.send - 1.2, to: a.send + 0.1, crop: [596, 752], taps: [a.send], caps: [{ text: '단체방에\n이렇게 말하고' }] },
      { id: 'sent', raw: 'chata', chip: team, from: a.send + 0.8, to: a.send + 1.8, crop: [406, 606], x: [22, 350], caps: [{ text: '단체방에\n이렇게 말하고' }] },
      { id: 'plan', raw: 'chata', chip: team, from: a.approve - 1.15, to: a.approve + 0.2, crop: [172, 526], taps: [a.approve], caps: [{ text: '기획안을\n승인하면' }] },
      { id: 'work', raw: 'work', bg: 'purple', chip: `${team} · 빨리 감기`, from: 40, to: 115, speed: 48, crop: [372, 610], caps: [{ text: '직원들이\n나눠서 만들어요' }] },
      { id: 'done', raw: 'p-low', bg: 'purple', chip: app, from: l.card5 + 0.1, to: l.card5 + 1.5, crop, caps: [{ text: '처음 완성까지\n약 8분 40초' }] },
      { id: 'again', raw: 'again', chip: team, from: q.send2 + 0.9, to: q.send2 + 2.5, crop: [406, 606], x: [22, 350], pops: [q.send2 + 1], caps: [{ text: '어색한 말은\n말해서 고치고' }] },
      { id: 'card', raw: 'card', chip: team, from: c.open - 1.3, to: c.open + 0.2, crop: [404, 463], x: [64, 312], taps: [c.open], caps: [{ text: '고치는 데는\n약 1분 30초' }] },
      { id: 'open', raw: 'open', chip: team, from: o.in1 - 0.4, to: o.in1 + 1.7, crop: [288, 570], x: [19, 341], w: 764, taps: [o.in1], dings: [o.in1 + 0.45], caps: [{ text: '열어서 바로\n뽑아 봤어요' }] },
    ],
    ending: '새해 복\n많이 받으세요!',
    cover: { raw: 'p-use', at: u.card2 + 1, crop: [78, 346], title: '말해서 만든\n새해 덕담 뽑기', note: '예시 팀 화면 · 처음 완성까지 약 8분 40초' },
  }
}
