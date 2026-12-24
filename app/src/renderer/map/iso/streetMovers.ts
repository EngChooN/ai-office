// 바깥 동네 길을 다니는 차·행인 새 그림 — PixelLab png (2026-12-08, docs/design-refresh/street-movers/handoff.md)
// 그림 원본: docs/design-refresh/street-movers → iso/street/*.png + manifest.json
// 그림은 세로 길(↙↗) 기준. 큰길(↘↖)은 좌우로 뒤집어 쓴다. 배율은 곱하지 않는다.
import { Cv } from './isoArt.ts'
import manifest from './street/manifest.json' with { type: 'json' }

export const STREET_CAR_COLORS = ['red', 'blue', 'yellow', 'white', 'mint'] as const
export const STREET_WALKERS = Object.keys(manifest.walkers)
/** 걷기 그림 4장 (정지는 'stand') */
export const WALK_FRAMES = 4

export interface MoverArt {
  cv: Cv
  /** 땅에 닿는 점(차 바닥 가운데·발밑 가운데) — 그림 안 좌표 */
  o: [number, number]
}

const carAnchors = manifest.cars as unknown as Record<string, { anchor: [number, number] }>
const walkerAnchors = manifest.walkers as unknown as Record<string, { anchor: [number, number] }>

export const carFile = (color: string, side: 'front' | 'rear') => `car-${color}-${side}.png`
export const walkerFile = (n: number, face: 'se' | 'ne', pose: 'stand' | number) => `${STREET_WALKERS[n % STREET_WALKERS.length]}-${face}-${pose}.png`

const urls = () => import.meta.glob<string>('./street/*.png', { eager: true, query: '?url', import: 'default' })
let ready: Map<string, Cv | null> | null = null
let preloading: Promise<void> | null = null

/** 차·행인 png 71장을 한 번에 읽어 둔다 */
export function preloadStreetMovers(): Promise<void> {
  preloading ??= Promise.all(Object.entries(urls()).map(async ([path, url]) => [path.slice('./street/'.length), await imageToCv(url).catch(() => null)] as const)).then((list) => {
    ready = new Map(list)
  })
  return preloading
}

export const isStreetMoversReady = () => ready !== null

export function streetCar(color: string, side: 'front' | 'rear'): MoverArt | null {
  const file = carFile(color, side)
  const cv = ready?.get(file)
  return cv ? { cv, o: carAnchors[file].anchor } : null
}

export function streetWalker(n: number, face: 'se' | 'ne', pose: 'stand' | number): MoverArt | null {
  const file = walkerFile(n, face, pose)
  const cv = ready?.get(file)
  return cv ? { cv, o: walkerAnchors[STREET_WALKERS[n % STREET_WALKERS.length]].anchor } : null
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
