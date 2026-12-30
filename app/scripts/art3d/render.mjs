// 3D 모델로 바탕화면 비서 그림과 앱 아이콘 원본을 찍는다 — 화면 없는 크롬이 vite가 주는 art3d.js를 돌린다
// 사용(app 폴더에서): ① node_modules/.bin/vite -c vite.renderer.config.mts --port 5297  ② node scripts/art3d/render.mjs http://127.0.0.1:5297
//   비서 그림·동작(각본 acts.js) → src/renderer/deskPet/sprites/*.webp · 칸 시간 → deskPet/acts.gen.ts · 아이콘 원본 → scripts/art3d/out/*.png
//   비서만 다시 찍으려면 끝에 --pet (아이콘은 그대로 둔다)
//   아이콘 파일은 이어서 python3 scripts/art3d/icons.py · node scripts/icon-android.mjs
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const url = process.argv[2] ?? 'http://127.0.0.1:5297', PORT = 9497, here = import.meta.dirname
const sprites = path.join(here, '../../src/renderer/deskPet/sprites'), out = path.join(here, 'out')
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'art3d-'))
const child = spawn(chrome, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--use-angle=metal', '--no-first-run', url], { stdio: 'ignore' })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
try {
  let page
  for (let i = 0; i < 50 && !page; i++) {
    await wait(200)
    page = await fetch(`http://127.0.0.1:${PORT}/json`).then((r) => r.json()).then((l) => l.find((x) => x.type === 'page' && x.url.startsWith(url))).catch(() => undefined)
  }
  if (!page) throw new Error('크롬을 열지 못했습니다')
  const ws = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((r) => (ws.onopen = r))
  let id = 0
  const js = (expression) =>
    new Promise((resolve, reject) => {
      const n = ++id
      ws.addEventListener('message', function on(e) {
        const m = JSON.parse(e.data)
        if (m.id !== n) return
        ws.removeEventListener('message', on)
        const err = m.result?.exceptionDetails
        err ? reject(new Error(err.exception?.description ?? err.text)) : resolve(m.result.result.value)
      })
      ws.send(JSON.stringify({ id: n, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }))
    })
  const save = async (file, expression) => fs.writeFileSync(file, Buffer.from((await js(expression)).split(',')[1], 'base64'))
  for (let i = 0; i < 50 && !(await js(`document.readyState === 'complete' && location.protocol === 'http:'`)); i++) await wait(200)
  const names = JSON.parse(await js(`import('/scripts/art3d/art3d.js').then((m) => { window.A = m; return JSON.stringify(Object.keys(m.PET)) })`))
  for (const n of names) await save(path.join(sprites, `${n}.webp`), `A.pet('${n}').toDataURL('image/webp', 0.92)`)
  // 동작: 한 동작이 그림 한 장(여러 칸) + 칸마다 보일 시간 → acts.gen.ts
  const acts = JSON.parse(await js(`import('/scripts/art3d/acts.js').then((m) => JSON.stringify(Object.keys(m.ACTS)))`)), times = {}
  for (const n of acts) {
    const r = JSON.parse(await js(`(() => { const a = A.act('${n}'); return JSON.stringify({ src: a.sheet.toDataURL('image/webp', 0.9), ms: a.ms, loop: a.loop }) })()`))
    fs.writeFileSync(path.join(sprites, `act-${n}.webp`), Buffer.from(r.src.split(',')[1], 'base64'))
    times[n] = { ms: r.ms, ...(r.loop && { loop: r.loop }) }
  }
  await save(path.join(sprites, 'gaze.webp'), `A.gaze().toDataURL('image/webp', 0.9)`)
  const cell = await js(`JSON.stringify(A.CELL)`)
  fs.writeFileSync(path.join(sprites, '../acts.gen.ts'), `// scripts/art3d/render.mjs가 만든다 — 손으로 고치지 않는다 (각본은 scripts/art3d/acts.js)\n/** 동작 그림 한 칸 (scale: 평소 그림 200×510 대비) */\nexport const ACT_CELL = ${cell}\n/** 칸마다 보일 시간(ms). loop = [처음, 끝) 칸을 되풀이 */\nexport const ACT_TIMES = ${JSON.stringify(times, null, 1).replace(/\n\s+(?=[\d\]])/g, ' ')}\n`)
  if (process.argv.includes('--pet')) { console.log(`비서 그림 ${names.length}장 · 동작 ${acts.length}개`); ws.close(); process.exitCode = 0 } else {
  fs.mkdirSync(out, { recursive: true })
  for (const n of ['all', 'room', 'art', 'mono']) await save(path.join(out, `${n}.png`), `A.icon('${n}').toDataURL('image/png')`)
  console.log(`비서 그림 ${names.length}장 · 동작 ${acts.length}개 · 아이콘 원본 4장`)
  ws.close()
  }
} finally {
  child.kill()
  await wait(400)
  fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5 })
}
