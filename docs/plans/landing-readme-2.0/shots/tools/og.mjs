// node og.mjs → site/assets/og.png (1200×630, design.md 'GitHub와 공유 카드')
import { createRequire } from 'node:module'; import fs from 'node:fs'
const { chromium } = createRequire('/Users/joonyoung/gwanak-hiking/')('playwright')
const b64 = (f) => fs.readFileSync(f).toString('base64')
const icon = b64('/Users/joonyoung/ai-office/site/assets/icon.png'), shot = b64('/tmp/site2-shots/raw/today.ko.png')
const html = `<html><body style="margin:0;width:1200px;height:630px;background:#F3F5FA;font-family:-apple-system,'Apple SD Gothic Neo',sans-serif;position:relative;overflow:hidden">
<div style="position:absolute;left:64px;top:0;height:630px;width:380px;display:flex;flex-direction:column;justify-content:center;gap:22px">
 <img src="data:image/png;base64,${icon}" style="width:88px;height:88px">
 <div style="font-size:56px;font-weight:750;letter-spacing:-1px;color:#1C1C1E">AI Office</div>
 <div style="font-size:20px;color:#505564">macOS · Windows · Android</div>
</div>
<img src="data:image/png;base64,${shot}" style="position:absolute;left:480px;top:116px;width:656px;border-radius:14px;border:1px solid #DDE1EA;box-shadow:0 12px 40px rgba(20,30,60,.14)">
</body></html>`
const br = await chromium.launch(); const p = await br.newPage({ viewport: { width: 1200, height: 630 } })
await p.setContent(html); await p.waitForTimeout(500)
await p.screenshot({ path: '/Users/joonyoung/ai-office/site/assets/og.png' }); await br.close(); console.log('og.png 저장')
