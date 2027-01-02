import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { CheckIcon, DownloadIcon, EllipsisIcon, EyeIcon, GlobeIcon, PencilIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { EXIT_MS, useExit } from '@/lib/motion'
import { showToast } from '@/lib/toast'
import { useShallow } from 'zustand/react/shallow'
import { useOffice, useWorkMode } from '@/store'
import { useBackLayer } from '@/mobile/backStack'
import type { Staff } from '@shared/types'
import { t, type TKey } from '@shared/i18n'
import { roleLabel } from '@shared/roleLabel'
import { AvatarLookDialog } from '../AvatarEditor'
import { Avatar } from '../StaffCard'
import { startBrowser } from '../browserPane/browserStore'

/**
 * 직원 패널 ⋯ '더 할 일' (시안 staff-panel menu·menu-work): PC·태블릿은 ⋯ 아래 떠 있는 264 메뉴, 폰은 아래에서 올라오는 시트.
 * 일 시키기 · 브라우저 열기 · 지시·보고만 보기 · 대화 기록 저장하기 · 생김새 바꾸기 ─ 퇴사시키기…(확인 창).
 * 일 시키기(12-16 3차, 예전 머리 ＋)는 이 직원이 담당인 새 업무 창 — 빠른 대화·외부 직원은 흐리게 두고 이유를 아래에.
 * 업무 모드면 생김새 바꾸기를 숨기고 아래에 이유 한 줄. 빠른 대화 임시 직원·외부 직원은 퇴사·생김새를 두지 않는다.
 * '터미널에서 이어 하기'·'직원 설정 파일 내보내기'는 '직원 설정' 창 › 일하는 방식(staffPanel/WorkStyle ResumeCard)으로 옮겼다.
 * '매뉴얼대로 일 시키기'는 입력칸 ＋ 메뉴에만 둔다 (12-16 2차)
 */
export function PanelMenu({
  staff,
  isConversationOnly,
  onConversationOnly,
  buttonClassName,
  hit,
}: {
  staff: Staff
  isConversationOnly: boolean
  onConversationOnly: (isOn: boolean) => void
  /** 머리 막대에서는 유리(.glass-field), 폰 직원 카드 안에서는 그대로 */
  buttonClassName?: string
  /** 버튼 안에 넣을 누르는 영역(PhoneHit) — 옆 버튼과의 간격은 쓰는 쪽이 안다 */
  hit?: ReactNode
}) {
  const isWorkMode = useWorkMode()
  const [isOpen, setIsOpen] = useState(false)
  // 닫힘 움직임: PC 메뉴 150 · 폰 시트 180 — 폰 판정은 CSS가 하므로 긴 쪽만큼 남겨 둔다
  const exit = useExit(isOpen, EXIT_MS.sheet)
  const [dialog, setDialog] = useState<'retire' | 'look' | null>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const isHired = staff.kind === 'hired' && !staff.isQuick
  const openNewTask = useOffice((s) => s.openNewTask)
  /** 정식 직원만 — 외부 세션은 사무실로 데려온 뒤, 빠른 대화는 쓰지 않음 */
  const assignBlocked: TKey | null = staff.isQuick ? 'staffPanel.info.quickOnly' : staff.kind !== 'hired' ? 'staffPanel.info.externalOnly' : null
  const close = () => setIsOpen(false)

  useBackLayer(isOpen, close)
  // 바깥을 누르거나 Esc면 닫는다
  useEffect(() => {
    if (!isOpen) return
    const onDown = (e: PointerEvent) => !boxRef.current?.contains(e.target as Node) && setIsOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setIsOpen(false)
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [isOpen])

  const saveLog = async () => {
    close()
    try {
      const path = await window.office.saveStaffLog(staff.id)
      if (path) showToast({ title: t('v2staff.menu.saved'), desc: path })
    } catch {
      showToast({ kind: 'err', title: t('v2staff.menu.saveFailed') })
    }
  }

  const items = (
    <>
      <MenuItem icon={<PlusIcon />} disabled={Boolean(assignBlocked)} desc={assignBlocked ? t(assignBlocked) : undefined} onClick={() => (close(), openNewTask({ assigneeId: staff.id }))}>
        {t('v2staff.assign')}
      </MenuItem>
      {/* 다른 PC 창에는 방 브라우저만 있다 */}
      {window.officeBrowser && !window.officeBrowser.isRoomsOnly && staff.kind === 'hired' && (
        <MenuItem icon={<GlobeIcon />} onClick={() => (close(), void startBrowser(staff.id))}>
          {t('browserView.open')}
        </MenuItem>
      )}
      <MenuItem
        role="menuitemcheckbox"
        checked={isConversationOnly}
        icon={
          <span aria-hidden className={cn('inline-flex size-5 shrink-0 items-center justify-center rounded-md border-2', isConversationOnly ? 'bg-primary border-primary text-white' : 'border-(--input)')}>
            {isConversationOnly && <CheckIcon className="size-3" strokeWidth={3.5} />}
          </span>
        }
        desc={t('v2staff.menu.onlyTalkDesc')}
        onClick={() => onConversationOnly(!isConversationOnly)}
      >
        {t('v2staff.menu.onlyTalk')}
      </MenuItem>
      <MenuItem icon={<DownloadIcon />} onClick={() => void saveLog()}>
        {t('v2staff.menu.saveLog')}
      </MenuItem>
      {isHired && !isWorkMode && (
        <MenuItem icon={<PencilIcon />} onClick={() => (close(), setDialog('look'))}>
          {t('v2staff.menu.look')}
        </MenuItem>
      )}
      {isHired && (
        <>
          <div role="separator" className="bg-(--line) mx-0 my-1 h-px" />
          <MenuItem icon={<Trash2Icon />} isDanger onClick={() => (close(), setDialog('retire'))}>
            {t('v2staff.menu.retire')}
          </MenuItem>
        </>
      )}
      {isHired && isWorkMode && (
        <div role="note" className="bg-(--surface-2) text-muted-foreground mx-0.5 my-1 flex items-start gap-2 rounded-(--r-in) px-2.5 py-2 text-xs leading-[18px] phone:text-base phone:leading-6">
          <EyeIcon aria-hidden className="mt-px size-4 shrink-0" />
          <span>{t('v2staff.menu.workNote')}</span>
        </div>
      )}
    </>
  )

  return (
    <div ref={boxRef} className="relative">
      <Button
        type="button"
        size="icon"
        variant="ghost"
        className={cn(isOpen && 'bg-(--fill)', buttonClassName)}
        aria-label={t('v2staff.more')}
        title={t('v2staff.more')}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((v) => !v)}
      >
        <EllipsisIcon />
        {hit}
      </Button>
      {exit.isMounted && (
        <>
          {/* 폰: 아래에서 올라오는 시트 + 뒤 어둡게 (폰 판정은 phone: 변형으로만). 열고 닫을 때 PC는 ⋯ 쪽에서 펼쳐지는 메뉴(mo-menu), 폰은 시트(mo-sheet) — 닫히는 중엔 누르지 않는다 */}
          <div aria-hidden onClick={close} data-state={exit.state} className="mo-overlay fixed inset-0 z-40 hidden bg-overlay data-[state=closed]:pointer-events-none phone:block" />
          <div
            role="menu"
            aria-label={t('v2staff.moreTitle', { name: staff.name })}
            data-state={exit.state}
            data-phone-sheet
            className={cn('mo-menu origin-top-right data-[state=closed]:pointer-events-none glass-menu text-popover-foreground absolute top-[calc(100%+4px)] right-0 z-30 flex w-[264px] flex-col rounded-(--r-menu) p-1.5 phone:fixed phone:inset-x-0 phone:top-auto phone:bottom-0 phone:z-50 phone:w-full phone:rounded-t-(--r-card) phone:rounded-b-none phone:px-2 phone:pt-2 phone:pb-[max(2rem,env(safe-area-inset-bottom))]')}
          >
            <div aria-hidden className="mx-auto mb-2 hidden h-[5px] w-9 rounded-[3px] bg-(--grabber) phone:block" />
            <h2 className="mx-2 mb-2 hidden text-lg leading-[26px] font-bold phone:block">{t('v2staff.moreTitle', { name: staff.name })}</h2>
            {items}
          </div>
        </>
      )}
      <RetireDialog staff={staff} isOpen={dialog === 'retire'} onClose={() => setDialog(null)} />
      <LookDialog staff={staff} isOpen={dialog === 'look'} onClose={() => setDialog(null)} />
    </div>
  )
}

/** 생김새 바꾸기 창 (시안 dlg-hire · look) — ⋯ 메뉴와 소개 탭 [생김새 바꾸기]가 같이 쓴다. 모양은 AvatarEditor의 넓은 창 */
export function LookDialog({ staff, isOpen, onClose }: { staff: Staff; isOpen: boolean; onClose: () => void }) {
  return <AvatarLookDialog staff={staff} open={isOpen} onOpenChange={(v) => !v && onClose()} />
}

function MenuItem({ icon, children, desc, onClick, isDanger, disabled, role = 'menuitem', checked }: { icon: ReactNode; children: ReactNode; desc?: string; onClick: () => void; isDanger?: boolean; disabled?: boolean; role?: 'menuitem' | 'menuitemcheckbox'; checked?: boolean }) {
  return (
    <button
      type="button"
      role={role}
      aria-checked={role === 'menuitemcheckbox' ? checked : undefined}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'hover:bg-(--fill) flex min-h-12 w-full items-center gap-2.5 rounded-(--r-menu-item) px-3 py-1.5 text-left text-sm leading-5 disabled:opacity-50 phone:text-base phone:leading-6 [&_svg]:size-[18px] [&_svg]:shrink-0',
        isDanger ? 'font-semibold text-(--err)' : 'text-foreground',
      )}
    >
      {icon}
      <span className="flex min-w-0 flex-1 flex-col">
        {children}
        {desc && <span className="text-muted-foreground text-xs leading-[18px] phone:text-base phone:leading-6">{desc}</span>}
      </span>
    </button>
  )
}

