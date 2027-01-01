// 직원 얼굴·작은 표시 부품 — 여러 화면이 같이 쓴다. 옛 명함 카드(카드 격자)는 2.0 직원 목록(목록 + 프로필)으로 바뀌어 없앴다
import { type CSSProperties, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { initialTextClass } from '@/lib/initialText'
import { usePortrait3d } from '@/map/office3d/usePortrait3d'
import { avatarArtSize, avatarUrl, avatarUrlFitted } from '@/map/sprites'
import { useOffice, useWorkMode } from '@/store'
import { initials } from '@shared/dashboard'
import type { Staff } from '@shared/types'
import { t } from '@shared/i18n'
import { unreadLabel } from '@shared/unreadReports'

/** 업무 모드의 이니셜 원. 팀 색은 배경 대신 옅은 틴트와 테두리로 써서 글자 대비를 지킨다 */
function InitialAvatar({ name, teamId, className }: { name: string; teamId?: string | null; className?: string }) {
  const color = useOffice((s) => s.teams.find((tm) => tm.id === teamId)?.color)
  const style: CSSProperties | undefined = color
    ? {
        backgroundColor: `color-mix(in oklab, ${color} 22%, var(--card))`,
        borderColor: `color-mix(in oklab, ${color} 60%, transparent)`,
      }
    : undefined
  const text = initials(name)
  return (
    <span
      aria-hidden
      data-slot="initial-avatar"
      title={name}
      style={style}
      className={cn(
        'inline-flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full border font-semibold whitespace-nowrap',
        color ? 'text-foreground' : 'bg-muted text-muted-foreground',
        initialTextClass(className, text),
        className,
      )}
    >
      {text}
    </span>
  )
}

/** 창이 일반 화면·레티나 모니터 사이로 옮겨지면 바뀐다 */
function useDevicePixelRatio() {
  const [dpr, setDpr] = useState(() => window.devicePixelRatio || 1)
  useEffect(() => {
    const query = matchMedia(`(resolution: ${dpr}dppx)`)
    const onChange = () => setDpr(window.devicePixelRatio || 1)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [dpr])
  return dpr
}

/** 픽셀 직원 그림 img. 그려질 크기(기기 px)를 재서 그 크기에 맞춘 그림을 쓴다 — 점 폭이 고르다(56절).
 *  재기 전(그리기 전 한 번)·시트 전에는 원래 그림을 도트 그대로 늘린다.
 *  높이만 정한 img(발표 대화창 등)는 폭이 그림 비율을 따르므로 비율을 원본으로 못 박는다 — 맞춘 그림은 반올림으로 비율이 조금 달라 폭이 흔들린다(57절) */
function PixelImg({ avatar, bust = false, className }: { avatar: number; bust?: boolean; className?: string }) {
  const ref = useRef<HTMLImageElement>(null)
  const [box, setBox] = useState<{ w: number; h: number } | null>(null)
  useLayoutEffect(() => {
    const img = ref.current!
    // 레이아웃 크기로 잰다 (getBoundingClientRect는 열리는 창의 확대 애니메이션 중 작게 잡힌다)
    const measure = () => {
      const style = getComputedStyle(img)
      const w = parseFloat(style.width)
      const h = parseFloat(style.height)
      setBox((prev) => (prev?.w === w && prev.h === h ? prev : { w, h }))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(img)
    return () => observer.disconnect()
  }, [])
  const dpr = useDevicePixelRatio()
  const fitted = box && avatarUrlFitted(avatar, bust, box.w * dpr, box.h * dpr)
  const art = avatarArtSize(avatar, bust)
  return (
    <img
      ref={ref}
      src={fitted ?? avatarUrl(avatar, bust)}
      alt=""
      // 맞춘 그림은 부드럽게 (도트 화면 안이라 pixelated를 물려받아도)
      className={cn('object-contain', fitted ? '[image-rendering:auto]' : '[image-rendering:pixelated]', className)}
      style={art ? { aspectRatio: `${art.w} / ${art.h}` } : undefined}
    />
  )
}

/** 직원 그림: 3D 사무실을 쓰면 같은 모형으로 찍은 그림, 예전 사무실로 보면 도트 그림. isPixel = 도트 무대(발표) 위라 늘 도트로 */
export function StaffImg({ avatar, bust = false, className, isPixel }: { avatar: number; bust?: boolean; className?: string; isPixel?: boolean }) {
  const shot = usePortrait3d(avatar, bust, isPixel)
  if (shot === 'pixel') return <PixelImg avatar={avatar} bust={bust} className={className} />
  if (!shot) return <span aria-hidden className={cn('inline-block', className)} />
  return <img src={shot} alt="" draggable={false} className={cn('object-contain', className)} />
}

/** 직원 아바타. 업무 모드면 캐릭터 대신 이니셜 원 (이름을 모르면 캐릭터 그대로).
 *  캐릭터 그림은 뒤가 비어 겹치면 섞이고 어두운 화면에선 떠 보여 기본으로 평면 원 바탕을 깐다(12-08 대표). 모양·바탕은 className으로 바꿀 수 있다 */
export function Avatar({ avatar, className, name, teamId }: { avatar: number; className?: string; name?: string; teamId?: string | null }) {
  const isWorkMode = useWorkMode()
  if (isWorkMode && name) return <InitialAvatar name={name} teamId={teamId} className={className} />
  return <StaffImg avatar={avatar} bust className={cn('size-10 shrink-0 rounded-full bg-(--surface-2)', className)} />
}

/** 팀장·랩 리드 표시. 업무 모드면 ★ 대신 "리드" 글자 */
/** 튜토리얼 연습 데이터 꼬리표 (직원·카드·회의 공용) */
export function PracticeBadge({ className }: { className?: string }) {
  return <span className={cn('bg-status-waiting shrink-0 rounded px-1.5 text-[10px] font-semibold text-background', className)}>{t('tutorial.badge.practice')}</span>
}

/** 안 읽은 보고 개수 배지 (대표가 직원 패널을 열면 사라진다). 0이면 그리지 않는다 */
export function UnreadBadge({ staff, className }: { staff: Staff; className?: string }) {
  const n = staff.unreadReports ?? 0
  const label = unreadLabel(n)
  if (!label) return null
  const title = t('staffCard.unread', { n })
  return (
    <span
      role="status"
      aria-label={title}
      title={title}
      className={cn('bg-primary text-primary-foreground inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold tabular-nums', className)}
    >
      {label}
    </span>
  )
}
