import { useState } from 'react'
import { SendIcon, UserMinusIcon } from 'lucide-react'
import { NativeSelect } from '@/components/ui/select'
import { AttachButton, DraftAttachments, TooBigNote, useDraftAttachments } from '@/components/attachments'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { keepNewer, useDraft } from '@/lib/drafts'
import { showToast } from '@/lib/toast'
import { useShallow } from 'zustand/react/shallow'
import { useOffice } from '@/store'
import { newStaffApprovalMode, ROLE_PRESETS, type ApprovalMode, type ModelChoice, type Staff } from '@shared/types'
import { t } from '@shared/i18n'
import { roleLabel } from '@shared/roleLabel'
import { IS_REMOTE_SCREEN } from '@/shell'
import { PcOnlyState } from '@/components/pc-only-state'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ConfirmButton } from '../today/parts'
import { claudeModelLabel } from '@shared/modelNames'
import { CLAUDE_MODEL_ROWS } from '../modelOptions'
import { useProviders } from '../ProviderCards'

// 직원 패널 (시안 report/a/staff-panel.js, ux10 10번 통일안): 머리(얼굴 48·이름·직무·상태·[＋][⋯][✕]) → 상태 띠(결재·진행) → 알약 탭 3개(대화·결재·정보) → 내용 → 입력줄.
// 직원 종류(고용·외부·빠른 대화)·패널 폭·기기와 상관없이 같은 순서·모양. 자리는 본문 오른쪽에 붙는 칸(끌어서 폭 조절), 자리가 모자라면 본문 위에 겹친다

/**
 * 외부 직원 (ux10 10번): 입력줄 자리에 [사무실로 데려오기] 한 줄만 — 분신에게 맡기기·정식 채용·내보내기는 창(Dialog) 안에서.
 * 패널 뼈대(머리·상태 띠·탭)는 고용 직원과 같다
 */
