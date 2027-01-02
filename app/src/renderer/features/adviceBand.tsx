// 맨 위 알림 줄이 비어 있을 때 조언 한 줄이나 새 신문을 알린다. 조언은 같은 말을 하루에 한 번만 한다(shared/office3dAdvice)
import { useEffect, useMemo, useState } from 'react'
import { LightbulbIcon, NewspaperIcon } from 'lucide-react'
import { create } from 'zustand'
import { useIsOffice3d } from '@/map/office3d/office3dMode'
import { openSiteWindow, useSites } from '@/map/office3d/sitesUi3d'
import { useOffice, useWorkMode } from '@/store'
import { todayKey } from '@shared/economy'
import { t } from '@shared/i18n'
import { fullDoc } from '@shared/office3d'
import { advicesOf, closeAdvice, EMPTY_ADVICE, nextAdvice, type Advice, type AdviceLog } from '@shared/office3dAdvice'
import { unreadPapers } from '@shared/office3dPaper'
import { DEFAULT_SETTINGS } from '@shared/types'
import { LineShell } from './island/IslandView'
import { useSimpleView } from './simpleView'
import type { IslandBand } from './islandBand'
import { openWorkCard } from './work/workUi'

const KEY = 'ai-office:advice'
const PAPER_KEY = 'ai-office:paperClosed'
const CLOCK_MS = 60_000
const read = (key: string) => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
const write = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value)
  } catch {
    // 저장이 막혀도 켜 둔 동안은 그대로
  }
}
function readLog(): AdviceLog {
  try {
    const v = JSON.parse(read(KEY) ?? 'null') as AdviceLog | null
    return v && typeof v.day === 'string' && Array.isArray(v.done) ? v : EMPTY_ADVICE
  } catch {
    return EMPTY_ADVICE
  }
}
const useLog = create<{ log: AdviceLog; closedPaper: string | null }>(() => ({ log: readLog(), closedPaper: read(PAPER_KEY) }))
const setLog = (log: AdviceLog) => {
  useLog.setState({ log })
  write(KEY, JSON.stringify(log))
}

/** 조언을 눌러 간 자리. 사무실이 그 방으로 옮겨 가 잠시 색으로 표시한다 */
export const useAdviceSpot = create<{ staffId: string | null; isCost: boolean; nonce: number }>(() => ({ staffId: null, isCost: false, nonce: 0 }))
const showSpot = (staffId: string | null, isCost = false) => useAdviceSpot.setState((s) => ({ staffId, isCost, nonce: s.nonce + 1 }))
/** 사무실이 신문을 펼치도록 부탁한다 (3D 묶음은 그때 불러온다) */
const openPaper = () => void import('@/map/office3d/papers3d').then((m) => m.openPaper())

const ICON = { className: 'size-[13px]', strokeWidth: 2.6 }
const textOf = (a: Advice) => {
  switch (a.key) {
    case 'stuck':
      return t('d3.adv.stuck', { title: a.title })
    case 'review':
      return t('d3.adv.review', { n: a.n })
    case 'load':
      return t('d3.adv.load', { name: a.name, n: a.n, idle: a.idle })
    case 'budget':
      return t('d3.adv.budget', { percent: a.percent })
    case 'goal':
      return t('d3.adv.goal', { name: a.name, step: a.step })
  }
}
function go(a: Advice) {
  setLog(closeAdvice(useLog.getState().log))
  const { setView, setInside } = useOffice.getState()
  if (a.key === 'stuck') {
    showSpot(a.staffId)
    openWorkCard(a.taskId)
  } else if (a.key === 'review' || a.key === 'load') {
    showSpot(a.staffId)
    setView('board')
  } else if (a.key === 'budget') {
    showSpot(null, true)
    setView('payroll')
  } else {
    setInside(false)
    openSiteWindow({ kind: 'site', id: a.labId })
  }
}

function useNow() {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), CLOCK_MS)
    return () => window.clearInterval(timer)
  }, [])
  return now
}

/** 사무실 모드에서만. 일하는 직원이 있으면 그 상태를 보이는 자리라 조언은 쉬는 때만 한다 */
export function useAdviceBand(): IslandBand | null {
  const isOffice = useIsOffice3d()
  const isWorkMode = useWorkMode()
  const isSimple = useSimpleView()
  const isLoaded = useOffice((s) => s.isLoaded)
  const saved = useOffice((s) => s.office3d)
  const doc = useMemo(() => fullDoc(saved), [saved])
  const tasks = useOffice((s) => s.tasks)
  const allStaff = useOffice((s) => s.staff)
  const cost = useOffice((s) => s.monthCostUsd)
  const limit = useOffice((s) => s.settings.monthlyBudgetUsd)
  const sites = useSites(doc)
  const { log, closedPaper } = useLog()
  const now = useNow()
  const isOn = isLoaded && isOffice && !isWorkMode && !isSimple
  const isQuiet = allStaff.every((s) => s.status === 'idle' || s.status === 'offline')
  const staff = useMemo(() => allStaff.filter((s) => s.kind === 'hired' && !s.isQuick), [allStaff])
  // 처음 값(DEFAULT_SETTINGS)은 대표가 정한 예산이 아니다
  const budget = limit > 0 && limit !== DEFAULT_SETTINGS.monthlyBudgetUsd ? cost / limit : null
  const all = useMemo(() => (isOn ? advicesOf({ tasks, staff, sites: sites.all, starts: doc.starts, budget, now }) : []), [isOn, tasks, staff, sites, doc.starts, budget, now])
  const unread = isOn ? unreadPapers(doc.news)[0] : undefined
  const hasPaper = !!unread && unread !== closedPaper
  const day = todayKey(new Date(now))
  useEffect(() => {
    // 신문을 알리는 동안에는 조언을 꺼내 쓰지 않는다
    if (!isOn || !isQuiet || hasPaper) return
    const next = nextAdvice(useLog.getState().log, all, day)
    if (next !== useLog.getState().log) setLog(next)
  }, [isOn, isQuiet, hasPaper, all, day])

  if (!isOn || !isQuiet) return null
  if (hasPaper) {
    const close = () => {
      useLog.setState({ closedPaper: unread })
      write(PAPER_KEY, unread)
    }
    const open = () => {
      close()
      openPaper()
    }
    return { node: <LineShell variant="pc" tone="prog" icon={<NewspaperIcon {...ICON} />} title={t(unread.startsWith('x:') ? 'd3.paper.arrivedExtra' : 'd3.paper.arrived')} onBody={open} act={t('d3.paper.open')} onAct={open} onClose={close} />, isUrgent: false }
  }
  const advice = log.day === day ? all.find((a) => a.key === log.now) : undefined
  if (!advice) return null
  return { node: <LineShell variant="pc" tone="prog" icon={<LightbulbIcon {...ICON} />} title={textOf(advice)} onBody={() => go(advice)} act={t(`d3.adv.${advice.key}.go`)} onAct={() => go(advice)} onClose={() => setLog(closeAdvice(log))} />, isUrgent: false }
}
