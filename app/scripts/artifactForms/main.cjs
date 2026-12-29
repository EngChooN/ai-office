// 결과물 양식 시험용 전자 창 — 시험 쪽(artifactForms.test.mts)이 만든 화면을 숨은 창으로 열고, 틀 안에서 go()를 부른다
const { app, BrowserWindow, protocol } = require('electron')
const fs = require('node:fs')

const { scheme, settleMs, jobs } = JSON.parse(fs.readFileSync(process.env.ARTIFACT_FORMS_JOBS, 'utf8'))
if (process.platform === 'darwin') {
  app.setActivationPolicy('prohibited') // 독 아이콘·앞으로 나오기 막기
  app.dock?.hide()
}
// 앱(main/artifacts.ts)과 같은 권한
protocol.registerSchemesAsPrivileged([{ scheme, privileges: { standard: true, secure: true } }])
setTimeout(() => app.exit(2), 120_000)
app.on('window-all-closed', () => {})

const wait = (ms) => new Promise((r) => setTimeout(r, ms))

/** 틀 안에서 go()를 부르고, 전송이 나갈 시간을 준 뒤 본 것을 돌려준다. asked = 결과물 주소로 온 요청, popups = 열려던 새 창 */
async function run(job, seen) {
  const win = new BrowserWindow({ show: false, webPreferences: { backgroundThrottling: false } })
  const popups = []
  win.webContents.setWindowOpenHandler(({ url }) => { popups.push(url); return { action: 'deny' } })
  try {
    await win.loadURL(job.url)
    const inner = win.webContents.mainFrame.frames[0]
    // 두 번째 값(true)은 사람이 누른 것으로 친다 — 새 창·상위 창 이동이 '누르지 않아서' 막힌 것처럼 보이지 않게
    const ran = await inner.executeJavaScript('go()', true)
    await wait(settleMs)
    const frame = win.webContents.mainFrame.frames[0]
    // 막히지 않은 비교 화면은 다른 곳으로 옮겨 가 있어 state()가 없다
    const state = frame ? await frame.executeJavaScript('typeof state === "function" ? state() : null').catch(() => null) : null
    // 화면이 새로 읽힌 뒤에도 규칙이 남아 있는지 한 번 더 보내 본다
    const again = frame ? await frame.executeJavaScript('typeof again === "function" && again()', true).catch(() => false) : false
    if (again) await wait(settleMs)
    return { ran, state, again, popups, asked: seen[job.id] ?? 0 }
  } finally {
    win.destroy()
  }
}

app.whenReady().then(async () => {
  const seen = {}
  const byHost = new Map(jobs.filter((j) => j.artifact).map((j) => [new URL(j.artifact.url).hostname, j]))
  protocol.handle(scheme, (req) => {
    const job = byHost.get(new URL(req.url).hostname)
    if (!job) return new Response('', { status: 404 })
    seen[job.id] = (seen[job.id] ?? 0) + 1
    return new Response(job.artifact.body, { headers: job.artifact.headers })
  })
  const out = {}
  // 한꺼번에 다 열면 느린 PC에서 버거우니 8개씩
  const queue = [...jobs]
  await Promise.all(Array.from({ length: 8 }, async () => {
    for (let job; (job = queue.shift()); ) out[job.id] = await run(job, seen).catch((e) => ({ error: String(e) }))
  }))
  fs.writeFileSync(process.env.ARTIFACT_FORMS_OUT, JSON.stringify(out))
  app.exit(0)
}).catch((e) => { console.error(e); app.exit(1) })
