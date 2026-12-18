// 새 사무실 Canvas 2D 그리기 속도 측정 실행 (2026-12-18) — 측정 페이지: iso-preview.html?perf=1 (src/renderer/map/iso/preview/PerfTest.tsx)
// 미리 시험 화면 서버를 띄워 둔다 (예: vite preview -c vite.iso.config.mts --port 5302)
// 사용:
//   node scripts/office-new/measure-perf.mjs desktop   (가) 맥 Chromium 휴대폰 크기 390×844 dpr3, CPU 감속 1·4·6배
//   node scripts/office-new/measure-perf.mjs tablet    (나) USB 실기기 Android Chrome (adb reverse·forward 사용)
//   node scripts/office-new/measure-perf.mjs long      (나) 실기기 n=30 cap 5분 + 배터리·온도·Chrome 메모리 전후
//   node scripts/office-new/measure-perf.mjs report    results.json → README.md 표
// 환경값: PERF_PORT(기본 5302) · PERF_SEC(기본 30) · PERF_LONG_SEC(기본 300) · PERF_ZOOM(기본 2)
// 결과: docs/office-new/perf/results.json (구역별로 덮어씀), README.md, tablet.png, desktop-phone.png
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const { chromium } = createRequire(path.join(os.homedir(), 'node_modules', 'x.js'))('playwright-core')

const HERE = path.dirname(fileURLToPath(import.meta.url))
const OUT = path.resolve(HERE, '../../../docs/office-new/perf')
const RESULTS = path.join(OUT, 'results.json')
const PORT = Number(process.env.PERF_PORT || 5302)
const SEC = Number(process.env.PERF_SEC || 30)
const LONG_SEC = Number(process.env.PERF_LONG_SEC || 300)
const ZOOM = Number(process.env.PERF_ZOOM || 2)
const NS = [10, 30, 60, 120]
const MODES = ['cap', 'raf']
const THROTTLES = [1, 4, 6]
const url = (port, n, mode, sec) => `http://localhost:${port}/iso-preview.html?perf=1&n=${n}&mode=${mode}&zoom=${ZOOM}&sec=${sec}`

fs.mkdirSync(OUT, { recursive: true })
const load = () => (fs.existsSync(RESULTS) ? JSON.parse(fs.readFileSync(RESULTS, 'utf8')) : {})
const save = (key, value) => {
  const all = load()
  all[key] = value
  fs.writeFileSync(RESULTS, JSON.stringify(all, null, 2) + '\n')
}
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a)

/** 페이지에서 측정 끝날 때까지 기다렸다 결과를 꺼낸다 */
async function runOne(page, n, mode, sec, extraWaitMs = 60000) {
  await page.goto(url(PORT, n, mode, sec), { waitUntil: 'load' })
  // 끝날 때까지 2초마다 확인. 기기에서 다른 앱이 앞으로 나와 탭이 30초 넘게 숨겨지면 멈추고 알린다 (숨김 중엔 그리기가 멈추므로 끝나지 않음)
  const deadline = Date.now() + sec * 1000 * 3 + extraWaitMs
  let hiddenSince = 0
  for (;;) {
    const st = await page.evaluate(() => ({ done: window.__perf?.done === true, hidden: document.hidden }))
    if (st.done) break
    if (st.hidden) hiddenSince ||= Date.now()
    else hiddenSince = 0
    if (hiddenSince && Date.now() - hiddenSince > 30000) throw new Error(`측정 탭이 30초 넘게 숨겨짐 (n=${n} ${mode}) — 기기 앞 화면이 다른 앱으로 바뀜`)
    if (Date.now() > deadline) throw new Error(`시간 초과 (n=${n} ${mode})`)
    await new Promise((r) => setTimeout(r, 2000))
  }
  const r = await page.evaluate(() => ({ ...window.__perf, visibility: document.visibilityState }))
  log(`n=${n} ${mode}: 화면 ${r.screenFps}fps 그림 ${r.drawFps}fps p50 ${r.drawMs.p50} p95 ${r.drawMs.p95} max ${r.drawMs.max}ms 긴 ${r.longFrames}`)
  return r
}

