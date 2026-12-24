// officeSprite.ts의 브라우저 전용 부분(import.meta.glob·Image)을 node에서 png 파일 읽기로 바꿔 끼우는 로더 (앱 코드는 건드리지 않음)
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'

export async function load(url, context, next) {
  if (url.startsWith('file:') && url.endsWith('/renderer/map/iso/officeSprite.ts')) {
    let src = fs.readFileSync(fileURLToPath(url), 'utf8')
    const a = "import.meta.glob<string>('./office/**/*.png', { eager: true, query: '?url', import: 'default' })"
    const b = 'await imageToCv(url)'
    if (!src.includes(a) || !src.includes(b)) throw new Error('officeSprite.ts 모양이 바뀜 — 로더 손볼 것')
    src = src.replace(a, '(globalThis.__officeGlob() as Record<string, string>)').replace(b, 'await globalThis.__imageToCv(url)')
    return { format: 'module-typescript', source: src, shortCircuit: true }
  }
  return next(url, context)
}
