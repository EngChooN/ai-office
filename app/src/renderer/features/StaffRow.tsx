// 직원 목록 한 줄 (시안 report/a/staff.js sRow): 얼굴 · 이름 · 직무·팀 · 기호+글자 배지 · 지금 하는 일 한 줄 · 그 상태로 n분째
// 누르면 프로필 상세(폰은 새 화면)를 연다 — 직원 패널(대화)은 프로필의 [대화]로
// 쉬는 중인데 요금제 한도로 보류된 일이 있으면(feedback-1210 hold-A) 배지 = '⏳ 한도로 보류 · 오후 6:30 시작', 줄 아래 '보류된 일: …' + [바로 시작]
import { useMemo } from 'react'
import { useOffice } from '@/store'
import { cn } from '@/lib/utils'
import type { Staff } from '@shared/types'
import type { HeldItem } from '@shared/planHold'
import { t, tr, type TKey } from '@shared/i18n'
import { nowLine } from '@shared/staffCard'
import { currentTaskOf } from '@shared/todayQueue'
import { roleLabel } from '@shared/roleLabel'
import { formatElapsed } from '@shared/dashboard'
import { HelperChip } from '@/components/helper-badge'
import { HoldBadge, StartNowButton, useHeldOfStaff } from '@/components/hold-badge'
import { StateBadge, type Tone } from './staffPanel/parts'
import { Face, Row } from './today/parts'
import { PracticeBadge, UnreadBadge } from './StaffCard'
import { badgeKindOf, type StaffBadgeKind } from './staffView'
import { useNow } from './status'

const BADGE: Record<Exclude<StaffBadgeKind, 'held'>, { tone: Tone; label: TKey }> = {
  wait: { tone: 'wait', label: 'v3staff.badge.wait' },
  err: { tone: 'err', label: 'v3staff.badge.err' },
  work: { tone: 'info', label: 'v3staff.badge.work' },
  lead: { tone: 'info', label: 'v3staff.badge.lead' },
  net: { tone: 'wait', label: 'v3staff.badge.net' },
  rest: { tone: 'neutral', label: 'v3staff.badge.rest' },
  off: { tone: 'neutral', label: 'v3staff.badge.off' },
}

/** 기호 + 글자 상태 배지 (⏳ 확인 기다림 · ! 문제 생김 · ▶ 일하는 중 · – 쉬는 중). held = 그 직원의 한도 보류 항목(useHeldOfStaff) — 쉬는 중이면 주황 '한도로 보류' 이름표 */
export function StaffBadge({ staff, held = null }: { staff: Pick<Staff, 'status' | 'awaitingTeam' | 'approvals'>; held?: HeldItem | null }) {
  const kind = badgeKindOf(staff, !!held)
  if (kind === 'held' && held) return <HoldBadge item={held} />
  const b = BADGE[kind === 'held' ? 'rest' : kind]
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
  const heldItem = useHeldOfStaff(staff.id)
  const held = heldItem && badgeKindOf(staff, true) === 'held' ? heldItem : null
  const line = tr(nowLine(staff, task))
  const since = staff.status !== 'offline' && staff.statusSince ? formatElapsed(Math.max(0, now - staff.statusSince)) : ''
  const row = (
    <Row
      face={<Face staff={staff} />}
      title={staff.name}
      kind={kind}
      isSelected={isSelected}
      onClick={() => onSelect(staff.id)}
      badge={<StaffBadge staff={staff} held={held} />}
      meta={
        <>
          {/* 보류면 '쉬는 중이에요' 줄 대신 아래 '보류된 일' 줄 */}
          {!held && (
            <span className="min-w-0 [overflow-wrap:anywhere]">
              {line}
              {since && ` · ${since}`}
            </span>
          )}
          <HelperChip staff={staff} isShort />
          {staff.isPractice && <PracticeBadge />}
          <UnreadBadge staff={staff} />
        </>
      }
    />
  )
  if (!held) return row
  // [바로 시작]은 줄(버튼) 안에 넣을 수 없어(버튼 안 버튼) 줄 바로 아래 같은 바탕으로 잇는다 — 글은 이름 줄과 같은 들여쓰기(16 + 얼굴 32 + 12)
  return (
    <>
      {row}
      <div className={cn('text-muted-foreground phone:text-base phone:leading-6 relative flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-1 pr-4 pb-3 pl-[60px] text-xs leading-[18px]', isSelected ? 'bg-(--sel)' : 'bg-(--surface)')}>
        <span className="min-w-0 [overflow-wrap:anywhere]">{t('planHold.heldTask', { label: held.label })}</span>
        <StartNowButton item={held} size="sm" />
      </div>
    </>
  )
}
