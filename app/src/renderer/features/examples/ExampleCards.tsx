// 업무 예시 카드 조각 (시안 v2-features/mock/f1 A안): 색 아이콘 칸 + 이름 + 한 줄 + 직무 꼬리표 + '고르기 ›'.
// ExampleShelf = 빈 화면 카드 6장(PC 2열, 폰 가로 스와이프) + 더 보기, ExampleChips = 새 업무 창 '이런 일 시켜 보세요' 칩 줄
import type { ComponentType } from 'react'
import {
  BriefcaseIcon,
  CalendarIcon,
  ChevronRightIcon,
  CircleHelpIcon,
  EyeIcon,
  FileTextIcon,
  ImageIcon,
  LanguagesIcon,
  LightbulbIcon,
  MailIcon,
  MegaphoneIcon,
  PenLineIcon,
  ReceiptIcon,
  ScaleIcon,
  SearchIcon,
  SquareCheckIcon,
  Table2Icon,
  TriangleAlertIcon,
  UsersIcon,
} from 'lucide-react'
import { Chip } from '@/components/ui/chip'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import { t } from '@shared/i18n'
import { openExampleFill, openExampleGallery } from './exampleStore'
import { exDesc, exTitle, roleName, TASK_EXAMPLES, type ExIcon, type TaskExample } from './taskExamples'

const ICONS: Record<ExIcon, ComponentType<{ className?: string }>> = {
  table: Table2Icon,
  bulb: LightbulbIcon,
  cal: CalendarIcon,
  search: SearchIcon,
  doc: FileTextIcon,
  scale: ScaleIcon,
  pen: PenLineIcon,
  mega: MegaphoneIcon,
  mail: MailIcon,
  image: ImageIcon,
  eye: EyeIcon,
  help: CircleHelpIcon,
  alert: TriangleAlertIcon,
  users: UsersIcon,
  brief: BriefcaseIcon,
  receipt: ReceiptIcon,
  lang: LanguagesIcon,
  check: SquareCheckIcon,
}

/** 색 아이콘 칸 — 흰 아이콘이라 밝은·어두운 화면 같은 색 */
export function ExIconBox({ ex, size = 40 }: { ex: TaskExample; size?: number }) {
  const Icon = ICONS[ex.icon]
  return (
    <span aria-hidden className="grid shrink-0 place-items-center text-white" style={{ width: size, height: size, borderRadius: Math.round(size * 0.3), background: ex.color }}>
      <Icon className={size >= 44 ? 'size-6' : 'size-[22px]'} />
    </span>
  )
}

/** 예시 카드 1장 — 눌러서 빈칸 채우기 창 */
export function ExampleCard({ ex, staffId, className }: { ex: TaskExample; staffId?: string; className?: string }) {
  return (
    <button
      type="button"
      onClick={() => openExampleFill(ex.id, staffId)}
      className={cn(
        'focus-ring group flex min-w-0 flex-col gap-2.5 rounded-(--r-card) bg-(--surface) p-5 text-left shadow-(--shadow-card) transition-[background-color] duration-(--transition-fast) hover:bg-(--surface-2) phone:p-4',
        className,
      )}
    >
      <ExIconBox ex={ex} />
      <span className="text-base leading-6 font-semibold [word-break:keep-all] phone:text-[17px]">{exTitle(ex)}</span>
      <span className="text-muted-foreground line-clamp-2 text-sm leading-5 [word-break:keep-all] phone:text-[15px] phone:leading-[22px]">{exDesc(ex)}</span>
      <span className="mt-auto flex items-center gap-2 pt-1 phone:hidden">
        <span className="text-muted-foreground inline-flex h-6 items-center rounded-full bg-(--fill) px-2.5 text-xs font-semibold phone:text-[13px]">{roleName(ex.role)}</span>
        <span className="ml-auto inline-flex items-center gap-0.5 text-sm font-semibold text-primary group-hover:[--primary:var(--primary-hover)] phone:text-[15px]">
          {t('taskEx.pick')}
          <ChevronRightIcon className="size-4" />
        </span>
      </span>
    </button>
  )
}

/** 빈 화면에 두는 카드 줄: 제목·설명 + 카드 n장 + 더 보기. PC는 격자, 폰은 가로로 밀어 보는 줄 */
export function ExampleShelf({ count = 6, className }: { count?: number; className?: string }) {
  const list = TASK_EXAMPLES.filter((_, i) => i % 3 === 0).slice(0, count)
  return (
    <section aria-labelledby="task-ex-shelf" className={cn('flex min-w-0 flex-col gap-3', className)}>
      <div className="flex items-end gap-3">
        <div className="min-w-0 flex-1">
          <h3 id="task-ex-shelf" className="m-0 text-base leading-6 font-semibold phone:text-[17px]">
            {t('taskEx.title')}
          </h3>
          <p className="text-muted-foreground m-0 text-[13px] leading-5 phone:text-[15px]">{t('taskEx.lead')}</p>
        </div>
        <button type="button" onClick={() => openExampleGallery()} className="focus-ring hit-44 relative shrink-0 rounded-full text-sm font-semibold text-primary hover:[--primary:var(--primary-hover)] phone:text-base">
          <span className="phone:hidden">{t('taskEx.more')}</span>
          <span className="hidden phone:inline">{t('taskEx.seeAll')}</span>
        </button>
      </div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-3 phone:-mx-4 phone:flex phone:snap-x phone:snap-mandatory phone:overflow-x-auto phone:px-4 phone:pb-1 phone:[scrollbar-width:none]">
        {list.map((ex) => (
          <ExampleCard key={ex.id} ex={ex} className="phone:w-[248px] phone:shrink-0 phone:snap-start" />
        ))}
      </div>
    </section>
  )
}

/** 새 업무 창 칩 줄 — 고른 담당이 있으면 그 직원에게 맡기는 창으로. 누르면 새 업무 창은 닫는다(쓰던 글은 drafts에 남음) */
const CHIP_IDS = ['compare', 'summary', 'blog', 'tableClean', 'translate']
export function ExampleChips({ staffId, className }: { staffId?: string; className?: string }) {
  const leave = () => useOffice.getState().closeNewTask()
  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      <span className="text-muted-foreground text-[13px] leading-5 font-semibold phone:text-base phone:leading-6">{t('taskEx.title')}</span>
      <div className="-mx-6 flex gap-2 overflow-x-auto px-6 pb-0.5 [scrollbar-width:none] phone:-mx-4 phone:px-4">
        {CHIP_IDS.map((id) => {
          const ex = TASK_EXAMPLES.find((e) => e.id === id)!
          return (
            <Chip key={id} onClick={() => {
                leave()
                openExampleFill(id, staffId)
              }}>
              <ExIconDot ex={ex} />
              {exTitle(ex)}
            </Chip>
          )
        })}
        <Chip onClick={() => {
            leave()
            openExampleGallery()
          }} className="text-primary">
          {t('taskEx.seeAll')}
          <ChevronRightIcon />
        </Chip>
      </div>
    </div>
  )
}

function ExIconDot({ ex }: { ex: TaskExample }) {
  const Icon = ICONS[ex.icon]
  return (
    <span aria-hidden className="grid size-6 place-items-center rounded-[7px] text-white" style={{ background: ex.color }}>
      <Icon className="size-3.5" />
    </span>
  )
}
