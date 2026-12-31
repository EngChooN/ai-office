// 코인 내역 한 줄의 이름을 지금 화면 언어로. 장부에는 만든 때의 글(머리말은 한국어, 물건 이름은 그때 언어)이 저장돼 있어,
// 정해진 모양이면 읽어서 다시 만들고 모르는 모양이면 저장된 글 그대로 보여 준다 (저장 형식은 바꾸지 않는다)
import { ACHIEVEMENTS, DAILY_POOL, SHOP_ITEMS, SHOP_SETS, type LedgerRow } from './economy.ts'
import { LANGS, t, tx, type TKey } from './i18n/index.ts'
import { BUILD_LABEL, EVENT_LABEL, EXTRAS_3D, GIFT_LABEL, GOAL_LABEL, START_DONE_LABEL, START_STEP_LABEL, UNBUILD_LABEL, WISH_LABEL } from './office3d.ts'
import { levelTitle } from './i18n/names.ts'

let keyByName: Map<string, string> | null = null
/** 물건·세트·미션 이름(4개 언어 어느 것이든) → 사전 키 */
function nameKeys() {
  if (keyByName) return keyByName
  const map = new Map<string, string>()
  const keys = [...SHOP_ITEMS.map((i) => `item.${i.id}.name`), ...SHOP_SETS.map((s) => `set.${s.id}`), ...[...DAILY_POOL, ...ACHIEVEMENTS].map((m) => `mission.${m.id}`), ...EXTRAS_3D.map((e) => `d3.item.${e.model}`)]
  for (const key of keys)
    for (const lang of LANGS) {
      const name = tx(key, '', undefined, lang)
      if (name && !map.has(name)) map.set(name, key)
    }
  return (keyByName = map)
}
/** 앞에 그림 글자가 붙어 있어도('🌿 정원 세트') 이름만 바꾼다. 모르는 이름이면 그대로 */
function localName(stored: string) {
  const exact = nameKeys().get(stored)
  if (exact) return tx(exact, stored)
  const at = stored.indexOf(' ')
  const key = at > 0 ? nameKeys().get(stored.slice(at + 1)) : undefined
  return key ? `${stored.slice(0, at)} ${tx(key, stored.slice(at + 1))}` : stored
}

const DEAL = ' (특가)'
/** 산 물건의 이름만 지금 언어로 */
export const boughtName = (label: string) => localName(label.slice(label.startsWith('구매: ') ? '구매: '.length : 0, label.endsWith(DEAL) ? -DEAL.length : undefined))
const HEADS: [string, TKey][] = [
  ['세트 완성: ', 'v3shop.ledger.l.set'],
  ['업적: ', 'v3shop.ledger.l.achievement'],
  ['오늘의 미션: ', 'v3shop.ledger.l.mission'],
]
const OFFICE_3D: Record<string, TKey> = { [BUILD_LABEL]: 'd3.ledger.build', [UNBUILD_LABEL]: 'd3.ledger.unbuild', [GIFT_LABEL]: 'd3.ledger.gift', [WISH_LABEL]: 'd3.ledger.wish', [GOAL_LABEL]: 'd3.goal', [START_STEP_LABEL]: 'd3.start.ledger.step', [START_DONE_LABEL]: 'd3.start.ledger.done', [EVENT_LABEL.season]: 'd3.event.season', [EVENT_LABEL.parcel]: 'd3.event.parcel', [EVENT_LABEL.tour]: 'd3.event.tour', [EVENT_LABEL.year]: 'd3.event.year', [EVENT_LABEL.party]: 'd3.event.party' }
const PRACTICES: TKey[] = ['tutorial.picker.task', 'tutorial.picker.meeting']

export function ledgerLabel(r: Pick<LedgerRow, 'kind' | 'label'>): string {
  const { kind, label } = r
  // 일한 수당은 PC 글(토큰 수 포함) 대신 쉬운 말로
  if (kind === 'wage') return t('v3shop.ledger.wage')
  if (Object.hasOwn(OFFICE_3D, label)) return t(OFFICE_3D[label])
  if (kind === 'purchase' && label.startsWith('구매: ')) {
    const isDeal = label.endsWith(DEAL)
    const name = localName(label.slice('구매: '.length, isDeal ? -DEAL.length : undefined))
    return t(isDeal ? 'v3shop.ledger.l.buyDeal' : 'v3shop.ledger.l.buy', { name })
  }
  if (kind === 'levelup') {
    const m = /^Lv\.(\d+) (.+) 달성 보상$/.exec(label)
    return m ? t('v3shop.ledger.l.level', { level: m[1], title: levelTitle(Number(m[1]), m[2]) }) : label
  }
  if (kind === 'bonus') {
    // 업무 제목은 대표가 쓴 글이라 그대로
    if (label.startsWith('업무 완료: ')) return t('v3shop.ledger.l.task', { title: label.slice('업무 완료: '.length) })
    for (const [head, key] of HEADS) if (label.startsWith(head)) return t(key, { name: localName(label.slice(head.length)) })
    for (const p of PRACTICES)
      if (LANGS.some((l) => t('tutorial.reward.label', { name: t(p, undefined, l) }, l) === label)) return t('tutorial.reward.label', { name: t(p) })
  }
  return label
}
