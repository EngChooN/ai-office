// 소개 사이트 '이런 것도 있어요' 카드 상세 창 자동 확인
// 실행: node docs/plans/site-intro/impl/check-modal.mjs  (작업 폴더 /Users/joonyoung/ai-office, Node 24)
// 결과: 실패만 한 줄씩 + 요약, check-modal-result.json, 사진 4장. 실패가 있으면 exit 1
import { createRequire } from 'node:module'
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'
const { chromium } = createRequire('/Users/joonyoung/gwanak-hiking/')('playwright')

const SITE = '/Users/joonyoung/ai-office/site'
const OUT = '/Users/joonyoung/ai-office/docs/plans/site-intro/impl'
const PORT = 5531
const BASE = `http://localhost:${PORT}`
const LANGS = ['ko', 'en', 'ja', 'zh']
const PATHS = { ko: '/', en: '/en/', ja: '/ja/', zh: '/zh/' }
const LOCALE = { ko: 'ko-KR', en: 'en-US', ja: 'ja-JP', zh: 'zh-CN' }
const VIEWS = {
  390: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  1400: { viewport: { width: 1400, height: 900 }, deviceScaleFactor: 1 },
}
const THEMES = ['light', 'dark']
const NAMES = { m1: 'more-secretary', m2: 'more-meeting', m3: 'more-team', m4: 'more-schedule', m5: 'more-manual', m6: 'more-knowledge', m7: 'more-service', m8: 'more-hire', m9: 'more-quick', m10: 'more-daily', m11: 'more-usage', m12: 'more-shop' }
const CARDS = Object.keys(NAMES)
const CLOSERS = ['esc', 'x', 'close'] // 카드마다 돌아가며
// 대체 글이 그 언어 글인지 대략 판정(한글·가나·한자 유무)
const ALT_LANG = {
  ko: (t) => /[가-힣]/.test(t),
  en: (t) => /[A-Za-z]/.test(t) && !/[가-힣぀-ヿ一-鿿]/.test(t),
  ja: (t) => /[぀-ヿ]/.test(t) && !/[가-힣]/.test(t),
  zh: (t) => /[一-鿿]/.test(t) && !/[가-힣぀-ヿ]/.test(t),
}
const SHOTS = new Set(['ko-1400-light-m1', 'ko-390-dark-m8', 'en-390-light-m11', 'ja-1400-dark-m4'])

