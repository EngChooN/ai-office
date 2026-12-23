import { useEffect, useState, type FormEvent } from 'react'
import { GlobeIcon, LockIcon } from 'lucide-react'
import { toWebUrl, type BrowserViewState } from '@shared/browserView'
import { t } from '@shared/i18n'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { activeUrl, isBlank, isMyTurn } from './browserStore'

const hostOf = (url: string) => (URL.canParse(url) ? new URL(url).host : '') || url

/** 평소에는 사이트 이름만. 누르면 전체 주소가 보이고, 고쳐서 옮겨 간다 */
export function Address({ staffId, state, isUsable, hasIcon }: { staffId: string; state: BrowserViewState | undefined; isUsable: boolean; hasIcon: boolean }) {
  const url = activeUrl(state)
  const [typed, setTyped] = useState<string | null>(null)
  // 대표가 새로 연 빈 탭이면 바로 주소를 치게 한다 (직원이 연 것이면 대화 입력칸의 커서를 빼앗지 않는다)
  const isBlankTab = state?.tabs.some((x) => x.id === state.activeId && isBlank(x.url)) ?? false
  const isMine = isMyTurn(state)
  useEffect(() => setTyped((v) => (isBlankTab ? (isMine ? (v ?? '') : v) : v === '' ? null : v)), [isMine, isBlankTab])
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (typed === null || !isUsable || !toWebUrl(typed)) return
    void window.officeBrowser?.nav(staffId, { to: 'url', url: typed })
    setTyped(null)
  }
  if (typed === null) {
    const Icon = url.startsWith('https:') ? LockIcon : GlobeIcon
    return (
      <Button type="button" size="sm" variant="secondary" disabled={!state} aria-label={`${t('browserView.address')} ${url}`} title={url} onClick={() => setTyped(url)} className="text-foreground mx-1 min-w-0 flex-1 text-[13px] font-normal">
        {hasIcon && url && <Icon className="size-3.5" />}
        <span className="truncate">{url ? hostOf(url) : t('browserView.address')}</span>
      </Button>
    )
  }
  return (
    <form onSubmit={handleSubmit} className="mx-1 min-w-0 flex-1">
      <Input autoFocus enterKeyHint="go" aria-label={t('browserView.address')} placeholder={t('browserView.address.hint')} className="h-8 text-[13px]" readOnly={!isUsable} value={typed} onFocus={(e) => e.currentTarget.select()} onBlur={() => setTyped(null)} onKeyDown={(e) => e.key === 'Escape' && (e.stopPropagation(), setTyped(null))} onChange={(e) => setTyped(e.target.value)} />
    </form>
  )
}
