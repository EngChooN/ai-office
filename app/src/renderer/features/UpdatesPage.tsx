import { useState, type ReactNode } from 'react'
import { ChevronDownIcon, ChevronLeftIcon, ChevronUpIcon, DownloadIcon, RefreshCwIcon } from 'lucide-react'
import { DuoIcon } from '@/components/duo-icon'
import { Markdown } from '@/components/markdown'
import { MoreToggle } from '@/components/more-toggle'
import { Button } from '@/components/ui/button'
import { Page } from '@/components/ui/page'
import { cn } from '@/lib/utils'
import { APP_VERSION, releasesFor, type ChangeSection, type Release } from '@/lib/changelog'
import { useLang } from '@/lib/i18n'
import { notifiableVersion, updateActions, useUpdateStore } from '@/lib/update'
import { useOffice } from '@/store'
import { summaryItems } from '@shared/changelogParse'
import type { DuoName } from '@shared/iconText'
import { fmtDate, t, type TKey } from '@shared/i18n'
import { RELEASES_PAGE_URL } from '@shared/updateCheck'
import { CanceledNote, DownloadProgress, fmtMb, InstallConfirm, InstallError } from './AppUpdate'
import { openWhatsNewAgain, type WhatsNewEdition } from './whatsNewStore'
import { EmptyCard, FailBox, LoadingNote, Pane, SectionHead, StatusBadge } from './today/parts'

type DetailKind = 'feature' | 'improve' | 'fix'
const DETAIL_KINDS: DetailKind[] = ['feature', 'improve', 'fix']

const KIND_STYLE: Record<DetailKind, { icon: DuoName; badgeKey: TKey; color: string; textClass: string }> = {
  feature: { icon: 'new', badgeKey: 'updates.badge.feature', color: 'var(--status-working)', textClass: 'text-status-working' },
  improve: { icon: 'improve', badgeKey: 'updates.badge.improve', color: 'var(--primary)', textClass: 'text-primary' },
  fix: { icon: 'bug', badgeKey: 'updates.badge.fix', color: 'var(--status-waiting)', textClass: 'text-status-waiting' },
}
const isDetailKind = (kind: string | null): kind is DetailKind => DETAIL_KINDS.includes(kind as DetailKind)

/** 여러 새 버전을 한 번에 받을 때 회색 상자에 처음 보이는 버전 수 (시안 updates many: 3개 + 'n개 더 보기') */
const BUNDLED_VISIBLE = 3

const countBullets = (body: string) => body.split('\n').filter((l) => /^[-*] /.test(l)).length

/** 상세(새 기능·개선·버그 수정) 종류별 항목 수 */
function kindCounts(release: Release): Record<DetailKind, number> {
  const counts = { feature: 0, improve: 0, fix: 0 }
  for (const s of release.sections) if (isDetailKind(s.kind)) counts[s.kind] += countBullets(s.body)
  return counts
}

/** "11월 12일" — 올해가 아니면 연도까지 */
function shortDate(date: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  if (!m) return date
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  const isThisYear = d.getFullYear() === new Date().getFullYear()
  return fmtDate(d, isThisYear ? { month: 'long', day: 'numeric' } : { year: 'numeric', month: 'long', day: 'numeric' })
}

/** 새 기능·개선·수정 배지 — 글자는 본문색(대비), 아이콘·배경만 종류 색 */
function KindBadge({ kind, count }: { kind: DetailKind; count?: number }) {
  const { icon, badgeKey, color, textClass } = KIND_STYLE[kind]
  return (
    <span className="text-card-foreground inline-flex h-[22px] min-w-[66px] shrink-0 items-center gap-1 rounded-full pr-2 pl-1.5 text-[11.5px] font-semibold phone:h-7 phone:text-base" style={{ backgroundColor: `color-mix(in oklab, ${color} 12%, var(--card))` }}>
      <DuoIcon name={icon} size={14} className={textClass} />
      {t(badgeKey)}
      {count !== undefined && <span className="tabular-nums">{count}</span>}
    </span>
  )
}

