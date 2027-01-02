// 촬영 앱(CDP 9334)에 붙는다. D: 작업 폴더
import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
const { chromium } = await import(`${homedir()}/gwanak-hiking/node_modules/@playwright/test/index.mjs`)
export const D = process.env.REEL_DIR ?? '/tmp/reel-3d'
export const ids = existsSync(`${D}/ids.json`) ? JSON.parse(readFileSync(`${D}/ids.json`, 'utf8')) : {}
export const connect = async () => {
  const b = await chromium.connectOverCDP('http://127.0.0.1:9334')
  return b.contexts()[0].pages().find((p) => (process.env.REEL_VIEW ? p.url().includes('view=' + process.env.REEL_VIEW) : !p.url().includes('view=')))
}