// ── (가) 맥 데스크톱 Chromium, 휴대폰 크기 ──
async function desktop() {
  const browser = await chromium.launch()
  const runs = []
  try {
    for (const rate of THROTTLES)
      for (const n of NS)
        for (const mode of MODES) {
          // 실행마다 새 문맥 (앞 실행의 메모리·캐시가 섞이지 않게)
          const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true })
          const page = await ctx.newPage()
          const cdp = await ctx.newCDPSession(page)
          await cdp.send('Emulation.setCPUThrottlingRate', { rate })
          log(`desktop cpu×${rate}`)
          const r = await runOne(page, n, mode, SEC)
          runs.push({ env: `desktop-phone-cpu${rate}x`, cpuThrottle: rate, ...r })
          if (rate === 1 && n === 30 && mode === 'cap') await page.screenshot({ path: path.join(OUT, 'desktop-phone.png') })
          await ctx.close()
        }
  } finally {
    await browser.close()
  }
  save('desktop', {
    note: '맥 데스크톱 headless Chromium(playwright-core), 화면 390×844 · dpr 3 · isMobile 흉내. CPU 감속은 CDP Emulation.setCPUThrottlingRate. 6배 = 저사양 휴대폰 흉내(실기기 아님). headless라 GPU는 SwiftShader(소프트웨어)',
    host: `${os.cpus()[0]?.model} · ${os.cpus().length}코어 · ${Math.round(os.totalmem() / 2 ** 30)}GB`,
    zoom: ZOOM,
    sec: SEC,
    runs,
  })
}

