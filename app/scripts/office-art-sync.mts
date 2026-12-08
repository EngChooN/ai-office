// 사무실 리뉴얼 그림을 디자인 원본(docs/design-refresh/office-renewal/assets)에서 앱(iso/office)으로 복사 — npm run sync:office-art
// 가구(furniture·furniture-large)는 iso/office 바로 아래, 바닥·벽지·벽 소품·외관은 종류별 하위 폴더(manifest file 경로 그대로).
// 원본을 같은 이름으로 바꿔 그렸으면 이것만 다시 돌리면 앱에 반영된다 (officeSprite.test.mts가 같은지 본다)
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const SRC = new URL('../../docs/design-refresh/office-renewal/assets/', import.meta.url)
const APP = new URL('../src/renderer/map/iso/office/', import.meta.url)
const FLAT = new Set(['furniture', 'furniture-large'])

/** manifest file('<종류>/<이름>.png') → 앱 안 상대 경로 */
export const appPathOf = (file: string) => (FLAT.has(file.split('/')[0]) ? file.split('/').pop()! : file)

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const manifest = JSON.parse(readFileSync(new URL('manifest.json', SRC), 'utf8')) as Record<string, { file: string }>
  copyFileSync(new URL('manifest.json', SRC), new URL('manifest.json', APP))
  for (const { file } of Object.values(manifest)) {
    const to = new URL(appPathOf(file), APP)
    mkdirSync(dirname(fileURLToPath(to)), { recursive: true })
    copyFileSync(new URL(file, SRC), to)
  }
  console.log(`복사 ${Object.keys(manifest).length}장 + manifest.json`)
}
