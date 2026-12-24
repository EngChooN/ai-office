// 연결한 서비스 창 — 시안 dlg-knowhow.js#tool-list·#tool-empty·#tool-delete.
// ToolDeleteDialog: 지우기 확인(지워지는 것 / 남는 것 / 쓰던 직원). 지금 하던 일은 멈추지 않고, 직원이 새로 일을 시작할 때부터 빠진다(dev-plan §1-7)
// ToolListDialog: 설정에서 여는 관리 창 — 상태 배지 · 쓰는 직원 수 · 펼치면 출처·자세히·[고치기][지우기] · 빈 상태 · [목록 다시 확인].
//   켜고 끄기(스위치)는 직원마다 따로라 직원 도구 탭(McpSection)에 있다 — 앱 전체를 한 번에 끄는 통로가 없어 여기엔 스위치를 두지 않는다
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { ChevronDownIcon, LinkIcon, PencilIcon, PlusIcon, RefreshCwIcon, Trash2Icon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { useHeld } from '@/lib/motion'
import { useOffice } from '@/store'
import { IS_REMOTE_SCREEN } from '@/shell'
import type { CustomMcp } from '@shared/customMcp'
import type { EquipmentCatalog, EquipmentMcp, Staff } from '@shared/types'
import { t } from '@shared/i18n'
import { McpAddDialog } from '../McpAddDialog'
import { WorkDialog } from '../work/WorkDialog'
import { Adv, Face, hhmm, StatusBadge } from '../today/parts'
import { DeleteConfirm, TagPoints } from './parts'
import { friendlyToastText } from '@shared/ipcError'

/** 이 연결을 장비로 받은 직원 */
export function useToolUsers() {
  const staff = useOffice(useShallow((s) => s.staff.filter((x) => x.kind === 'hired')))
  return useCallback((name: string) => staff.filter((s) => s.equipment.mcpServers.includes(name)), [staff])
}

type ToolState = 'ok' | 'auth' | 'unsupported' | 'web' | 'off'

/** 줄 상태: 앱 기본 장비는 unavailable, claude.ai 커넥터는 '여기서는 못 써요' */
export const toolState = (m: EquipmentMcp, isOn = true): ToolState => {
  if (m.sourceKind === 'claudeai') return 'web'
  const s = m.isBuiltin ? (m.unavailable ? 'unsupported' : 'ok') : (m.status ?? 'ok')
  if (s === 'ok' && !isOn) return 'off'
  return s
}

/** 상태 배지 (시안 tool-list: ✓ 쓸 수 있어요 · ! 로그인이 필요해요 · 꺼 둠 · 여기서는 못 써요) */
export function ToolBadge({ state }: { state: ToolState }) {
  if (state === 'ok') return <StatusBadge tone="ok">{t('v3know.tool.st.ok')}</StatusBadge>
  if (state === 'auth') return <StatusBadge tone="err">{t('v3know.tool.st.auth')}</StatusBadge>
  if (state === 'off') return <StatusBadge tone="neutral">{t('v3know.tool.st.off')}</StatusBadge>
  if (state === 'web') return <StatusBadge tone="neutral">{t('v3know.tool.st.web')}</StatusBadge>
  return <StatusBadge tone="neutral">{t('v3know.tool.st.unsupported')}</StatusBadge>
}

/** 겹친 얼굴 (최대 3) */
function Faces({ people }: { people: Staff[] }) {
  return (
    <span className="inline-flex shrink-0 items-center">
      {people.slice(0, 3).map((s, i) => (
        <span key={s.id} className={cn('rounded-full ring-2 ring-(--surface)', i > 0 && '-ml-1.5')}>
          <Face staff={s} size={20} />
        </span>
      ))}
    </span>
  )
}

/** 연결 지우기 확인 (window.confirm 대신 앱 안 창). 첫 초점은 [취소]. open=false는 닫힘 움직임 중 */
export function ToolDeleteDialog({ open = true, name, users, hint, onClose, onDeleted }: { open?: boolean; name: string; users: Staff[]; hint: string; onClose: () => void; onDeleted: (list: CustomMcp[]) => void }) {
  const handleDelete = async () => {
    try {
      const list = await window.office.deleteCustomMcp(name)
      showToast({ kind: 'ok', title: t('v3know.tool.del.toast', { name }) })
      onDeleted(list)
    } catch (e) {
      showToast({ kind: 'err', title: t('v3know.tool.del.fail', { name }), desc: friendlyToastText(e, '', 'ToolDialogs.delete') || undefined })
    }
  }
  return (
    <DeleteConfirm open={open} onOpenChange={(o) => !o && onClose()} title={t('v3know.tool.del.title', { name })} desc={t('v3know.tool.del.desc')} confirmLabel={t('v3know.tool.del.confirm')} onConfirm={() => void handleDelete()}>
      <TagPoints
        items={[
          { tone: 'gone', tag: t('v3know.tool.del.goneTag'), text: t('v3know.tool.del.gone', { name }) },
          { tone: 'stay', tag: t('v3know.tool.del.stayTag'), text: t('v3know.tool.del.stay', { name }) },
          ...(users.length > 0
            ? [
                {
                  tone: 'who' as const,
                  tag: t('v3know.tool.del.whoTag'),
                  text: (
                    <span className="inline-flex flex-wrap items-center gap-2">
                      <Faces people={users} />
                      <span>{t('v3know.tool.del.who', { names: users.slice(0, 3).map((s) => s.name).join('·'), n: users.length })}</span>
                    </span>
                  ),
                },
              ]
            : []),
        ]}
      />
      <p className="phone:text-base m-0 rounded-(--r-in) bg-(--surface-2) px-3 py-2.5 text-sm leading-[22px]">{hint}</p>
    </DeleteConfirm>
  )
}

/** 펼치는 연결 줄 (관리 창·직원 도구 탭 공용 모양) */
export function ToolRow({
  title,
  sub,
  state,
  right,
  children,
}: {
  title: ReactNode
  sub?: string
  state: ToolState
  /** 스위치 자리 */
  right?: ReactNode
  /** 펼친 내용 (없으면 펼치지 않는다) */
  children?: ReactNode
}) {
  const [isOpen, setIsOpen] = useState(false)
  const head = (
    <>
      <LinkIcon aria-hidden className="text-muted-foreground size-5 shrink-0" />
      <span className="min-w-0 flex-1">
        <b className="phone:text-base block text-sm leading-5 font-semibold [overflow-wrap:anywhere]">{title}</b>
        {sub && <span className="text-muted-foreground phone:text-base block text-xs leading-[18px] [overflow-wrap:anywhere]">{sub}</span>}
      </span>
    </>
  )
  return (
    <div className={cn('min-w-0 border-t border-(--line) first:border-t-0', isOpen && 'bg-(--fill)')}>
      <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 px-3 py-2">
        {children ? (
          <button type="button" aria-expanded={isOpen} onClick={() => setIsOpen((v) => !v)} className="phone:min-h-12 flex min-h-10 min-w-0 flex-[1_1_180px] items-center gap-2.5 text-left focus-visible:outline-3 focus-visible:outline-(--focus) focus-visible:outline-solid">
            {head}
            <ChevronDownIcon aria-hidden className={cn('text-muted-foreground size-4 shrink-0 transition-transform motion-reduce:transition-none', isOpen && 'rotate-180')} />
          </button>
        ) : (
          <div className="phone:min-h-12 flex min-h-10 min-w-0 flex-[1_1_180px] items-center gap-2.5">{head}</div>
        )}
        <ToolBadge state={state} />
        {right}
      </div>
      {isOpen && children && <div className="phone:text-base flex min-w-0 flex-col gap-2 px-3 pb-3 pl-[42px] text-[13px] leading-5">{children}</div>}
    </div>
  )
}

/** 펼친 줄 안: 어디서 왔나요 · 이유 · 자세히(명령/주소) · [고치기][지우기] */
export function ToolDetails({ m, source, onEdit, onDelete }: { m: EquipmentMcp; source: string; onEdit?: () => void; onDelete?: () => void }) {
  const reason = m.sourceKind === 'claudeai' ? t('v3know.tool.webNote') : m.reasonText
  return (
    <>
      <span>{t('v3know.tool.from', { source })}</span>
      {reason && <span className={cn(m.status && m.status !== 'ok' && 'text-(--wait)')}>{reason}</span>}
      {m.notice && <span className="text-(--wait)">{m.notice}</span>}
      {m.detail && (
        <Adv tag={t('v3know.more')} note={t('v3know.tool.detailNote')}>
          <code className="selectable phone:text-base font-mono text-xs [overflow-wrap:anywhere]">{m.detail}</code>
        </Adv>
      )}
      {(onEdit || onDelete) && (
        <div className="flex flex-wrap gap-2">
          {onEdit && (
            <Button variant="secondary" onClick={onEdit}>
              <PencilIcon /> {t('manuals.edit')}
            </Button>
          )}
          {onDelete && (
            <Button variant="ghost" className="text-(--err)" onClick={onDelete}>
              <Trash2Icon /> {t('manuals.delete')}
            </Button>
          )}
        </div>
      )}
    </>
  )
}

/** 연결이 하나도 없을 때 (시안 #tool-empty) */
export function ToolEmpty({ action }: { action?: ReactNode }) {
  return (
    <div role="status" className="flex flex-col items-center gap-2 px-2 pt-3 pb-1 text-center">
      <span aria-hidden className="text-primary flex size-14 items-center justify-center rounded-full bg-(--surface-2)">
        <LinkIcon className="size-7" />
      </span>
      <h3 className="m-0 text-lg leading-[26px] font-semibold">{t('v3know.tool.emptyTitle')}</h3>
      <p className="text-muted-foreground phone:text-base m-0 max-w-[420px] text-sm leading-[22px]">{t('v3know.tool.emptyDesc')}</p>
      {action}
    </div>
  )
}

/** 출처 이름 */
const sourceOf = (m: EquipmentMcp) => (m.sourceKind === 'custom' ? t('v3know.tool.src.custom') : m.source)

/** 설정 › 연결한 서비스 [관리] 창. cwd = 목록을 읽을 작업 폴더(폴더 전용 연결까지 보려면 그 직원 폴더) */
export function ToolListDialog({ open, onOpenChange, cwd }: { open: boolean; onOpenChange: (open: boolean) => void; cwd?: string }) {
  const fallbackCwd = useOffice((s) => s.staff.find((x) => x.kind === 'hired')?.cwd ?? '')
  const dir = cwd ?? fallbackCwd
  const usersOf = useToolUsers()
  const [catalog, setCatalog] = useState<EquipmentCatalog | null>(null)
  const [checkedAt, setCheckedAt] = useState<number | null>(null)
  const [isBusy, setIsBusy] = useState(false)
  const [isProbeFailed, setIsProbeFailed] = useState(false)
  const [dialog, setDialog] = useState<{ editing: CustomMcp | null } | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  // 지우기 확인 창은 닫힘 움직임 동안 마지막 이름으로 그려 둔다 (29절)
  const { held: heldDeleting, isOpen: isDeleteOpen } = useHeld(deleting)

  const reload = useCallback(() => void window.office.equipmentCatalog(dir).then((c) => (setCatalog(c), setCheckedAt(Date.now()))), [dir])
  useEffect(() => {
    if (open) reload()
  }, [open, reload])
  const handleRefresh = async () => {
    setIsBusy(true)
    try {
      const next = await window.office.refreshEquipment(dir)
      setCatalog(next)
      setIsProbeFailed(!!next.isProbeFailed)
      setCheckedAt(Date.now())
    } catch {
      setIsProbeFailed(true)
    }
    setIsBusy(false)
  }
  const handleEdit = async (name: string) => {
    const editing = (await window.office.customMcpList()).find((c) => c.name === name)
    if (editing) setDialog({ editing })
  }

  const servers = (catalog?.mcpServers ?? []).filter((m) => !m.isBuiltin)
  // 쓸 수 있는 것 먼저, claude.ai 커넥터는 맨 아래
  const sorted = [...servers.filter((m) => m.sourceKind !== 'claudeai'), ...servers.filter((m) => m.sourceKind === 'claudeai')]
  const canChange = !IS_REMOTE_SCREEN
  const addButton = canChange && (
    <Button onClick={() => setDialog({ editing: null })}>
      <PlusIcon /> {t('v3know.tool.add')}
    </Button>
  )

  return (
    <>
      <WorkDialog
        open={open && !dialog && !deleting}
        onOpenChange={onOpenChange}
        title={t('v3know.tool.listTitle')}
        desc={t('v3know.tool.listDesc')}
        head={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="ghost" disabled={isBusy} onClick={() => void handleRefresh()}>
              <RefreshCwIcon className={cn(isBusy && 'animate-spin motion-reduce:animate-none')} /> {isBusy ? t('equipment.mcp.refreshing') : t('v3know.tool.recheck')}
            </Button>
            {checkedAt && !isBusy && <span className="text-muted-foreground phone:text-base text-xs">{t('v3know.tool.checkedAt', { time: hhmm(checkedAt) })}</span>}
          </div>
        }
        actions={
          <>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              {t('common.close')}
            </Button>
            {addButton}
          </>
        }
      >
        {isProbeFailed && <p className="phone:text-base m-0 text-xs text-(--wait)">{t('equipment.mcp.refreshFail')}</p>}
        {!catalog ? null : sorted.length === 0 ? (
          <>
            <ToolEmpty />
            <p className="phone:text-base m-0 rounded-(--r-in) bg-(--surface-2) px-3 py-2.5 text-sm leading-[22px]">{t('v3know.tool.emptyHint')}</p>
          </>
        ) : (
          <div aria-label={t('v3know.tool.listTitle')} className="min-w-0 overflow-hidden rounded-(--r-in) bg-(--surface-2)">
            {sorted.map((m) => {
              const users = usersOf(m.name)
              const isCustom = m.sourceKind === 'custom' && canChange
              return (
                <ToolRow key={`${m.sourceKind}-${m.name}`} title={m.name} sub={[sourceOf(m), users.length > 0 ? t('v3know.tool.usersN', { n: users.length }) : t('v3know.tool.usersNone')].join(' · ')} state={toolState(m)}>
                  <ToolDetails m={m} source={sourceOf(m)} onEdit={isCustom ? () => void handleEdit(m.name) : undefined} onDelete={isCustom ? () => setDeleting(m.name) : undefined} />
                </ToolRow>
              )
            })}
          </div>
        )}
      </WorkDialog>
      {canChange && (
        <McpAddDialog
          isOpen={!!dialog}
          onOpenChange={(o) => !o && setDialog(null)}
          initialTab="url"
          editing={dialog?.editing ?? null}
          others={servers.filter((m) => m.sourceKind !== 'custom')}
          onSaved={reload}
        />
      )}
      {heldDeleting && <ToolDeleteDialog open={isDeleteOpen} name={heldDeleting} users={usersOf(heldDeleting)} hint={t('v3know.tool.del.hintList')} onClose={() => setDeleting(null)} onDeleted={() => (setDeleting(null), reload())} />}
    </>
  )
}
