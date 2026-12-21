import { useState } from 'react'
import { RotateCcwIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useOffice } from '@/store'
import type { Staff } from '@shared/types'
import { fmtDate, fmtNumber, t } from '@shared/i18n'
import { Banner } from './today/parts'
import { BandMotion } from '@/components/band-motion'

/** 요금제 사용량이 이만큼(%) 넘으면 노란 알림 */
const PLAN_ALERT_PERCENT = 80
const PLAN_HIDDEN_KEY = 'office:planAlertHiddenDay'

const dayKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`

export function resetTime(at: number) {
  const d = new Date(at)
  const isToday = d.toDateString() === new Date().toDateString()
  return fmtDate(d, isToday ? { hour: 'numeric', minute: '2-digit' } : { month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' })
}

/** 빨강: 문제로 멈춘 직원 (닫기 없음 — 고치면 사라진다). 2명 이상이면 한 줄로 합쳐 '문제' 걸러보기로.
 *  시안 onboarding · alert-line: 글은 자르지 않고 줄을 바꾸며, 멈춘 까닭(지금 하던 일)을 설명 줄에 */
function ErrorAlert({ errored, onShowErrors }: { errored: Staff[]; onShowErrors: () => void }) {
  const select = useOffice((s) => s.select)
  const setStaffDraft = useOffice((s) => s.setStaffDraft)
  const one = errored.length === 1 ? errored[0] : null
  return (
    <Banner
      tone="err"
      title={`! ${one ? t('alertBar.error.one', { name: one.name }) : t('alertBar.error.many', { n: fmtNumber(errored.length) })}`}
      desc={one?.activity || undefined}
      actions={
        one ? (
          <>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                // 카드의 '다시 시도'와 같다 — 패널을 열고 지시창만 채운다 (보내기는 대표가)
                select(one.id)
                setStaffDraft({ staffId: one.id, text: t('staffCard.retryDraft') })
              }}
            >
              <RotateCcwIcon /> {t('alertBar.retry')}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => select(one.id)}>
              {t('v3onb.alert.details')}
            </Button>
          </>
        ) : (
          <Button size="sm" variant="secondary" onClick={onShowErrors}>
            {t('alertBar.view')}
          </Button>
        )
      }
    />
  )
}

/** 노랑: 요금제 사용량 80% 이상 — '오늘은 그만 보기'는 날짜별로 이 기기에 기억 */
function PlanAlert() {
  const planUsage = useOffice((s) => s.planUsage)
  const setView = useOffice((s) => s.setView)
  const [hiddenDay, setHiddenDay] = useState(() => localStorage.getItem(PLAN_HIDDEN_KEY))
  const top = planUsage.filter((p) => p.percent !== null).sort((a, b) => b.percent! - a.percent!)[0]
  const isShown = !!top && top.percent! >= PLAN_ALERT_PERCENT && hiddenDay !== dayKey()
  const hide = () => {
    const today = dayKey()
    localStorage.setItem(PLAN_HIDDEN_KEY, today)
    setHiddenDay(today)
  }
  // 나타날 때 펼쳐지고, '오늘은 그만 보기'면 접히며 사라진다 (29절)
  return (
    <BandMotion>
      {isShown && (
    <Banner
      tone="wait"
      // 숫자만 말하지 않고 쉬운 말을 붙인다 (시안 9번 가안) — 100%면 '다 썼어요'
      title={top.percent! >= 100 ? t('v3onb.alert.planTitleOut') : t('v3onb.alert.planTitleSave', { n: fmtNumber(top.percent!) })}
      desc={top.percent! >= 100 ? (top.resetsAt ? t('v3onb.alert.planDescOut', { time: resetTime(top.resetsAt) }) : t('v3onb.alert.planDescOutNoTime')) : top.resetsAt ? t('v3onb.alert.planDesc', { time: resetTime(top.resetsAt) }) : t('v3onb.alert.planDescNoTime')}
      actions={
        <>
          <Button size="sm" variant="secondary" onClick={() => setView('payroll')}>
            {t('alertBar.plan.viewCost')}
          </Button>
          <Button size="sm" variant="ghost" onClick={hide}>
            {t('alertBar.plan.hideToday')}
          </Button>
        </>
      }
    />
      )}
    </BandMotion>
  )
}

/** 직원 목록 맨 위 알림 줄(최대 2줄) — 문제 생김·요금제 많이 씀. 일이 있을 때만 보인다 */
export function AlertBar({ staff, onShowErrors }: { staff: Staff[]; onShowErrors: () => void }) {
  const errored = staff.filter((s) => s.status === 'error')
  return (
    <div className="flex min-w-0 flex-col gap-2 empty:hidden">
      <BandMotion>{errored.length > 0 && <ErrorAlert errored={errored} onShowErrors={onShowErrors} />}</BandMotion>
      <PlanAlert />
    </div>
  )
}
