// 직원별 사용량 (시안 payroll.js usage): PC는 표(직원 · 완료 업무 · AI 사용량 적음/보통/많음 · 전체 중 비중), 폰은 카드 목록.
// 사람이 많으면 찾기 · 정렬 · 팀 거르기. 토큰 원래 숫자는 맨 아래 '자세히' 안에만
import { useMemo, useState } from 'react'
import { CheckIcon, ChevronRightIcon, SearchIcon } from 'lucide-react'
import { PopMenu, PopMenuItem } from '@/components/pop-menu'
import { filterPillClass } from '@/components/ui/filter-pill'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import { SECRETARY_ID, formatTokens, type Payslip, type PayslipRow } from '@shared/types'
import { fmtNumber, t } from '@shared/i18n'
import { roleLabel } from '@shared/roleLabel'
import { Adv, MoreLink, Pane, SectionHead, StatusBadge, type Tone } from '../today/parts'
import { Avatar } from '../StaffCard'
import { SecretaryFace } from '../secretary/SecretaryFace'
import { PhoneSearch } from '@/components/ui/phone-search'

/** 처음 보이는 사람 수 — 넘으면 '모두 보기' */
const LIST_PAGE = 12
/** 이보다 많으면 찾기·정렬·팀 거르기 줄 */
const TOOLS_FROM = 6

type Sort = 'used' | 'done' | 'name'
const SORTS: Sort[] = ['used', 'done', 'name']

const usedOf = (r: PayslipRow) => r.tokensIn + r.tokensOut

/** 전체 중 비중으로 적음·보통·많음 (시안 level: 30% 이상 많음, 15% 이상 보통) */
function level(share: number): { tone: Tone; key: 'v3pay.level.high' | 'v3pay.level.mid' | 'v3pay.level.low' } {
  if (share >= 0.3) return { tone: 'wait', key: 'v3pay.level.high' }
  if (share >= 0.15) return { tone: 'neutral', key: 'v3pay.level.mid' }
  return { tone: 'ok', key: 'v3pay.level.low' }
}

function RowFace({ r, size }: { r: PayslipRow; size: 'size-6' | 'size-8' }) {
  return r.staffId === SECRETARY_ID ? <SecretaryFace className={cn(size, 'shrink-0')} /> : <Avatar avatar={r.avatar} name={r.name} className={cn(size, 'shrink-0 rounded-full')} />
}

function ShareBar({ share }: { share: number }) {
  const pct = Math.round(share * 100)
  return (
    <div className="text-muted-foreground phone:text-base flex items-center gap-2 text-xs leading-[18px]">
      <div className="h-2 min-w-10 flex-1 overflow-hidden rounded-full bg-(--fill)">
        <div className="bg-primary h-full rounded-full" style={{ width: `${pct}%` }} />
      </div>
      <span className="w-10 shrink-0 text-right tabular-nums">{pct}%</span>
    </div>
  )
}