/** 머리줄 오른쪽 종류별 개수 */
function KindCounts({ release }: { release: Release }) {
  const counts = kindCounts(release)
  return (
    <span className="text-muted-foreground flex items-center gap-2.5 phone:text-base text-xs">
      {DETAIL_KINDS.filter((k) => counts[k] > 0).map((k) => (
        <span key={k} className="inline-flex items-center gap-0.5" title={t(KIND_STYLE[k].badgeKey)}>
          <DuoIcon name={KIND_STYLE[k].icon} size={14} className={KIND_STYLE[k].textClass} label={t(KIND_STYLE[k].badgeKey)} />
          <span className="tabular-nums">{counts[k]}</span>
        </span>
      ))}
    </span>
  )
}

/** 상세 섹션 — 종류 배지에 개수를 붙여 제목으로. 제목 없는 본문(기기별 차이·옛 형식)은 회색 상자로 맨 아래 */
function DetailSections({ sections, isUntrusted }: { sections: ChangeSection[]; isUntrusted: boolean }) {
  const titled = sections.filter((s) => s.kind !== 'summary' && (isDetailKind(s.kind) || s.title))
  const notes = sections.filter((s) => s.kind === 'other' && !s.title)
  return (
    <div className="flex flex-col gap-4">
      {titled.map((sec, i) => (
        <section key={i} className="flex flex-col gap-1.5">
          {isDetailKind(sec.kind) ? <KindBadge kind={sec.kind} count={countBullets(sec.body)} /> : <h3 className="text-muted-foreground phone:text-base text-xs font-semibold">{sec.title}</h3>}
          <Markdown doc className="phone:text-base text-sm" isUntrusted={isUntrusted}>{sec.body}</Markdown>
        </section>
      ))}
      {notes.map((sec, i) => (
        <Markdown key={`n${i}`} className="bg-muted text-muted-foreground rounded-md p-3 phone:text-base text-xs" isUntrusted={isUntrusted}>
          {sec.body}
        </Markdown>
      ))}
    </div>
  )
}

/**
 * 한 버전의 바뀐 점 (업데이트 소식·새 소식 창이 같이 쓴다).
 * '한눈에 보기'가 있으면 그것만 펼치고 상세는 접는다. 없는 옛 버전은 상세를 그대로 보인다
 */
export function ReleaseNotes({ release, isUntrusted = false }: { release: Release; isUntrusted?: boolean }) {
  const [isOpen, setIsOpen] = useState(false)
  const summary = release.sections.find((s) => s.kind === 'summary')
  if (!summary) return <DetailSections sections={release.sections} isUntrusted={isUntrusted} />

  const deviceNote = release.sections.find((s) => s.kind === 'other' && !s.title)
  const details = release.sections.filter((s) => s.kind !== 'summary' && s !== deviceNote)
  const total = details.reduce((n, s) => n + countBullets(s.body), 0)
  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col gap-[7px]">
        {summaryItems(summary.body).map((item, i) => (
          <li key={i} className="flex items-start gap-2 phone:text-base text-sm leading-[22px]">
            {isDetailKind(item.kind) && <KindBadge kind={item.kind} />}
            <Markdown className="min-w-0 flex-1" isUntrusted={isUntrusted}>{item.text}</Markdown>
          </li>
        ))}
      </ul>
      {deviceNote && <Markdown className="text-muted-foreground phone:text-base text-xs" isUntrusted={isUntrusted}>{deviceNote.body}</Markdown>}
      {details.length > 0 && (
        <>
          <MoreToggle open={isOpen} onToggle={() => setIsOpen((v) => !v)} moreLabel={t('updates.showAll', { n: total })} className="[&>button]:min-h-8" />
          {isOpen && <DetailSections sections={details} isUntrusted={isUntrusted} />}
        </>
      )}
    </div>
  )
}

