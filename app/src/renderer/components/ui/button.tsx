import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'
import { layerAttr, useLayer, type Layer } from '@/components/ui/layer'

/** 알약 버튼 (시안 theme.css .btn). 테두리·그라데이션·색 그림자 없음.
 *  default = 주 버튼(꽉 찬 파랑), secondary = 보조(회색 채움 + 파란 글자), outline = 보조와 같음(회색 채움 + 파란 글자),
 *  ghost = 투명 + 파란 글자, destructive = 빨강.
 *  누르면 95%로 살짝 눌린다(29절 14번, index.css .mo-press — 움직임 줄이기면 그대로).
 *  끈 버튼은 흐리게 하지 않고 회색 채움 + 진회색 글자. 폰은 겉모양 40·글자 15, 누르는 영역은 PhoneHit로 48 */
const buttonVariants = cva(
  "mo-press relative inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-(--r-pill) border-0 text-sm font-semibold transition-[color,background-color,box-shadow] duration-(--transition-fast) focus-visible:outline-3 focus-visible:outline-solid focus-visible:outline-(--focus) focus-visible:outline-offset-2 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-(--fill) disabled:text-(--text-3) disabled:shadow-none [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 phone:min-h-10 phone:min-w-10 phone:text-[15px]",
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:bg-(--primary-hover) active:bg-(--primary-press)',
        destructive: 'bg-(--danger-fill) text-white hover:bg-(--danger-fill)/90 active:bg-(--danger-fill)/85',
        // 시안엔 테두리 버튼·검정 글자 회색 버튼이 없다 → 보조(.btn.secondary)와 같은 회색 채움 + 파란 글자 (반려·다시 요청·취소 등)
        // 올림·누름 때 바탕이 진해지면 파랑도 한 단계 진하게(밝음은 더 짙게, 어둠은 더 밝게) — 대비 4.5 유지(48절: 그대로면 밝음 올림 4.33·누름 4.01).
        // 글자색 대신 --primary 값을 바꿔서, 쓰는 곳이 text-err·text-muted-foreground 등으로 덮어쓴 버튼은 색이 그대로다
        outline: 'bg-(--fill) text-primary hover:bg-(--fill-hover) hover:[--primary:var(--primary-hover)] active:bg-(--fill-press) active:[--primary:var(--primary-press)]',
        secondary: 'bg-(--fill) text-primary hover:bg-(--fill-hover) hover:[--primary:var(--primary-hover)] active:bg-(--fill-press) active:[--primary:var(--primary-press)]',
        ghost: 'bg-transparent text-primary hover:bg-(--fill) active:bg-(--fill-hover)',
      },
      size: {
        default: 'h-10 px-[18px]',
        sm: 'h-8 gap-1 px-3',
        lg: 'h-12 px-4',
        icon: 'size-10 rounded-full p-0',
      },
    },
    // 시안 .btn.ghost: 좌우 여백을 줄인다
    compoundVariants: [
      { variant: 'ghost', size: 'default', class: 'px-2.5 phone:px-3' },
      // 아이콘만 있는 투명 버튼(닫기·메뉴 등)은 단색 (시안 .iconbtn: 막대 위 기호는 단색)
      { variant: 'ghost', size: 'icon', class: 'text-foreground' },
      // 글자 있는 투명 버튼은 누를 때(바탕 fill-hover) 파랑을 한 단계 진하게 — 아이콘(3:1 기준)은 쓰는 곳 색 그대로
      { variant: 'ghost', size: ['default', 'sm', 'lg'], class: 'active:[--primary:var(--primary-hover)]' },
    ],
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

function Button({
  className,
  variant,
  size,
  asChild = false,
  layer,
  children,
  ...props
}: React.ComponentProps<'button'> & VariantProps<typeof buttonVariants> & { asChild?: boolean; /** 놓인 층을 덮어쓴다(예외용) — 기본은 감싼 틀의 층(ui/layer) */ layer?: Layer }) {
  const Comp = asChild ? Slot : 'button'
  // data-variant·data-layer: 층별 재질용(index.css 머리 유리 규칙·⑦ plate). 내용층이면 data-layer 없음
  return (
    <Comp data-slot="button" data-variant={variant ?? 'default'} data-layer={layerAttr(useLayer(layer))} className={cn(buttonVariants({ variant, size, className }))} {...props}>
      {asChild ? children : (
        <>
          {children}
          <PhoneHit />
        </>
      )}
    </Comp>
  )
}

/** 폰 40 둥근 버튼(입력칸 ＋·보내기 등)의 누르는 영역만 48로 넓힌다 — 겉모양은 그대로, PC에선 없다.
 *  유리 부품(lgs·glass-send)이 ::before·::after를 이미 써서 hit-44 같은 가상 요소 대신 자식으로 둔다.
 *  버튼에 relative 필수 — 없으면 위 조상 전체를 덮는다(12-09 hit-44 사고). 옆 버튼과 6px뿐이면 className으로 좌우를 나눠 겹치지 않게 */
function PhoneHit({ className }: { className?: string }) {
  return <span aria-hidden className={cn('absolute -inset-1 hidden phone:block', className)} />
}

export { Button, buttonVariants, PhoneHit }
