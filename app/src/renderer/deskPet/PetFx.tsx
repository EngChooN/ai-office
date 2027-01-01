import { DropletIcon, HeartIcon, SparkleIcon } from 'lucide-react'
import { PET_FX, pileSheets, type PetAlign, type PetFace, type PetLayout } from '@shared/deskPet'
import { t } from '@shared/i18n'

// 캐릭터 반응 표시 (docs/design-refresh/secretary-window/mix.html "비서 동작 — 새 그림 없이 넣는 것"): 아이콘·글자·CSS 도형만 쓴다
// - 머리 옆 표시: 표정마다 반짝임 · 물방울 · ! · … · zZ (shared/deskPet.ts PET_FX) — 머리 위는 말풍선(PetBadge) 자리라 화면 가운데 쪽 머리 옆에 둔다
// - 하트: 머리를 좌우로 문지르면(countRubs) 머리 위로 떠오른다
// - 서류 더미: 결재가 4건 넘게 쌓이면(showsPile) 발밑 화면 가운데 쪽에 종이 몇 장
// 캐릭터는 창 가장자리 쪽(pad = 16px × 배율)에 붙어 있어 바깥쪽은 좁다 — 표시는 모두 안쪽(창 가운데 쪽)으로 내고 크기는 layout.scale로 키운다
// 움직임(떠오름·점 깜빡임)은 index.css .pet-fx — 움직임 줄이기면 멈추고 기호는 그대로 보인다 (isStill)

export function PetFx({
  face,
  heart,
  approvals,
  align,
  layout,
  isStill,
}: {
  face: PetFace
  /** 하트를 띄운 시각 (없으면 null) — 바뀔 때마다 새로 떠오른다 */
  heart: number | null
  approvals: number
  align: PetAlign
  layout: PetLayout
  /** 움직이면 안 될 때 (움직임 줄이기·투명도 줄이기·창이 안 보임) — 기호는 멈춘 채 보인다 */
  isStill: boolean
}) {
  const px = (n: number) => Math.max(1, Math.round(n * layout.scale))
  const { glyph } = PET_FX[face]
  const sheets = pileSheets(approvals)
  // 화면 가운데 쪽: 오른쪽에 서 있으면 캐릭터 왼쪽, 왼쪽에 서 있으면 오른쪽
  const inner = align === 'right' ? 'right' : 'left'
  return (
    <span
      className="pet-fx pointer-events-none absolute inset-0"
      data-still={isStill ? '' : undefined}
      style={{ '--pet-scale': layout.scale } as React.CSSProperties}
    >
      {glyph && (
        <span
          key={face}
          aria-hidden
          className="pet-fx-mark absolute flex items-center justify-center rounded-full bg-(--surface) font-extrabold whitespace-nowrap text-foreground shadow-[0_2px_6px_rgba(0,0,0,.18)]"
          data-glyph={glyph}
          style={{
            [inner]: `calc(100% + ${px(2)}px)`,
            top: px(4),
            minWidth: px(22),
            height: px(22),
            paddingInline: px(5),
            fontSize: px(12),
            lineHeight: 1,
          }}
        >
          <Glyph kind={glyph} dot={px(3)} />
        </span>
      )}
      {heart !== null && (
        // 하트 세 개가 머리 위에서 엇갈려 떠오른다 (캐릭터 폭 안)
        <span key={heart} aria-hidden className="absolute inset-x-0" style={{ top: px(4) }}>
          {[0.2, 0.55, 0.38].map((x, i) => (
            <span
              key={i}
              className="pet-fx-heart absolute"
              style={{
                left: `${x * 100}%`,
                animationDelay: `${i * 140}ms`,
              }}
            >
              <HeartIcon style={{ width: px(13 - i * 2), height: px(13 - i * 2) }} fill="#ff5c8a" color="#ff5c8a" />
            </span>
          ))}
        </span>
      )}
      {sheets > 0 && (
        <span
          role="img"
          aria-label={t('deskPet.pile', { n: approvals })}
          className="absolute"
          style={{ [inner]: `calc(100% + ${px(14)}px)`, bottom: 0, width: px(18), height: px(4 + sheets * 3) }}
        >
          {/* 종이 한 장 = 흰 사각형 + 테두리. 아래에서부터 쌓고 한 장씩 조금 어긋나게 */}
          {Array.from({ length: sheets }, (_, i) => (
            <span
              key={i}
              className="absolute rounded-[2px] border border-[#c3cad6] bg-white"
              style={{
                bottom: i * px(3),
                left: (i % 2 ? 1 : -1) * px(1),
                width: px(16),
                height: px(5),
                transform: `rotate(${i % 2 ? 3 : -2}deg)`,
              }}
            />
          ))}
        </span>
      )}
    </span>
  )
}

function Glyph({ kind, dot }: { kind: NonNullable<(typeof PET_FX)[PetFace]['glyph']>; dot: number }) {
  switch (kind) {
    case 'spark':
      return <SparkleIcon style={{ width: dot * 4.5, height: dot * 4.5 }} fill="#f2b705" color="#f2b705" />
    case 'drop':
      return <DropletIcon style={{ width: dot * 4.5, height: dot * 4.5 }} fill="#5fa8ff" color="#5fa8ff" />
    case 'bang':
      return <span style={{ color: 'var(--danger-fill)' }}>!</span>
    case 'zz':
      return <span className="pet-fx-zz text-muted-foreground">zZ</span>
    case 'dots':
      return (
        <span className="flex items-center" style={{ gap: dot }}>
          {[0, 1, 2].map((i) => (
            <i
              key={i}
              className="pet-fx-dot bg-muted-foreground block rounded-full"
              style={{ width: dot, height: dot, animationDelay: `${i * 150}ms` }}
            />
          ))}
        </span>
      )
  }
}