// ── (나) 실기기 ──
const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
function deviceInfo() {
  const prop = (k) => adb('shell', 'getprop', k).trim()
  return { serial: adb('get-serialno').trim(), model: prop('ro.product.model'), android: prop('ro.build.version.release'), soc: prop('ro.soc.model') || prop('ro.board.platform') }
}
function battery() {
  const out = adb('shell', 'dumpsys', 'battery')
  const get = (k) => out.match(new RegExp(`^\\s*${k}: (.+)$`, 'm'))?.[1]?.trim()
  return {
    level: Number(get('level')),
    temperatureC: Number(get('temperature')) / 10,
    usbPowered: get('USB powered') === 'true',
    acPowered: get('AC powered') === 'true',
    status: Number(get('status')), // 2 = 충전 중
  }
}
function chromeMem() {
  const main = adb('shell', 'dumpsys', 'meminfo', 'com.android.chrome')
  const total = main.match(/TOTAL PSS:\s*(\d+)/)?.[1] ?? main.match(/^\s*TOTAL\s+(\d+)/m)?.[1]
  // 렌더러는 별도 sandboxed_process라 전체 목록에서 chrome 관련 프로세스 PSS를 따로 모은다
  const all = adb('shell', 'dumpsys', 'meminfo')
  const procs = []
  for (const m of all.matchAll(/^\s*([\d,]+)K: (com\.android\.chrome[^\s]*) \(pid (\d+)/gm)) procs.push({ name: m[2], pid: Number(m[3]), pssKB: Number(m[1].replace(/,/g, '')) })
  const seen = new Set()
  const uniq = procs.filter((p) => (seen.has(p.pid) ? false : seen.add(p.pid)))
  return { mainTotalPssKB: total ? Number(total) : null, processes: uniq, allChromePssKB: uniq.reduce((s, p) => s + p.pssKB, 0) }
}

async function withTablet(fn) {
  const devs = adb('devices').split('\n').filter((l) => /\tdevice$/.test(l))
  if (!devs.length) throw new Error('adb 기기 없음')
  const prevStayOn = adb('shell', 'settings', 'get', 'global', 'stay_on_while_plugged_in').trim()
  adb('reverse', `tcp:${PORT}`, `tcp:${PORT}`)
  adb('forward', 'tcp:9222', 'localabstract:chrome_devtools_remote')
  adb('shell', 'settings', 'put', 'global', 'stay_on_while_plugged_in', '7') // 측정 중 화면 꺼짐 방지 (끝나면 되돌림)
  adb('shell', 'input', 'keyevent', 'KEYCODE_WAKEUP')
  adb('shell', 'am', 'start', '-n', 'com.android.chrome/com.google.android.apps.chrome.Main', '-d', `'http://localhost:${PORT}/iso-preview.html?perf=1&n=10&mode=cap&sec=3'`) // 기기 셸이 &를 해석하지 않게 따옴표
  await new Promise((r) => setTimeout(r, 4000))
  let browser
  try {
    browser = await chromium.connectOverCDP('http://localhost:9222')
    const ctx = browser.contexts()[0]
    // 측정 탭 하나만 쓴다 (새 탭을 만들면 앞 탭이 숨겨진 상태로 남아 서로 방해하지 않게)
    const page = ctx.pages().find((p) => p.url().includes(`localhost:${PORT}`)) ?? (await ctx.newPage())
    await page.bringToFront().catch(() => {})
    return await fn(page)
  } finally {
    await browser?.close().catch(() => {})
    adb('shell', 'settings', 'put', 'global', 'stay_on_while_plugged_in', prevStayOn === 'null' ? '0' : prevStayOn)
  }
}

async function tablet() {
  const info = deviceInfo()
  const runs = []
  let error = null
  try {
    await withTablet(async (page) => {
      for (const n of NS)
        for (const mode of MODES) {
          const r = await runOne(page, n, mode, SEC)
          runs.push({ env: `tablet-${info.model}`, ...r })
          if (n === 60 && mode === 'cap') execShot()
          // 실행 사이 2초 쉼 (앞 실행 열이 다음 실행에 덜 섞이게)
          await new Promise((res) => setTimeout(res, 2000))
        }
    })
  } catch (e) {
    error = String(e?.message ?? e)
    log('중단:', error)
  }
  save('tablet', { note: 'USB 연결 실기기 Android Chrome, Chrome 원격 점검(CDP)으로 같은 탭에서 차례로 측정', device: info, zoom: ZOOM, sec: SEC, error, runs })
}

function execShot() {
  const png = execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 64 * 1024 * 1024 })
  fs.writeFileSync(path.join(OUT, 'tablet.png'), png)
  log('tablet.png 저장')
}

async function long() {
  const info = deviceInfo()
  const result = await withTablet(async (page) => {
    // 측정 페이지를 먼저 한 번 띄워 둔 상태의 메모리를 '전'으로 잡는다
    await page.goto(url(PORT, 30, 'cap', 3))
    await page.waitForFunction(() => window.__perf?.done === true, null, { timeout: 60000 })
    const before = { at: new Date().toISOString(), battery: battery(), chrome: chromeMem() }
    log('전', JSON.stringify(before.battery), before.chrome.mainTotalPssKB, before.chrome.allChromePssKB)
    // 1분마다 배터리 기록
    const samples = []
    const timer = setInterval(() => {
      try {
        samples.push({ at: new Date().toISOString(), ...battery() })
      } catch {}
    }, 60000)
    let r
    try {
      r = await runOne(page, 30, 'cap', LONG_SEC, 120000)
    } finally {
      clearInterval(timer)
    }
    const after = { at: new Date().toISOString(), battery: battery(), chrome: chromeMem() }
    log('후', JSON.stringify(after.battery), after.chrome.mainTotalPssKB, after.chrome.allChromePssKB)
    return { before, after, batterySamples: samples, run: { env: `tablet-${info.model}-long`, ...r } }
  })
  save('tabletLong', { note: `실기기 n=30 · cap · ${LONG_SEC}초`, device: info, zoom: ZOOM, ...result })
}

