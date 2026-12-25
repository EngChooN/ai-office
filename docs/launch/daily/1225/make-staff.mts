// 3번 카드의 직원 네 명. 앱(2.0.0)의 직원 그림 조각과 조합 코드를 그대로 써서 만든다(색·점 손대지 않음).
// 사용(Node 24): node make-staff.mts → shots/03-staff.png (한 칸 72×72, 가로 네 칸)
import fs from 'node:fs'
import { decodePng, encodePng } from '../../../../app/scripts/icon-png.mjs'
import { Cv } from '../../../../app/src/renderer/map/iso/isoArt.ts'
import { composeFrame, layerIdsOf, PL_SIZE } from '../../../../app/src/renderer/map/iso/pixelLabSprite.ts'
import { plLookFromChoice } from '../../../../app/src/shared/pixelLabLook.ts'

const DIR = new URL('../../../../app/src/renderer/map/iso/pixellab/', import.meta.url)
const manifest = JSON.parse(fs.readFileSync(new URL('manifest.json', DIR), 'utf8'))
const base = { skin: 0, bottoms: 0, shoes: 0, head: 0, topColor: 0, bottomsColor: 0, shoesColor: 0, headColor: 0 }
// 성별(0 여 · 1 남) · 머리 모양 · 머리색 · 윗옷(0 정장 · 1 후드티 · 2 카디건/니트 · 3 하와이안) · 모자(0 없음 · 1 야구모자 · 2 비니)
const STAFF = [
  { ...base, gender: 0, hair: 0, hairColor: 0, top: 0 },
  { ...base, gender: 1, hair: 1, hairColor: 1, top: 1 },
  { ...base, gender: 0, hair: 4, hairColor: 2, top: 2 },
  { ...base, gender: 1, hair: 0, hairColor: 3, top: 3, head: 2 },
]
const sheetOf = (file: string) => {
  const p = decodePng(fs.readFileSync(new URL(file, DIR)))
  const cv = new Cv(p.w, p.h)
  cv.px.set(p.rgba)
  return cv
}
const out = Buffer.alloc(PL_SIZE * 4 * PL_SIZE * 4)
STAFF.forEach((choice, k) => {
  const look = plLookFromChoice(choice)
  const ids = layerIdsOf(look)
  const metas = ids.map((id) => manifest.genders[look.gender].layers[id])
  const cell = composeFrame(metas, metas.map((m) => sheetOf(m.file)), ids, look, { anim: 'idle', frame: 0 }, 'SE')
  if (!cell) throw new Error(`${k + 1}번째 직원 그림을 만들지 못함`)
  for (let y = 0; y < PL_SIZE; y++) out.set(cell.px.subarray(y * PL_SIZE * 4, (y + 1) * PL_SIZE * 4), (y * 4 + k) * PL_SIZE * 4)
})
fs.writeFileSync(new URL('shots/03-staff.png', import.meta.url), encodePng(PL_SIZE * 4, PL_SIZE, out))
