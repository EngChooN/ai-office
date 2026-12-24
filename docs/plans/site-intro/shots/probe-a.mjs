// node probe-a.mjs [lang] [mode] [장면,...] — scenes-a.mjs 장면을 배율 1로 띄워 자를 영역을 빨간 테두리로 그린 전체 화면 (자리 보기용)
// → /tmp/site2-shots/probe/a/<장면>.<언어>.<모드>.png
import fs from 'node:fs'
import { open, done } from '../../landing-readme-2.0/shots/tools/lib.mjs'
import { SCENES } from './scenes-a.mjs'
const lang = process.argv[2] || 'ko', mode = process.argv[3] || 'light', only = process.argv[4]?.split(',')
const OUT = '/tmp/site2-shots/probe/a'; fs.mkdirSync(OUT, { recursive: true })
await Promise.all(Object.entries(SCENES).filter(([n]) => !only || only.includes(n)).map(async ([n, s]) => {
  const w = Number(process.env.PW) || s.w, h = Number(process.env.PH) || s.h, sfx = process.env.PW ? '-' + w : ''
  const p = await open({ build: s.build, lang, mode, q: s.q, w, h, dpr: 1 })
  if (s.act) await s.act(p, lang, mode)
  await p.mouse.move(s.w ? s.w - 3 : 2, 2); await p.waitForTimeout(600)
  for (const [file, clipOf] of Object.entries(s.out)) {
    const c = typeof clipOf === 'function' ? await clipOf(p, lang, mode) : clipOf
    if (c) await p.evaluate((c) => { const d = document.createElement('div'); d.id = 'probe-box'; Object.assign(d.style, { position: 'fixed', left: c.x + 'px', top: c.y + 'px', width: c.width + 'px', height: c.height + 'px', outline: '2px solid red', zIndex: 99999, pointerEvents: 'none' }); document.body.append(d) }, c)
    await p.screenshot({ path: `${OUT}/${file}${sfx}.${lang}.${mode}.png` })
    console.log(file, JSON.stringify(c), p.errors.slice(0, 2).join(' | '))
  }
  await p.context().close()
}))
await done()
