// AI 아껴 쓰기 추천 (시안 payroll.js saver, fill-spec B6-⑥): 이번 주 많이 쓴 직원 중 설정 한 단계로 아낄 수 있는 3명.
// 줄마다 [이렇게 바꾸기] → '✓ 바꿨어요 · [되돌리기]' + 한 줄 설명, 실패면 '바꾸지 못했어요 · [다시 시도]' + 무슨 일이었는지. 그 직원 하나만 바꾼다
import { useEffect, useState } from 'react'
import { RotateCcwIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { StatusMark } from '@/components/status-mark'
import { useOffice } from '@/store'
import { t } from '@shared/i18n'
import { pickSavers, type Saver, type SaverAction } from '@shared/tokenSaving'
import type { EffortChoice, PayslipRow, ProviderModelInfo, Staff } from '@shared/types'
import { Face } from './today/parts'
import { claudeModelLabel } from '@shared/modelNames'
import { KeepModelNames } from './ModelCards'
import { useProviders } from './ProviderCards'

const patchOf = (a: SaverAction, isUndo: boolean) => {
  const value = isUndo ? a.from : a.to
  return a.kind === 'model' ? { model: value } : a.kind === 'effort' ? { effort: value as EffortChoice } : { memory: value as Staff['memory'] }
}

/** 바꾸기 전 직원 값 (목록 계산용) */
const beforeOf = (a: SaverAction): Partial<Staff> => (a.kind === 'model' ? { model: a.from } : a.kind === 'effort' ? { effort: a.from } : { memory: a.from })

/** 생각 깊이 이름 — 일하는 방식 카드와 같은 말 (보통·깊게) */
const effortName = (e: EffortChoice) => t(e === 'default' ? 'v3tools.effort.normal' : e === 'high' ? 'v3tools.effort.deep' : `tuning.effort.${e}`)

/** 무엇을 바꾸는지 (개발 용어 없이) */
const titleOf = (a: SaverAction) => t(a.kind === 'model' ? 'v3pay.saver.model' : a.kind === 'effort' ? 'v3pay.saver.effort' : 'v3pay.saver.memory')
/** 바꾸면 무엇이 달라지는지 — 모델은 낮출 모델 이름을 변수로 (Fable → Opus가 Sonnet으로 안내되지 않게) */
const hintOf = (a: SaverAction, infos?: ProviderModelInfo[]) =>
  a.kind === 'model' ? t('tokenSaver.hint.model', { to: claudeModelLabel(a.to, infos) }) : a.kind === 'effort' ? t('tokenSaver.hint.effort', { to: effortName(a.to) }) : t('tokenSaver.hint.memory')

/** 실패한 동작 — 다시 시도는 같은 동작을 한 번 더 */
type Failed = 'apply' | 'undo'

export function TokenSaverTop3() {
  const monthCost = useOffice((s) => s.monthCostUsd)
  const staff = useOffice((s) => s.staff)
  const claudeInfos = useProviders(false).status?.claude.modelInfos
  const [rows, setRows] = useState<PayslipRow[]>([])
  // 아낀 직원의 직전 값 (앱을 끄면 잊는다) — 바꾼 뒤에도 줄을 그대로 두고 '되돌리기'를 보여 준다
  const [changed, setChanged] = useState<Record<string, SaverAction>>({})
  const [failed, setFailed] = useState<Record<string, Failed>>({})
  const [busy, setBusy] = useState<string | null>(null)

  useEffect(() => {
    void window.office
      .payslip('week')
      .then((slip) => setRows(slip.rows))
      .catch(() => {})
  }, [monthCost])

  // 바꾼 직원은 바꾸기 전 값으로 계산해야 목록에서 빠지지 않는다
  const asBefore = staff.map((s) => (changed[s.id] ? { ...s, ...beforeOf(changed[s.id]) } : s))
  const savers = pickSavers(rows, asBefore)
  if (savers.length === 0) return null

  const run = async (saver: Saver, isUndo: boolean) => {
    const name = staff.find((x) => x.id === saver.staffId)?.name ?? ''
    setBusy(saver.staffId)
    setFailed(({ [saver.staffId]: _, ...rest }) => rest)
    try {
      await window.office.updateStaff(saver.staffId, patchOf(saver.action, isUndo))
      setChanged(({ [saver.staffId]: _, ...rest }) => (isUndo ? rest : { ...rest, [saver.staffId]: saver.action }))
      if (!isUndo) {
        showToast({
          kind: 'ok',
          title: t('v3pay.saver.doneToast'),
          desc: `${name} · ${titleOf(saver.action)}`,
          actions: [{ label: t('tokenSaver.undo'), onClick: () => void run(saver, true) }],
        })
      }
    } catch {
      setFailed((f) => ({ ...f, [saver.staffId]: isUndo ? 'undo' : 'apply' }))
      showToast({
        kind: 'err',
        title: t(isUndo ? 'v3pay.saver.undoFailToast' : 'v3pay.saver.failToast'),
        desc: t('v3pay.saver.failToastDesc'),
        actions: [{ label: t('v3pay.retry'), onClick: () => void run(saver, isUndo) }],
      })
    } finally {
      setBusy(null)
    }
  }

  return (
    <section className="min-w-0 rounded-(--r-card) bg-(--surface) p-4 shadow-(--shadow-card)">
      <h2 className="phone:text-base m-0 text-[15px] leading-[22px] font-bold">{t('v3pay.saver.title')}</h2>
      <ul className="m-0 mt-1.5 flex list-none flex-col gap-1 p-0">
        {savers.map((saver) => {
          const s = staff.find((x) => x.id === saver.staffId)
          const isChanged = !!changed[saver.staffId]
          const fail = failed[saver.staffId]
          const isBusy = busy === saver.staffId
          return (
            <li
              key={saver.staffId}
              className={cn('flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 py-2', isChanged && !fail && 'rounded-(--r-in) bg-(--ok-bg) px-2', fail && 'rounded-(--r-in) bg-(--err-bg) px-2')}
            >
              <Face staff={s} size={28} />
              <div className="min-w-0 flex-[1_1_160px]">
                <b className="phone:text-base block text-sm leading-5 font-semibold [overflow-wrap:anywhere]">{titleOf(saver.action)}</b>
                <span className="text-muted-foreground phone:text-base text-xs leading-[18px]">
                  {s?.name} · <KeepModelNames text={hintOf(saver.action, claudeInfos)} />
                </span>
              </div>
              <div className="ml-auto flex flex-wrap items-center gap-x-2 gap-y-1">
                {fail ? (
                  <>
                    <span className="phone:text-base text-[13px] font-[650] text-(--err)">{t('v3pay.saver.failed')}</span>
                    <Button variant="secondary" size="sm" disabled={isBusy} onClick={() => void run(saver, fail === 'undo')}>
                      <RotateCcwIcon /> {t('v3pay.retry')}
                    </Button>
                  </>
                ) : isChanged ? (
                  <>
                    <span className="phone:text-base text-[13px] font-[650] text-(--ok)">
                      <StatusMark kind="done" className="mr-1" />
                      {t('tokenSaver.done')}
                    </span>
                    <Button variant="ghost" size="sm" disabled={isBusy} onClick={() => void run(saver, true)}>
                      <RotateCcwIcon /> {t('tokenSaver.undo')}
                    </Button>
                  </>
                ) : (
                  <Button variant="secondary" size="sm" disabled={isBusy} onClick={() => void run(saver, false)}>
                    {t('v3pay.saver.apply')}
                  </Button>
                )}
              </div>
              {(isChanged || fail) && (
                <div role="status" className="phone:text-base phone:pl-0 basis-full pl-10 text-[13px] leading-5">
                  {fail ? (
                    <>
                      <b className="font-[650]">{t(fail === 'undo' ? 'v3pay.saver.undoFailNote' : 'v3pay.saver.failNote', { name: s?.name ?? '' })}</b> {t('v3pay.saver.failNote2')}
                    </>
                  ) : (
                    t('v3pay.saver.doneNote', { name: s?.name ?? '' })
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
