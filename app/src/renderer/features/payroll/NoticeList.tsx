// 최근 안내: 사용량 80%·100%, 한도 보류·재개, 완전 자율 마침 — 앱 알림을 놓쳐도 여기서 다시 본다 (휴대폰도 같은 목록)
import { useOffice } from '@/store'
import { t } from '@shared/i18n'
import { useNow } from '../status'
import { fmtWhen, Pane, SectionHead } from '../today/parts'

export function NoticeList() {
  const notices = useOffice((s) => s.notices)
  const now = useNow(60_000)
  if (!notices?.length) return null
  return (
    <Pane>
      <SectionHead title={t('v3pay.notice.title')} />
      <ul className="m-0 mt-2 list-none p-0">
        {[...notices].reverse().map((n) => (
          <li key={n.id} className="border-t border-(--line) px-4 py-2.5">
            <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-2">
              <b className="phone:text-base text-sm leading-5 [overflow-wrap:anywhere]">{n.title}</b>
              <span className="text-muted-foreground phone:text-base text-xs">{fmtWhen(n.at, now)}</span>
            </div>
            <div className="text-muted-foreground phone:text-base mt-0.5 text-[13px] leading-5 [overflow-wrap:anywhere]">{n.body}</div>
          </li>
        ))}
      </ul>
    </Pane>
  )
}
