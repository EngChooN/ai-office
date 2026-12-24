// node shoot-more.mjs [ko,en,ja,zh] [장면,...] [light,dark]  → /tmp/site2-shots/raw-more/<파일>[-dark].<언어>.png
// 장면: scenes-a.mjs(m1~m6) + scenes-b.mjs(m7~m12). 형식은 ../../landing-readme-2.0/shots/tools/scenes.mjs와 같다.
// 동시에 두 개 돌릴 땐 SHOT_PORT=5497 처럼 포트를 다르게.
import fs from 'node:fs'
import { open, leaks, done, ROOT } from '../../landing-readme-2.0/shots/tools/lib.mjs'
const SCENES = {}
for (const f of ['./scenes-a.mjs', './scenes-b.mjs']) if (fs.existsSync(new URL(f, import.meta.url))) Object.assign(SCENES, (await import(f)).SCENES)
const langs = (process.argv[2] || 'ko,en,ja,zh').split(','), only = process.argv[3]?.split(','), modes = (process.argv[4] || 'light,dark').split(',')
const OUT = `${ROOT}/raw-more`; fs.mkdirSync(OUT, { recursive: true })
const report = []
for (const lang of langs) for (const mode of modes) {
  await Promise.all(Object.entries(SCENES).filter(([n, s]) => (!only || only.includes(n)) && (!s.shared || lang === 'ko')).map(async ([name, s]) => {
    try {
      const p = await open({ build: s.build ?? 'pc', lang, mode, q: s.q, w: s.w, h: s.h, dpr: s.dpr ?? 2 })
      if (s.act) await s.act(p, lang, mode)
      await p.mouse.move(s.w ? s.w - 3 : 2, 2); await p.waitForTimeout(600)
      for (const [file, clipOf] of Object.entries(s.out)) {
        const clip = typeof clipOf === 'function' ? await clipOf(p, lang, mode) : clipOf
        const f = `${OUT}/${file}${mode === 'dark' ? '-dark' : ''}.${lang}.png`
        await p.screenshot({ path: f, ...(clip ? { clip } : {}) })
        const l = await leaks(p, lang, clip)
        const codex = await p.evaluate((c) => { const out = []; const tw = document.createTreeWalker(document.body, 4); while (tw.nextNode()) { const n = tw.currentNode; if (!/codex/i.test(n.data)) continue; const r = document.createRange(); r.selectNode(n); const b = r.getBoundingClientRect(); if (b.width && (!c || (b.right > c.x && b.left < c.x + c.width && b.bottom > c.y && b.top < c.y + c.height))) out.push(n.data.trim().slice(0, 40)) } return out }, clip)
        report.push([file, lang, mode, l.length ? '글 확인: ' + l.join(' | ') : 'ok', codex.length ? 'Codex: ' + codex.join(' | ') : '', p.errors.length ? '오류: ' + [...new Set(p.errors)].join(' | ').slice(0, 200) : ''])
      }
      await p.context().close()
    } catch (e) { report.push([name, lang, mode, '실패 ' + e.message.slice(0, 300)]) }
  }))
  console.log(lang, mode, '끝')
}
for (const [n, s] of Object.entries(SCENES)) if (s.shared && (!only || only.includes(n))) for (const file of Object.keys(s.out)) for (const m of modes) for (const l of ['en', 'ja', 'zh']) {
  const from = `${OUT}/${file}${m === 'dark' ? '-dark' : ''}.ko.png`
  if (fs.existsSync(from)) fs.copyFileSync(from, from.replace('.ko.png', `.${l}.png`))
}
for (const r of report) if (r[3] !== 'ok' || r[4] || r[5]) console.log(r.join(' · '))
console.log('찍은 수', report.length)
await done()
