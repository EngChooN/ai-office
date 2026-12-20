// 소개 사이트 2.0 사진 촬영 공용 (README: ../README.md)
// 미리보기 빌드: app에서 PC_SHELL=1 vite build ... --outDir /tmp/site2-shots/pc, 폰은 PC_SHELL 없이 /tmp/site2-shots/phone
import { createRequire } from 'node:module'
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'
const { chromium } = createRequire('/Users/joonyoung/gwanak-hiking/')('playwright')
export const ROOT = '/tmp/site2-shots'
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json' }
const PORT = Number(process.env.SHOT_PORT) || 5496
export const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b) }) }).listen(PORT)
export const br = await chromium.launch()
export const LOCALE = { ko: 'ko-KR', en: 'en-US', ja: 'ja-JP', zh: 'zh-CN' }
const FONT = { ja: "'Hiragino Sans'", zh: "'PingFang SC'" }
export const MINE = ['내 휴대폰이 맞아요', "It's my phone", '自分のスマホです', '是我的手机']
// 사진 속 시각: 평일(12월 21일 월) 오후 2시 30분으로 고정 — '오늘 01:50 보고' 같은 새벽 시각이 찍히지 않게
const AT = new Date(2026, 11, 21, 14, 30)

/** build: 'pc'|'phone', lang, mode: 'light'|'dark', q: 추가 주소 */
export async function open({ build, lang, mode, q = '', w, h, dpr }) {
  const ph = build === 'phone'
  w ??= ph ? 390 : 1400; h ??= ph ? 844 : 885; dpr ??= ph ? 3 : 2
  const c = await br.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, isMobile: ph, hasTouch: ph, locale: LOCALE[lang], timezoneId: 'Asia/Seoul', colorScheme: mode, reducedMotion: 'reduce' })
  const p = await c.newPage()
  p.errors = []
  p.on('pageerror', (e) => p.errors.push(e.message))
  await p.addInitScript(({ font }) => {
    document.addEventListener('DOMContentLoaded', () => {
      const s = document.createElement('style')
      s.textContent = (font ? `:root,body{--font-sans:-apple-system,${font}!important}` : '') + '.sidebar{align-self:stretch!important;max-height:none!important}*{caret-color:transparent!important}'
      document.head.append(s)
    })
  }, { font: FONT[lang] ?? '' })
  await p.addInitScript(() => { try { localStorage.setItem('ao.hint.bubblePress', '1') } catch {} })
  await p.addInitScript(({ off }) => { const D = Date; window.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(D.now() + off) } static now() { return D.now() + off } } }, { off: AT - Date.now() })
  await p.goto(`http://localhost:${PORT}/${build}/mobile-preview.html?tips=0&calm=1&demo=${lang}&mode=${mode}&${q}`)
  await p.waitForSelector('html[data-preview-ready]', { timeout: 20000 }).catch(() => console.log('준비 안 됨', build, q))
  await p.waitForTimeout(2200)
  await p.evaluate((m) => [...document.querySelectorAll('button')].find((b) => m.includes(b.textContent.trim()))?.click(), MINE)
  await p.waitForTimeout(800)
  return p
}

/** 화면에 보이는 글 중 문제 되는 것: 다른 언어에 한글, 실제 경로·개발 용어 */
export async function leaks(p, lang, clip) {
  return p.evaluate(({ lang, clip }) => {
    const out = new Set(), tw = document.createTreeWalker(document.body, 4)
    const vis = (b) => b.width && b.height && b.right > (clip?.x ?? 0) && b.left < (clip ? clip.x + clip.width : innerWidth) && b.bottom > (clip?.y ?? 0) && b.top < (clip ? clip.y + clip.height : innerHeight)
    const bad = (s) => (lang !== 'ko' && /[가-힣]/.test(s)) || /joonyoung|flitto|npm |\/Users\/(?!me\b)|localhost|API|DB |PR |^\s*(Bash|Read|Edit|Write)\s*$/.test(s)
    while (tw.nextNode()) {
      const n = tw.currentNode; if (!n.data.trim() || !bad(n.data)) continue
      const r = document.createRange(); r.selectNode(n); const b = r.getBoundingClientRect()
      const el = n.parentElement; if (el && getComputedStyle(el).visibility === 'hidden') continue
      if (vis(b)) out.add(n.data.trim().slice(0, 60))
    }
    for (const e of document.querySelectorAll('input,textarea')) { const s = e.value + ' ' + e.placeholder; if (bad(s) && vis(e.getBoundingClientRect())) out.add(s.slice(0, 60)) }
    return [...out]
  }, { lang, clip })
}
export const done = async () => { await br.close(); srv.close() }
