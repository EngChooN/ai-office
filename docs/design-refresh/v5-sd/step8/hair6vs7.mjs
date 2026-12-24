// 나머지 6종 머리 6단계(hair7) vs 7단계(hair8, 지금 앱) 비교 html: node step8/hair6vs7.mjs <출력html> [배율]
// 포니테일·울프컷은 확정(hair10)이라 비교 대상 아님 — 아래 칸에 참고로만. 서기 칸, 티셔츠, 미리보기 색
import fs from 'node:fs'
import { grid } from '../look4.mjs'
import { CAND as C7, parse as p7 } from '../hair7.mjs'
import { CAND as C8, parse as p8 } from '../hair8.mjs'
import { CAND as C10, parse as p10 } from '../hair10.mjs'
const [out, k = 5] = process.argv.slice(2)
const img = (d, s, C, P) => 'data:image/png;base64,' + Buffer.from(grid([{ d, k: 0, top: 0, hair: s, T: P(C.find((c) => c.slot === s)[d]) }], 1, +k)).toString('base64')
const SIX = [0, 1, 2, 5, 6, 7], name = (s) => C8.find((c) => c.slot === s).name
const row = (d, C, P, tag, cls) => `<tr><th class="${cls}">${tag}<small>${d === 'SE' ? '앞모습' : '뒷모습'}</small></th>${SIX.map((s) => `<td class="${cls}"><img src="${img(d, s, C, P)}"></td>`).join('')}</tr>`
const html = `<!doctype html><meta charset="utf-8"><style>
body{margin:0;padding:24px;background:#fff;font-family:'Apple SD Gothic Neo',sans-serif;color:#222;width:max-content}
h1{font-size:26px;margin:0 0 6px}p{margin:0 0 16px;font-size:16px;color:#555}
table{border-collapse:separate;border-spacing:6px}th{font-size:18px;text-align:left;padding:0 10px;width:150px}
th small{display:block;font-size:14px;font-weight:400;color:#555;margin-top:4px}
thead th{text-align:center;width:auto;font-size:17px;padding:6px 0}
td{padding:6px;border-radius:10px}img{display:block;image-rendering:pixelated}
.v6{background:#E4ECF7}.v6:is(th){color:#1F4E8C}.v7{background:#FBE9D7}.v7:is(th){color:#A4510E}
.sep td,.sep th{height:10px;background:none}
.ok{margin-top:18px;display:flex;gap:10px;align-items:center;font-size:16px}.ok div{background:#E3F2E3;border-radius:10px;padding:6px;text-align:center}
</style>
<h1>나머지 6종 머리: 6단계 vs 7단계(지금 앱에 들어간 판)</h1>
<p>같은 크기(${k}배)·같은 옷(티셔츠)·같은 색·서 있는 자세. <b style="color:#1F4E8C">파란 칸 = 6단계</b> · <b style="color:#A4510E">주황 칸 = 7단계(지금 앱)</b>. 어느 판으로 할지는 대표 확인 전입니다.</p>
<table><thead><tr><th></th>${SIX.map((s) => `<th>${s}. ${name(s)}</th>`).join('')}</tr></thead>
${row('SE', C7, p7, '6단계', 'v6')}${row('SE', C8, p8, '7단계 (지금 앱)', 'v7')}
<tr class="sep"><th></th>${SIX.map(() => '<td></td>').join('')}</tr>
${row('NE', C7, p7, '6단계', 'v6')}${row('NE', C8, p8, '7단계 (지금 앱)', 'v7')}</table>
<div class="ok"><b>참고 · 이미 확정(비교 대상 아님)</b>${[3, 4].flatMap((s) => ['SE', 'NE'].map((d) => `<div><img src="${img(d, s, C10, p10)}">${s}. ${C10.find((c) => c.slot === s).name ?? ''} ${d === 'SE' ? '앞' : '뒤'}</div>`)).join('')}</div>`
fs.writeFileSync(out, html)
