// node b.js pc|phone
const fs = require('fs'); const { connect } = require('./c.js'); const mode = process.argv[2]
;(async () => { const p = await connect()
  if (mode === 'phone') { const s = await p.context().newCDPSession(p); await s.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: false }); await p.waitForTimeout(2000) }
  await p.evaluate(() => { window.__copied = []; navigator.clipboard.writeText = async t => { window.__copied.push(t) } })
  const out = {}
  for (const name of ['한리더', '정개발', '이디자']) {
    const x = p.locator('button[aria-label="닫기"]:visible').first(); if (await x.count()) { await x.click(); await p.waitForTimeout(700) }
    await p.getByText(name, { exact: true }).filter({ visible: true }).last().click({ timeout: 8000 }); await p.waitForTimeout(2000)
    const bubbles = await p.evaluate(() => [...document.querySelectorAll('[data-log-id].ml-auto')].map(el => { el.scrollIntoView(); return el.dataset.logId }))
    await p.waitForTimeout(800)
    const rows = []
    for (const id of bubbles) {
      const el = p.locator(`[data-log-id="${id}"].ml-auto`); await el.scrollIntoViewIfNeeded(); await p.waitForTimeout(250)
      const r = await el.evaluate(e => ({ text: e.textContent, more: [...e.querySelectorAll('button[aria-controls]')].map(b => b.textContent) }))
      const btn = el.locator('button[aria-controls][aria-expanded="false"]'); if (await btn.count()) { await btn.first().click(); await p.waitForTimeout(200); r.open = await el.evaluate(e => e.textContent); await el.locator('button[aria-controls][aria-expanded="true"]').first().click() }
      const copyBtn = el.locator('button').filter({ hasText: /^\s*복사/ })
      const menu = el.locator('button[aria-label="메시지 메뉴"]')
      if (await copyBtn.count()) await copyBtn.first().evaluate(b => b.click())
      else if (await menu.count()) { await menu.first().evaluate(b => b.click()); await p.waitForTimeout(400); const it = p.getByRole('menuitem', { name: /복사/ }); if (await it.count()) await it.first().click(); else await p.keyboard.press('Escape') }
      await p.waitForTimeout(150)
      r.copied = await p.evaluate(() => window.__copied.splice(0).join('|'))
      rows.push({ id, ...r })
    }
    out[name] = rows
    const leak = t => /\[(방의 앞 글|분류 대기|업무 연결|새 지시|업무 요청)\]|^참고:/m.test(t || '')
    console.log(name, '말풍선', rows.length, '누출', rows.filter(r => leak(r.text) || leak(r.open)).length, '복사됨', rows.filter(r => r.copied).length, '복사 누출', rows.filter(r => leak(r.copied)).length, '더보기', JSON.stringify(rows.flatMap(r => r.more)))
    for (const r of rows) console.log('   ', JSON.stringify(r.copied.slice(0, 80)))
    const long = rows.find(r => /그래서 요점|지운 메모|살펴보고|단추/.test(r.copied)); const last = rows.at(-1)
    if (name === '한리더' && last) { await p.locator(`[data-log-id="${last.id}"].ml-auto`).evaluate(e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(800); await p.screenshot({ path: `/tmp/qa7/shots/bubble-${mode}.png` }) }
  }
  fs.writeFileSync(`/tmp/qa7/bubbles-${mode}.json`, JSON.stringify(out, null, 1)); process.exit(0)
})().catch(e => { console.error(e.message); process.exit(1) })
