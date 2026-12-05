import { useEffect, useMemo, useState } from 'react'
import { RotateCwIcon, SearchIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { marketItems, type PackMarketItem } from '@shared/staffPack'
import type { AiProvider } from '@shared/types'
import { defaultProvider } from '@shared/engineModel'
import { recommendedEngine } from '@shared/roleEngine'
import { useProviders } from './ProviderCards'
import { engineReason, isBothReady, ProviderPicker } from './ProviderPicker'
import { showToast } from '@/lib/toast'
import { t } from '@shared/i18n'
import { roleLabel } from '@shared/roleLabel'
import { cn } from '@/lib/utils'
import { FailBox } from './today/parts'

/** 직원 마켓 (시안 dlg-hire market·market-fail): 기본 제공 직원 목록. 목록은 화면에서 만들고, [추가]는 파일 가져오기와 같은 검증·채용 길을 탄다 (OfficeApi.hireMarket — 휴대폰도 원격으로).
 * 두 엔진이 다 준비됐을 때만 항목마다 엔진을 고르고(직무 추천 엔진이 기본), 하나만 준비됐으면 그 엔진으로 채용한다.
 * 실패는 OS 경고창 대신 창 위 실패 상자 + 그 줄 '! 추가하지 못했어요'·[다시 시도] + 알림(닫을 때까지) */
export function StaffMarketDialog({ open, onOpenChange, onHired }: { open: boolean; onOpenChange: (open: boolean) => void; onHired: (staffId: string) => void }) {
  // 순수 데이터라 PC를 거치지 않는다. 언어를 바꿨을 수 있어 열 때마다 만든다
  // eslint-disable-next-line react-hooks/exhaustive-deps -- 열 때 다시 만든다
  const items = useMemo(() => marketItems(), [open])
  const [busyId, setBusyId] = useState<string | null>(null)
  const [picked, setPicked] = useState<Record<string, AiProvider>>({})
  const [query, setQuery] = useState('')
  const [fail, setFail] = useState<{ id: string; name: string; message: string } | null>(null)
  const providers = useProviders(open)
  const isBoth = isBothReady(providers.status)
  // 상태를 아직 모르면 엔진을 보내지 않는다 (main이 준비된 엔진으로 정한다)
  const engineOf = (item: PackMarketItem): AiProvider | undefined =>
    isBoth ? picked[item.id] ?? recommendedEngine(item.role)?.provider ?? defaultProvider(providers.status) : providers.status ? defaultProvider(providers.status) : undefined
  const q = query.trim().toLowerCase()
  const shown = q ? items.filter((x) => [x.name, x.desc, roleLabel(x.role)].some((s) => s.toLowerCase().includes(q))) : items

  useEffect(() => {
    if (!open) return
    setPicked({})
    setQuery('')
    setFail(null)
  }, [open])

  const handleHire = async (item: PackMarketItem) => {
    setBusyId(item.id)
    setFail(null)
    const failed = (message: string) => {
      setFail({ id: item.id, name: item.name, message })
      showToast({ kind: 'err', title: t('v3hire.market.toastFail'), desc: item.name, actions: [{ label: t('v3hire.retry'), onClick: () => void handleHire(item) }] })
    }
    try {
      const r = await window.office.hireMarket(item.id, engineOf(item))
      if (!r.ok) return failed(r.message)
      showToast({ kind: 'ok', title: r.message })
      onOpenChange(false)
      if (r.staffIds[0]) onHired(r.staffIds[0])
    } catch {
      failed(t('pack.err.hire'))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader className="pr-8">
          <DialogTitle>{t('pack.market.title')}</DialogTitle>
          <DialogDescription>{t('v3hire.market.desc')}</DialogDescription>
        </DialogHeader>
        {fail && (
          <FailBox title={t('v3hire.market.failTitle', { name: fail.name })}>
            {fail.message} {t('v3hire.market.failDesc')}
          </FailBox>
        )}
        <label className="flex h-10 min-w-0 items-center gap-2 rounded-(--r-pill) bg-(--fill) px-3.5 focus-within:shadow-[0_0_0_2px_var(--focus)] phone:h-12">
          <SearchIcon aria-hidden className="text-muted-foreground size-4 shrink-0" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('v3hire.market.search')} aria-label={t('v3hire.market.search')} className="placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent text-sm outline-none phone:text-base" />
        </label>
        {shown.length === 0 ? (
          <p className="text-muted-foreground rounded-(--r-in) bg-(--surface-2) px-4 py-3 text-sm phone:text-base">{t('v3hire.market.none')}</p>
        ) : (
          <ul className="overflow-hidden rounded-(--r-in) bg-(--surface-2)">
            {shown.map((item) => {
              const isFailed = fail?.id === item.id
              return (
                <li key={item.id} className={cn('flex min-w-0 flex-wrap items-center gap-3 p-3 not-first:border-t not-first:border-(--line)', isFailed && 'bg-(--err-bg)')}>
                  <div className="flex min-w-0 flex-[1_1_180px] flex-col gap-0.5">
                    <b className="text-sm leading-5 font-semibold [overflow-wrap:anywhere] phone:text-base phone:leading-6">{item.name}</b>
                    <span className="text-muted-foreground text-xs leading-[18px] phone:text-base phone:leading-6">
                      {roleLabel(item.role)} · {item.desc}
                    </span>
                    {isFailed && <span className="text-xs font-semibold text-(--err) phone:text-base">{t('v3hire.market.rowFail')}</span>}
                    {isBoth && engineReason(item.role) && <span className="text-muted-foreground text-[11px] phone:text-sm">{engineReason(item.role)}</span>}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {isBoth && <ProviderPicker status={providers.status} value={engineOf(item) ?? 'claude'} onChange={(p) => setPicked((m) => ({ ...m, [item.id]: p }))} role={item.role} />}
                    <Button type="button" size="sm" variant={isFailed ? 'default' : 'secondary'} className="phone:h-12 phone:px-4" onClick={() => void handleHire(item)} disabled={busyId !== null}>
                      {isFailed && <RotateCwIcon />}
                      {isFailed ? t('v3hire.retry') : t('pack.market.hire')}
                    </Button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  )
}
