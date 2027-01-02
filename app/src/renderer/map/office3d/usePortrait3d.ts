import { useEffect, useState } from 'react'
import type { SiteColor, SiteKind } from '@shared/office3dSites'
import { useIsOffice3d } from './office3dMode'

type Studio = typeof import('./portrait3d')
let studio: Studio | null = null
let loading: Promise<Studio> | null = null
let isBroken = false
/** 3D 묶음은 처음 필요할 때만 불러온다 */
const load = () => (loading ??= import('./portrait3d').then((m) => (studio = m)))

/** 예전 도트 그림(직원 시트·사무실 png 240장)은 그 그림을 쓸 때만 읽는다 */
export function loadPixelArt() {
  void import('../iso/pixelLabSprite').then((m) => m.preloadPixelLab()).catch(() => {})
  void import('../iso/officeSprite').then((m) => m.preloadOfficeArt()).catch(() => {})
}

/** 'pixel' = 예전 그림을 쓴다, null = 아직 준비 중 */
type Picture = string | 'pixel' | null
function usePicture(isAlways: boolean, take: (s: Studio) => string | null): Picture {
  const is3d = useIsOffice3d()
  const isOn = is3d || isAlways
  const [, redraw] = useState(0)
  useEffect(() => {
    if (!isOn || isBroken) return loadPixelArt()
    if (studio) return
    let isGone = false
    void load()
      .catch(() => {
        isBroken = true
        loadPixelArt()
      })
      .then(() => !isGone && redraw((n) => n + 1))
    return () => void (isGone = true)
  }, [isOn])
  if (!isOn || isBroken) return 'pixel'
  if (!studio) return null
  try {
    return take(studio) ?? 'pixel'
  } catch {
    isBroken = true
    loadPixelArt() // 이 기기에서 3D를 못 그린다 — 예전 그림으로
    return 'pixel'
  }
}

/** 3D 사무실을 쓰면 그 모형으로 찍은 프로필 그림. isAlways: 예전 사무실로 보아도 3D로 (데모데이 무대) */
export const usePortrait3d = (avatar: number, isBust: boolean, isAlways = false) => usePicture(isAlways, (s) => s.portrait3d(avatar, isBust))
/** 상점 물건 그림 */
export const useThing3d = (itemId: string) => usePicture(false, (s) => s.thing3d(itemId))
/** 프로젝트 건물 그림 */
export const useSite3d = (kind: SiteKind, color: SiteColor, stage: number) => usePicture(false, (s) => s.site3d(kind, color, stage))
