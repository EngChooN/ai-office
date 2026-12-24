import { useEffect, useRef, useState } from 'react'
import { CheckIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { useOffice } from '@/store'
import { t } from '@shared/i18n'
import { COMPANY_TEXT_MAX, companyLength, EMPTY_COMPANY, sanitizeCompany, type CompanyInfo } from '@shared/companyInfo'
import { companyFieldMax, companyStateOf, isCompanyDirty } from '@shared/companyUi'
import { SetGroup } from './settingsKit'

// 시안 12번: 설정 '모두 보기'의 '화면'과 'AI와 비서' 사이 '우리 회사' 칸.
// 네 칸(회사 이름·하는 일·고객·말투) 합계 COMPANY_TEXT_MAX자. 예시는 칸 안 흐린 글(저장값 아님). [저장]을 눌러야 저장되고
// 저장 뒤엔 '다음 대화부터 적용돼요'. 휴대폰에서는 못 바꾼다(main이 막는다) — PC에서만 그린다(쓰는 쪽에서 IS_REMOTE_SCREEN으로)

export const COMPANY_SECTION_ID = 'settings-company'

const FIELDS = [
  { key: 'name', ph: 'company.ph.name', label: 'company.name' },
  { key: 'work', ph: 'company.ph.work', label: 'company.work' },
  { key: 'customers', ph: 'company.ph.customers', label: 'company.customers' },
  { key: 'tone', ph: 'company.ph.tone', label: 'company.tone' },
] as const

export function CompanySection() {
  const saved = useOffice((s) => s.settings.company) ?? EMPTY_COMPANY
  const [draft, setDraft] = useState<CompanyInfo>(saved)
  const [result, setResult] = useState<'saved' | 'fail' | null>(null)
  const [isBusy, setIsBusy] = useState(false)
  // 저장된 값이 바뀌면(다른 창에서 저장 등) 아직 고치지 않은 칸만 따라간다
  const lastSaved = useRef(saved)
  useEffect(() => {
    if (!isCompanyDirty(draft, lastSaved.current)) setDraft(saved)
    lastSaved.current = saved
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saved])
  const n = companyLength(draft)
  const state = companyStateOf(draft, saved, result)
  const edit = (key: keyof CompanyInfo, v: string) => {
    setResult(null)
    setDraft((d) => ({ ...d, [key]: v.slice(0, companyFieldMax(d, key)) }))
  }
  const save = async () => {
    setIsBusy(true)
    try {
      await window.office.updateSettings({ company: sanitizeCompany(draft) })
      setResult('saved')
    } catch {
      setResult('fail')
    } finally {
      setIsBusy(false)
    }
  }
  const field = (f: (typeof FIELDS)[number], isWide: boolean) => {
    const id = `company-${f.key}`
    const common = { id, value: draft[f.key], placeholder: t(f.ph), onChange: (e: { target: { value: string } }) => edit(f.key, e.target.value) }
    return (
      <label key={f.key} htmlFor={id} className={isWide ? 'flex min-w-0 flex-col gap-1.5 min-[1200px]:col-span-2' : 'flex min-w-0 flex-col gap-1.5'}>
        <span className="text-[14px] leading-5 font-semibold">{t(f.label)}</span>
        {f.key === 'tone' ? <Textarea {...common} rows={3} className="max-h-[156px] min-h-[84px] resize-y text-[15px] leading-6 [field-sizing:content]" /> : <Input {...common} className="text-[15px]" />}
      </label>
    )
  }
  return (
    <SetGroup id={COMPANY_SECTION_ID} title={t('company.title')}>
      <div className="flex flex-col gap-3 px-4 py-3.5">
        <p className="text-muted-foreground m-0 text-[14px] leading-5">{t('company.intro')}</p>
        {/* 넓으면(1200 이상) 앞 두 칸만 나란히, 좁으면 한 열 */}
        <div className="grid grid-cols-1 gap-3 min-[1200px]:grid-cols-2">
          {field(FIELDS[0], false)}
          {field(FIELDS[1], false)}
          {field(FIELDS[2], true)}
          {field(FIELDS[3], true)}
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <Button disabled={isBusy || !state.canSave} onClick={() => void save()}>
            {result === 'fail' ? t('company.retry') : t('company.save')}
          </Button>
          <span className={n >= COMPANY_TEXT_MAX ? 'text-[13px] leading-[18px] font-semibold text-(--wait)' : 'text-muted-foreground text-[13px] leading-[18px]'}>
            {t('company.count', { n, max: COMPANY_TEXT_MAX })} · {t(n >= COMPANY_TEXT_MAX ? 'company.full' : n === 0 ? 'company.emptyNote' : 'company.costNote', { max: COMPANY_TEXT_MAX })}
          </span>
        </div>
        {state.note && (
          <p role={state.note === 'fail' ? 'alert' : 'status'} className={state.note === 'fail' ? 'm-0 text-[14px] leading-5 font-semibold text-(--err)' : state.note === 'saved' ? 'm-0 flex items-start gap-1.5 text-[14px] leading-5 font-semibold text-(--ok)' : 'text-muted-foreground m-0 text-[13px] leading-[18px]'}>
            {state.note === 'saved' && <CheckIcon aria-hidden className="mt-0.5 size-4 shrink-0" />}
            {t(state.note === 'fail' ? 'company.saveFail' : state.note === 'saved' ? 'company.saved' : 'company.dirty')}
          </p>
        )}
      </div>
    </SetGroup>
  )
}