// ── README 표 ──
function report() {
  const all = load()
  const L = []
  const row = (r) =>
    `| ${r.env} | ${r.params.n} | ${r.params.mode} | ${r.screenFps} | ${r.drawFps} | ${r.drawMs.p50} / ${r.drawMs.p95} / ${r.drawMs.max} | ${r.longFrames} | ${r.maxFrameGapMs} | ${r.heapUsedMB ?? '못 잼'} | ${r.screen.canvasW}×${r.screen.canvasH} (×${r.scale}) |`
  const head = '| 환경 | n | mode | 화면 fps | 그린 fps | 그리기 p50 / p95 / max (ms) | 긴 프레임(>50ms) | 최대 프레임 간격(ms) | JS 힙(MB) | 캔버스 (도트 배율) |\n|---|---|---|---|---|---|---|---|---|---|'
  L.push('# 새 사무실 Canvas 2D 그리기 속도 측정', '')
  L.push('측정 페이지: `iso-preview.html?perf=1` (`app/src/renderer/map/iso/preview/PerfTest.tsx`), 실행: `app/scripts/office-new/measure-perf.mjs`. 원자료: `results.json`.', '')
  L.push('- 구조: tech-design.md 1-3·1-4 흉내 — ① 15×15 바닥(64×32)+벽 두 줄을 화면 크기 오프스크린에 한 번 굽기 ② 직원 N명 층(리본 시트 미리 합성, 측정 중엔 drawImage만, 걷기·업무 × 4방향 섞임) ③ 낮밤 반투명 사각형 층')
  L.push('- cap = 초당 10장 목표, 바뀔 때만 그림 / raf = 화면 갱신마다 세 층 전부 다시 그림(최대 부하)')
  L.push('- 화면 fps = rAF 횟수/초, 그린 fps = 그리기 함수 호출/초, 그리기 ms = 그리기 함수의 performance.now 시간(JS 쪽 명령 기록 시간. GPU 래스터 시간은 들어가지 않음 — 그쪽 부담은 화면 fps·긴 프레임에 드러남)')
  L.push('- 캔버스 = 화면 × min(dpr,2), zoom=2 정수 배율(imageSmoothingEnabled=false). 직원은 화면 안에 들어오는 칸에만 배치(화면 밖은 어차피 안 그림)', '')
  if (all.desktop) {
    L.push(`## (가) 맥 데스크톱 Chromium — 휴대폰 크기 390×844 dpr 3`, '', `${all.desktop.note}`, '', `호스트: ${all.desktop.host} · 측정 ${all.desktop.sec}초`, '')
    L.push(head, ...all.desktop.runs.map(row), '')
    const r0 = all.desktop.runs[0]
    L.push(`- 시트 이미지 메모리(가로×세로×4 합계): ${r0.sheetMB}MB, 미리 합성한 장 캐시: ${r0.frameCacheMB}MB (${r0.frameCanvases}장)`, `- GPU: ${r0.gpu}`, '')
  }
  if (all.tablet) {
    const d = all.tablet.device
    L.push(`## (나) 실기기 ${d.model} (Android ${d.android}, ${d.soc}) Chrome`, '', all.tablet.note, '')
    if (all.tablet.error) L.push(`**측정 중단:** ${all.tablet.error}`, '')
    if (all.tablet.smoke) L.push(`참고(5초 시험 1건, 로그 한 줄만 남음 — 정식 측정 아님): ${all.tablet.smoke}`, '')
    if (all.tablet.runs?.length) L.push(head, ...all.tablet.runs.map(row), '')
    const r0 = all.tablet.runs?.[0]
    if (r0) L.push(`- dpr ${r0.dpr} → ${r0.dprUsed}, 화면 ${r0.screen.w}×${r0.screen.h} CSS px, 시트 ${r0.sheetMB}MB, 장 캐시 ${r0.frameCacheMB}MB`, `- GPU: ${r0.gpu}`, `- UA: ${r0.userAgent}`, '')
  }
  if (all.tabletLong) {
    const t = all.tabletLong
    const r = t.run
    L.push(`## (나) 실기기 5분 — ${t.note}`, '', head, row(r), '')
    L.push('| 항목 | 전 | 후 |', '|---|---|---|')
    L.push(`| 배터리 | ${t.before.battery.level}% | ${t.after.battery.level}% |`)
    L.push(`| 배터리 온도 | ${t.before.battery.temperatureC}°C | ${t.after.battery.temperatureC}°C |`)
    L.push(`| USB 전원 연결 | ${t.before.battery.usbPowered} | ${t.after.battery.usbPowered} |`)
    L.push(`| Chrome 본 프로세스 TOTAL PSS | ${t.before.chrome.mainTotalPssKB ?? '못 잼'} KB | ${t.after.chrome.mainTotalPssKB ?? '못 잼'} KB |`)
    L.push(`| Chrome 관련 프로세스 PSS 합 | ${t.before.chrome.allChromePssKB} KB | ${t.after.chrome.allChromePssKB} KB |`)
    L.push(`| JS 힙(performance.memory) | ${r.heapUsedStartMB ?? '못 잼'} MB | ${r.heapUsedMB ?? '못 잼'} MB |`, '')
    if (t.before.battery.usbPowered) L.push('- 주의: USB로 충전 중이라 배터리 % 변화는 소모량이 아님(충전이 섞임). 온도만 참고.', '')
    const fps = r.perSecond.map((p) => p.draws)
    const mins = []
    for (let m = 0; m * 60 < fps.length; m++) {
      const s = fps.slice(m * 60, m * 60 + 60)
      mins.push(`${m + 1}분: 그린 ${(s.reduce((a, b) => a + b, 0) / s.length).toFixed(2)}fps / 최저 ${Math.min(...s).toFixed(1)}`)
    }
    L.push('분별 그린 fps 평균·최저: ' + mins.join(' · '), '')
  }
  L.push('## 읽을 때 주의', '')
  L.push('- cap의 그린 fps가 10이 아니라 약 11인 것은 낮밤 덧씌우기 층이 1초마다 한 번 따로 바뀌기 때문(직원 10장 + 덧씌우기 1번).')
  L.push('- performance.now는 이 페이지(교차 출처 격리 아님)에서 0.1ms 단위로 잘려 0~0.2ms 값은 거칠다.')
  L.push('- JS 힙 170~240MB는 대부분 시험 화면 진입(main.tsx)이 모든 페이지 공통으로 미리 읽는 기존 직원·가구 그림 몫이고, 실행마다 GC 시점에 따라 흔들린다. 이 측정 그리기만의 몫은 시트 26MB + 장 캐시 4.75MB로 따로 적었다.')
  L.push('- 데스크톱 CPU 감속은 렌더러 본 스레드만 느리게 한다. 실제 저사양 휴대폰의 GPU·메모리 대역폭 차이는 흉내 내지 못한다.', '')
  const has = (f) => fs.existsSync(path.join(OUT, f))
  L.push('## 캡처', '', `- 태블릿: ${has('tablet.png') ? '`tablet.png`' : '못 찍음 (위 실기기 측정 중단 사유와 같음)'}`, `- 데스크톱 휴대폰 크기(n=30 · cap · CPU 1배 끝난 화면): ${has('desktop-phone.png') ? '`desktop-phone.png`' : '없음'}`, '')
  fs.writeFileSync(path.join(OUT, 'README.md'), L.join('\n'))
  log('README.md 저장')
}

const cmd = process.argv[2]
const jobs = { desktop, tablet, long, report }
if (!jobs[cmd]) {
  console.error('사용: node scripts/office-new/measure-perf.mjs desktop|tablet|long|report')
  process.exit(1)
}
await jobs[cmd]()
