import { useMemo, useState } from 'react'
import { CheckIcon, PlusIcon, RotateCcwIcon, StarIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useOffice } from '@/store'
import { cn } from '@/lib/utils'
import { useHeld } from '@/lib/motion'
import { GROUP_NAME_MAX, groupRoomId, groupRoomMembers, roomLabs, roomMembers, roomTeams } from '@shared/chatRooms'
import { TEAM_COLORS, type Staff } from '@shared/types'
import { t } from '@shared/i18n'
import { ipcErrorText } from '@shared/ipcError'
import { roleLabel } from '@shared/roleLabel'
import { countsAsStaff } from '@shared/quickChat'
import { Avatar } from './StaffCard'
import { FriendlyError } from './ErrorDetail'
import { Adv, FailBox } from './talkKit'

/** 방에 들어올 사람 미리보기에 펼쳐 두는 수 */
const PEOPLE_SHOWN = 6
/** 방 색 고르기 (시안 5개) */
const ROOM_COLORS = TEAM_COLORS.slice(0, 5)

/**
 * 단체방 만들기 (시안 dlg-team room-new): 한 팀을 고르면 그 팀 리더가 방의 리더가 된다(대표가 말하면 리더가 기획하고 나눈다).
 * 다른 팀·프로젝트 부르기와 방 색은 접힌 '추가 선택'. 리더 없는 팀은 고를 수 없다. 방은 대화를 모으는 곳일 뿐 결재 규칙은 그대로
 */
