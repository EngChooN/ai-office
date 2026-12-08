import type { PetFace, PetLayout } from '@shared/deskPet'
import idleSrc from './sprites/body-idle.png'
import blinkSrc from './sprites/body-blink.png'
import surprisedSrc from './sprites/face-surprised.png'
import thinkingSrc from './sprites/face-thinking.png'
import thinkingBlinkSrc from './sprites/face-thinking-blink.png'
import happySrc from './sprites/face-happy.png'
import worriedSrc from './sprites/face-worried.png'
import worriedBlinkSrc from './sprites/face-worried-blink.png'
import sleepySrc from './sprites/face-sleepy.png'
import sleepyBlinkSrc from './sprites/face-sleepy-blink.png'
import focusedSrc from './sprites/face-focused.png'
import focusedBlinkSrc from './sprites/face-focused-blink.png'
import idle1Src from './sprites/idle-anim/idle-1.png'
import idle2Src from './sprites/idle-anim/idle-2.png'
import idle3Src from './sprites/idle-anim/idle-3.png'
import idle4Src from './sprites/idle-anim/idle-4.png'
import idle5Src from './sprites/idle-anim/idle-5.png'
import idle6Src from './sprites/idle-anim/idle-6.png'
import idle7Src from './sprites/idle-anim/idle-7.png'

// 확정 그림(docs/design-refresh/secretary-char/handoff.md, PixelLab): 모두 40×102 같은 판이라 그림 크기가 곧 캐릭터 크기다. 그림을 바꾸려면 같은 이름으로 덮어쓰면 된다.
// 표정(face-*)은 같은 그림에서 얼굴만 바꿨다 (얼굴 칸 밖은 body-idle과 픽셀까지 같다) — 표정이 바뀌어도 몸통이 흔들리지 않는다.
// 평소 동작(idle-anim/idle-0~7)은 표정이 '평소'일 때만 frame으로 고른다 (재생 순서는 shared/deskPet.ts PET_IDLE_ANIM). idle-0은 body-idle과 같아 따로 두지 않는다.
// 기본 그림은 오른쪽을 본다 — isFlipped면 그림만 좌우로 뒤집는다 (배지·말풍선은 PetCharacter가 따로 얹어 뒤집히지 않는다).
// 바깥에서는 표정·눈 감기·평소 동작 장·방향·크기(petLayout)만 넘긴다 (머리 위 도트 말풍선·작업 표시·글자 말풍선·끌기는 PetCharacter가 맡는다)

/** 표정마다 뜬 눈·감은 눈 그림. 감은 눈이 없는 표정(놀람·기쁨 — 잠깐 나오거나 이미 눈을 감은 얼굴)은 깜빡이지 않는다 */
const FACES: Record<PetFace, { open: string; blink?: string }> = {
  idle: { open: idleSrc, blink: blinkSrc },
  surprised: { open: surprisedSrc },
  thinking: { open: thinkingSrc, blink: thinkingBlinkSrc },
  happy: { open: happySrc },
  worried: { open: worriedSrc, blink: worriedBlinkSrc },
  sleepy: { open: sleepySrc, blink: sleepyBlinkSrc },
  focused: { open: focusedSrc, blink: focusedBlinkSrc },
}
/** idle-0은 body-idle과 같은 그림이라 그 파일을 그대로 쓴다 */
const IDLE_FRAMES = [idleSrc, idle1Src, idle2Src, idle3Src, idle4Src, idle5Src, idle6Src, idle7Src]
const ALL_SRC = [...Object.values(FACES).flatMap((f) => (f.blink ? [f.open, f.blink] : [f.open])), ...IDLE_FRAMES.slice(1)]

export type PetPose = 'idle' | 'approval' | 'working' | 'thinking'

export function PetSprite({
  face,
  isBlinking,
  idleFrame,
  isFlipped,
  layout,
}: {
  face: PetFace
  isBlinking: boolean
  /** 평소 동작 중인 장 (null이면 정지 그림) */
  idleFrame: number | null
  isFlipped: boolean
  layout: PetLayout
}) {
  const { char } = layout
  const { open, blink } = FACES[face]
  const shown = face === 'idle' && idleFrame !== null ? IDLE_FRAMES[idleFrame] : isBlinking && blink ? blink : open
  return (
    <span className="relative block" style={{ ...char, transform: isFlipped ? 'scaleX(-1)' : undefined }}>
      {/* 모든 그림을 겹쳐 두고 하나만 보인다 — 처음 표정이 바뀌거나 깜빡일 때 그림을 불러오느라 비는 일이 없게 */}
      {ALL_SRC.map((src) => (
        <img
          key={src}
          src={src}
          alt=""
          aria-hidden
          draggable={false}
          {...char}
          className="pointer-events-none absolute inset-0 [image-rendering:pixelated]"
          // 높이도 style로 — 기본 스타일(img height:auto)이 원본 비율로 높이를 다시 재지 않게
          style={{ ...char, visibility: src === shown ? 'visible' : 'hidden' }}
        />
      ))}
    </span>
  )
}
