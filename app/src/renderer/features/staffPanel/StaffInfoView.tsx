import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { XIcon } from 'lucide-react'
import { Dialog, DialogClose, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { useHeld } from '@/lib/motion'
import { useOffice } from '@/store'
import type { DailyRecord, Staff } from '@shared/types'
import { t } from '@shared/i18n'
import { roleLabel } from '@shared/roleLabel'
import { AiTeamCard } from '../AiTeamDialog'
import { EquipmentTab } from '../EquipmentTab'
import { Avatar } from '../StaffCard'
import { STAFF_INFO_ITEMS, staffInfoBlocked, staffInfoHidden, type StaffInfoItem, type StaffInfoSection } from '../navGroups'
import { EngineModelCard, LookCard, NameRoleCard, PlaceCard, RefDocsCard, SchedulesCard, StaffInstructionsCard, UsageCard } from './InfoCards'
import { StaffTalkDialog } from './StaffTalkDialog'
import { TasteCard } from './TasteCard'
import { TrustCard } from './TrustCard'
import { ResumeCard, WorkStyleCard } from './WorkStyle'
import { PANE } from './parts'

// 직원 정보: '직원 설정' 창에서만 본다 (12-16 2차에서 직원 패널 정보 탭을 없앴다, 바뀐 파일은 패널 탭으로).
// 항목 순서·칸은 navGroups STAFF_INFO_ITEMS가 정하고, 카드는 예전 소개·도구 부품을 그대로 다시 놓는다

/** 볼 항목 (외부 직원의 AI 사용량처럼 숨기는 항목은 뺀다) */
const itemsOf = (section: StaffInfoSection, staff: Staff) => STAFF_INFO_ITEMS[section].filter((item) => !staffInfoHidden(item, staff))

/**
 * 창 내용 — 늘 쓰는 세 가지(말로 바꾸기·업무 지침·어디까지 맡길까요?)만 보이고 나머지는 모두 '고급'에 접는다 (01-02 대표: 시안 feedback-0102/choices 1번).
 * 스크롤 칸 하나(data-split-rest), 도구 저장 줄은 아래에 붙는다. section이 'way'면(도구·매뉴얼을 고치러 온 길) 고급을 펼친 채 연다
 */
function StaffInfoView({ staff, section, usage }: { staff: Staff; section: StaffInfoSection | null; usage: DailyRecord | null }) {
  const reason = staffInfoBlocked('basic', staff)
  if (reason) {
    return (
      <section data-split-rest className="flex min-h-0 flex-1 flex-col overflow-y-auto p-4">
        <p className={cn(PANE, 'text-muted-foreground text-sm leading-[22px] phone:text-base phone:leading-6')}>{t(reason)}</p>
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
      case 'taste':
        return isHired && <TasteCard key={item} staff={staff} />
      case 'approval':
        return staff.kind === 'hired' && <TrustCard key={item} staff={staff} />
      case 'instructions':
        return <StaffInstructionsCard key={item} staff={staff} />
      case 'refDocs':
        return staff.kind === 'hired' && <RefDocsCard key={item} staff={staff} />
      case 'schedules':
        return <SchedulesCard key={item} staff={staff} />
      case 'workStyle':
        return <WorkStyleCard key={item} staff={staff} />
      case 'resume':
        return <ResumeCard key={item} staff={staff} isHired={isHired} />
      case 'usage':
        return <UsageCard key={item} staff={staff} usage={usage} />
      // 도구는 스크롤 칸째 그리는 화면이라 아래에서 감싼다
      case 'tools':
        return null
    }
  }
  const way = itemsOf('way', staff)
  const isMain = (i: StaffInfoItem) => i === 'instructions' || i === 'approval'
  return (
    <EquipmentTab
      staff={staff}
      isAdvOpen={section === 'way'}
      top={[isHired && <StaffTalkCard key="talk" staff={staff} />, ...way.filter(isMain).map(card)]}
      more={[...itemsOf('basic', staff), ...way.filter((i) => !isMain(i) && i !== 'resume')].map(card)}
      end={way.includes('resume') && card('resume')}
    />
  )
}

/** 맨 위 '말로 바꾸기' */
function StaffTalkCard({ staff }: { staff: Staff }) {
  const [isOpen, setIsOpen] = useState(false)
  return (
    <>
      <AiTeamCard title="staffTalk.card.title" desc="staffTalk.card.desc" onOpen={() => setIsOpen(true)} />
      <StaffTalkDialog staff={staff} open={isOpen} onClose={() => setIsOpen(false)} />
    </>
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
 * PC는 패널 위에 뜨는 창, 폰은 아래에서 올라오는 시트. 내용은 StaffInfoView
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
    <Dialog open={isOpen} onOpenChange={(v) => !v && close()} win={{ w: 620, h: 760, isAlone: true }}>
      {held && (
        <DialogContent
          isFloatOff
          aria-describedby={undefined}
          // 공통 ✕(판 구석)는 숨기고 머리 줄 안 ✕를 쓴다 — 지우지는 않는다: 폰 시트 끌어 닫기가 숨은 ✕를 누른다
          className="[&>[data-dialog-close]]:hidden flex h-[min(760px,85vh)] max-w-[min(720px,calc(100vw-32px))] flex-col gap-0 overflow-hidden px-0 pb-0 phone:h-[calc(92dvh-var(--ime,0px))] phone:px-0 phone:pb-0"
        >
          <SettingsBody key={`${held.staff.id}:${held.request.nonce}`} staff={held.staff} initial={held.request.section} />
        </DialogContent>
      )}
    </Dialog>
  )
}

function SettingsBody({ staff, initial }: { staff: Staff; initial: StaffInfoSection | null }) {
  const usage = useStaffUsage(staff.id, staff.costUsd)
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
        {/* ✕는 머리 줄 가운데에 (PC 36·폰 40), 오른쪽 여백은 판 안쪽 여백(--dlg-px).
            ✕는 relative 필수 — hit-44의 누르는 범위(::after absolute)가 판 전체를 덮어 창 안 어디를 눌러도 닫히던 결함(12-16) */}
        <div className="flex shrink-0 items-center gap-1.5">
          <DialogClose className="mat-plate hit-44 text-primary relative flex size-9 items-center justify-center rounded-full bg-transparent hover:bg-(--fill) focus-visible:outline-3 focus-visible:outline-solid focus-visible:outline-(--focus) focus-visible:outline-offset-2 phone:size-10" data-own-close>
            <XIcon className="size-5" />
            <span className="sr-only">{t('common.close')}</span>
          </DialogClose>
        </div>
      </DialogHeader>
      {/* 패널과 같은 폭 기준(@container/panel)으로 카드가 한 줄·두 줄을 정한다 */}
      <div className="@container/panel flex min-h-0 flex-1 flex-col pt-2">
        <StaffInfoView staff={staff} section={initial} usage={usage} />
      </div>
    </>
  )
}
