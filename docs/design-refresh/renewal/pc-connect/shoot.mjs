// 시안 찍기: node shoot.mjs <안 이름>   (예: node shoot.mjs base → base.html을 찍어 shots/base-*.png)
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(path.join(os.homedir(), 'gwanak-hiking', 'node_modules', 'x.js'))
const { chromium } = require('playwright')
const dir = path.dirname(fileURLToPath(import.meta.url))
const name = process.argv[2] || 'base'
const file = path.join(dir, `${name}.html`)
const out = (s) => path.join(dir, 'shots', `${name}-${s}.png`)

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1500, height: 2200 }, deviceScaleFactor: 1 })
await page.goto('file://' + file)
await page.waitForTimeout(200)
await page.screenshot({ path: out('full'), fullPage: true })
for (const id of ['pc', 'states', 'side']) {
  const el = await page.$('#' + id)
  if (el) await el.screenshot({ path: out(id) })
}
await browser.close()
console.log('찍음:', ['full', 'pc', 'states', 'side'].map(out).join('\n'))