const AGAIN: Partial<Record<string, WhatsNewEdition>> = { '2.0.0': '2.0', '2.1.0': '2.1', '2.2.0': '2.2' }
const AGAIN_LABEL: Record<WhatsNewEdition, TKey> = { '2.0': 'wn20.again', '2.1': 'wn21.again', '2.2': 'wn22.again' }
/** 큰 안내가 있던 버전의 글 아래 [다시 보기] — ReleaseNotes는 소식 창·설치 전 새 버전 칸도 같이 쓰므로 그 바깥에 둔다 */
function WhatsNewAgain({ version }: { version: string }) {
  const edition = AGAIN[version]
  if (!edition) return null
  return (
    <Button variant="secondary" className="phone:w-full w-fit" onClick={() => openWhatsNewAgain(edition)}>
      {t(AGAIN_LABEL[edition])}
    </Button>
  )
}

function ReleaseHeader({ release, chip }: { release: Release; chip?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <h2 className="text-lg font-bold">v{release.version}</h2>
      {chip}
      <span className="text-muted-foreground phone:text-base text-xs">{[release.date && shortDate(release.date), release.note].filter(Boolean).join(' · ')}</span>
      <span className="ml-auto max-sm:ml-0 max-sm:basis-full">
        <KindCounts release={release} />
      </span>
    </header>
  )
}

