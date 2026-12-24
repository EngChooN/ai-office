// 회의 중 대표에게 온 결정 요청 상자 (시안 meeting.js .meeting-dec) — 선택지 고르기 + 직접 답하기 + [답변 보내기][직원에게 맡기기].
// 폰은 두 버튼이 상세 아래 고정 줄로 가므로 상태(useAsk)를 상세가 들고 상자와 고정 줄에 같이 넘긴다
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import type { Meeting, MeetingDecision } from '@shared/types'
import { t } from '@shared/i18n'
import { fmtDur } from '../today/parts'

export type Ask = ReturnType<typeof useAsk>

export function useAsk(meeting: Meeting, decision: MeetingDecision | undefined) {
  const [pick, setPick] = useState<string | null>(null)
  const [custom, setCustom] = useState('')
  const [isSending, setIsSending] = useState(false)
  // 결정이 바뀌면(다음 질문) 고른 값을 비운다
  const [forId, setForId] = useState(decision?.id)
  if (forId !== decision?.id) {
    setForId(decision?.id)
    setPick(null)
    setCustom('')
  }
  const send = async (text: string) => {
    if (!decision) return
    setIsSending(true)
    try {
      await window.office.answerMeetingDecision(meeting.id, decision.id, text)
    } catch {
      showToast({ kind: 'err', title: t('v3meet.ask.failed'), desc: meeting.topic })
    } finally {
      setIsSending(false)
    }
  }
  const answer = custom.trim() || pick || ''
  return {
    decision,
    pick,
    setPick,
    custom,
    setCustom,
    isSending,
    canSend: answer !== '' && !isSending,
    sendAnswer: () => void send(answer),
    delegate: () => void send(''),
  }
}

/** 답 버튼 두 개 (PC는 상자 안, 폰은 아래 고정 줄) */
export function AskButtons({ ask, size }: { ask: Ask; size?: 'lg' }) {
  return (
    <>
      <Button variant="secondary" size={size} disabled={ask.isSending} onClick={ask.delegate}>
        {t('v3meet.ask.delegate')}
      </Button>
      <Button size={size} disabled={!ask.canSend} onClick={ask.sendAnswer}>
        {ask.isSending ? t('v3meet.busy') : t('v3meet.ask.send')}
      </Button>
    </>
  )
}

export function MeetingAsk({ ask, now, chairName }: { ask: Ask; now: number; chairName: string }) {
  const d = ask.decision
  if (!d) return null
  return (
    <div role="group" aria-label={t('v3meet.ask.label')} className="flex min-w-0 flex-col gap-2.5 rounded-(--r-card) bg-(--wait-bg) p-3.5">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="phone:text-base m-0 text-[15px] leading-[22px] font-bold text-(--wait)">{t('v3meet.ask.title', { name: d.askedByName })}</h3>
        <span className="text-muted-foreground phone:text-base text-xs">{t('v3meet.ask.waiting', { dur: fmtDur(now - d.ts) })}</span>
      </div>
      <div className="phone:text-base text-sm leading-[22px] [overflow-wrap:anywhere] whitespace-pre-wrap select-text">{d.question}</div>
      {d.options.length > 0 && (
        <div role="radiogroup" aria-label={t('v3meet.ask.options')} className="flex flex-col gap-2">
          {d.options.map((o) => {
            const isOn = ask.pick === o && !ask.custom.trim()
            return (
              <button
                key={o}
                type="button"
                role="radio"
                aria-checked={isOn}
                onClick={() => {
                  ask.setPick(o)
                  ask.setCustom('')
                }}
                className={cn(
                  'phone:min-h-12 phone:text-base flex min-h-11 min-w-0 items-start gap-2.5 rounded-(--r-in) bg-(--surface) px-3 py-2.5 text-left text-sm leading-5 focus-visible:outline-3 focus-visible:outline-(--focus) focus-visible:outline-solid',
                  isOn && 'bg-(--sel) shadow-[inset_0_0_0_2px_var(--primary)]',
                )}
              >
                <span aria-hidden className={cn('mt-0.5 size-[18px] shrink-0 rounded-full border-2 border-(--input) bg-(--surface)', isOn && 'border-[5px] border-primary')} />
                <span className="min-w-0 [overflow-wrap:anywhere]">{o}</span>
              </button>
            )
          })}
        </div>
      )}
      <label className="flex flex-col gap-1.5">
        <span className="phone:text-base text-[13px] font-semibold">{t('v3meet.ask.custom')}</span>
        <Input value={ask.custom} onChange={(e) => ask.setCustom(e.target.value)} placeholder={t('v3meet.ask.customPh')} />
      </label>
      <div className="phone:hidden flex flex-wrap gap-2">
        <Button disabled={!ask.canSend} onClick={ask.sendAnswer}>
          {ask.isSending ? t('v3meet.busy') : t('v3meet.ask.send')}
        </Button>
        <Button variant="ghost" disabled={ask.isSending} onClick={ask.delegate}>
          {t('v3meet.ask.delegate')}
        </Button>
      </div>
      <div className="text-muted-foreground phone:text-base text-xs">{t('v3meet.ask.why', { name: chairName })}</div>
    </div>
  )
}
