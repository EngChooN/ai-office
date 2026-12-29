const { chromium } = require('/Users/joonyoung/.npm/_npx/381cec31605a419a/node_modules/playwright-core')
exports.connect = async () => { const b = await chromium.connectOverCDP('http://127.0.0.1:9334'); return b.contexts()[0].pages().find(p => !p.url().includes('view=pet')) }
