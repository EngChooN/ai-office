import type { WindowFrame } from '@/features/officeFloat'
import type { ReactNode } from 'react'
import { UsersIcon } from 'lucide-react'
import { isRoomBrowser, roomOfBrowser } from '@shared/browserView'
import { findRoom } from '@shared/chatRooms'
import { t } from '@shared/i18n'
import type { Staff } from '@shared/types'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import { Avatar } from '../StaffCard'

// 누구 브라우저인지: 단체방에서 함께 보는 방 브라우저인지, 직원 한 명이 쓰는 직원 브라우저인지 한눈에 가른다

export type BrowserOwner = { kind: 'room'; name: string } | { kind: 'staff'; name: string; staff: Staff }

/** 없어진 직원·방이면 null */
export function browserOwner(id: string, s: Pick<ReturnType<typeof useOffice.getState>, 'staff' | 'teams' | 'labs' | 'chatGroups'>): BrowserOwner | null {
  const room = roomOfBrowser(id)
  if (room === null) {
    const staff = s.staff.find((x) => x.id === id)
    return staff ? { kind: 'staff', name: staff.name, staff } : null
  }
  if (room === '') return { kind: 'room', name: t('chat.room.allName') }
  const info = findRoom(room, s.teams, s.labs, s.chatGroups ?? [])
  return info ? { kind: 'room', name: info.name } : null
}

export const ownerTitle = (o: BrowserOwner) => t(o.kind === 'room' ? 'browserView.room.title' : 'browserView.title', { name: o.name })

export function OwnerIcon({ owner, className }: { owner: BrowserOwner; className?: string }) {
  if (owner.kind === 'staff') return <Avatar avatar={owner.staff.avatar} name={owner.name} teamId={owner.staff.teamId} className={cn('size-6 shrink-0 rounded-lg', className)} />
  return (
    <span aria-hidden className={cn('bg-primary text-primary-foreground grid size-6 shrink-0 place-items-center rounded-lg', className)}>
      <UsersIcon className="size-3.5" />
    </span>
  )
}

export function OwnerBadge({ id }: { id: string }) {
  const isRoom = isRoomBrowser(id)
  return (
    <Badge variant={isRoom ? 'default' : 'outline'} className="shrink-0">
      {t(isRoom ? 'browserView.owner.room' : 'browserView.owner.staff')}
    </Badge>
  )
}

/** 브라우저 칸 맨 위 한 줄. 방은 색을 깔아 직원 것과 바로 구분된다. children: 오른쪽의 작은 상태 글. isFloating: 떠 있는 창이면 이 줄(bar)을 잡고 옮기고 오른쪽 끝에 창 단추(lights)가 선다 */
export function OwnerRow({ id, owner, children, bar, isFloating, lights }: { id: string; owner: BrowserOwner; children?: ReactNode; bar?: WindowFrame['bar']; isFloating?: boolean; lights?: ReactNode }) {
  return (
    <div data-browser-owner={owner.kind} {...bar} className={cn('flex min-w-0 items-center gap-2 border-b border-(--line) px-3 py-1.5 text-[13px] leading-5', isFloating && 'cursor-grab touch-none px-4 pt-3 pb-2 select-none active:cursor-grabbing', owner.kind === 'room' && 'bg-(--sel)')}>
      <OwnerIcon owner={owner} />
      <b className="min-w-0 truncate font-semibold" title={owner.name}>
        {owner.name}
      </b>
      <OwnerBadge id={id} />
      {children}
      {lights && <span className="ml-auto flex shrink-0">{lights}</span>}
    </div>
  )
}