export function UsagePane({ slip, periodLabel }: { slip: Payslip; periodLabel: string }) {
  const staff = useOffice((s) => s.staff)
  const teams = useOffice((s) => s.teams)
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<Sort>('used')
  const [teamId, setTeamId] = useState<string | null>(null)
  const [isAll, setIsAll] = useState(false)

  const total = slip.rows.reduce((n, r) => n + usedOf(r), 0)
  const teamOf = (id: string) => staff.find((s) => s.id === id)?.teamId ?? null
  const usedTeams = teams.filter((tm) => slip.rows.some((r) => teamOf(r.staffId) === tm.id))
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = slip.rows.filter((r) => (!q || r.name.toLowerCase().includes(q) || roleLabel(r.role).toLowerCase().includes(q)) && (!teamId || teamOf(r.staffId) === teamId))
    const by = { used: (a: PayslipRow, b: PayslipRow) => usedOf(b) - usedOf(a), done: (a: PayslipRow, b: PayslipRow) => b.tasksDone - a.tasksDone || usedOf(b) - usedOf(a), name: (a: PayslipRow, b: PayslipRow) => a.name.localeCompare(b.name) }[sort]
    return [...list].sort(by)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slip.rows, query, sort, teamId, staff])
  const shown = isAll ? rows : rows.slice(0, LIST_PAGE)
  const left = rows.length - shown.length
  const isTools = slip.rows.length > TOOLS_FROM
  const share = (r: PayslipRow) => (total > 0 ? usedOf(r) / total : 0)

  const sortLabel = t('v3pay.sort.label', { name: t(`v3pay.sort.${sort}`) })
  const teamLabel = t('v3pay.team.label', { name: usedTeams.find((tm) => tm.id === teamId)?.name ?? t('v3pay.team.all') })

  return (
    <Pane>
      <SectionHead title={t('v3pay.usage.title')} n={fmtNumber(slip.rows.length)} note={t('v3pay.usage.note', { period: periodLabel, sort: t(`v3pay.sort.${sort}`) })} />
      {/* 제목 글줄과 조작 줄 사이 16 = 제목 아래 4 + 위 12 (12-07 직원 목록과 같게) */}
      {isTools && (
        <div className="flex min-w-0 flex-wrap items-center gap-2 px-4 pt-3 pb-2">
          {/* 폰: 칸 대신 돋보기 유리 버튼, 누르면 펼침 (108절) */}
          <PhoneSearch query={query} onClear={() => setQuery('')} label={t('v3pay.search')}>
            <div className="relative min-w-0 max-w-[280px] flex-[1_1_200px] phone:max-w-none">
              <SearchIcon aria-hidden className="text-muted-foreground pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2" />
              <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('v3pay.search')} aria-label={t('v3pay.search')} className="h-10 pl-10" />
            </div>
          </PhoneSearch>
          {/* 정렬·팀 모두 유리 알약 (25절). 정렬은 늘 값이 있어 중립, 팀은 거를 때만 켜진 색 */}
          <PopMenu opens="down" label={sortLabel} buttonClassName={filterPillClass()} icon={sortLabel}>
            {(close) =>
              SORTS.map((s) => (
                <PopMenuItem
                  key={s}
                  icon={<CheckIcon className={cn(sort !== s && 'invisible')} />}
                  onClick={() => {
                    setSort(s)
                    close()
                  }}
                >
                  {t(`v3pay.sort.${s}`)}
                </PopMenuItem>
              ))
            }
          </PopMenu>
          {usedTeams.length > 0 && (
            <PopMenu
              opens="down"
              label={teamLabel}
              buttonClassName={filterPillClass(teamId !== null)}
              icon={teamLabel}
            >
              {(close) =>
                [null, ...usedTeams].map((tm) => (
                  <PopMenuItem
                    key={tm?.id ?? 'all'}
                    icon={<CheckIcon className={cn(teamId !== (tm?.id ?? null) && 'invisible')} />}
                    onClick={() => {
                      setTeamId(tm?.id ?? null)
                      close()
                    }}
                  >
                    {tm ? tm.name : t('v3pay.team.all')}
                  </PopMenuItem>
                ))
              }
            </PopMenu>
          )}
        </div>
      )}

      {rows.length === 0 ? (
        <div className="text-muted-foreground phone:text-base border-t border-(--line) p-4 text-xs">{t('v3pay.usage.noMatch')}</div>
      ) : (
        <>
          {/* PC·태블릿: 표 */}
          <div className="phone:hidden overflow-x-auto px-4 pt-2 pb-4">
            {/* 직원 패널로 본문이 눌려도 표가 옆으로 넘치지 않게 (최소 폭 고정 대신 칸이 줄어든다) */}
            <table className="w-full max-w-full text-sm">
              <thead className="text-muted-foreground text-left text-xs">
                <tr className="border-b border-(--line)">
                  <th className="py-2 font-semibold">{t('payroll.col.staff')}</th>
                  <th className="w-24 py-2 text-right font-semibold">{t('payroll.col.tasksDone')}</th>
                  <th className="w-28 py-2 pl-4 font-semibold">{t('v3pay.col.amount')}</th>
                  <th className="w-[36%] py-2 font-semibold">{t('v3pay.col.share')}</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => {
                  const lv = level(share(r))
                  return (
                    <tr key={r.staffId} className="border-b border-(--line) last:border-b-0">
                      <td className="py-2.5">
                        <span className="flex min-w-0 items-center gap-2">
                          <RowFace r={r} size="size-6" />
                          <span className="min-w-0">
                            <b className="block truncate font-semibold">{r.name}</b>
                            {r.role && <span className="text-muted-foreground block truncate text-xs">{roleLabel(r.role)}</span>}
                          </span>
                        </span>
                      </td>
                      <td className="text-right tabular-nums">{t('v3pay.count', { n: fmtNumber(r.tasksDone) })}</td>
                      <td className="pl-4">
                        <StatusBadge tone={lv.tone}>{t(lv.key)}</StatusBadge>
                      </td>
                      <td>
                        <ShareBar share={share(r)} />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {/* 폰: 카드 목록 */}
          <ul className="phone:block m-0 hidden list-none p-0">
            {shown.map((r) => {
              const lv = level(share(r))
              return (
                <li key={r.staffId} className="flex min-w-0 items-start gap-3 border-t border-(--line) px-4 py-3">
                  <RowFace r={r} size="size-8" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                      <b className="text-base leading-6 [overflow-wrap:anywhere]">{r.name}</b>
                      <span className="flex items-center gap-2">
                        <StatusBadge tone={lv.tone}>{t(lv.key)}</StatusBadge>
                        <span className="text-muted-foreground text-base">{t('v3pay.doneN', { n: fmtNumber(r.tasksDone) })}</span>
                      </span>
                    </div>
                    <div className="mt-1.5">
                      <ShareBar share={share(r)} />
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
          {left > 0 && (
            <div className="border-t border-(--line) px-4">
              <MoreLink onClick={() => setIsAll(true)} className="inline-flex items-center gap-0.5">
                {t('v3pay.usage.all', { total: fmtNumber(rows.length), n: fmtNumber(left) })}
                <ChevronRightIcon className="size-3.5" />
              </MoreLink>
            </div>
          )}
        </>
      )}

      <div className="border-t border-(--line) p-2">
        <Adv tag={t('v3pay.more')} note={t('v3pay.tokens.title')}>
          <p className="text-muted-foreground phone:text-base m-0 text-xs leading-[18px]">
            {t('v3pay.tokens.desc')} {t('payroll.total', { n: formatTokens(total) })}
            {slip.savedTokens > 0 && ` · ${t('payroll.saved', { n: formatTokens(slip.savedTokens) })}`}
          </p>
          <div className="overflow-x-auto">
            <table className="phone:text-base w-full min-w-[300px] text-[13px]">
              <thead className="text-muted-foreground text-left text-xs">
                <tr className="border-b border-(--line)">
                  <th className="py-1.5 font-semibold">{t('payroll.col.staff')}</th>
                  <th className="py-1.5 text-right font-semibold" title={t('payroll.col.tokensIn.hint')}>
                    {t('payroll.col.tokensIn')}
                  </th>
                  <th className="py-1.5 text-right font-semibold">{t('payroll.col.tokensOut')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.staffId} className="border-b border-(--line) last:border-b-0">
                    <td className="py-1.5">{r.name}</td>
                    <td className="text-right tabular-nums">{formatTokens(r.tokensIn)}</td>
                    <td className="text-right tabular-nums">{formatTokens(r.tokensOut)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Adv>
      </div>
    </Pane>
  )
}
