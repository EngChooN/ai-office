import { useState } from 'react'
import { CheckIcon, LockIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { showToast } from '@/lib/toast'
import { IS_REMOTE_SCREEN } from '@/shell'
import type { Staff } from '@shared/types'
import { t } from '@shared/i18n'
import { TRUST_IDS, trustFacts, trustOf, type TrustId } from '@shared/toolPreset'
import { PANE } from './parts'

/**
 * '어디까지 맡길까요?' — 결재 방식·권한 단계·세부 조정을 하나로 (01-02 대표: 시안 feedback-0102/choices 2번).
 * 고르면 바로 저장된다. 고급에서 따로 바꾼 직원은 아무 칸도 고르지 않고, 실제로 어떻게 되는지를 한 줄로 적는다
 */
export function TrustCard({ staff }: { staff: Staff }) {
  const [saving, setSaving] = useState<TrustId | null>(null)
  const now = trustOf(staff)
  const facts = trustFacts(staff).map((f) => `${t(`trust.row.${f.id}`)} ${t(`trust.level.${f.level}`)}`)
  const pick = async (id: TrustId) => {
    if (id === now || saving) return
    setSaving(id)
    try {
      await window.office.setTrust(staff.id, id)
      showToast({ kind: 'ok', title: t('trust.saved'), desc: t('trust.savedDesc', { name: staff.name, level: t(`trust.${id}`) }) })
    } catch {
      showToast({ kind: 'err', title: t('trust.saveFail') })
    } finally {
      setSaving(null)
    }
  }
  return (
    <section className={PANE}>
      <h3 id="trust-title" className="m-0 flex items-center gap-2 text-[15px] leading-[22px] font-bold phone:text-base phone:leading-6">
        {t('trust.title')}
        {/* 권한은 PC에서만 바꾼다 (PC가 휴대폰에서 온 값을 버린다) */}
        {IS_REMOTE_SCREEN && (
          <span title={t('pcOnly.hint')} className="bg-(--fill) text-muted-foreground inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-normal phone:text-sm">
            <LockIcon aria-hidden className="size-2.5" /> PC
          </span>
        )}
      </h3>
      {now === 'custom' && <p className="text-muted-foreground m-0 text-[13px] leading-5 phone:text-base phone:leading-6">{t('trust.now', { facts: facts.join(' · ') })}</p>}
      <div role="radiogroup" aria-labelledby="trust-title" className="flex flex-col gap-2">
        {TRUST_IDS.map((id) => {
          const isOn = (saving ?? now) === id
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={isOn}
              disabled={IS_REMOTE_SCREEN || saving !== null}
              onClick={() => void pick(id)}
              className={cn('focus-ring flex min-w-0 items-center gap-3 rounded-(--r-in) bg-(--surface) px-3.5 py-2.5 text-left enabled:hover:bg-(--fill-hover) disabled:cursor-default', isOn && 'bg-(--sel) shadow-[inset_0_0_0_1.5px_var(--primary)] enabled:hover:bg-(--sel)')}
            >
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline gap-1.5 text-sm leading-5 font-semibold phone:text-base phone:leading-6">
                  {t(`trust.${id}`)}
                  {id === 'normal' && <span className="text-primary text-xs font-medium phone:text-sm">{t('trust.recommended')}</span>}
                </span>
                <span className="text-muted-foreground block text-[13px] leading-5 phone:text-base phone:leading-6">{t(`trust.${id}.desc`)}</span>
              </span>
              {isOn && <CheckIcon aria-hidden strokeWidth={3} className="text-primary size-4 shrink-0" />}
            </button>
          )
        })}
      </div>
    </section>
  )
}
