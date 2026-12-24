// 매뉴얼·지식 탭 틀 (시안 docs/design-refresh/knowhow-2026 추천안 · 대표 미확인).
// 세 탭(매뉴얼·지식·서비스)이 같은 머리(제목 '매뉴얼·지식' + 설명 + 오른쪽 주 버튼)와 한 줄 탭을 쓴다 — 탭을 바꿔도 머리·탭 자리가 흔들리지 않게.
// 탭 줄은 공용 Segmented(안쪽 간격 --tab-inset, 조작 묶음만 유리). 빈 상태도 세 탭이 KnowEmpty 하나를 같이 쓴다
import type { ReactNode } from 'react'
import { BookOpenIcon, LibraryIcon, PlugIcon, PlusIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Page } from '@/components/ui/page'
import { Segmented } from '@/components/ui/segmented'
import { useOffice } from '@/store'
import { t, type TKey } from '@shared/i18n'

export type KnowhowTab = 'manuals' | 'knowledge' | 'services'

const TAB_LABEL: Record<KnowhowTab, TKey> = { manuals: 'v3know.tab.manuals', knowledge: 'v3know.tab.knowledge', services: 'knowhow.tab.services' }

/** 한 줄 탭 — 누르면 그 화면(View)으로 간다. 좁으면 Segmented가 막대 안에서 옆으로 민다. right = 폰에서 탭 오른쪽에 붙는 도구 */
function KnowTabs({ value, right }: { value: KnowhowTab; right?: ReactNode }) {
  const setView = useOffice((s) => s.setView)
  return (
    <div className="@container/tabs mb-4 flex min-w-0 items-center justify-between gap-x-2 phone:mb-3">
      <Segmented<KnowhowTab>
        className="min-w-0"
        role="tablist"
        aria-label={t('v3know.tabs')}
        memoryKey="know"
        value={value}
        onValueChange={(v) => v !== value && setView(v)}
        options={(['manuals', 'knowledge', 'services'] as const).map((v) => ({ value: v, label: t(TAB_LABEL[v]) }))}
      />
      {right != null && <div className="shrink-0">{right}</div>}
    </div>
  )
}

/**
 * 탭 틀: 머리(제목·설명·actions·주 버튼) + 탭 줄 + 본문.
 * primary = 탭마다 이름·동작이 바뀌는 머리 오른쪽 주 버튼 (매뉴얼 추가 · 지식 남기기 · 서비스 연결). 폰은 머리 대신 아래 ＋·탭 줄 도구가 맡는다
 */
export function KnowhowPage({
  tab,
  primary,
  actions,
  tabsRight,
  isPhoneHeadHidden,
  children,
}: {
  tab: KnowhowTab
  primary?: { label: string; onClick: () => void }
  actions?: ReactNode
  tabsRight?: ReactNode
  isPhoneHeadHidden?: boolean
  children: ReactNode
}) {
  return (
    <Page
      title={t('manuals.title')}
      description={t('knowhow.desc')}
      // 폰은 주 버튼을 숨기므로 다른 머리 버튼이 없으면 빈 머리 자리를 없앤다
      isPhoneHeadHidden={isPhoneHeadHidden ?? !actions}
      actions={
        <>
          {actions}
          {primary && (
            <Button className="phone:hidden" onClick={primary.onClick}>
              <PlusIcon /> {primary.label}
            </Button>
          )}
        </>
      }
    >
      <KnowTabs value={tab} right={tabsRight} />
      {children}
    </Page>
  )
}

const EMPTY: Record<KnowhowTab, { icon: typeof BookOpenIcon; key: 'manuals' | 'knowledge' | 'services' }> = {
  manuals: { icon: BookOpenIcon, key: 'manuals' },
  knowledge: { icon: LibraryIcon, key: 'knowledge' },
  services: { icon: PlugIcon, key: 'services' },
}

/** 빈 상태 (세 탭 공용, 시안 .empty): 아이콘 · 제목 · 한 줄 설명 · 주 버튼 · 예시 2개 · (서비스 탭은 고급 연결 줄) */
export function KnowEmpty({ tab, action, extra }: { tab: KnowhowTab; action?: ReactNode; extra?: ReactNode }) {
  const { icon: Icon, key } = EMPTY[tab]
  const examples = ([1, 2] as const).map((n) => ({ title: t(`knowhow.empty.${key}.ex${n}`), desc: t(`knowhow.empty.${key}.ex${n}Desc`) }))
  return (
    <section role="status" className="mx-auto flex w-full max-w-[640px] flex-col items-center rounded-(--r-card) bg-(--surface) p-8 text-center phone:px-4 phone:py-6">
      <span aria-hidden className="flex size-14 items-center justify-center rounded-full bg-(--sel) text-primary">
        <Icon className="size-7" />
      </span>
      <h2 className="mt-3 mb-1 text-lg leading-[26px] font-semibold">{t(`knowhow.empty.${key}.title`)}</h2>
      <p className="text-muted-foreground m-0 max-w-[460px] text-sm leading-[22px] phone:text-base">{t(`knowhow.empty.${key}.desc`)}</p>
      {action && <div className="mt-4">{action}</div>}
      <p className="text-muted-foreground mt-6 mb-2 self-start text-xs font-semibold phone:text-sm">{t('knowhow.empty.examples')}</p>
      <ul className="m-0 grid w-full list-none grid-cols-2 gap-2 p-0 text-left phone:grid-cols-1">
        {examples.map((x) => (
          <li key={x.title} className="flex min-w-0 flex-col gap-0.5 rounded-(--r-in) bg-(--surface-2) px-3.5 py-3">
            <b className="text-sm leading-5 font-semibold phone:text-base">{x.title}</b>
            <span className="text-muted-foreground text-xs leading-[18px] phone:text-[15px] phone:leading-[22px]">{x.desc}</span>
          </li>
        ))}
      </ul>
      {extra && <div className="mt-4 flex w-full flex-col items-start gap-1 text-left">{extra}</div>}
    </section>
  )
}
