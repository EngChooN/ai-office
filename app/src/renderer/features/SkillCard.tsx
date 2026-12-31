// 직원의 실제 기록 — 레벨이 아니라 맡긴 일에서 센 것만: 확인 한 번에 통과 · 다시 요청 없이 끝남 · 보통 걸린 시간. 몇 건 안 되면 비율로 말하지 않는다
import { useMemo } from 'react'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import { SKILL_MIN, skillOf } from '@shared/checks'
import { t } from '@shared/i18n'
import { timeText } from './skillText'

function Rate({ label, k, n }: { label: string; k: number; n: number }) {
  const isEnough = n >= SKILL_MIN
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <dt className="text-muted-foreground">{label}</dt>
        <dd className={cn('m-0 tabular-nums', isEnough ? 'font-semibold' : 'text-muted-foreground')}>{isEnough ? t('skill.of', { n, k }) : n ? t('skill.few', { n }) : t('skill.none')}</dd>
      </div>
      {isEnough && (
        <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-(--fill)">
          <i className="bg-primary block h-full rounded-full" style={{ width: `${Math.round((k / n) * 100)}%` }} />
        </div>
      )}
    </div>
  )
}

export function SkillRows({ staffId }: { staffId: string }) {
  const tasks = useOffice((s) => s.tasks)
  const skill = useMemo(() => skillOf(staffId, tasks), [staffId, tasks])
  return (
    <dl className="m-0 flex flex-col gap-2.5 text-[13px] leading-5 phone:text-base phone:leading-6">
      <Rate label={t('skill.first')} k={skill.firstPass} n={skill.checked} />
      <Rate label={t('skill.accepted')} k={skill.accepted} n={skill.done} />
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <dt className="text-muted-foreground">{t('skill.time')}</dt>
        <dd className={cn('m-0 tabular-nums', skill.minutesMs === null ? 'text-muted-foreground' : 'font-semibold')}>{skill.minutesMs === null ? t('skill.none') : timeText(skill.minutesMs)}</dd>
      </div>
    </dl>
  )
}
