// 앱 창 밖 확인 창·알림 문구 (시안 report/a/desktop.js tray-actions·stop-all·link-open) — electron 없이 만들어 테스트한다
// 띄우는 건 index.ts·artifacts.ts

import type { OfficeSnapshot, Staff } from '../shared/types'
import { isAwaitingTeam } from '../shared/delegation.ts'
import { t } from '../shared/i18n/index.ts'

export const QUICK_TASK_TITLE_MAX = 80
export const QUICK_TASK_DETAIL_MAX = 4000
const PREVIEW_LINES = 5
const PREVIEW_CHARS = 600
const URL_MAX = 64
const URL_TAIL_MAX = 32

const bullets = (lines: string[]) => lines.map((l) => `• ${l}`).join('\n')

/** '복사한 글로 할 일 만들기': 첫 줄 = 제목, 나머지 = 내용. 글이 없으면 null */
export function quickTaskDialog(clip: string) {
  const text = clip.trim()
  const [first = '', ...rest] = text.split('\n')
  if (!first.trim()) return null
  const title = first.trim().slice(0, QUICK_TASK_TITLE_MAX)
  const detail = rest.join('\n').trim().slice(0, QUICK_TASK_DETAIL_MAX)
  const lines = text.split('\n')
  let preview = lines.slice(0, PREVIEW_LINES).join('\n')
  const isCut = lines.length > PREVIEW_LINES || preview.length > PREVIEW_CHARS
  if (preview.length > PREVIEW_CHARS) preview = preview.slice(0, PREVIEW_CHARS)
  return {
    title,
    detail,
    message: t('dialog.clipboardTask'),
    dialogDetail: [t('dialog.taskTitle', { title }), `${t('dialog.taskCopied')}\n${preview}${isCut ? '…' : ''}`, t('dialog.taskOwner')].join('\n\n'),
  }
}

/** 모두 멈추기가 멈추는 직원 (office.stopAllWork와 같은 기준: 고용 직원 중 일하는 중·확인 기다림·인터넷 기다림) */
export const stoppable = (snap: OfficeSnapshot): Staff[] => snap.staff.filter((s) => s.kind === 'hired' && (s.status === 'working' || s.status === 'waiting' || s.status === 'netWait'))

/** '모든 일 멈추기…' 확인 창: 멈출 것 점 목록 */
export function stopAllDialog(snap: OfficeSnapshot) {
  const n = stoppable(snap).length
  const isAutoOn = snap.autoApprove.config.mode !== 'off'
  return {
    message: t('dialog.stopAllAsk'),
    detail: bullets([t('dialog.stopAllStaff', { n }), ...(isAutoOn ? [t('dialog.stopAllAuto')] : []), t('dialog.stopAllKeep'), t('dialog.stopAllRedo')]),
  }
}

/** 멈춘 뒤 알림: '모든 일을 멈췄어요' / '직원 4명 · 자동 승인 꺼짐' */
export function stopAllResult(stopped: number, autoWasOn: boolean) {
  const body = [stopped ? t('notify.stopped', { n: stopped }) : t('notify.nothingToStop'), ...(autoWasOn ? [t('notify.autoAlsoOff')] : [])].join(' · ')
  return { title: t('notify.stopAllTitle'), body }
}

/** '새 버전 받기' 확인 창: 지금 버전 + 다시 열 때 일어나는 일 */
export function updateDialog(version: string, current: string, snap: OfficeSnapshot, isPhoneOn: boolean) {
  // 백그라운드 작업도 다시 열면 끊기니 함께 센다
  const working = snap.staff.filter((s) => s.kind === 'hired' && (s.status === 'working' || isAwaitingTeam(s)))
  const names = working.slice(0, 3).map((s) => s.name).join(', ') + (working.length > 3 ? '…' : '')
  const lines = [working.length ? t('dialog.updateWorking', { n: working.length, names }) : t('dialog.updateNoWork'), ...(isPhoneOn ? [t('dialog.updatePhone')] : [])]
  return { message: t('dialog.updateAsk', { version }), detail: `${t('dialog.updateCurrent', { current })}\n\n${t('dialog.updateAfter')}\n${bullets(lines)}` }
}

/** 링크 주소를 가운데 생략해 짧게: 'https://drive.example.co.kr/share/…/landing-final.html'. 주인 주소(호스트)는 늘 다 보인다 */
export function shortUrl(url: string): string {
  if (url.length <= URL_MAX) return url
  let u: URL
  try {
    u = new URL(url)
  } catch {
    return `${url.slice(0, URL_MAX - URL_TAIL_MAX - 1)}…${url.slice(-URL_TAIL_MAX)}`
  }
  const origin = `${u.protocol}//${u.host}`
  const segs = u.pathname.split('/').filter(Boolean)
  const lastRaw = segs.pop() ?? ''
  const last = lastRaw.length > URL_TAIL_MAX ? `…${lastRaw.slice(-URL_TAIL_MAX)}` : lastRaw
  const extra = u.search || u.hash ? '?…' : ''
  const head = segs[0] ? `/${segs[0]}` : ''
  const mid = segs.length > 1 ? '/…' : ''
  const full = `${origin}${head}${mid}/${last}${extra}`
  if (full.length <= URL_MAX + 8 || !head) return full
  return `${origin}/…/${last}${extra}`
}

/** 결과물 안 링크 열기 확인 창 */
export function linkDialog(url: string) {
  return { message: t('artifact.link.confirm'), detail: `${shortUrl(url)}\n\n${t('artifact.link.warn')}` }
}