export function ChatGroupDialog() {
  // 닫힘 움직임 동안 그려 두고, 다 닫힌 뒤 지워 다음에 열 때 새로 시작한다 (29절)
  const { held, isOpen } = useHeld(useOffice((s) => s.isChatGroupDialogOpen))
  const setOpen = useOffice((s) => s.setChatGroupDialogOpen)
  if (!held) return null
  return (
    <Dialog open={isOpen} onOpenChange={(o) => !o && setOpen(false)}>
      <DialogContent className="max-w-[560px]">
        <GroupForm onClose={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  )
}

function GroupForm({ onClose }: { onClose: () => void }) {
  const allTeams = useOffice((s) => s.teams)
  const allLabs = useOffice((s) => s.labs)
  const staff = useOffice((s) => s.staff)
  const groupCount = useOffice((s) => s.chatGroups?.length ?? 0)
  const openChatRoom = useOffice((s) => s.openChatRoom)
  const teams = useMemo(() => roomTeams(allTeams), [allTeams])
  const labs = useMemo(() => roomLabs(allLabs), [allLabs])
  const hired = useMemo(() => staff.filter((s) => s.kind === 'hired' && countsAsStaff(s)), [staff])
  const leadOf = (teamId: string) => {
    const team = teams.find((x) => x.id === teamId)
    return team?.leadId ? hired.find((s) => s.id === team.leadId) : undefined
  }
  const [leadTeamId, setLeadTeamId] = useState<string | null>(() => teams.find((x) => leadOf(x.id))?.id ?? null)
  const [name, setName] = useState('')
  const [color, setColor] = useState<string>(ROOM_COLORS[groupCount % ROOM_COLORS.length])
  const [teamIds, setTeamIds] = useState<string[]>([])
  const [labIds, setLabIds] = useState<string[]>([])
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState('')
  const leadTeam = teams.find((x) => x.id === leadTeamId)
  const lead = leadTeamId ? leadOf(leadTeamId) : undefined
  const invitedTeams = teamIds.filter((id) => id !== leadTeamId)
  const people: Staff[] = useMemo(() => {
    if (!leadTeam) return []
    const list = groupRoomMembers({ teams: teams.filter((x) => x.id === leadTeam.id || invitedTeams.includes(x.id)), labs: labs.filter((x) => labIds.includes(x.id)) }, hired)
    return [...list.filter((s) => s.id === lead?.id), ...list.filter((s) => s.id !== lead?.id)]
  }, [leadTeam, teams, invitedTeams, labs, labIds, hired, lead])
  const toggle = (list: string[], set: (v: string[]) => void, id: string) => set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id])

  const handleCreate = async () => {
    if (!leadTeamId) return
    setIsSaving(true)
    setError('')
    try {
      const group = await window.office.createChatGroup({ name: name.trim(), color, teamIds: [leadTeamId, ...invitedTeams], labIds, leadTeamId })
      openChatRoom(groupRoomId(group.id))
      onClose()
    } catch (e) {
      setError(ipcErrorText(e, t('talk.newRoom.failDesc')))
    } finally {
      setIsSaving(false)
    }
  }

  const option = (teamId: string) => {
    const team = teams.find((x) => x.id === teamId)!
    const teamLead = leadOf(teamId)
    const count = roomMembers(team, hired).filter((s) => s.id !== teamLead?.id).length
    const isOn = leadTeamId === teamId
    return (
      <button
        key={teamId}
        type="button"
        role="radio"
        aria-checked={isOn}
        disabled={!teamLead}
        onClick={() => {
          setLeadTeamId(teamId)
          setTeamIds((v) => v.filter((x) => x !== teamId))
        }}
        className={cn('flex min-w-0 items-start gap-2.5 rounded-in p-3 text-left disabled:cursor-not-allowed', isOn ? 'bg-surface shadow-[inset_0_0_0_2px_var(--primary)]' : 'bg-surface-2')}
      >
        <span className={cn('mt-px flex size-5 shrink-0 items-center justify-center rounded-full border-2', isOn ? 'border-primary bg-primary' : 'border-input')}>{isOn && <span className="bg-surface size-2 rounded-full" />}</span>
        <span className="flex min-w-0 flex-1 flex-col">
          <b className="text-sm leading-5 [overflow-wrap:anywhere] max-md:text-base max-md:leading-6">{team.name}</b>
          <span className="text-muted-foreground text-xs leading-[18px] max-md:text-sm">{teamLead ? t('talk.newRoom.teamLead', { name: teamLead.name, count }) : t('talk.newRoom.teamNoLead', { count: roomMembers(team, hired).length })}</span>
          {!teamLead && <span className="text-wait text-xs leading-[18px] max-md:text-sm">{t('talk.newRoom.needLead')}</span>}
        </span>
      </button>
    )
  }
  const check = (id: string, label: string, sub: string, isOn: boolean, onToggle: () => void) => (
    <button key={id} type="button" role="checkbox" aria-checked={isOn} onClick={onToggle} className="bg-surface flex min-w-0 items-start gap-2.5 rounded-in p-3 text-left">
      <span className={cn('flex size-[22px] shrink-0 items-center justify-center rounded-md border-2', isOn ? 'border-primary bg-primary text-primary-foreground' : 'border-input')}>{isOn && <CheckIcon className="size-3.5" strokeWidth={3} />}</span>
      <span className="flex min-w-0 flex-1 flex-col">
        <b className="text-sm leading-5 [overflow-wrap:anywhere] max-md:text-base">{label}</b>
        <span className="text-muted-foreground text-xs max-md:text-sm">{sub}</span>
      </span>
    </button>
  )
  const others = teams.filter((x) => x.id !== leadTeamId)

  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-1.5">
          <PlusIcon className="size-5" />
          {t('talk.newRoom.title')}
        </DialogTitle>
        <DialogDescription>{t('talk.newRoom.desc')}</DialogDescription>
      </DialogHeader>
      <div className="flex min-w-0 flex-col gap-4">
        <div>
          <div className="text-muted-foreground mb-1.5 text-xs font-semibold max-md:text-sm">{t('talk.newRoom.which')}</div>
          {teams.length === 0 ? (
            <p className="text-muted-foreground m-0 text-sm">{t('talk.newRoom.noTeam')}</p>
          ) : (
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2" role="radiogroup" aria-label={t('talk.newRoom.which')}>
              {teams.map((x) => option(x.id))}
            </div>
          )}
        </div>
        {leadTeam && (
          <div>
            <div className="text-muted-foreground mb-1.5 text-xs font-semibold max-md:text-sm">{t('talk.newRoom.people')}</div>
            <div className="bg-surface-2 rounded-in">
              {people.slice(0, PEOPLE_SHOWN).map((s) => (
                <div key={s.id} className="border-line flex min-h-[52px] flex-wrap items-center gap-2.5 border-t px-3 py-2 first:border-t-0">
                  <Avatar avatar={s.avatar} name={s.name} teamId={s.teamId} className="size-8 rounded-full" />
                  <span className="flex min-w-0 flex-[1_1_160px] flex-col">
                    <b className="text-sm leading-5 font-semibold max-md:text-base">{s.name}</b>
                    <span className="text-muted-foreground text-xs max-md:text-sm">{[roleLabel(s.role), s.id === lead?.id ? t('talk.newRoom.leadRole') : t('talk.newRoom.memberRole')].filter(Boolean).join(' · ')}</span>
                  </span>
                  {s.id === lead?.id && (
                    <Badge variant="info">
                      <StarIcon className="fill-current" />
                      {t('talk.lead')}
                    </Badge>
                  )}
                </div>
              ))}
              {people.length > PEOPLE_SHOWN && <p className="text-muted-foreground border-line m-0 border-t px-3 py-2 text-xs">{t('talk.members.more', { count: people.length - PEOPLE_SHOWN })}</p>}
            </div>
          </div>
        )}
        <label className="flex flex-col gap-1">
          <span className="text-muted-foreground text-xs font-semibold max-md:text-sm">{t('chat.group.name')}</span>
          <Input value={name} maxLength={GROUP_NAME_MAX} placeholder={leadTeam ? leadTeam.name : ''} onChange={(e) => setName(e.target.value)} />
          <span className="text-muted-foreground text-xs max-md:text-sm">{t('talk.newRoom.nameHelp')}</span>
        </label>
        <Adv label={t('talk.newRoom.extra')} note={t('talk.newRoom.extraNote')}>
          <p className="m-0 text-xs max-md:text-sm">{t('talk.newRoom.inviteDesc', { team: leadTeam?.name ?? '' })}</p>
          {others.length + labs.length > 0 ? (
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
              {others.map((x) => check(x.id, x.name, t('chat.group.peopleCount', { count: roomMembers(x, hired).length }), teamIds.includes(x.id), () => toggle(teamIds, setTeamIds, x.id)))}
              {labs.map((x) => check(x.id, t('talk.newRoom.project', { name: x.name }), t('chat.group.peopleCount', { count: groupRoomMembers({ teams: [], labs: [x] }, hired).length }), labIds.includes(x.id), () => toggle(labIds, setLabIds, x.id)))}
            </div>
          ) : (
            <p className="text-muted-foreground m-0 text-xs">{t('talk.newRoom.noOthers')}</p>
          )}
          <div>
            <div className="text-muted-foreground mb-1.5 text-xs font-semibold max-md:text-sm">{t('talk.newRoom.color')}</div>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t('talk.newRoom.color')}>
              {ROOM_COLORS.map((c, i) => (
                <button key={c} type="button" role="radio" aria-checked={color === c} aria-label={t('talk.newRoom.colorN', { n: i + 1 })} onClick={() => setColor(c)} className="flex size-8 items-center justify-center rounded-full text-white max-md:size-12" style={{ background: c }}>
                  {color === c && <CheckIcon className="size-4" strokeWidth={3} />}
                </button>
              ))}
            </div>
          </div>
        </Adv>
        {leadTeam && lead && (
          <div className="flex flex-wrap items-center gap-2 text-[13px] leading-5 max-md:text-base">
            <Badge variant="ok">
              <CheckIcon />
              {leadTeam.name}
            </Badge>
            <span>{t('talk.newRoom.summary', { count: people.length, name: lead.name })}</span>
          </div>
        )}
        <p className="text-muted-foreground m-0 text-xs max-md:text-sm">{t('talk.newRoom.rules')}</p>
        {error && (
          <FailBox title={t('talk.newRoom.fail')} actions={<Button size="sm" disabled={isSaving} onClick={() => void handleCreate()}><RotateCcwIcon />{t('talk.quick.retry')}</Button>}>
            <FriendlyError error={error} fallback={t('talk.newRoom.failDesc')} />
          </FailBox>
        )}
      </div>
      <DialogFooter className="items-center">
        <Button variant="outline" className="sm:mr-auto" onClick={onClose}>
          {t('common.cancel')}
        </Button>
        <Button onClick={() => void handleCreate()} disabled={!leadTeam || !lead || isSaving}>
          {isSaving ? t('approval.processing') : t('chat.group.create')}
        </Button>
      </DialogFooter>
    </>
  )
}