export function ExternalActions({ staff }: { staff: Staff }) {
  const teams = useOffice(useShallow((s) => s.teams.filter((tm) => tm.kind === 'hired')))
  const select = useOffice((s) => s.select)
  const claudeInfos = useProviders(false).status?.claude.modelInfos
  const [isOpen, setIsOpen] = useState(false)
  const [isRecruiting, setIsRecruiting] = useState(false)
  const [role, setRole] = useState<string>(ROLE_PRESETS[1])
  const [model, setModel] = useState<ModelChoice>('default')
  const [teamId, setTeamId] = useState('')
  const [approvalMode, setApprovalMode] = useState<ApprovalMode>(newStaffApprovalMode(IS_REMOTE_SCREEN))
  const [order, setOrder] = useDraft(`staff:${staff.id}:order`, '')
  const [isSending, setIsSending] = useState(false)

  /** 원래 창은 그대로 두고, 대화를 복사한 분신이 사무실에서 지시를 받아 일한다 */
  const orderFiles = useDraftAttachments(`staff:${staff.id}:orderFiles`)
  const handleFork = async () => {
    const text = order.trim()
    if (!text) return
    setIsSending(true)
    // 보낼 지시·첨부를 떼어 두고 먼저 비운다 — 늦게 끝나도 그새 새로 쓴 것을 지우지 않는다. 분신을 못 만들면 되돌린다
    const files = orderFiles.files
    orderFiles.clear()
    setOrder('')
    try {
      const attachments = await orderFiles.upload(files)
      const clone = await window.office.forkExternal(staff.id, text, attachments)
      if (!clone) throw new Error('fork failed')
      select(clone.id)
    } catch {
      setOrder((v) => keepNewer(v, order))
      orderFiles.restore(files)
      showToast(t('common.sendFailedKept'))
    } finally {
      setIsSending(false)
    }
  }

  // 확인은 ConfirmButton 앱 창에서 받는다 (window.confirm 대신)
  const handleFire = async () => {
    const isDone = await window.office.fireExternal(staff.id).catch(() => false)
    if (!isDone) showToast(t('staffPanel.external.fireFailed'))
  }
  const handleRecruit = async () => {
    const hired = await window.office.recruitExternal(staff.id, {
      role,
      model,
      teamId: teamId || null,
      approvalMode,
    })
    if (hired) select(hired.id)
  }

  // Codex 터미널·앱 세션은 보기 전용 — 분신·채용(Claude 세션 복사·이어받기)·해고(프로세스 종료)는 연결할 수 없어 숨긴다
  if (staff.provider === 'codex') return <footer className="text-muted-foreground border-t p-4 text-xs phone:text-sm">{t('staffPanel.external.codexReadOnly')}</footer>

  // 창 안: 분신에게 맡기기 ─ 정식 채용 ─ 내보내기
  const bringBody = (
    <div className="flex min-w-0 flex-col gap-2 text-xs phone:text-sm">
      <DraftAttachments files={orderFiles.files} onRemove={orderFiles.remove} />
      <TooBigNote draft={orderFiles} />
      <Textarea value={order} onChange={(e) => setOrder(e.target.value)} {...orderFiles.bind} placeholder={t('staffPanel.external.placeholder', { name: staff.name })} className="max-h-32 min-h-14 resize-none" />
      <div className="flex items-center gap-2">
        <AttachButton onPick={orderFiles.add} />
        <Button size="sm" onClick={handleFork} disabled={!order.trim() || isSending || !staff.sessionId}>
          <SendIcon /> {t('staffPanel.external.fork')}
        </Button>
        <span className="text-muted-foreground">{t('staffPanel.external.forkHint')}</span>
      </div>
      <div className="border-t" />
      {isRecruiting ? (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap gap-2">
            <NativeSelect value={role} onChange={(e) => setRole(e.target.value)} className="h-8 min-w-0 flex-[1_1_220px] text-xs">
              {ROLE_PRESETS.map((r) => (
                <option key={r} value={r}>
                  {roleLabel(r)}
                </option>
              ))}
            </NativeSelect>
            <NativeSelect value={model} onChange={(e) => setModel(e.target.value as ModelChoice)} className="phone:flex-1 h-8 w-36 text-xs">
              {CLAUDE_MODEL_ROWS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.value === 'default' ? t('staffPanel.external.modelDefault') : claudeModelLabel(r.value, claudeInfos)}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="flex flex-wrap gap-2">
            <NativeSelect value={teamId} onChange={(e) => setTeamId(e.target.value)} className="h-8 min-w-0 flex-[1_1_220px] text-xs">
              <option value="">{t('staffPanel.noTeam')}</option>
              {teams.map((tm) => (
                <option key={tm.id} value={tm.id}>
                  {tm.name}
                </option>
              ))}
            </NativeSelect>
            {/* 휴대폰에서 정식 채용하면 늘 '매번 묻기' (파일 수정 자동 승인은 PC에서만) */}
            <NativeSelect value={approvalMode} onChange={(e) => setApprovalMode(e.target.value as ApprovalMode)} className="phone:flex-1 h-8 min-w-36 max-w-full text-xs">
              <option value="ask">{t('staffPanel.external.approveAll')}</option>
              <option value="acceptEdits" disabled={IS_REMOTE_SCREEN}>
                {t('staffPanel.external.acceptEdits')}
              </option>
            </NativeSelect>
          </div>
          {IS_REMOTE_SCREEN && <PcOnlyState />}
          <div className="flex gap-2">
            <ConfirmButton
              variant="default"
              size="sm"
              label={t('staffPanel.external.recruit')}
              title={t('staffPanel.external.recruit')}
              desc={t('staffPanel.external.recruitConfirm', { name: staff.name })}
              confirmLabel={t('staffPanel.external.recruit')}
              onConfirm={handleRecruit}
            />
            <Button size="sm" variant="ghost" onClick={() => setIsRecruiting(false)}>
              {t('common.cancel')}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex gap-2">
          <Button size="sm" onClick={() => setIsRecruiting(true)} disabled={!staff.sessionId}>
            {t('staffPanel.external.recruit')}
          </Button>
          <ConfirmButton
            size="sm"
            className="text-muted-foreground ml-auto"
            icon={<UserMinusIcon />}
            label={t('staffPanel.external.fire')}
            title={t('staffPanel.external.fire')}
            desc={t('staffPanel.external.fireConfirm', { name: staff.name })}
            confirmLabel={t('staffPanel.external.fire')}
            isDanger
            disabled={!staff.pid}
            onConfirm={handleFire}
          />
        </div>
      )}
    </div>
  )

  return (
    <footer className="flex shrink-0 items-center gap-2 border-t px-3 pt-2 pb-3 phone:pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <Button className="h-11 min-w-0 flex-1 rounded-full phone:h-10" onClick={() => setIsOpen(true)}>
        {t('staffPanel.external.bring')}
      </Button>
      <Dialog open={isOpen} onOpenChange={setIsOpen} win={{ w: 560 }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('staffPanel.external.bring')}</DialogTitle>
            <DialogDescription>{t('staffPanel.external.bringDesc', { name: staff.name })}</DialogDescription>
          </DialogHeader>
          {bringBody}
        </DialogContent>
      </Dialog>
    </footer>
  )
}
