// 살아 있는 사무실·먼저 챙기는 비서의 화면 공용 (규칙: shared/officeLife.ts)
import { create } from 'zustand'
import { showToast } from '@/lib/toast'
import { useOffice } from '@/store'
import { t } from '@shared/i18n'
import { friendlyError } from '@shared/ipcError'
import type { CareAsk, CareDone, LifeState, RepeatPlan } from '@shared/officeLife'
import { errorText } from '../orgGroup'
import { WEEKDAY_KEYS } from '../schedule/scheduleView'

const EMPTY: LifeState = { talks: [], words: [], ask: null, done: [] }
/** 옛 PC에 연결한 화면에는 없다 */
export const useLife = () => useOffice((s) => s.life ?? EMPTY)
export const nameOf = (staffId: string | null) => useOffice.getState().staff.find((s) => s.id === staffId)?.name ?? ''

interface LifeUi {
  talkId: string | null
  wordId: string | null
  isStoryOpen: boolean
  isCompanyOpen: boolean
  /** 말로 적어 직원·팀 준비하기를 바로 연 창 */
  isTeamOpen: boolean
  /** 칭찬받은 직원 — 3D 사무실에서 기뻐한다 */
  cheer: { staffId: string; n: number } | null
}
export const useLifeUi = create<LifeUi>(() => ({ talkId: null, wordId: null, isStoryOpen: false, isCompanyOpen: false, isTeamOpen: false, cheer: null }))
export const openTalk = (talkId: string) => useLifeUi.setState({ talkId })
export const openWord = (wordId: string) => useLifeUi.setState({ wordId })
export const openStory = () => useLifeUi.setState({ isStoryOpen: true })
export const openTeamAsk = () => useLifeUi.setState({ isTeamOpen: true })
export const openCompany = () => useLifeUi.setState({ isCompanyOpen: true })

/** '매일' · '평일마다' · '매주 월요일' */
export function everyText({ weekdays }: RepeatPlan): string {
  if (weekdays.length === 7) return t('life.every.day')
  if (weekdays.length === 5 && !weekdays.includes(0) && !weekdays.includes(6)) return t('life.every.weekdays')
  return t('life.every.on', { days: weekdays.map((d) => t(WEEKDAY_KEYS[d])).join('·') })
}

/** main이 왜 못 했는지 알려 주면 그 말, 아니면 다시 눌러 달라는 말 */
export const tellFail = (e: unknown) => showToast({ kind: 'err', title: friendlyError(errorText(e), t('life.word.failed')).text })

export function askText(x: CareAsk): string {
  if (x.kind === 'story') return t('life.ask.story')
  if (x.kind === 'repeat') return t('life.ask.repeat', { when: x.plan ? everyText(x.plan) : '', title: x.title })
  return t(x.kind === 'next' ? 'life.ask.next' : 'life.ask.stuck', { title: x.title, name: nameOf(x.staffId) })
}
export async function answerAsk(x: CareAsk, isYes: boolean) {
  if (isYes && x.kind === 'story') openStory()
  try {
    await window.office.careAct(x.id, isYes ? 'yes' : 'no')
  } catch (e) {
    return tellFail(e)
  }
  if (!isYes || x.kind === 'story') return
  const name = nameOf(x.staffId)
  const title = x.kind === 'repeat' ? t('life.ask.did.repeat', { when: x.plan ? everyText(x.plan) : '', time: x.plan?.time ?? '' }) : t(x.kind === 'next' ? 'life.ask.did.next' : 'life.ask.did.stuck', { name })
  showToast({ kind: 'ok', title, desc: x.title })
}

export function doneText(x: CareDone): { title: string; why: string } {
  const v = { text: x.text, name: nameOf(x.staffId), when: x.plan ? everyText(x.plan) : '', time: x.plan?.time ?? '' }
  return { title: t(`life.done.${x.kind}`, v), why: t(x.kind === 'remember' && !x.isNoticed ? 'life.done.remember.said' : `life.done.${x.kind}.why`, v) }
}
export async function undoDone(x: CareDone) {
  try {
    await window.office.careAct(x.id, 'undo')
    showToast({ kind: 'ok', title: t('life.done.undone'), desc: doneText(x).title })
  } catch (e) {
    tellFail(e)
  }
}
