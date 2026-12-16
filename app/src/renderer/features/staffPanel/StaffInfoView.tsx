import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { ChevronDownIcon, LayoutListIcon, XIcon } from 'lucide-react'
import { Dialog, DialogClose, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { PopMenu, PopMenuItem } from '@/components/pop-menu'
import { cn } from '@/lib/utils'
import { useHeld } from '@/lib/motion'
import { useOffice } from '@/store'
import type { DailyRecord, Staff } from '@shared/types'
import { t } from '@shared/i18n'
import { roleLabel } from '@shared/roleLabel'
import { EquipmentTab } from '../EquipmentTab'
import { ReviewTab } from '../ReviewTab'
import { Avatar } from '../StaffCard'
import { firstStaffInfoSection, STAFF_INFO_ITEMS, STAFF_INFO_SECTION_LABEL, STAFF_INFO_SECTIONS, staffInfoBlocked, staffInfoHidden, type StaffInfoItem, type StaffInfoSection } from '../navGroups'
import { ApprovalSummaryCard, EngineModelCard, LookCard, NameRoleCard, PlaceCard, RefDocsCard, SchedulesCard, StaffInstructionsCard, UsageCard } from './InfoCards'
import { ResumeCard, WorkStyleCard } from './WorkStyle'
import { PANE } from './parts'

// 직원 정보 (12-16 C안): 기본 · 일하는 방식 · 기록. '직원 설정' 창에서만 본다 (12-16 2차에서 직원 패널 정보 탭을 없앴다).
// 항목 순서·칸은 navGroups STAFF_INFO_ITEMS가 정하고, 카드는 예전 소개·바뀐 파일·도구 부품을 그대로 다시 놓는다

/** 칸을 못 쓰면 고른 칸 대신 쓸 수 있는 첫 칸 (모두 못 쓰면 null) */
export const shownStaffInfoSection = (staff: Staff, section: StaffInfoSection | null) => (section && !staffInfoBlocked(section, staff) ? section : firstStaffInfoSection(staff))

/**
 * 칸 고르기 버튼 — '직원 설정' 창 머리에 둔다. 칸 막대를 따로 두지 않아 머리가 한 줄이다.
 * labelClassName으로 좁을 때 글자를 숨길 수 있다. 못 쓰는 칸은 메뉴에 흐리게 + 이유 한 줄
 */
export function StaffInfoPicker({ staff, section, onSection, labelClassName }: { staff: Staff; section: StaffInfoSection | null; onSection: (section: StaffInfoSection) => void; labelClassName?: string }) {
  const current = shownStaffInfoSection(staff, section)
  return (
    <PopMenu
      opens="down"
      label={t('staffPanel.section.pick')}
      menuWidth={220}
      icon={
        <>
          <LayoutListIcon />
          <span className={cn('truncate', labelClassName)}>{current ? t(STAFF_INFO_SECTION_LABEL[current]) : t('staffPanel.tab.info')}</span>
          <ChevronDownIcon className={cn('size-3.5!', labelClassName)} />
        </>
      }
      buttonClassName="h-9 w-auto max-w-40 gap-1 rounded-full px-(--tab-pad-x) text-[13px] font-semibold phone:h-10 phone:text-sm"
    >
      {(close) =>
        STAFF_INFO_SECTIONS.map((k) => {
          const reason = staffInfoBlocked(k, staff)
          return reason ? (
            <div key={k} aria-disabled className="text-muted-foreground flex min-h-9 flex-col justify-center px-2.5 py-1 text-sm opacity-60">
              {t(STAFF_INFO_SECTION_LABEL[k])}
              <span className="text-xs">{t(reason)}</span>
            </div>
          ) : (
            <PopMenuItem key={k} className={cn(k === current && 'text-primary font-semibold')} onClick={() => (close(), onSection(k))}>
              {t(STAFF_INFO_SECTION_LABEL[k])}
            </PopMenuItem>
          )
        })
      }
    </PopMenu>
  )
}

/** 이 칸에서 보일 항목 (외부 직원의 AI 사용량처럼 숨기는 항목은 뺀다) */
const itemsOf = (section: StaffInfoSection, staff: Staff) => STAFF_INFO_ITEMS[section].filter((item) => !staffInfoHidden(item, staff))

/**
 * 고른 칸의 내용 — 칸마다 스크롤 칸 하나(data-split-rest). 일하는 방식은 도구 화면(저장 줄이 아래 붙는다) 위에, 기록은 바뀐 파일 아래에 카드를 붙인다.
 * onSection: 고른 칸을 못 쓰게 되면(외부 직원 등) 쓸 수 있는 칸으로 바꿔 둔다 · onAsked: 바뀐 파일 실패 뒤 직원에게 맞추게 지시한 다음
 */
export function StaffInfoView({ staff, section, onSection, usage, onAsked }: { staff: Staff; section: StaffInfoSection | null; onSection: (section: StaffInfoSection) => void; usage: DailyRecord | null; onAsked?: () => void }) {
  const current = shownStaffInfoSection(staff, section)
  useEffect(() => {
    if (current && current !== section) onSection(current)
  }, [current, section, onSection])
  const isAutonomous = useOffice((s) => s.autonomous[staff.id] ?? false)
  const setAutonomous = useOffice((s) => s.setAutonomous)
  if (!current) {
    const reason = staffInfoBlocked('basic', staff)
    return (
      <section data-split-rest className="flex min-h-0 flex-1 flex-col overflow-y-auto p-4">
        <p className={cn(PANE, 'text-muted-foreground text-sm leading-[22px] phone:text-base phone:leading-6')}>{reason && t(reason)}</p>
      </section>
    )
  }
  const isHired = staff.kind === 'hired' && !staff.isQuick
  const card = (item: StaffInfoItem): ReactNode => {
    switch (item) {
      case 'nameRole':
        return <NameRoleCard key={item} staff={staff} />
      case 'engineModel':
        return <EngineModelCard key={item} staff={staff} />
      case 'place':
        return <PlaceCard key={item} staff={staff} />
      case 'look':
        return <LookCard key={item} staff={staff} />
      case 'approval':
        return staff.kind === 'hired' && <ApprovalSummaryCard key={item} staff={staff} />
      case 'instructions':
        return <StaffInstructionsCard key={item} staff={staff} />
      case 'refDocs':
        return staff.kind === 'hired' && <RefDocsCard key={item} staff={staff} />
      case 'schedules':
        return <SchedulesCard key={item} staff={staff} />
      case 'workStyle':
        return <WorkStyleCard key={item} staff={staff} isAutonomous={isAutonomous} onAutonomous={(isOn) => setAutonomous(staff.id, isOn)} />
      case 'resume':
        return <ResumeCard key={item} staff={staff} isHired={isHired} />
      case 'usage':
        return <UsageCard key={item} staff={staff} usage={usage} />
      // 도구·바뀐 파일은 스크롤 칸째 그리는 화면이라 아래에서 감싼다
      case 'tools':
      case 'changes':
        return null
    }
  }
  const items = itemsOf(current, staff)
  if (current === 'way') return <EquipmentTab staff={staff} top={items.map(card)} />
  if (current === 'record') return <ReviewTab staff={staff} onAsked={onAsked} after={items.map(card)} />
  return (
    <section data-split-rest className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
      {items.map(card)}
    </section>
  )
}

/** 직원 설정 창의 오늘 AI 사용량 — 패널은 기록을 불러올 때 같이 받고, 창은 따로 한 번 받는다 */
function useStaffUsage(staffId: string, costUsd: number) {
  const [usage, setUsage] = useState<DailyRecord | null>(null)
  useEffect(() => {
    let isLive = true
    window.office.getRecord(staffId).then(
      (r) => isLive && setUsage(r),
      () => undefined,
    )
    return () => {
      isLive = false
    }
  }, [staffId, costUsd])
  return usage
}

/**
 * '직원 설정' 창 (12-16 C안): 대화 머리 이름·탭 줄 톱니, 사무실·직원 목록의 설정 버튼에서 연다(openStaffSettings). App이 한 번만 그린다.
 * PC는 패널 위에 뜨는 창, 폰은 아래에서 올라오는 시트. 내용은 StaffInfoView (기본 · 일하는 방식 · 기록)
 */
export function StaffSettingsDialog() {
  const request = useOffice((s) => s.staffSettings)
  const close = useOffice((s) => s.closeStaffSettings)
  const staff = useOffice((s) => (request ? s.staff.find((x) => x.id === request.staffId) : undefined))
  // 퇴사 등으로 직원이 사라지면 닫는다
  useEffect(() => {
    if (request && !staff) close()
  }, [request, staff, close])
  // useHeld는 값이 바뀌면 다시 그리므로 같은 직원·요청이면 같은 객체를 넘긴다 (매번 새 객체면 끝없이 다시 그린다)
  const shown = useMemo(() => (staff && request ? { staff, request } : null), [staff, request])
  const { held, isOpen } = useHeld(shown)
  return (
    <Dialog open={isOpen} onOpenChange={(v) => !v && close()}>
      {held && (
        <DialogContent
          isFloatOff
          aria-describedby={undefined}
          // 공통 ✕(판 구석)는 숨기고 머리 줄 안 ✕를 쓴다 — 지우지는 않는다: 폰 시트 끌어 닫기가 숨은 ✕를 누른다
          className="[&>[data-dialog-close]]:hidden flex h-[min(760px,85vh)] max-w-[min(720px,calc(100vw-32px))] flex-col gap-0 overflow-hidden px-0 pb-0 phone:h-[calc(92dvh-var(--ime,0px))] phone:px-0 phone:pb-0"
        >
          <SettingsBody key={`${held.staff.id}:${held.request.nonce}`} staff={held.staff} initial={held.request.section} onAsked={close} />
        </DialogContent>
      )}
    </Dialog>
  )
}

function SettingsBody({ staff, initial, onAsked }: { staff: Staff; initial: StaffInfoSection | null; onAsked: () => void }) {
  const [section, setSection] = useState<StaffInfoSection | null>(() => shownStaffInfoSection(staff, initial))
  const usage = useStaffUsage(staff.id, staff.costUsd)
  const select = useOffice((s) => s.select)
  return (
    <>
      <DialogHeader className="flex-row items-center gap-3 px-(--dlg-px)">
        <Avatar avatar={staff.avatar} name={staff.name} teamId={staff.teamId} className="size-[34px] shrink-0 rounded-[11px]" />
        <div className="min-w-0 flex-1">
          <DialogTitle className="truncate text-base leading-[22px] font-bold">{t('staffPanel.settings.title')}</DialogTitle>
          <span className="text-muted-foreground block truncate text-xs leading-[17px] phone:text-[13px] phone:leading-[18px]">
            {staff.name} · {roleLabel(staff.role)}
          </span>
        </div>
        {/* 칸 고르기 · ✕ 한 묶음 (12-16 3차): 같은 높이(PC 36·폰 40)로 머리 줄 가운데에, 오른쪽 여백은 판 안쪽 여백(--dlg-px).
            ✕는 relative 필수 — hit-44의 누르는 범위(::after absolute)가 판 전체를 덮어 창 안 어디를 눌러도 닫히던 결함(12-16) */}
        <div className="flex shrink-0 items-center gap-1.5">
          <StaffInfoPicker staff={staff} section={section} onSection={setSection} />
          <DialogClose className="mat-plate hit-44 text-primary relative flex size-9 items-center justify-center rounded-full bg-transparent hover:bg-(--fill) focus-visible:outline-3 focus-visible:outline-solid focus-visible:outline-(--focus) focus-visible:outline-offset-2 phone:size-10">
            <XIcon className="size-5" />
            <span className="sr-only">{t('common.close')}</span>
          </DialogClose>
        </div>
      </DialogHeader>
      {/* 패널과 같은 폭 기준(@container/panel)으로 카드가 한 줄·두 줄을 정한다 */}
      <div className="@container/panel flex min-h-0 flex-1 flex-col pt-2">
        <StaffInfoView
          staff={staff}
          section={section}
          onSection={setSection}
          usage={usage}
          onAsked={() => {
            // 직원에게 맞추게 지시했으면 그 대화로 (창을 닫고 패널을 연다)
            onAsked()
            select(staff.id)
          }}
        />
      </div>
    </>
  )
}
