// 직원 목록 한 줄 (시안 report/a/staff.js sRow): 얼굴 · 이름 · 직무·팀 · 기호+글자 배지 · 지금 하는 일 한 줄 · 그 상태로 n분째
// 누르면 프로필 상세(폰은 새 화면)를 연다 — 직원 패널(대화)은 프로필의 [대화]로
import { useMemo } from 'react'
import { useOffice } from '@/store'
import type { Staff } from '@shared/types'
import { t, tr, type TKey } from '@shared/i18n'
import { nowLine } from '@shared/staffCard'
import { currentTaskOf } from '@shared/todayQueue'
import { roleLabel } from '@shared/roleLabel'
import { formatElapsed } from '@shared/dashboard'
import { HelperChip } from '@/components/helper-badge'
import { StateBadge, type Tone } from './staffPanel/parts'
import { Face, Row } from './today/parts'
import { PracticeBadge, UnreadBadge } from './StaffCard'
import { badgeKindOf, type StaffBadgeKind } from './staffView'
import { useNow } from './status'

const BADGE: Record<StaffBadgeKind, { tone: Tone; label: TKey }> = {
  wait: { tone: 'wait', label: 'v3staff.badge.wait' },
  err: { tone: 'err', label: 'v3staff.badge.err' },
  work: { tone: 'info', label: 'v3staff.badge.work' },
  lead: { tone: 'info', label: 'v3staff.badge.lead' },
  net: { tone: 'wait', label: 'v3staff.badge.net' },
  rest: { tone: 'neutral', label: 'v3staff.badge.rest' },
  off: { tone: 'neutral', label: 'v3staff.badge.off' },
}

/** 기호 + 글자 상태 배지 (⏳ 확인 기다림 · ! 문제 생김 · ▶ 일하는 중 · – 쉬는 중) */
export function StaffBadge({ staff }: { staff: Pick<Staff, 'status' | 'awaitingTeam' | 'approvals'> }) {
  const b = BADGE[badgeKindOf(staff)]
  return <StateBadge tone={b.tone}>{t(b.label)}</StateBadge>
}

/** 직무 · 팀 (· ★ 리더) */
export function useRoleTeam(staff: Staff): string {
  const team = useOffice((s) => s.teams.find((tm) => tm.id === staff.teamId))
  const parts = [roleLabel(staff.role)]
  if (staff.kind === 'external') parts.push(t('v3staff.external'))
  else if (team) parts.push(team.name)
  if (team && team.leadId === staff.id) parts.push(t('v3staff.lead'))
  return parts.join(' · ')
}

export function StaffRow({ staff, isSelected, onSelect }: { staff: Staff; isSelected: boolean; onSelect: (id: string) => void }) {
  const tasks = useOffice((s) => s.tasks)
  const now = useNow(60_000)
  const task = useMemo(() => (staff.kind === 'hired' ? currentTaskOf(staff, tasks) : null), [staff, tasks])
  const kind = useRoleTeam(staff)
  const line = tr(nowLine(staff, task))
  const since = staff.status !== 'offline' && staff.statusSince ? formatElapsed(Math.max(0, now - staff.statusSince)) : ''
  return (
    <Row
      face={<Face staff={staff} />}
      title={staff.name}
      kind={kind}
      isSelected={isSelected}
      onClick={() => onSelect(staff.id)}
      badge={<StaffBadge staff={staff} />}
      meta={
        <>
          <span className="min-w-0 [overflow-wrap:anywhere]">
            {line}
            {since && ` · ${since}`}
          </span>
          <HelperChip staff={staff} isShort />
          {staff.isPractice && <PracticeBadge />}
          <UnreadBadge staff={staff} />
        </>
      }
    />
  )
}
