import { useCallback, useEffect, useRef, useState } from 'react'
import type { PetAlign, PetFace, PetLayout } from '@shared/deskPet'
import {
  currentClip,
  gazeCell,
  mergeClip,
  nextClipDelay,
  PET_GAZE,
  pickIdleClip,
  type PetClipName,
  type PetCursor,
  type PetIdleClip,
  type PetReactClip,
} from '@shared/petActs'
import type { PetClipFrame } from './PetClip'
import { ACT_TIMES } from './acts.gen'
import gazeSrc from './sprites/gaze.webp'

// 동작 그림 재생: 무엇을 보일지는 shared/petActs.ts가 정하고, 여기서는 그림을 불러 칸을 넘긴다
// 그림은 쓸 때만 펼치고 끝나면 버린다 (한 장이 펼치면 10~20MB라 모두 들고 있지 않는다)

const SHEETS = import.meta.glob<string>('./sprites/act-*.webp', { eager: true, query: '?url', import: 'default' })
const TIMES: Record<PetClipName, { ms: number[]; loop?: number[] }> = ACT_TIMES

async function openSheet(src: string): Promise<ImageBitmap> {
  const img = new Image()
  img.src = src
  await img.decode()
  return createImageBitmap(img)
}

/** 동작 하나를 재생한다. 되풀이 동작(타자)은 name이 null이 되면 마무리 칸까지 보이고 끝낸다. isOn이 꺼지면 마무리 없이 바로 멈춘다. onEnd는 한 번짜리 동작이 끝났을 때 */
function useClipPlayer(name: PetClipName | null, isOn: boolean, onEnd: () => void): PetClipFrame | null {
  const [shown, setShown] = useState<PetClipFrame | null>(null)
  const wanted = useRef(name)
  wanted.current = name
  const held = useRef<ImageBitmap | null>(null)
  const end = useRef(onEnd)
  end.current = onEnd
  // 마무리 칸을 보이는 동안은 하던 동작을 계속 재생한다
  const [playing, setPlaying] = useState(name)
  const hasTail = playing !== null && (TIMES[playing].loop?.[1] ?? Infinity) < TIMES[playing].ms.length
  if (name !== playing && (name !== null || !hasTail || !isOn)) setPlaying(name)

  useEffect(() => {
    // 앞 동작 그림은 새 그림이 준비될 때까지 그대로 둔다 — 이어지는 동작(끌기 → 착지) 사이에 평소 그림이 스치지 않게
    const drop = () => {
      held.current?.close()
      held.current = null
    }
    if (!playing) {
      setShown(null)
      return drop()
    }
    const { ms, loop } = TIMES[playing]
    let timer: ReturnType<typeof setTimeout>
    let isGone = false
    const finish = () => {
      if (wanted.current === playing) end.current()
      setPlaying(null)
    }
    const step = (i: number) => {
      setShown({ sheet: held.current!, frame: i })
      timer = setTimeout(() => {
        let next = i + 1
        // 되풀이가 끝났으면 남은 바퀴를 돌지 않고 마무리로 넘어간다
        if (loop && wanted.current !== playing) next = Math.max(next, loop[1])
        else if (loop && next === loop[1]) next = loop[0]
        if (next < ms.length) step(next)
        else finish()
      }, ms[i])
    }
    openSheet(SHEETS[`./sprites/act-${playing}.webp`]).then(
      (s) => {
        if (isGone) return s.close()
        drop()
        held.current = s
        step(0)
      },
      // 그림을 못 읽으면 동작만 건너뛴다
      () => !isGone && finish(),
    )
    return () => {
      isGone = true
      clearTimeout(timer)
    }
  }, [playing])
  return shown
}

/** 마우스가 가까이서 움직이면 쳐다보는 칸. 가만히 있거나 멀어지면 null */
function useGaze(isOn: boolean, align: PetAlign, layout: PetLayout): PetClipFrame | null {
  const [cursor, setCursor] = useState<PetCursor | null>(null)
  const [sheet, setSheet] = useState<ImageBitmap | null>(null)
  useEffect(() => {
    let isGone = false
    void openSheet(gazeSrc).then((s) => !isGone && setSheet(s)).catch(() => {})
    return () => {
      isGone = true
    }
  }, [])
  useEffect(() => {
    if (!isOn) return
    let timer: ReturnType<typeof setTimeout>
    // 화면만 먼저 새로 바뀐 개발창에는 이 통로가 아직 없을 수 있다
    const off = window.officePet?.onCursor?.((c) => {
      clearTimeout(timer)
      setCursor(c)
      if (c) timer = setTimeout(() => setCursor(null), PET_GAZE.stillMs)
    })
    return () => {
      off?.()
      clearTimeout(timer)
      setCursor(null)
    }
  }, [isOn])
  const frame = cursor && gazeCell(cursor, align, layout)
  const [out, setOut] = useState<PetClipFrame | null>(null)
  useEffect(() => setOut(sheet && frame !== null ? { sheet, frame } : null), [sheet, frame])
  return out
}

/** 비서가 지금 보일 동작 그림. canMove가 꺼지면(움직임 줄이기·창이 안 보임) 아무것도 하지 않는다 */
export function usePetClip(s: {
  canMove: boolean
  isDragging: boolean
  isTyping: boolean
  face: PetFace
  align: PetAlign
  layout: PetLayout
}) {
  const { canMove, isDragging, isTyping, face } = s
  const [once, setOnce] = useState<PetIdleClip | PetReactClip | null>(null)
  const can = useRef(canMove)
  can.current = canMove
  const react = useCallback((next: PetReactClip) => {
    if (can.current) setOnce((cur) => mergeClip(cur, next))
  }, [])
  useEffect(() => {
    if (!canMove) setOnce(null)
  }, [canMove])
  // 끌기 시작하면 하던 동작을 거두고, 놓으면 착지한다
  const [wasDragging, setWasDragging] = useState(isDragging)
  if (isDragging !== wasDragging) {
    setWasDragging(isDragging)
    setOnce(!isDragging && canMove ? 'land' : null)
  }

  const name = canMove ? currentClip({ isDragging, isTyping, once }) : null
  const clip = useClipPlayer(name, canMove, () => setOnce(null))
  const isFree = canMove && name === null && clip === null
  const gaze = useGaze(isFree && (face === 'idle' || face === 'focused'), s.align, s.layout)

  // 평소 동작: 하던 것이 끝난 때부터 10~20초 뒤 하나. 마우스를 보는 동안은 기다린다
  const last = useRef<PetIdleClip | null>(null)
  const isResting = isFree && gaze === null
  useEffect(() => {
    if (!isResting) return
    const timer = setTimeout(() => {
      const next = pickIdleClip(face, last.current, Math.random())
      if (!next) return
      last.current = next
      setOnce((cur) => cur ?? next)
    }, nextClipDelay(Math.random()))
    return () => clearTimeout(timer)
  }, [isResting, face])

  return { frame: clip ?? gaze, isPlaying: clip !== null, react }
}
