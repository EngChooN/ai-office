import type { PetFace, PetLayout } from '@shared/deskPet'
import { PetClip, type PetClipFrame } from './PetClip'
import idleSrc from './sprites/body-idle.webp'
import blinkSrc from './sprites/body-blink.webp'
import surprisedSrc from './sprites/face-surprised.webp'
import thinkingSrc from './sprites/face-thinking.webp'
import thinkingBlinkSrc from './sprites/face-thinking-blink.webp'
import happySrc from './sprites/face-happy.webp'
import worriedSrc from './sprites/face-worried.webp'
import worriedBlinkSrc from './sprites/face-worried-blink.webp'
import sleepySrc from './sprites/face-sleepy.webp'
import sleepyBlinkSrc from './sprites/face-sleepy-blink.webp'
import focusedSrc from './sprites/face-focused.webp'
import focusedBlinkSrc from './sprites/face-focused-blink.webp'
import idle1Src from './sprites/idle-1.webp'
import idle2Src from './sprites/idle-2.webp'
import idle3Src from './sprites/idle-3.webp'
import idle4Src from './sprites/idle-4.webp'
import idle5Src from './sprites/idle-5.webp'
import idle6Src from './sprites/idle-6.webp'
import idle7Src from './sprites/idle-7.webp'

// 3D 사무실 직원 모델로 찍은 그림(scripts/art3d/render.mjs): 모두 200×510 같은 판이라 그림 크기가 곧 캐릭터 크기다. 모델을 고치면 다시 찍는다.
// 표정(face-*)은 얼굴과 함께 손 모양도 조금 다르다 (감은 눈은 같은 자세에서 눈만).
// 평소 동작(idle-1~7)은 표정이 '평소'일 때만 frame으로 고른다 (재생 순서는 shared/deskPet.ts PET_IDLE_ANIM). 0번은 body-idle이다.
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
const IDLE_FRAMES = [idleSrc, idle1Src, idle2Src, idle3Src, idle4Src, idle5Src, idle6Src, idle7Src]
const ALL_SRC = [...Object.values(FACES).flatMap((f) => (f.blink ? [f.open, f.blink] : [f.open])), ...IDLE_FRAMES.slice(1)]

export function PetSprite({
  face,
  isBlinking,
  idleFrame,
  clip,
  isFlipped,
  layout,
}: {
  face: PetFace
  isBlinking: boolean
  /** 평소 동작 중인 장 (null이면 정지 그림) */
  idleFrame: number | null
  /** 동작 그림 한 칸 (있으면 정지 그림 대신) */
  clip: PetClipFrame | null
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
          className="pointer-events-none absolute inset-0"
          // 높이도 style로 — 기본 스타일(img height:auto)이 원본 비율로 높이를 다시 재지 않게
          style={{ ...char, visibility: !clip && src === shown ? 'visible' : 'hidden' }}
        />
      ))}
      {clip && <PetClip clip={clip} layout={layout} />}
    </span>
  )
}