/**
 * 퇴사 확인 창 (시안 dlg-hire · retire, fill-spec B1②): 멈추는 것 / 남는 것 / 되돌릴 수 없음. 첫 초점은 [취소].
 * 퇴사하면 끝나지 않은 카드는 담당 없는 '할 일'로 돌아가고(office.fire → releaseLeftCard) 예약 업무는 지워진다 — 문구도 그대로 말한다
 */
function RetireDialog({ staff, isOpen, onClose }: { staff: Staff; isOpen: boolean; onClose: () => void }) {
  const [isBusy, setIsBusy] = useState(false)
  const cancelRef = useRef<HTMLButtonElement>(null)
  // 스토어에서는 그대로인 값만 꺼내고 거르기는 useMemo로 (매번 새 배열을 고르면 끝없이 다시 그린다)
  const { tasks, scheduleCount, teamName } = useOffice(
    useShallow((s) => ({
      tasks: s.tasks,
      scheduleCount: s.schedules.filter((x) => x.staffId === staff.id).length,
      teamName: s.teams.find((x) => x.id === staff.teamId)?.name ?? '',
    })),
  )
  const jobs = useMemo(() => tasks.filter((x) => x.assigneeId === staff.id && x.status !== 'done'), [tasks, staff.id])
  const approvalCount = staff.approvals.length
  const handleRetire = async () => {
    setIsBusy(true)
    const n = jobs.length
    try {
      // 쓰던 글은 직원 목록에서 빠지면 App이 정리한다
      await window.office.fire(staff.id)
      onClose()
      showToast({
        kind: 'ok',
        title: t('v2staff.retire.done', { name: staff.name }),
        desc: n > 0 ? t('v2staff.retire.doneJobs', { n }) : undefined,
        actions: n > 0 ? [{ label: t('v2staff.retire.toBoard'), onClick: () => useOffice.getState().setView('board') }] : undefined,
      })
    } catch {
      showToast({ kind: 'err', title: t('v2staff.retire.failed', { name: staff.name }) })
    } finally {
      setIsBusy(false)
    }
  }
  return (
    <Dialog open={isOpen} onOpenChange={(v) => !v && onClose()} win="ask">
      <DialogContent isConfirm
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          cancelRef.current?.focus()
        }}
      >
        <DialogHeader>
          <DialogTitle>{t('v2staff.retire.title', { name: staff.name })}</DialogTitle>
          <DialogDescription className="sr-only">{t('v2staff.retire.desc')}</DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-3">
          <Avatar avatar={staff.avatar} name={staff.name} teamId={staff.teamId} className="size-10 rounded-xl" />
          <div className="min-w-0 text-sm leading-5 phone:text-base phone:leading-6">
            <b>{staff.name}</b>
            <span className="text-muted-foreground"> · {[roleLabel(staff.role), teamName].filter(Boolean).join(' · ')}</span>
          </div>
        </div>
        <div className="flex flex-col gap-3 text-sm leading-5 phone:text-base phone:leading-6">
          <RetireSection title={t('v2staff.retire.stopTitle')} isStop>
            <li>
              {jobs.length > 0 ? t('v2staff.retire.stopJobs', { n: jobs.length }) : t('v2staff.retire.stopNone')}
              {approvalCount > 0 && ` ${t('v2staff.retire.stopApprovals', { n: approvalCount })}`}
            </li>
            {scheduleCount > 0 && <li>{t('v2staff.retire.stopSchedules', { n: scheduleCount })}</li>}
            {jobs.length > 0 && (
              <li className="list-none">
                <div className="bg-(--surface-2) mt-1 flex flex-col gap-1 rounded-(--r-in) px-3 py-2">
                  <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
                    {jobs.slice(0, 3).map((x) => (
                      <li key={x.id} className="truncate">
                        {x.status === 'doing' ? '▶ ' : '– '}
                        {x.title}
                      </li>
                    ))}
                    {jobs.length > 3 && <li className="text-muted-foreground">{t('v2staff.retire.moreJobs', { n: jobs.length - 3 })}</li>}
                  </ul>
                  <span className="text-muted-foreground text-xs leading-[18px] phone:text-sm">{t('v2staff.retire.jobsNote')}</span>
                </div>
              </li>
            )}
          </RetireSection>
          <RetireSection title={t('v2staff.retire.keepTitle')}>
            <li>{t('v2staff.retire.keep')}</li>
          </RetireSection>
          <RetireSection title={t('v2staff.retire.undoTitle')}>
            <li>{t('v2staff.retire.undo')}</li>
          </RetireSection>
        </div>
        <DialogFooter>
          <Button ref={cancelRef} variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button variant="destructive" disabled={isBusy} onClick={() => void handleRetire()}>
            {t('v2staff.retire.confirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function RetireSection({ title, isStop, children }: { title: string; isStop?: boolean; children: ReactNode }) {
  return (
    <section>
      <h3 className={cn('m-0 mb-1 text-sm leading-5 font-semibold phone:text-base phone:leading-6', isStop && 'text-(--err)')}>{title}</h3>
      <ul className="m-0 flex flex-col gap-1 pl-5">{children}</ul>
    </section>
  )
}
