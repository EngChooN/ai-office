// 리본 직원 쪽 파일 불러오기 — 브라우저 전용, 새 사무실 시험 전용 (2026-12-18)
// 필요한 부위 × 동작만 그때 불러온다. 안 쓰는 동작·부위(예: 아무도 안 쓴 모자)는 불러오지 않고, 더 안 쓰면 retain으로 버린다
import { Cv } from './isoArt.ts'
import { ribbonFileOf, ribbonPartsOf, ribbonSheetBytes, ribbonSheetOf, type RibbonAction, type RibbonLook, type RibbonPart, type RibbonSheetName, type RibbonSheets } from './ribbonSheet.ts'

const urls = import.meta.glob<string>('./ribbon-slim/*.png', { eager: true, query: '?url', import: 'default' })

export interface RibbonNeed {
  part: RibbonPart
  sheet: RibbonSheetName
}
const needKey = (n: RibbonNeed) => `${n.part}-${n.sheet}`

/** 보이는 직원(생김새 × 지금·곧 쓸 동작) → 불러올 쪽 파일 목록. 중복 없음 */
export function ribbonNeeds(staff: Iterable<{ look: RibbonLook; actions: Iterable<RibbonAction> }>): RibbonNeed[] {
  const out = new Map<string, RibbonNeed>()
  for (const s of staff) {
    const parts = ribbonPartsOf(s.look)
    for (const a of s.actions)
      for (const part of parts) {
        const n = { part, sheet: ribbonSheetOf(a) }
        out.set(needKey(n), n)
      }
  }
  return [...out.values()]
}

/**
 * 층 전환·보이는 직원이 바뀔 때 — 쪽 파일 보관함과 합성 캐시를 같은 입력으로 함께 줄인다 (두 곳이 따로 놀지 않게, 위험 R14).
 * 새로 필요한 쪽 파일 불러오기(store.ensure)는 부르는 쪽이 한다
 */
export function retainRibbon(
  store: RibbonSheetStore,
  cache: { retain(staff: Iterable<{ look: RibbonLook; actions: Iterable<RibbonAction> }>): void },
  staff: { look: RibbonLook; actions: RibbonAction[] }[],
) {
  store.retain(ribbonNeeds(staff))
  cache.retain(staff)
}

/** 불러온 쪽 파일 보관함. sheets는 composeRibbon·RibbonCache에 그대로 넘긴다 */
export class RibbonSheetStore {
  readonly sheets: RibbonSheets = {}
  private pending = new Map<string, Promise<void>>()

  /** 없는 것만 불러온다. 실패한 파일은 다음 ensure 때 다시 시도한다 */
  async ensure(needs: Iterable<RibbonNeed>): Promise<RibbonSheets> {
    await Promise.all(
      [...needs].map((n) => {
        if (this.sheets[n.part]?.[n.sheet]) return
        const key = needKey(n)
        let p = this.pending.get(key)
        if (!p) {
          p = imageToCv(urlOf(ribbonFileOf(n.part, n.sheet)))
            .then((cv) => {
              // 불러오는 사이 retain으로 빠졌으면 넣지 않는다
              if (this.pending.get(key) === p) (this.sheets[n.part] ??= {})[n.sheet] = cv
            })
            .finally(() => {
              if (this.pending.get(key) === p) this.pending.delete(key)
            })
          this.pending.set(key, p)
        }
        return p
      }),
    )
    return this.sheets
  }

  /** 목록에 없는 쪽 파일은 버린다 (오래 안 쓴 동작·부위). 불러오는 중인 것도 결과를 버린다 */
  retain(needs: Iterable<RibbonNeed>) {
    const keep = new Set([...needs].map(needKey))
    for (const key of [...this.pending.keys()]) if (!keep.has(key)) this.pending.delete(key)
    for (const part of Object.keys(this.sheets) as RibbonPart[])
      for (const sheet of Object.keys(this.sheets[part]!) as RibbonSheetName[]) if (!keep.has(needKey({ part, sheet }))) delete this.sheets[part]![sheet]
  }

  /** 지금 불러온 쪽 파일 해독 크기 합 (가로×세로×4) */
  bytes() {
    let b = 0
    for (const byPart of Object.values(this.sheets)) for (const sheet of Object.keys(byPart ?? {}) as RibbonSheetName[]) b += ribbonSheetBytes(sheet)
    return b
  }
}

function urlOf(file: string): string {
  const url = Object.entries(urls).find(([path]) => path.endsWith(`/${file}`))?.[1]
  if (!url) throw new Error(`리본 쪽 파일 없음: ${file}`)
  return url
}

async function imageToCv(url: string): Promise<Cv> {
  const img = new Image()
  img.src = url
  await img.decode()
  const c = document.createElement('canvas')
  c.width = img.naturalWidth
  c.height = img.naturalHeight
  const ctx = c.getContext('2d')!
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(img, 0, 0)
  const cv = new Cv(c.width, c.height)
  cv.px.set(ctx.getImageData(0, 0, c.width, c.height).data)
  return cv
}
