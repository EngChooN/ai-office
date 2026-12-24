import type { ComponentProps } from 'react'
import { PlusIcon, SendIcon } from 'lucide-react'
import { Button, PhoneHit } from '@/components/ui/button'
import { cn } from '@/lib/utils'

// 대화 입력칸 모양은 여기 한 곳에서만 정한다 — 비서·단체방·빠른 대화·직원 패널이 같이 쓴다 (12-22 대표: 디자인 통일).
// ＋ 동그라미(칸 안 왼쪽) · 글 · [보내는 방식 ▾] · 보내기 동그라미(칸 안 오른쪽)가 한 알약. 여러 줄이면 알약이 자라고 버튼은 아래에 붙는다.
// PC 50 · 폰 54 높이. 폰에서 보내는 방식이 들어왔을 때의 줄 나눔과 글 칸 최대 높이는 index.css '.lgx-field:has(.send-mode)'

/** 대화 위에 떠 있는 입력줄 자리 (좌우·아래 여백). 폰은 바닥에 붙이되 제스처 막대는 비운다 */
export const COMPOSER_FOOT = 'foot-float flex flex-col gap-2 px-3 pt-2 pb-3 phone:pb-[max(0.5rem,env(safe-area-inset-bottom))]'

/** ＋ 버튼 모양. 폰 Button 최소 48px을 푼다(phone:min-*-0) — 안 풀면 보내기보다 커지고 칸이 높아져 안내 글이 아래로 처진다 */
export const COMPOSER_PLUS = 'lgs lg-on text-primary relative inline-flex size-[38px] shrink-0 items-center justify-center rounded-full phone:size-10 phone:min-h-0 phone:min-w-0'

/** 글 칸 모양 */
export const COMPOSER_TEXT =
  'field-sizing-content placeholder:truncate placeholder:text-muted-foreground placeholder-shown:field-sizing-fixed placeholder-shown:h-[38px] placeholder-shown:overflow-hidden placeholder-shown:whitespace-nowrap max-h-32 min-h-[38px] min-w-0 flex-1 resize-none rounded-none border-0 bg-transparent px-0 py-[9px] text-sm leading-5 shadow-none focus-visible:ring-0 disabled:bg-transparent phone:min-h-10 phone:placeholder-shown:h-10 phone:py-2 phone:text-base phone:leading-6'

/** 입력칸 알약 */
export const ComposerField = ({ className, ...props }: ComponentProps<'div'>) => <div className={cn('glass-field lgx-field flex min-w-0 items-end gap-2.5 rounded-[25px] p-1.5 phone:rounded-[27px] phone:p-[7px]', className)} {...props} />

/** ＋ 그림과 폰 누름 자리 */
export const ComposerPlusMark = ({ className }: { className?: string }) => (
  <>
    <PlusIcon aria-hidden className={cn('size-5', className)} />
    <PhoneHit />
  </>
)

/** 보내기 동그라미 */
export const ComposerSend = ({ className, ...props }: Omit<ComponentProps<typeof Button>, 'size' | 'children'>) => (
  <Button type="button" size="icon" className={cn('glass-send lgs-in relative size-[38px] shrink-0 rounded-full phone:size-10 phone:min-h-0 phone:min-w-0', className)} {...props}>
    <SendIcon className="size-[18px] phone:size-5" />
    <PhoneHit />
  </Button>
)