/** 마크다운 기호를 뗀 한 줄 (지난 버전 줄의 요약) */
const plainLine = (text: string) => text.replace(/\*\*|__|`/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').trim()

/** 지난 버전 한 줄 요약: '한눈에 보기' 첫 줄, 없으면 상세 첫 줄 */
function firstLine(release: Release) {
  const summary = release.sections.find((s) => s.kind === 'summary')
  const first = summary ? summaryItems(summary.body)[0]?.text : release.sections.flatMap((s) => s.body.split('\n')).find((l) => /^[-*] /.test(l))?.slice(2)
  return first ? plainLine(first) : ''
}

/**
 * 지난 버전 (시안 updates oldList): 카드 하나 안에 버전마다 한 줄 — 'v1.10.0 · 11월 20일' + 요약 한 줄 + [펼치기].
 * 펼치면 그 줄 아래에 바뀐 점을 그대로 연다
 */
function PastList({ releases }: { releases: Release[] }) {
  const [openVersions, setOpenVersions] = useState<ReadonlySet<string>>(() => new Set())
  const toggle = (v: string) =>
    setOpenVersions((cur) => {
      const next = new Set(cur)
      if (next.has(v)) next.delete(v)
      else next.add(v)
      return next
    })
  return (
    <Pane>
      <SectionHead title={t('updates.past')} n={releases.length} note={t('v3upd.past.note')} />
      <div className="mt-2 border-t border-(--line)">
        {releases.map((r) => {
          const isOpen = openVersions.has(r.version)
          const line = firstLine(r)
          const panelId = `past-${r.version}`
          return (
            <div key={r.version} className="border-t border-(--line) first:border-t-0">
              <div className="phone:min-h-16 flex min-h-14 flex-wrap items-center gap-3 px-4 py-2">
                <div className="min-w-0 flex-[1_1_200px]">
                  <b className="phone:text-base text-sm leading-5 font-semibold">v{r.version}</b>
                  {r.date && <span className="text-muted-foreground phone:text-base text-xs"> · {shortDate(r.date)}</span>}
                  {line && <span className="text-muted-foreground phone:text-base block truncate text-xs leading-[18px]">{line}</span>}
                </div>
                <Button variant="ghost" size="sm" aria-expanded={isOpen} aria-controls={panelId} aria-label={`v${r.version} ${t(isOpen ? 'v3upd.past.close' : 'v3upd.past.open')}`} onClick={() => toggle(r.version)}>
                  {isOpen ? <ChevronUpIcon /> : <ChevronDownIcon />}
                  {t(isOpen ? 'v3upd.past.close' : 'v3upd.past.open')}
                </Button>
              </div>
              {isOpen && (
                <div id={panelId} className="flex flex-col gap-4 px-4 pb-4">
                  <ReleaseNotes release={r} />
                  <WhatsNewAgain version={r.version} />
                </div>
              )}
            </div>
          )
        })}
      </div>
    </Pane>
  )
}

/** 한 버전의 바뀐 점 수: 상세 항목 수, 상세가 없으면 '한눈에 보기' 줄 수 */
function changeCount(release: Release) {
  const counts = kindCounts(release)
  const detail = counts.feature + counts.improve + counts.fix
  if (detail) return detail
  const summary = release.sections.find((s) => s.kind === 'summary')
  return summary ? summaryItems(summary.body).length : release.sections.reduce((n, s) => n + countBullets(s.body), 0)
}

/**
 * 여러 새 버전이 밀렸을 때 (시안 updates many): 'v…부터 v…까지 n개를 한 번에 받아요' + 회색 상자 안에 버전마다 접힌 줄
 * ('v1.11.0 / 12월 3일 · 바뀐 점 5가지' + [펼치기]). 처음엔 3개만, 나머지는 맨 아래 '함께 받는 이전 새 버전 · n개 더 보기'
 */
function BundledVersions({ releases, skippedVersion }: { releases: Release[]; skippedVersion: string | null }) {
  const [openVersions, setOpenVersions] = useState<ReadonlySet<string>>(() => new Set())
  const [isAll, setIsAll] = useState(false)
  const toggle = (v: string) =>
    setOpenVersions((cur) => {
      const next = new Set(cur)
      if (next.has(v)) next.delete(v)
      else next.add(v)
      return next
    })
  const visible = isAll ? releases : releases.slice(0, BUNDLED_VISIBLE)
  const hidden = releases.length - visible.length
  const skippedN = releases.filter((r) => r.version === skippedVersion).length
  return (
    <>
      <p className="text-muted-foreground phone:text-base m-0 text-[13px] leading-5">
        {t('v3upd.many.hint', { from: releases[releases.length - 1].version, to: releases[0].version, n: releases.length })}
        {skippedN > 0 && ` ${t('v3upd.many.skippedHint', { n: skippedN })}`}
      </p>
      <div className="overflow-hidden rounded-(--r-in) bg-(--surface-2)">
        {visible.map((r) => {
          const isOpen = openVersions.has(r.version)
          const panelId = `bundled-${r.version}`
          const meta = [r.date && shortDate(r.date), r.version === skippedVersion && t('updates.new.skippedChip'), t('v3upd.many.changes', { n: changeCount(r) })].filter(Boolean).join(' · ')
          return (
            <div key={r.version} className="border-t border-(--line) first:border-t-0">
              <div className="phone:min-h-16 flex min-h-14 flex-wrap items-center gap-3 px-4 py-2">
                <div className="min-w-0 flex-[1_1_200px]">
                  <b className="phone:text-base block text-sm leading-5 font-semibold">v{r.version}</b>
                  <span className="text-muted-foreground phone:text-base phone:leading-6 block text-xs leading-[18px]">{meta}</span>
                </div>
                <Button variant="ghost" size="sm" aria-expanded={isOpen} aria-controls={panelId} aria-label={`v${r.version} ${t(isOpen ? 'v3upd.past.close' : 'v3upd.past.open')}`} onClick={() => toggle(r.version)}>
                  {isOpen ? <ChevronUpIcon /> : <ChevronDownIcon />}
                  {t(isOpen ? 'v3upd.past.close' : 'v3upd.past.open')}
                </Button>
              </div>
              {isOpen && (
                <div id={panelId} className="px-4 pb-4">
                  <ReleaseNotes release={r} isUntrusted />
                </div>
              )}
            </div>
          )
        })}
        {hidden > 0 && (
          <div className="phone:min-h-16 flex min-h-14 flex-wrap items-center gap-3 border-t border-(--line) px-4 py-2">
            <span className="text-muted-foreground phone:text-base min-w-0 flex-1 text-xs">{t('updates.new.alsoIncluded')}</span>
            <Button variant="ghost" size="sm" onClick={() => setIsAll(true)}>
              {t('v3upd.many.more', { n: hidden })}
            </Button>
          </div>
        )}
      </div>
    </>
  )
}

/** 새 버전 카드 맨 위 배지: 설치 대기 · 내려받는 중 · 실패 · 건너뜀 · 새 버전 n개 */
function NewBadge({ isSkipped, count }: { isSkipped: boolean; count: number }) {
  const install = useUpdateStore((s) => s.status?.install)
  const phase = install?.phase
  if (phase === 'downloading' || phase === 'preparing') return <StatusBadge tone="info">{t('v3upd.badge.downloading')}</StatusBadge>
  if (phase === 'failed') return <StatusBadge tone="err">{t(install?.installError === 'download' ? 'v3upd.badge.failedDownload' : 'v3upd.badge.failedInstall')}</StatusBadge>
  if (isSkipped) return <StatusBadge tone="neutral">{t('updates.new.skippedChip')}</StatusBadge>
  return <StatusBadge tone="wait">{count > 1 ? t('v3upd.badge.many', { n: count }) : t('v3upd.badge.waiting')}</StatusBadge>
}

/**
 * 아직 설치하지 않은 새 버전 — 맨 위 카드 하나 (시안 updates · waiting / progress / error / many).
 * 배지·공개 날짜·크기(받기 시작해 알게 된 뒤) → 제목 → 지금 → 설치하면 → 바뀐 점 → 버튼 줄(또는 내려받는 중 막대·실패 상자).
 * 여러 버전이 밀렸으면 최신은 요약, 이전 것은 한 줄로 묶는다 (설치는 한 번에 최신으로). [이 버전 건너뛰기]로 건너뛴 버전이면 힘을 뺀다
 */
function NewVersionCard() {
  const status = useUpdateStore((s) => s.status)
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)
  const releases = status?.news?.releases.filter((r) => r.version !== APP_VERSION) ?? []
  if (status?.state !== 'available' || !status.latest || !releases.length) return null

  const [top, ...included] = releases
  const isSkipped = notifiableVersion(status) === null
  const phase = status.install.phase
  const isBusy = phase === 'downloading' || phase === 'preparing'
  const total = status.install.totalBytes
  return (
    <Pane className={cn('flex flex-col gap-3 p-4', isSkipped ? 'shadow-(--shadow-card)' : 'shadow-[inset_0_3px_0_var(--wait),var(--shadow-card)]')}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-muted-foreground phone:text-base flex flex-wrap items-center gap-2 text-xs">
          <NewBadge isSkipped={isSkipped} count={releases.length} />
          {top.date && <span>{t('v3upd.published', { date: shortDate(top.date) })}</span>}
        </div>
        {total ? <span className="text-muted-foreground phone:text-base text-xs tabular-nums">{t('v3upd.size', { mb: fmtMb(total) })}</span> : null}
      </div>
      <h2 className="phone:text-lg m-0 text-lg leading-[26px] font-bold [overflow-wrap:anywhere]">{t('v3upd.title', { version: status.latest.version })}</h2>
      <p className="text-muted-foreground phone:text-base m-0 text-[13px] leading-5">{t('v3upd.arrow', { current: status.current, latest: status.latest.version })}</p>
      {isSkipped && <p className="text-muted-foreground phone:text-base m-0 text-xs">{t('updates.new.skippedHint')}</p>}
      {included.length > 0 ? (
        <BundledVersions releases={releases} skippedVersion={status.skippedVersion} />
      ) : (
        <ReleaseNotes release={top} isUntrusted />
      )}
      {status.news?.isCut && (
        <a href={RELEASES_PAGE_URL} target="_blank" rel="noreferrer" className="text-primary phone:text-base w-fit text-xs underline underline-offset-2">
          {t('updates.new.moreOnGithub')}
        </a>
      )}
      <div className="border-t border-(--line) pt-3">
        {isBusy ? (
          <DownloadProgress />
        ) : phase === 'failed' ? (
          <InstallError onRetry={() => setIsConfirmOpen(true)} />
        ) : (
          <div className="flex flex-col gap-2">
            <CanceledNote />
            <div className="flex flex-wrap items-center gap-2 max-sm:flex-col max-sm:items-stretch">
              {status.canInstall && (
                <Button onClick={() => setIsConfirmOpen(true)}>
                  <DownloadIcon /> {t('update.install')}
                </Button>
              )}
              <Button variant={status.canInstall ? 'outline' : 'default'} onClick={updateActions.download}>
                {t('update.download')}
              </Button>
              {!isSkipped && (
                <Button variant="ghost" onClick={() => updateActions.skip(status.latest!.version)}>
                  {t('v3upd.skip')}
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
      <InstallConfirm version={status.latest.version} open={isConfirmOpen} onOpenChange={setIsConfirmOpen} />
    </Pane>
  )
}

const timeOf = (ms: number) => fmtDate(ms, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })

/** 오른쪽 '확인 상태' 칸 (시안 updates side): 지금 버전 · 마지막 확인 · 결과, 자동 확인 설명. 폰·좁으면 본문 아래 */
function CheckSide() {
  const status = useUpdateStore((s) => s.status)
  const install = status?.install
  const result =
    !status || status.state === 'idle'
      ? '—'
      : status.state === 'checking'
        ? t('update.section.checking')
        : status.state === 'failed'
          ? t('v3upd.side.failed')
          : status.state === 'upToDate'
            ? t('v3upd.side.upToDate')
            : install?.phase === 'downloading' || install?.phase === 'preparing'
              ? install.progress !== null && install.phase === 'downloading'
                ? t('v3upd.side.downloading', { pct: install.progress })
                : t('update.install.preparing')
              : install?.phase === 'failed'
                ? t(install.installError === 'download' ? 'v3upd.badge.failedDownload' : 'v3upd.badge.failedInstall')
                : t('v3upd.side.available', { version: status.latest?.version ?? '' })
  const rows: [string, string][] = [
    [t('v3upd.side.current'), `v${status?.current ?? APP_VERSION}`],
    [t('v3upd.side.checked'), status?.state === 'checking' ? t('update.section.checking') : status?.checkedAt ? timeOf(status.checkedAt) : t('v3upd.side.never')],
    [t('v3upd.side.result'), result],
  ]
  return (
    <>
      <Pane pad>
        <h2 className="text-muted-foreground phone:text-base m-0 mb-2 text-xs font-bold">{t('v3upd.side.status')}</h2>
        <dl className="phone:text-base m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-[13px] leading-5">
          {rows.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-muted-foreground">{k}</dt>
              <dd className="m-0 font-semibold [overflow-wrap:anywhere]">{v}</dd>
            </div>
          ))}
        </dl>
      </Pane>
      <Pane pad>
        <h2 className="text-muted-foreground phone:text-base m-0 mb-2 text-xs font-bold">{t('v3upd.side.auto')}</h2>
        <p className="phone:text-base m-0 text-[13px] leading-5">{t('v3upd.side.autoDesc')}</p>
      </Pane>
    </>
  )
}

/** 확인 결과 칸: 확인 중 · 확인 못 함 · 최신(빈 상태) — 새 버전이 있으면 새 버전 카드가 대신한다 */
function CheckResult({ onCheck, isChecking }: { onCheck: () => void; isChecking: boolean }) {
  const state = useUpdateStore((s) => s.status?.state)
  if (state === 'checking' || isChecking) return <LoadingNote text={t('v3upd.checking')} />
  if (state === 'failed')
    return (
      <div className="flex flex-col gap-3">
        <FailBox title={t('v3upd.checkFailed')}>{t('update.section.failed')}</FailBox>
        <Button className="w-fit" onClick={onCheck}>
          <RefreshCwIcon /> {t('v3set.retry')}
        </Button>
      </div>
    )
  if (state === 'upToDate')
    return (
      <EmptyCard
        className="shadow-(--shadow-card)"
        title={t('v3upd.empty.title')}
        desc={t('v3upd.empty.desc', { version: APP_VERSION })}
        action={
          <Button onClick={onCheck}>
            <RefreshCwIcon /> {t('update.section.checkNow')}
          </Button>
        }
      />
    )
  return null
}

/** 업데이트 소식: 새 버전(설치 대기) → 지금 버전 → 지난 버전(한 줄씩). PC는 오른쪽 '확인 상태' 칸 */
export function UpdatesPage() {
  const lang = useLang()
  const hasNew = useUpdateStore((s) => s.status?.state === 'available' && !!s.status.news?.releases.some((r) => r.version !== APP_VERSION))
  const isCheckingNow = useUpdateStore((s) => s.status?.state === 'checking')
  const [isChecking, setIsChecking] = useState(false)
  const all = releasesFor(lang)
  // 지금 버전까지(개발 중 미정 항목 포함)는 카드, 그 뒤는 한 줄
  const currentIndex = Math.max(0, all.findIndex((r) => r.version === APP_VERSION))
  const cards = all.slice(0, currentIndex + 1)
  const past = all.slice(currentIndex + 1)
  const isBusy = isChecking || isCheckingNow
  const handleCheck = async () => {
    setIsChecking(true)
    try {
      await updateActions.check()
    } finally {
      setIsChecking(false)
    }
  }
  const canCheck = updateActions.isAvailable
  const setView = useOffice((s) => s.setView)
  return (
    <Page
      title={t('nav.updates')}
      description={t('updates.desc', { version: APP_VERSION })}
      actions={
        <>
          {/* 업데이트 소식은 설정 머리 '업데이트 소식' 버튼으로만 들어오므로(E5) 위쪽 탭 줄 대신 '← 설정'으로 돌아간다. 폰도 머리에 버튼이 있어 보인다 */}
          <Button variant="outline" onClick={() => setView('settings')}>
            <ChevronLeftIcon /> {t('navTab.settings')}
          </Button>
          {canCheck && (
            <Button variant="secondary" onClick={() => void handleCheck()} disabled={isBusy}>
              <RefreshCwIcon className={isBusy ? 'animate-spin motion-reduce:animate-none' : undefined} /> {isBusy ? t('update.section.checking') : t('update.section.checkNow')}
            </Button>
          )}
        </>
      }
    >
      <div className={cn('grid grid-cols-1 items-start gap-4', canCheck && '@min-[1024px]/page:grid-cols-[minmax(0,1fr)_300px] @min-[1024px]/page:gap-6')}>
        <div className="flex min-w-0 flex-col gap-3">
          {canCheck && !hasNew && <CheckResult onCheck={() => void handleCheck()} isChecking={isChecking} />}
          <NewVersionCard />
          {cards.map((r) => {
            const isCurrent = r.version === APP_VERSION
            return (
              <Pane key={r.version} className="flex flex-col gap-4 p-5 max-sm:p-4">
                <ReleaseHeader release={r} chip={isCurrent && <StatusBadge tone="ok">{t('v3upd.currentBadge')}</StatusBadge>} />
                <ReleaseNotes release={r} />
                <WhatsNewAgain version={r.version} />
              </Pane>
            )
          })}
          {past.length > 0 && <PastList releases={past} />}
        </div>
        {canCheck && (
          <aside className="flex min-w-0 flex-col gap-4 @min-[1024px]/page:sticky @min-[1024px]/page:top-(--page-head-h)">
            <CheckSide />
          </aside>
        )}
      </div>
    </Page>
  )
}
