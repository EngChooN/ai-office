// 메모에서 일을 시킬 방 (memo.md 3-5 '시킬 곳 고르기') — 화면 없이 도는 순수 함수. 시험: scripts/memoRooms.test.mts
import { findRoom, groupRoomId, labRoomId, parseRoom, roomLabs, roomTeams } from '../../../shared/chatRooms.ts'
import { t } from '../../../shared/i18n/index.ts'
import type { ChatGroup, Lab, Staff, Team } from '../../../shared/types.ts'

export interface AssignRoom {
  /** 팀 id · 'lab:<id>' · 'group:<id>' */
  room: string
  kind: 'team' | 'lab' | 'group'
  name: string
  /** 대화 화면에서 쓰는 방 제목 ('개발팀 방') */
  title: string
  /** 받을 리더 — 고용된 직원이 아니면 null (리더 없음) */
  lead: Staff | null
  /** 고를 수 없는 까닭: 리더 없음 · 리더에게 한도로 보류된 일이 있음 */
  blocked: 'noLead' | 'leadHeld' | null
}

/** 방 제목 — 완료 알림·상태 한 줄·자세히 보기·'시킨 일' 목록이 함께 쓴다. 전체 방·없어진 방·값 없음(예전 PC)은 '' */
export function memoRoomTitle(room: string | null | undefined, name: string | null | undefined): string {
  const kind = parseRoom(room)?.kind
  if (!name || !kind || kind === 'quick') return ''
  if (kind === 'team') return t('chat.room.title', { team: name })
  return kind === 'lab' ? t('chat.labRoom.title', { lab: name }) : t('chat.group.title', { name })
}

/** 시킬 수 있는 방 목록: 지난번 방 → 팀 → 프로젝트 → 여러 팀. 못 고르는 방도 제자리에 까닭과 함께 둔다. staff는 일을 받을 수 있는 고용 직원 */
export function assignRooms(x: { teams: Team[]; labs: Lab[]; groups: ChatGroup[]; staff: readonly Staff[]; heldIds: ReadonlySet<string>; last: string }): AssignRoom[] {
  const ids = [...roomTeams(x.teams).map((r) => r.id), ...roomLabs(x.labs).map((r) => labRoomId(r.id)), ...x.groups.map((r) => groupRoomId(r.id))]
  const rooms = ids.flatMap((id): AssignRoom[] => {
    const info = findRoom(id, x.teams, x.labs, x.groups)
    if (!info) return []
    const lead = x.staff.find((s) => s.id === info.leadId) ?? null
    return [{ room: id, kind: info.kind, name: info.name, title: memoRoomTitle(id, info.name), lead, blocked: !lead ? 'noLead' : x.heldIds.has(lead.id) ? 'leadHeld' : null }]
  })
  return rooms.sort((a, b) => Number(b.room === x.last) - Number(a.room === x.last))
}
