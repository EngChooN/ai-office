// 회의 화면이 쓰는 계산 (시안 report/a/meeting.js) — 목록 나누기·거르기·발언 수. 화면 글자는 넣지 않는다
import { isMeetingLive, type Meeting, type MeetingDecision, type Staff } from '@shared/types'
import { needsOutcome } from '@shared/meetingOutcome'
import { decisionView } from '@shared/meetingDecisions'

/** '지금' 탭 한 줄: decision = 결정 요청 · pick = 결과 고르기 · working = 결과 처리 중 · live = 진행 중 */
export type NowKind = 'decision' | 'pick' | 'working' | 'live'
export interface NowRow {
  key: string
  kind: NowKind
  meeting: Meeting
}

/** 대표의 답을 기다리는 결정 (없으면 undefined) */
export const pendingDecision = (m: Meeting): MeetingDecision | undefined => (m.decisions ?? []).find((d) => decisionView(d, m).state === 'pending')

/** 결과를 처리하는 중 (두 창·연타 막기 상태) */
export const isOutcomeWorking = (m: Pick<Meeting, 'outcome'>) => m.outcome?.state === 'working'

/** '지금' 탭: 처리 대기(결정 요청·결과 고르기·처리 중) + 진행 중. 진행 중 회의에 결정 요청이 있으면 두 묶음에 모두 보인다 (시안 waiting) */
export function nowRows(meetings: Meeting[]): { wait: NowRow[]; run: NowRow[] } {
  const wait: NowRow[] = []
  const run: NowRow[] = []
  const byNew = [...meetings].sort((a, b) => b.createdAt - a.createdAt)
  for (const m of byNew) {
    if (isMeetingLive(m)) {
      if (pendingDecision(m)) wait.push({ key: `decision:${m.id}`, kind: 'decision', meeting: m })
      run.push({ key: `live:${m.id}`, kind: 'live', meeting: m })
    } else if (needsOutcome(m)) wait.push({ key: `pick:${m.id}`, kind: 'pick', meeting: m })
    else if (isOutcomeWorking(m)) wait.push({ key: `working:${m.id}`, kind: 'working', meeting: m })
  }
  return { wait, run }
}

/** '지난 회의' 탭: 결과를 고른(또는 고를 것 없는) 끝난 회의, 최근 것부터 */
export const pastMeetings = (meetings: Meeting[]) => meetings.filter((m) => !isMeetingLive(m) && !needsOutcome(m) && !isOutcomeWorking(m)).sort((a, b) => b.createdAt - a.createdAt)

/** 이 회의가 '지금' 탭에 있는지 */
export const isNowMeeting = (m: Meeting) => isMeetingLive(m) || needsOutcome(m) || isOutcomeWorking(m)

export type PeriodFilter = 'all' | 'week' | 'month'
export type ResultFilter = 'all' | 'plan' | 'artifact' | 'skipped' | 'stopped'

/** 지난 회의의 결과 종류 (outcome이 없는 예전 회의는 'none') */
export function pastResult(m: Meeting): Exclude<ResultFilter, 'all'> | 'none' {
  if (m.status === 'stopped' || m.status === 'failed') return 'stopped'
  const s = m.outcome?.state
  return s === 'plan' || s === 'artifact' || s === 'skipped' ? s : 'none'
}

const DAY = 24 * 60 * 60 * 1000

/** 지난 회의 찾기·거르기: 주제·참석자 이름, 기간(최근 7일·이번 달), 결과, 팀(참석자 중 그 팀 직원이 있으면) */
export function filterPast(list: Meeting[], o: { query: string; period: PeriodFilter; result: ResultFilter; teamId: string; staff: Pick<Staff, 'id' | 'name' | 'teamId'>[]; now: number }) {
  const q = o.query.trim().toLowerCase()
  const monthStart = new Date(new Date(o.now).getFullYear(), new Date(o.now).getMonth(), 1).getTime()
  const byId = new Map(o.staff.map((s) => [s.id, s]))
  return list.filter((m) => {
    if (o.period === 'week' && m.createdAt < o.now - 7 * DAY) return false
    if (o.period === 'month' && m.createdAt < monthStart) return false
    if (o.result !== 'all' && pastResult(m) !== o.result) return false
    if (o.teamId && !m.participantIds.some((id) => byId.get(id)?.teamId === o.teamId)) return false
    if (!q) return true
    const names = m.participantIds.map((id) => byId.get(id)?.name ?? m.messages.find((x) => x.staffId === id)?.name ?? '')
    return [m.topic, ...names].some((x) => x.toLowerCase().includes(q))
  })
}

/** 사람별 발언 수 */
export function speechCounts(m: Pick<Meeting, 'messages'>): Map<string, number> {
  const out = new Map<string, number>()
  for (const msg of m.messages) if (msg.staffId) out.set(msg.staffId, (out.get(msg.staffId) ?? 0) + 1)
  return out
}

/** 회의 시간(ms): 시작부터 마지막 발언까지 (발언이 없으면 0) */
export function meetingSpan(m: Pick<Meeting, 'createdAt' | 'messages'>): number {
  const last = m.messages.at(-1)?.ts
  return last && last > m.createdAt ? last - m.createdAt : 0
}

/** 회의록의 주제 수: 마크다운 제목(#) 줄 */
export const minutesTopics = (summary: string): number => summary.split('\n').filter((l) => /^#{1,4}\s+\S/.test(l.trim())).length
