// 말로 적어 만들기(팀·프로젝트) 확인 화면의 사람들: 보이기·고치기·빼기, 그리고 실제로 직원 추가하기
import type { Dispatch, SetStateAction } from 'react'
import { PencilIcon, XIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { IS_REMOTE_SCREEN } from '@/shell'
import { useOffice } from '@/store'
import { defaultProvider } from '@shared/engineModel'
import { t } from '@shared/i18n'
import { encodeChoice } from '@shared/look'
import { fitChoice, randomChoice, roleChoice } from '@shared/pixelLabLook'
import { roleLabel } from '@shared/roleLabel'
import type { TeamDraftMember } from '@shared/teamDraft'
import { hireDefaults } from '@shared/tokenSaving'
import { newStaffApprovalMode, type Staff } from '@shared/types'
import { GuideAi } from './GuideAi'
import { Face, StatusBadge } from './today/parts'

/** 확인 화면의 한 사람. madeId = 이미 만든(또는 넣은) 직원 — 다시 눌러도 또 만들지 않는다 */
export interface Person extends TeamDraftMember {
  key: string
  avatar: number
  madeId: string | null
}
type SetPeople = Dispatch<SetStateAction<Person[]>>

export const toMember = ({ staffId, name, role, duty, guide }: Person): TeamDraftMember => ({ staffId, name, role, duty, guide })
/** prev: 고치기 전 사람들 — 그대로 남은 사람은 얼굴도 그대로 둔다 */
export const toPeople = (members: readonly TeamDraftMember[], staff: readonly Staff[], prev: readonly Person[]): Person[] =>
  members.map((m) => ({
    ...m,
    key: crypto.randomUUID(),
    avatar: staff.find((s) => s.id === m.staffId)?.avatar ?? prev.find((p) => p.name === m.name && p.role === m.role)?.avatar ?? encodeChoice(fitChoice({ ...randomChoice(m.role), ...roleChoice(m.role) })),
    madeId: null,
  }))

/** 새 사람은 고용하고 지금 있는 직원은 팀에만 넣는다(팀이 있을 때). 만든 사람은 바로 적어 두어 중간에 실패해도 나머지만 이어서 한다 */
export async function addPeople(people: readonly Person[], teamId: string | null, status: Parameters<typeof defaultProvider>[0], setPeople: SetPeople): Promise<string[]> {
  const { settings } = useOffice.getState()
  const provider = defaultProvider(status)
  const ids: string[] = []
  for (const p of people) {
    let made = p.madeId
    if (!made && p.staffId) {
      if (teamId) await window.office.updateStaff(p.staffId, { teamId })
      made = p.staffId
    } else if (!made) {
      const hired = await window.office.hire({
        name: p.name.trim(),
        role: p.role.trim(),
        avatar: p.avatar,
        provider,
        model: 'default',
        ...hireDefaults(settings.tokenSaverMode, provider),
        cwd: settings.defaultCwd,
        systemPrompt: p.guide.trim(),
        approvalMode: newStaffApprovalMode(IS_REMOTE_SCREEN),
        teamId,
      })
      made = hired.id
    }
    ids.push(made)
    const doneId = made
    setPeople((list) => list.map((x) => (x.key === p.key ? { ...x, madeId: doneId } : x)))
  }
  return ids
}

export function DraftPeople({ people, setPeople, isBusy, hasLead, editing, setEditing }: { people: Person[]; setPeople: SetPeople; isBusy: boolean; /** 첫 사람에게 '리더' 표시 */ hasLead: boolean; editing: string | null; setEditing: (key: string | null) => void }) {
  const patch = (key: string, next: Partial<Person>) => setPeople((list) => list.map((p) => (p.key === key ? { ...p, ...next } : p)))
  return (
    <>
      {people.map((p, i) => {
      const isOpen = editing === p.key
      const canEdit = !p.staffId && !p.madeId && !isBusy
      return (
        <div key={p.key} className="flex min-w-0 flex-col gap-3 rounded-(--r-in) bg-(--surface-2) p-3">
          <div className="flex min-w-0 items-center gap-3">
            <Face staff={{ avatar: p.avatar, name: p.name, teamId: null }} size={48} />
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-1.5">
                <b className="phone:text-base text-sm leading-5 [overflow-wrap:anywhere]">{p.name}</b>
                <span className="text-muted-foreground phone:text-base text-xs">{roleLabel(p.role)}</span>
                {i === 0 && hasLead && people.length > 1 && <StatusBadge tone="info">{t('aiTeam.lead')}</StatusBadge>}
                {p.madeId ? <StatusBadge tone="ok">{t('aiTeam.added')}</StatusBadge> : p.staffId && <StatusBadge tone="neutral">{t('aiTeam.existing')}</StatusBadge>}
              </span>
              <span className="phone:text-base block text-[13px] leading-5 [overflow-wrap:anywhere]">{p.duty}</span>
            </span>
            {canEdit && (
              <Button size="sm" variant="ghost" aria-expanded={isOpen} onClick={() => setEditing(isOpen ? null : p.key)}>
                <PencilIcon /> {t(isOpen ? 'aiTeam.editDone' : 'aiTeam.edit')}
              </Button>
            )}
            {!p.madeId && !isBusy && people.length > 1 && (
              <Button size="icon" variant="ghost" aria-label={t('aiTeam.remove', { name: p.name })} onClick={() => setPeople((list) => list.filter((x) => x.key !== p.key))}>
                <XIcon />
              </Button>
            )}
          </div>
          {isOpen && canEdit && (
            <div className="flex min-w-0 flex-col gap-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <span className="flex min-w-0 flex-col gap-1.5">
                  <Label htmlFor={`ai-name-${p.key}`}>{t('aiTeam.name')}</Label>
                  <Input id={`ai-name-${p.key}`} value={p.name} maxLength={40} onChange={(e) => patch(p.key, { name: e.target.value })} />
                </span>
                <span className="flex min-w-0 flex-col gap-1.5">
                  <Label htmlFor={`ai-role-${p.key}`}>{t('aiTeam.role')}</Label>
                  <Input id={`ai-role-${p.key}`} value={p.role} maxLength={40} onChange={(e) => patch(p.key, { role: e.target.value })} />
                </span>
              </div>
              <span className="flex min-w-0 flex-col gap-1.5">
                <Label htmlFor={`ai-guide-${p.key}`}>{t('aiTeam.guide')}</Label>
                <Textarea id={`ai-guide-${p.key}`} value={p.guide} maxLength={8000} onChange={(e) => patch(p.key, { guide: e.target.value })} className="max-h-60 min-h-28" />
                <span className="text-muted-foreground phone:text-base text-xs">{t('aiTeam.guide.note')}</span>
                <GuideAi role={p.role} guide={p.guide} onApply={(guide) => patch(p.key, { guide })} />
              </span>
            </div>
          )}
        </div>
      )
    })}
    </>
  )
}
