// 도감 (시안 report/a/shop.js dex · dexCard): 세트 카드 격자 PC 3열·중간 2열·폰 1열.
// 가진 물건은 그림, 빈 칸은 회색 실루엣 + '아직 없음' + '어디서 사나요?'(그 물건이 있는 분류로 이동). 다 모으면 완성 배지
import { useState } from 'react'
import { CheckIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Segmented } from '@/components/ui/segmented'
import { Pane } from '@/features/today/parts'
import { showToast } from '@/lib/toast'
import { useIsOffice3d } from '@/map/office3d/office3dMode'
import { useOffice } from '@/store'
import { isInSeason, isSetComplete, SHOP_ITEMS, SHOP_SETS, shopItem, type ShopItem } from '@shared/economy'
import { t } from '@shared/i18n'
import { coinText } from './coin'
import { Preview } from './items'
import { OfficeDex } from './officeDex'

type Shelf = 'office' | 'sets'
/** 3D 사무실을 쓰면 사무실 가구 도감도 함께 본다 */
export function Collection({ onFind }: { onFind: (item: ShopItem) => void }) {
  const isOffice3d = useIsOffice3d()
  const [shelf, setShelf] = useState<Shelf>('office')
  if (!isOffice3d) return <Sets onFind={onFind} />
  return (
    <div className="flex flex-col gap-4">
      <Segmented
        size="sm"
        className="self-start"
        aria-label={t('d3.dex')}
        value={shelf}
        onValueChange={setShelf}
        options={[
          { value: 'office', label: t('d3.dex.office') },
          { value: 'sets', label: t('d3.dex.sets') },
        ]}
      />
      {shelf === 'office' ? <OfficeDex /> : <Sets onFind={onFind} />}
    </div>
  )
}

function Sets({ onFind }: { onFind: (item: ShopItem) => void }) {
  const owned = useOffice((s) => s.shop.owned)
  const level = useOffice((s) => s.company.level)
  const done = SHOP_SETS.filter((set) => isSetComplete(set, owned)).length
  const have = SHOP_ITEMS.filter((i) => owned[i.id]).length

  const handleFind = (item: ShopItem) => {
    // 시즌이 지난 한정판은 상점에 없다 — 언제 다시 파는지만 알린다
    if (!isInSeason(item)) {
      showToast({ title: t('v3shop.dex.seasonOut', { name: item.name, season: item.season?.name ?? '' }) })
      return
    }
    if (level < item.minLevel) showToast({ title: t('v3shop.dex.levelLocked', { name: item.name, level: item.minLevel }) })
    onFind(item)
  }

  return (
    <div className="flex flex-col gap-4">
      <span className="text-muted-foreground phone:text-base text-[13px]">{t('v3shop.dex.summary', { sets: SHOP_SETS.length, done, have, total: SHOP_ITEMS.length })}</span>
      <div className="grid grid-cols-1 gap-3 @min-[768px]/page:grid-cols-2 @min-[1400px]/page:grid-cols-3">
        {SHOP_SETS.map((set) => {
          const items = set.itemIds.map(shopItem).filter((i): i is ShopItem => Boolean(i))
          const got = items.filter((i) => owned[i.id]).length
          const isDone = isSetComplete(set, owned)
          return (
            <Pane key={set.id} pad className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="phone:text-lg m-0 min-w-0 text-base leading-6 font-bold [overflow-wrap:anywhere]">{set.name}</h3>
                <Badge variant={isDone ? 'ok' : 'neutral'} className="phone:h-7 phone:text-sm tabular-nums">
                  {got}/{items.length}
                </Badge>
              </div>
              {isDone ? (
                <Badge variant="ok" className="phone:h-auto phone:min-h-7 phone:text-sm self-start whitespace-normal">
                  <CheckIcon /> {t('v3shop.dex.done', { reward: coinText(set.reward) })}
                </Badge>
              ) : (
                <span className="text-muted-foreground phone:text-base text-xs">{t('v3shop.dex.reward', { reward: coinText(set.reward) })}</span>
              )}
              {/* PC·태블릿: 2열 그림 칸 / 폰: 한 줄(그림 | 이름 + 없음·어디서 사나요?) */}
              <div className="phone:grid-cols-1 phone:gap-0 grid grid-cols-2 gap-2">
                {items.map((item) => {
                  const isHave = Boolean(owned[item.id])
                  return (
                    <div
                      key={item.id}
                      className="phone:grid phone:grid-cols-[88px_minmax(0,1fr)] phone:items-center phone:gap-x-3 phone:border-t phone:border-(--line) phone:py-2 phone:text-left flex min-w-0 flex-col items-center gap-0.5 text-center"
                    >
                      <Preview item={item} isMissing={!isHave} className="phone:row-span-2 w-full" />
                      <span className="phone:text-base min-w-0 text-xs leading-[18px] [overflow-wrap:anywhere]">
                        {item.name}
                        {isHave ? (
                          <span className="text-(--ok) phone:inline hidden font-semibold"> · {t('v3shop.dex.have')}</span>
                        ) : (
                          <span className="text-muted-foreground"> · {t('v3shop.dex.missing')}</span>
                        )}
                      </span>
                      {!isHave && (
                        <button
                          type="button"
                          onClick={() => handleFind(item)}
                          className="text-primary phone:min-h-10 phone:justify-self-start phone:text-base min-h-8 cursor-pointer bg-transparent text-xs font-semibold hover:underline"
                        >
                          {t('v3shop.dex.where')}
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
            </Pane>
          )
        })}
      </div>
    </div>
  )
}
