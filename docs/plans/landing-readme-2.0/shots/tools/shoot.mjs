// node shoot.mjs [ko,en,ja,zh] [장면,장면] [light,dark]  → /tmp/site2-shots/raw/<파일>.<언어>.png
// 장면 정의: scenes.mjs (주소·조작·자르는 자리). 인코딩은 encode.py
import fs from 'node:fs'
import { open, leaks, done, ROOT } from './lib.mjs'
import { SCENES } from './scenes.mjs'
const langs = (process.argv[2] || 'ko,en,ja,zh').split(','), only = process.argv[3]?.split(','), modes = (process.argv[4] || 'light,dark').split(',')
fs.mkdirSync(`${ROOT}/raw`, { recursive: true })
const report = []
for (const lang of langs) for (const mode of modes) {
  await Promise.all(Object.entries(SCENES).filter(([n, s]) => (!only || only.includes(n)) && (!s.shared || lang === 'ko')).map(async ([name, s]) => {
    try {
      const p = await open({ build: s.build, lang, mode, q: s.q, w: s.w, h: s.h, dpr: s.dpr })
      if (s.act) await s.act(p, lang, mode)
      await p.mouse.move(s.w ? s.w - 3 : 2, 2); await p.waitForTimeout(600)
      for (const [file, clipOf] of Object.entries(s.out)) {
        const clip = typeof clipOf === 'function' ? await clipOf(p, lang, mode) : clipOf
        const f = `${ROOT}/raw/${file}${mode === 'dark' ? '-dark' : ''}.${lang}.png`
        await p.screenshot({ path: f, ...(clip ? { clip } : {}) })
        const l = await leaks(p, lang, clip)
        report.push([file, lang, mode, l.length ? '글 확인: ' + l.join(' | ') : 'ok', p.errors.length ? '오류: ' + [...new Set(p.errors)].join(' | ').slice(0, 200) : ''])
      }
      await p.context().close()
    } catch (e) { report.push([name, lang, mode, '실패 ' + e.message.slice(0, 300)]) }
  }))
  console.log(lang, mode, '끝')
}
// 글자가 없는 공용 장면은 ko 사진을 다른 언어 이름으로 복사 (design.md: 공용도 언어별 경로 유지)
for (const [n, s] of Object.entries(SCENES)) if (s.shared && (!only || only.includes(n))) for (const file of Object.keys(s.out)) for (const m of modes) for (const l of ['en', 'ja', 'zh']) {
  const from = `${ROOT}/raw/${file}${m === 'dark' ? '-dark' : ''}.ko.png`
  if (fs.existsSync(from)) fs.copyFileSync(from, from.replace('.ko.png', `.${l}.png`))
}
for (const r of report) if (r[3] !== 'ok' || r[4]) console.log(r.join(' · '))
console.log('찍은 수', report.length)
await done()
