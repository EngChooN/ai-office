import { useLayoutEffect, useRef } from 'react'
import type { PetLayout } from '@shared/deskPet'
import { ACT_CELL } from './acts.gen'

/** 동작 그림(여러 칸이 한 장)에서 지금 보일 칸 */
export interface PetClipFrame {
  sheet: ImageBitmap
  frame: number
}
/** 평소 그림(200×510)에서 캐릭터 키 — 이 비율로 칸을 줄이면 평소 그림과 크기가 같다 */
const SPRITE_HEIGHT = 510

/** 동작 한 칸. 팔을 벌리고 들 자리가 있어 평소 그림보다 넓다 — 발밑 가운데를 맞춰 얹는다 (바깥으로 나온 부분은 마우스를 받지 않는다) */
export function PetClip({ clip, layout }: { clip: PetClipFrame; layout: PetLayout }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const { w, h, cols, scale } = ACT_CELL
  // 화면에 그리기 전에 칸을 바꿔 그린다 — 빈 칸이 스치지 않게
  useLayoutEffect(() => {
    const c = ref.current?.getContext('2d')
    if (!c) return
    c.clearRect(0, 0, w, h)
    c.drawImage(clip.sheet, (clip.frame % cols) * w, Math.floor(clip.frame / cols) * h, w, h, 0, 0, w, h)
  }, [clip, w, h, cols])
  const k = layout.char.height / SPRITE_HEIGHT / scale
  return (
    <canvas
      ref={ref}
      width={w}
      height={h}
      aria-hidden
      className="pointer-events-none absolute bottom-0 left-1/2 max-w-none -translate-x-1/2"
      style={{ width: w * k, height: h * k }}
    />
  )
}
