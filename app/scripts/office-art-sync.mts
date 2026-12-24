// 사무실 리뉴얼 그림을 디자인 원본(docs/design-refresh/office-renewal/assets)에서 앱(iso/office)으로 복사 — npm run sync:office-art
// 가구(furniture·furniture-large)는 iso/office 바로 아래, 바닥·벽지·벽 소품·외관은 종류별 하위 폴더(manifest file 경로 그대로).
// 원본을 같은 이름으로 바꿔 그렸으면 이것만 다시 돌리면 앱에 반영된다 (officeSprite.test.mts가 같은지 본다)
// 가구 뒷모습 `<그림이름>-ne.png`는 manifest에 없고 앞모습 옆에 있으면 같이 복사한다 (12-08 64절). 새 가구는 manifest에 먼저 올라야 복사된다
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const SRC = new URL('../../docs/design-refresh/office-renewal/assets/', import.meta.url)
const APP = new URL('../src/renderer/map/iso/office/', import.meta.url)
const FLAT = new Set(['furniture', 'furniture-large'])

/** manifest file('<종류>/<이름>.png') → 앱 안 상대 경로 */
export const appPathOf = (file: string) => (FLAT.has(file.split('/')[0]) ? file.split('/').pop()! : file)
/** 가구 앞모습 file → 뒷모습 file ('<종류>/<이름>-ne.png'). 가구가 아니면 null */
export const backPathOf = (file: string) => (FLAT.has(file.split('/')[0]) ? file.replace(/\.png$/, '-ne.png') : null)

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const manifest = JSON.parse(readFileSync(new URL('manifest.json', SRC), 'utf8')) as Record<string, { file: string }>
  copyFileSync(new URL('manifest.json', SRC), new URL('manifest.json', APP))
  let backs = 0
  for (const { file } of Object.values(manifest)) {
    const to = new URL(appPathOf(file), APP)
    mkdirSync(dirname(fileURLToPath(to)), { recursive: true })
    copyFileSync(new URL(file, SRC), to)
    const back = backPathOf(file)
    if (back && existsSync(new URL(back, SRC))) {
      copyFileSync(new URL(back, SRC), new URL(appPathOf(back), APP))
      backs++
    }
  }
  console.log(`복사 ${Object.keys(manifest).length}장 + 뒷모습 ${backs}장 + manifest.json`)
  // manifest에 없는 원본 가구 그림 — 기준점(anchor)을 몰라 앱에 못 넣는다. 이디자에게 manifest에 올려 달라고 한다
  const listed = new Set(Object.values(manifest).flatMap(({ file }) => [file, backPathOf(file)]))
  for (const dir of FLAT) {
    if (!existsSync(new URL(`${dir}/`, SRC))) continue
    for (const f of readdirSync(new URL(`${dir}/`, SRC))) if (f.endsWith('.png') && !listed.has(`${dir}/${f}`)) console.warn(`manifest에 없음(복사 안 함): ${dir}/${f}`)
  }
}
