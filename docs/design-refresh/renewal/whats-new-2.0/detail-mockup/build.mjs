// 사진·배경을 넣어 index.html 한 장으로 묶는다: node build.mjs
import fs from 'node:fs'
import path from 'node:path'
const dir = import.meta.dirname
const shots = process.env.SHOTS || path.join(dir, 'shots')
const out = process.env.OUT || path.join(dir, 'index.html')
const uri = (f) => `data:image/jpeg;base64,${fs.readFileSync(f).toString('base64')}`
const img = {}
for (let n = 1; n <= 7; n++) for (const k of ['pc', 'phone']) img[`${n}-${k}`] = uri(path.join(shots, `${n}-${k}.jpg`))
for (const f of fs.readdirSync(path.join(dir, 'bg'))) img[f.replace('.jpg', '')] = uri(path.join(dir, 'bg', f))
// 목록의 작은 사진: 그대로 줄이면 알아보기 어려운 것만 따로 크게 자른 것
for (const f of fs.readdirSync(shots).filter((f) => f.endsWith('-thumb.jpg'))) img[f.replace('.jpg', '')] = uri(path.join(shots, f))
// 지금 모습 8줄의 사진은 앱에 들어 있는 것 그대로
const now = path.join(dir, '../../../../../app/src/renderer/features/whatsNewShots')
for (const f of fs.readdirSync(now).filter((f) => f.endsWith('.ko.jpg'))) img[`now-${f[0]}`] = uri(path.join(now, f))
const alt = JSON.parse(fs.readFileSync(path.join(shots, 'alt.json'), 'utf8'))
const html = fs.readFileSync(path.join(dir, 'index.src.html'), 'utf8').replace('/*IMG*/{}', () => JSON.stringify(img)).replace('/*ALT*/[]', () => JSON.stringify(alt))
fs.writeFileSync(out, html)
console.log(`${(html.length / 1048576).toFixed(2)}MB`)
