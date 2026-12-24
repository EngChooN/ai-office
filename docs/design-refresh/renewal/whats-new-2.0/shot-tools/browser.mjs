// 쓰는 법: node browser.mjs <폴더> [ko,en,ja,zh] [포트] — 폴더 안에 pc/·phone/ 미리보기 빌드와 빈 out/이 있어야 한다
// 빌드: app에서 (PC_SHELL=1) npx vite build -c vite.mobile.config.mts --mode preview --outDir <폴더>/pc (폰은 PC_SHELL 없이 phone)
// 변환: cwebp -q 82 -m 6 -resize 1320 720 (phone 960 524, thumb 352 192)
// 2.0 소식 창 8번(브라우저) 사진 — 미리보기 빌드(pc·phone)에 가짜 브라우저를 물려 찍는다
import { createRequire } from 'node:module'
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'
const { chromium } = createRequire('/Users/pc-2311001/node_modules/')('playwright-core')
const ROOT = process.argv[2], LANGS = (process.argv[3] ?? 'ko,en,ja,zh').split(',')
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json' }
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b) }) }).listen(Number(process.argv[4] ?? 5498))
const X = {
  ko: { shop: '포장 상자 가게', h: '택배 상자', s: ['작은 상자', '중간 상자', '큰 상자'], p: ['50장 9,900원', '50장 14,900원', '50장 21,900원'], buy: '담기', mark: '이걸로 주문' , box: '네모', arrow: '화살표', text: '글자' },
  en: { shop: 'Packaging Shop', h: 'Shipping boxes', s: ['Small box', 'Medium box', 'Large box'], p: ['50 for $9', '50 for $14', '50 for $21'], buy: 'Add', mark: 'Order this one', box: 'Box', arrow: 'Arrow', text: 'Text' },
  ja: { shop: '梱包用品店', h: '配送用の箱', s: ['小さい箱', '中くらいの箱', '大きい箱'], p: ['50枚 990円', '50枚 1,490円', '50枚 2,190円'], buy: '追加', mark: 'これを注文', box: '四角', arrow: '矢印', text: '文字' },
  zh: { shop: '包装用品店', h: '快递纸箱', s: ['小号纸箱', '中号纸箱', '大号纸箱'], p: ['50个 49元', '50个 75元', '50个 109元'], buy: '加入', mark: '就订这个', box: '方框', arrow: '箭头', text: '文字' },
}
const FONT = { ko: "'Apple SD Gothic Neo'", en: 'Helvetica', ja: "'Hiragino Sans'", zh: "'PingFang SC'" }
const cube = (k) => `<svg viewBox="0 0 100 80" style="height:${k}%"><path d="M50 8 90 24 50 40 10 24z" fill="#e3b987"/><path d="M10 24 50 40V76L10 58z" fill="#c99459"/><path d="M90 24 50 40V76l40-18z" fill="#b57f45"/><path d="M27 17 67 33v12l-8-3V36L19 20z" fill="#f3dcb8"/></svg>`
const page = (l, ph) => { const x = X[l]; return `<!doctype html><meta charset=utf-8><style>*{box-sizing:border-box;margin:0}body{font:15px/20px ${FONT[l]},sans-serif;color:#26221d;background:#fff}header{background:#2f6b4f;color:#fff;padding:12px 18px;font-weight:700;font-size:17px;height:44px}h1{font-size:20px;line-height:24px;margin:14px 18px 10px}li{list-style:none;display:flex;align-items:center;gap:14px;border:1px solid #e6e0d8;border-radius:12px;padding:10px 14px;margin:0 18px 10px;height:92px}.i{width:84px;height:70px;background:#f7f2ea;border-radius:8px;display:grid;place-items:center;flex:none}b{display:block;font-size:16px;line-height:20px;margin-bottom:3px}span{color:#6b6258}i{margin-left:auto;font-style:normal;background:#2f6b4f;color:#fff;border-radius:8px;padding:7px 14px;font-weight:600}${ph ? 'ul{position:fixed;left:0;right:0;bottom:2px}li{height:64px;padding:6px 14px}li:last-child{display:none}.i{height:50px;width:66px}' : ''}</style><header>${x.shop}</header><h1>${x.h}</h1><ul style="padding:0">${(ph ? [2, 1, 0] : [0, 1, 2]).map((i) => [x.s[i], i]).map(([s, i]) => `<li><div class=i>${cube([52, 70, 92][i])}</div><div><b>${s}</b><span>${x.p[i]}</span></div><i>${x.buy}</i></li>`).join('')}</ul>` }
const b = await chromium.launch({ channel: 'chrome' })
const MINE = ['내 휴대폰이 맞아요', "It's my phone", '自分のスマホです', '是我的手机']
const AT = new Date(2026, 11, 21, 14, 30)
for (const lang of LANGS) for (const dev of ['pc', 'phone']) {
  const ph = dev === 'phone', ID = 'room:dt1', x = X[lang]
  const c = await b.newContext({ viewport: ph ? { width: 390, height: 844 } : { width: 1320, height: 620 }, deviceScaleFactor: 3, isMobile: ph, hasTouch: ph, locale: { ko: 'ko-KR', en: 'en-US', ja: 'ja-JP', zh: 'zh-CN' }[lang], timezoneId: 'Asia/Seoul', colorScheme: 'light', reducedMotion: 'reduce' })
  const p = await c.newPage(); p.setDefaultTimeout(9000)
  p.on('pageerror', (e) => console.log('오류', lang, dev, e.message))
  await p.addInitScript(({ off, font }) => { const D = Date; window.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(D.now() + off) } static now() { return D.now() + off } }
    document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = (font ? `:root,body{--font-sans:-apple-system,${font}!important}` : '') + '*{caret-color:transparent!important}'; document.head.append(s) }) }, { off: AT - Date.now(), font: lang === 'ja' || lang === 'zh' ? FONT[lang] : '' })
  const state = { staffId: ID, status: 'live', place: 'inside', owner: 'staff', controller: null, isPinned: false, tabs: [{ id: 'a', title: x.shop, url: 'https://boxes.example/shop' }], activeId: 'a', dialog: null, zoom: 1, device: null, isOpen: true, turn: 'd8', waiting: [] }
  const frame = async (width, height) => { const q = await b.newPage({ viewport: { width, height }, deviceScaleFactor: 3 }); await q.setContent(page(lang, ph)); const data = (await q.screenshot({ type: 'jpeg', quality: 92 })).toString('base64'); await q.close(); return { staffId: ID, data, width, height } }
  await p.route((u) => u.pathname === '/relay', async (r) => { const { method, args } = r.request().postDataJSON(); let result = null
    if (method === 'state') result = { me: 'phone:preview', states: [state] }
    if (method === 'watch') { const isNew = !args[2]; if (!isNew) await new Promise((f) => setTimeout(f, 1000)); result = { seq: 1, frame: isNew ? await frame(Math.round(args[1].width), Math.round(args[1].height)) : null, select: null, isFileBlocked: false } }
    if (method === 'open') result = 'ok'
    await r.fulfill({ json: { ok: true, result } }).catch(() => {}) })
  await p.goto(`http://localhost:${process.argv[4] ?? 5498}/${dev}/mobile-preview.html?tips=0&calm=1&demo=${lang}&mode=light&view=chat&room=dt1&browser=/relay`)
  await p.waitForSelector('html[data-preview-ready]'); await p.waitForTimeout(1500)
  await p.evaluate((m) => [...document.querySelectorAll('button')].find((e) => m.includes(e.textContent.trim()))?.click(), MINE); await p.waitForTimeout(700)
  if (!ph) await p.mouse.click(860, 26)
  await p.waitForTimeout(500)
  await p.locator('[data-room-screen="on"] button').first().click()
  await p.locator('[data-browser-pane] img').first().waitFor(); await p.waitForTimeout(1500)
  await p.evaluate((m) => [...document.querySelectorAll('button')].find((e) => m.includes(e.textContent.trim()))?.click(), ['맨 아래로', 'Jump to latest', '最新へ', '回到底部']); await p.waitForTimeout(900)
  // 실제 그리기 도구로 가운데 상자에 네모·화살표·글자
  const tool = (n) => p.locator('[data-browser-tools] button').nth(n).click()
  await tool(3); const cv = p.locator('[data-browser-pane] canvas'); await cv.waitFor(); const r = await cv.boundingBox()
  const drag = async (x1, y1, x2, y2) => { await p.mouse.move(r.x + x1, r.y + y1); await p.mouse.down(); await p.mouse.move(r.x + (x1 + x2) / 2, r.y + (y1 + y2) / 2); await p.mouse.move(r.x + x2, r.y + y2); await p.mouse.up() }
  await (ph ? drag(10, r.height - 82, r.width - 10, r.height - 6) : drag(12, 184, r.width - 12, 288))
  await tool(1); await (ph ? drag(r.width * 0.72, r.height - 66, r.width * 0.58, r.height - 46) : drag(r.width * 0.62, 225, r.width * 0.45, 240))
  await p.waitForTimeout(400)
  const snap = (n, x, y, width) => p.screenshot({ path: `${ROOT}/out/8-${n}.${lang}.png`, clip: { x, y, width, height: Math.round(width * (n === 'phone' ? 524 / 960 : 6 / 11)) } })
  if (ph) await snap('phone', 0, 844 - 213, 390)
  else { await snap('pc', 304, 50, 1016); await snap('thumb', r.x, r.y - 48, r.width) }
  const ko = lang === 'ko' ? [] : await p.evaluate(() => (document.body.innerText.match(/.*[가-힣].*/g) ?? []))
  if (ko.length) console.log(lang, dev, '한글 남음', ko)
  await c.close()
}
await b.close(); srv.close()