// ---- 정적 서버 ----
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.json': 'application/json', '.txt': 'text/plain', '.xml': 'application/xml', '.mp4': 'video/mp4', '.webm': 'video/webm' }
const srv = http.createServer((q, r) => {
  let rel
  try { rel = decodeURIComponent(q.url.split('?')[0].split('#')[0]) } catch { r.writeHead(400); return r.end() }
  let f = path.join(SITE, path.normalize(rel))
  if (!f.startsWith(SITE)) { r.writeHead(403); return r.end() }
  fs.stat(f, (e, st) => {
    if (!e && st.isDirectory()) f = path.join(f, 'index.html')
    fs.readFile(f, (e2, b) => {
      if (e2) { r.writeHead(404, { 'content-type': 'text/plain' }); return r.end('not found') }
      r.writeHead(200, { 'content-type': TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream' })
      r.end(b)
    })
  })
})
await new Promise((res, rej) => { srv.once('error', rej); srv.listen(PORT, res) })

const br = await chromium.launch()
const result = { startedAt: new Date().toISOString(), A: [], B: [], C: [], D: [], E: [], F: [] }
const fails = []
const fail = (sec, key, msg) => { fails.push(`${sec} ${key}: ${msg}`); console.log(`실패 ${sec} ${key}: ${msg}`) }

async function newPage({ lang, vw, theme, route }) {
  const ctx = await br.newContext({ ...VIEWS[vw], locale: LOCALE[lang], colorScheme: theme, reducedMotion: 'reduce' })
  const page = await ctx.newPage()
  page.errs = []
  page.reqs = []
  page.on('pageerror', (e) => page.errs.push(e.message))
  page.on('request', (q) => page.reqs.push(q.url()))
  if (route) await route(page)
  await page.goto(BASE + PATHS[lang], { waitUntil: 'networkidle' })
  // colorScheme으로 화면 색이 안 정해지면 localStorage로 넣고 다시 연다
  if (await page.evaluate(() => document.documentElement.getAttribute('data-theme')) !== theme) {
    await ctx.addInitScript((t) => { try { localStorage.setItem('theme', t) } catch {} }, theme)
    await page.goto(BASE + PATHS[lang], { waitUntil: 'networkidle' })
  }
  const got = await page.evaluate(() => document.documentElement.getAttribute('data-theme'))
  if (got !== theme) fail('E', `${lang}-${vw}-${theme}`, `화면 색이 ${got}로 됨`)
  return { ctx, page }
}

async function openCard(page, id) {
  const btn = page.locator(`.mini-btn[data-md="${id}"]`)
  await btn.scrollIntoViewIfNeeded()
  const y0 = await page.evaluate(() => window.scrollY)
  await btn.click()
  await page.waitForFunction(() => document.getElementById('md').open, null, { timeout: 3000 })
  return y0
}

// 사진 로드(또는 실패) 기다림. 사진 자리가 없으면 그냥 넘어감
async function waitShot(page) {
  try {
    await page.waitForFunction(() => {
      const fig = document.querySelector('#md .md-shot'), img = fig && fig.querySelector('.md-shot-img')
      if (!fig || !img) return true
      if (fig.classList.contains('fail')) return true
      return !fig.classList.contains('loading') && img.complete && img.naturalWidth > 0
    }, null, { timeout: 5000 })
    return true
  } catch { return false }
}

const shotInfo = (page) => page.evaluate(() => {
  const fig = document.querySelector('#md .md-shot'), img = fig && fig.querySelector('.md-shot-img')
  const alt = fig && fig.querySelector('.md-shot-alt')
  const vis = (el) => { if (!el) return false; const s = getComputedStyle(el), r = el.getBoundingClientRect(); return !el.hidden && s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0 }
  const r = img ? img.getBoundingClientRect() : null
  return {
    hasFig: !!fig, hasImg: !!img, cls: fig ? fig.className : null,
    src: img ? img.currentSrc || img.src : null, alt: img ? img.getAttribute('alt') : null,
    naturalWidth: img ? img.naturalWidth : 0, w: r ? r.width : 0, h: r ? r.height : 0, imgVisible: vis(img),
    altVisible: vis(alt), altH: alt ? alt.getBoundingClientRect().height : 0, altText: alt ? alt.textContent.trim() : '',
  }
})

// ---- A: 192건 ----
let shotN = 0
for (const lang of LANGS) for (const vw of [390, 1400]) for (const theme of THEMES) {
  const { ctx, page } = await newPage({ lang, vw, theme })
  for (const [i, id] of CARDS.entries()) {
    const key = `${lang}-${vw}-${theme}-${id}`
    const how = CLOSERS[i % 3]
    const rec = { key, how, ok: false, errs: [] }
    const bad = (m) => rec.errs.push(m)
    try {
      const y0 = await openCard(page, id)
      const st = await page.evaluate(() => ({ open: document.getElementById('md').open, focus: document.activeElement && document.activeElement.id, lock: document.documentElement.classList.contains('md-lock') }))
      if (!st.open) bad('창이 안 열림')
      if (st.focus !== 'md-title') bad(`초점이 #md-title 아님(${st.focus || 'none'})`)
      if (!st.lock) bad('열렸는데 md-lock 없음')

      // 사진
      const loaded = await waitShot(page)
      const s = await shotInfo(page)
      rec.shot = s
      if (!s.hasFig || !s.hasImg) bad('사진 자리(.md-shot/.md-shot-img) 없음')
      else {
        if (!loaded) bad('사진 5초 안에 안 끝남')
        if (s.cls.split(/\s+/).includes('fail')) bad('figure에 fail')
        if (s.naturalWidth !== 1120) bad(`naturalWidth ${s.naturalWidth}≠1120`)
        const want = `/${lang}/${NAMES[id]}`
        if (!s.src || !s.src.includes(want)) bad(`src에 ${want} 없음(${s.src})`)
        else if (theme === 'dark' ? !s.src.includes(`${NAMES[id]}-dark.webp`) : s.src.includes(`${NAMES[id]}-dark`)) bad(`src 화면 색 틀림(${s.src})`)
        if (!s.alt || !ALT_LANG[lang](s.alt)) bad(`img.alt가 ${lang} 글 아님(${s.alt})`)
        if (!s.w || !s.h) bad(`사진 박스 크기 0 (${s.w}×${s.h})`)
        else {
          const ratio = s.w / s.h, okRatio = Math.abs(ratio / 1.6 - 1) <= 0.02
          const clipped = vw === 390 && s.h <= 0.26 * 844 + 1
          if (!okRatio && !clipped) bad(`사진 비율 ${ratio.toFixed(3)} (${s.w.toFixed(1)}×${s.h.toFixed(1)})`)
        }
      }

      // 가로 넘침
      const ov = await page.evaluate(() => {
        const de = document.documentElement, p = document.querySelector('#md .md-panel').getBoundingClientRect()
        const over = []
        document.querySelectorAll('#md .md-panel *').forEach((el) => {
          const r = el.getBoundingClientRect()
          if (r.width === 0 && r.height === 0) return
          if (r.right > p.right + 1) over.push(`${el.tagName.toLowerCase()}.${(el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className) || ''} +${(r.right - p.right).toFixed(1)}`)
        })
        return { sw: de.scrollWidth, cw: de.clientWidth, over }
      })
      if (ov.sw > ov.cw) bad(`문서 가로 넘침 ${ov.sw}>${ov.cw}`)
      if (ov.over.length) bad(`패널 밖으로 ${ov.over.length}개: ${ov.over.slice(0, 3).join(', ')}`)

      // 사진 찍기
      const shotKey = `${lang}-${vw}-${theme}-${id}`
      if (SHOTS.has(shotKey)) {
        const file = path.join(OUT, `modal-${shotKey}.png`)
        await page.screenshot({ path: file })
        result.F.push(file); shotN++
      }

      // Tab 순환
      const order = []
      for (let t = 0; t < 3; t++) {
        await page.keyboard.press('Tab')
        order.push(await page.evaluate(() => { const a = document.activeElement; return a.classList.contains('md-x') ? 'x' : a.classList.contains('md-close') ? 'close' : (a.id || a.tagName) }))
      }
      if (order.join() !== 'x,close,x') bad(`Tab 순서 ${order.join('→')}`)

      // 닫기
      if (how === 'esc') await page.keyboard.press('Escape')
      else if (how === 'x') await page.locator('#md .md-x').click()
      else await page.locator('#md .md-close').click()
      try { await page.waitForFunction(() => !document.getElementById('md').open && !document.documentElement.classList.contains('md-lock'), null, { timeout: 2000 }) } catch {}
      const after = await page.evaluate((id) => ({
        open: document.getElementById('md').open,
        focusOk: document.activeElement === document.querySelector(`.mini-btn[data-md="${id}"]`),
        focus: document.activeElement && (document.activeElement.getAttribute('data-md') || document.activeElement.className || document.activeElement.tagName),
        lock: document.documentElement.classList.contains('md-lock'), y: window.scrollY,
      }), id)
      if (after.open) bad(`${how}로 안 닫힘`)
      if (!after.focusOk) bad(`닫은 뒤 초점이 카드 버튼 아님(${after.focus})`)
      if (after.lock) bad('닫은 뒤 md-lock 남음')
      if (Math.abs(after.y - y0) > 1) bad(`scrollY 변함 ${y0}→${after.y}`)
    } catch (e) {
      bad(`오류: ${e.message.split('\n')[0]}`)
      await page.keyboard.press('Escape').catch(() => {})
      await page.evaluate(() => { const d = document.getElementById('md'); if (d.open) d.close() }).catch(() => {})
    }
    rec.ok = rec.errs.length === 0
    if (!rec.ok) fail('A', key, rec.errs.join(' / '))
    result.A.push(rec)
  }
  result.E.push(...page.errs.map((m) => ({ where: `A ${lang}-${vw}-${theme}`, msg: m })))
  await ctx.close()
}

// ---- B: 처음 불러올 땐 사진 안 받기 ----
for (const lang of LANGS) {
  const key = `${lang}-1400-light`
  const rec = { key, ok: false, errs: [] }
  try {
    const { ctx, page } = await newPage({ lang, vw: 1400, theme: 'light' })
    const isMore = (u) => /more-/.test(new URL(u).pathname)
    const before = page.reqs.filter(isMore)
    rec.before = before
    if (before.length) rec.errs.push(`처음에 more- 요청 ${before.length}건: ${before.slice(0, 2).join(', ')}`)
    const n0 = page.reqs.length
    await openCard(page, 'm1')
    await waitShot(page)
    await page.waitForLoadState('networkidle').catch(() => {})
    const afterReqs = page.reqs.slice(n0).filter(isMore)
    rec.after = afterReqs
    if (afterReqs.length !== 1) rec.errs.push(`카드 연 뒤 more- 요청 ${afterReqs.length}건(1건이어야 함)`)
    result.E.push(...page.errs.map((m) => ({ where: `B ${key}`, msg: m })))
    await ctx.close()
  } catch (e) { rec.errs.push(`오류: ${e.message.split('\n')[0]}`) }
  rec.ok = rec.errs.length === 0
  if (!rec.ok) fail('B', key, rec.errs.join(' / '))
  result.B.push(rec)
}

// ---- C: 사진 실패 시 대체 글 ----
for (const lang of LANGS) {
  const key = `${lang}-390-light-m8`
  const rec = { key, ok: false, errs: [] }
  try {
    const { ctx, page } = await newPage({ lang, vw: 390, theme: 'light', route: (p) => p.route('**/more-hire*', (r) => r.fulfill({ status: 404, body: 'not found' })) })
    await openCard(page, 'm8')
    await waitShot(page)
    try { await page.waitForFunction(() => { const f = document.querySelector('#md .md-shot'); return f && f.classList.contains('fail') }, null, { timeout: 3000 }) } catch {}
    const s = await shotInfo(page)
    rec.shot = s
    if (!s.hasFig) rec.errs.push('사진 자리 없음')
    else {
      if (!s.cls.split(/\s+/).includes('fail')) rec.errs.push(`figure에 fail 없음(${s.cls})`)
      if (!s.altVisible || !(s.altH > 0)) rec.errs.push('.md-shot-alt 안 보임')
      if (!s.altText) rec.errs.push('.md-shot-alt 글 비어 있음')
      if (s.imgVisible) rec.errs.push('img가 보임')
      // 사이트는 실패하면 그 언어 → en → ko 순서로 다시 받으므로 마지막 src 대신 첫 요청의 언어를 본다
      const hire = page.reqs.filter((u) => u.includes('/more-hire'))
      rec.hireReqs = hire
      if (!hire.length || !hire[0].includes(`/${lang}/more-hire`)) rec.errs.push(`첫 사진 요청 언어 틀림(${hire[0]})`)
      if (s.altText && !ALT_LANG[lang](s.altText)) rec.errs.push(`대체 글이 ${lang} 글 아님(${s.altText})`)
    }
    result.E.push(...page.errs.map((m) => ({ where: `C ${key}`, msg: m })))
    await ctx.close()
  } catch (e) { rec.errs.push(`오류: ${e.message.split('\n')[0]}`) }
  rec.ok = rec.errs.length === 0
  if (!rec.ok) fail('C', key, rec.errs.join(' / '))
  result.C.push(rec)
}

// ---- D: 폰에서 창 길이 ----
for (const lang of LANGS) {
  const key = `${lang}-390-m8`
  const rec = { key, ok: false, errs: [] }
  try {
    const { ctx, page } = await newPage({ lang, vw: 390, theme: 'light' })
    await openCard(page, 'm8')
    await waitShot(page)
    const m = await page.evaluate(async () => {
      const md = document.getElementById('md')
      const tall = md.classList.contains('tall')
      const s = md.querySelector(tall ? '.md-scroll' : '.md-body')
      const sh = s.scrollHeight, ch = s.clientHeight
      s.scrollTop = ch
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      const p = md.querySelector('.md-panel').getBoundingClientRect(), c = md.querySelector('.md-close').getBoundingClientRect()
      return { tall, scroller: tall ? '.md-scroll' : '.md-body', sh, ch, scrollTop: s.scrollTop, closeTop: c.top, closeBottom: c.bottom, panelTop: p.top, panelBottom: p.bottom, vh: innerHeight }
    })
    rec.m = m
    if (m.sh > 2 * m.ch) rec.errs.push(`${m.scroller} 길이 ${m.sh} > 2×${m.ch}`)
    const bottomLimit = Math.min(m.panelBottom, m.vh) + 1
    if (!(m.closeBottom <= bottomLimit && m.closeTop >= m.panelTop - 1)) rec.errs.push(`한 화면 내린 뒤 닫기 버튼이 창 밖(버튼 ${m.closeTop.toFixed(0)}~${m.closeBottom.toFixed(0)}, 창 ${m.panelTop.toFixed(0)}~${m.panelBottom.toFixed(0)})`)
    result.E.push(...page.errs.map((x) => ({ where: `D ${key}`, msg: x })))
    await ctx.close()
  } catch (e) { rec.errs.push(`오류: ${e.message.split('\n')[0]}`) }
  rec.ok = rec.errs.length === 0
  if (!rec.ok) fail('D', key, rec.errs.join(' / '))
  result.D.push(rec)
}

for (const e of result.E) fail('E', e.where, e.msg)
if (shotN !== SHOTS.size) fail('F', 'shots', `사진 ${shotN}/${SHOTS.size}장`)

await br.close(); srv.close()

const pass = (arr) => arr.filter((r) => r.ok).length
const summary = {
  A: `${pass(result.A)}/${LANGS.length * 2 * 2 * CARDS.length}`,
  B: `${pass(result.B)}/${LANGS.length}`,
  C: `${pass(result.C)}/${LANGS.length}`,
  D: `${pass(result.D)}/${LANGS.length}`,
  E: `pageerror ${result.E.length}건`,
  F: `사진 ${shotN}/${SHOTS.size}장`,
}
result.summary = summary
result.failCount = fails.length
result.finishedAt = new Date().toISOString()
fs.writeFileSync(path.join(OUT, 'check-modal-result.json'), JSON.stringify(result, null, 2))
console.log(`A 통과 ${summary.A}`)
console.log(`B 통과 ${summary.B}`)
console.log(`C 통과 ${summary.C}`)
console.log(`D 통과 ${summary.D}`)
console.log(`E ${summary.E}`)
console.log(`F ${summary.F}`)
process.exit(fails.length ? 1 : 0)
