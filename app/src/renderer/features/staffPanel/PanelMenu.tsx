import { useEffect, useRef, useState, type ReactNode } from 'react'
import { BookOpenIcon, CheckIcon, DownloadIcon, EllipsisIcon, EyeIcon, PencilIcon, SquareTerminalIcon, Trash2Icon, UploadIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { showToast } from '@/lib/toast'
import { useWorkMode } from '@/store'
import type { Staff } from '@shared/types'
import { t } from '@shared/i18n'
import { AvatarEditor } from '../AvatarEditor'
import { StaffExportDialog } from '../StaffExportDialog'

/**
 * 직원 패널 ⋯ '더 할 일' (시안 staff-panel menu·menu-work): PC·태블릿은 ⋯ 아래 떠 있는 264 메뉴, 폰은 아래에서 올라오는 시트.
 * 매뉴얼대로 일 시키기 · 지시·보고만 보기 · 대화 기록 저장하기 · 생김새 바꾸기 ─ 퇴사시키기…(확인 창).
 * 업무 모드면 생김새 바꾸기를 숨기고 아래에 이유 한 줄. 빠른 대화 임시 직원·외부 직원은 퇴사·생김새를 두지 않는다
 */
export function PanelMenu({
  staff,
  isConversationOnly,
  onConversationOnly,
  onManual,
  onResume,
  isResumeBusy,
}: {
  staff: Staff
  isConversationOnly: boolean
  onConversationOnly: (isOn: boolean) => void
  onManual: (() => void) | null
  /** 터미널에서 이어 하기 (고용 직원이고 세션이 있을 때만) */
  onResume: (() => void) | null
  isResumeBusy: boolean
}) {
  const isWorkMode = useWorkMode()
  const [isOpen, setIsOpen] = useState(false)
  const [dialog, setDialog] = useState<'retire' | 'look' | 'export' | null>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const isHired = staff.kind === 'hired' && !staff.isQuick
  const close = () => setIsOpen(false)

  // 바깥을 누르거나 Esc(안드로이드 뒤로 가기도 Esc로 온다)면 닫는다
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
      {onManual && (
        <MenuItem icon={<BookOpenIcon />} onClick={() => (close(), onManual())}>
          {t('v2staff.menu.manual')}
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
      {/* 지금 앱에 있던 두 가지는 시안 메뉴 아래에 이어 둔다 (직원 도구 화면이 생기면 그쪽으로) */}
      {onResume && (
        <MenuItem icon={<SquareTerminalIcon />} disabled={isResumeBusy} desc={isResumeBusy ? t('staffPanel.resume.afterWork') : undefined} onClick={() => (close(), onResume())}>
          {t('staffPanel.resume.button')}
        </MenuItem>
      )}
      {isHired && window.officePack && (
        <MenuItem icon={<UploadIcon />} onClick={() => (close(), setDialog('export'))}>
          {t('pack.export.button')}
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
        className={cn(isOpen && 'bg-(--fill)')}
        aria-label={t('v2staff.more')}
        title={t('v2staff.more')}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((v) => !v)}
      >
        <EllipsisIcon />
      </Button>
      {isOpen && (
        <>
          {/* 폰: 아래에서 올라오는 시트 + 뒤 어둡게 (폰 판정은 phone: 변형으로만) */}
          <div aria-hidden onClick={close} className="fixed inset-0 z-40 hidden bg-black/35 phone:block" />
          <div
            role="menu"
            aria-label={t('v2staff.moreTitle', { name: staff.name })}
            className="bg-popover text-popover-foreground absolute top-[calc(100%+4px)] right-0 z-30 flex w-[264px] flex-col rounded-(--r-in) p-1.5 shadow-(--shadow-win) phone:fixed phone:inset-x-0 phone:top-auto phone:bottom-0 phone:z-50 phone:w-full phone:rounded-t-(--r-card) phone:rounded-b-none phone:px-2 phone:pt-2 phone:pb-[max(2rem,env(safe-area-inset-bottom))]"
          >
            <div aria-hidden className="mx-auto mb-2 hidden h-[5px] w-9 rounded-[3px] bg-(--grabber) phone:block" />
            <h2 className="mx-2 mb-2 hidden text-lg leading-[26px] font-bold phone:block">{t('v2staff.moreTitle', { name: staff.name })}</h2>
            {items}
          </div>
        </>
      )}
      <RetireDialog staff={staff} isOpen={dialog === 'retire'} onClose={() => setDialog(null)} />
      <Dialog open={dialog === 'look'} onOpenChange={(v) => !v && setDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('v2staff.look.title', { name: staff.name })}</DialogTitle>
            <DialogDescription className="sr-only">{t('v2staff.menu.look')}</DialogDescription>
          </DialogHeader>
          <AvatarEditor value={staff.avatar} onChange={(avatar) => void window.office.updateStaff(staff.id, { avatar })} />
        </DialogContent>
      </Dialog>
      {dialog === 'export' && <StaffExportDialog open onOpenChange={(v) => !v && setDialog(null)} initialId={staff.id} />}
    </div>
  )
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
        'hover:bg-(--fill) flex min-h-12 w-full items-center gap-2.5 rounded-(--r-pill) px-3 py-1.5 text-left text-sm leading-5 disabled:opacity-50 phone:text-base phone:leading-6 [&_svg]:size-[18px] [&_svg]:shrink-0',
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

/** 퇴사 확인 창 (시안 dlg-hire · retire 자리) — window.confirm 대신 앱 창 */
function RetireDialog({ staff, isOpen, onClose }: { staff: Staff; isOpen: boolean; onClose: () => void }) {
  const [isBusy, setIsBusy] = useState(false)
  const handleRetire = async () => {
    setIsBusy(true)
    try {
      // 쓰던 글은 직원 목록에서 빠지면 App이 정리한다
      await window.office.fire(staff.id)
      onClose()
    } catch {
      showToast({ kind: 'err', title: t('v2staff.review.failed') })
    } finally {
      setIsBusy(false)
    }
  }
  return (
    <Dialog open={isOpen} onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('v2staff.retire.title', { name: staff.name })}</DialogTitle>
          <DialogDescription>{t('v2staff.retire.desc')}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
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
