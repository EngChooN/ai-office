// 매뉴얼·지식 › 매뉴얼 탭 — 시안 report/a/manuals.js (탭 틀·빈 상태는 KnowhowPage, 시안 knowhow-2026). 처리 대기(아무도 안 쓰는 매뉴얼) → 여러 명이 이어서 하는 업무 → 한 명이 하는 업무. 목록 + 읽기 상세.
// PC: 목록 320 + 상세 (+ 넓은 PC 오른쪽 240: 지식 바로가기 · 최근 고친 매뉴얼). 폰: 목록 1칸 → 상세 새 화면 + 아래 고정 버튼.
// 만들기·고치기·쓸 사람 고르기·지우기는 모두 앱 안 창 (시안 dlg-knowhow.js)
import { useEffect, useMemo, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { BookOpenIcon, CheckIcon, ChevronRightIcon, PencilIcon, PlusIcon, SearchIcon, Trash2Icon, UsersIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { Input } from '@/components/ui/input'
import { Segmented } from '@/components/ui/segmented'
import { usePageNew, usePageSearch } from '@/mobile/ui'
import { FilterSelect } from '@/components/ui/filter-pill'
import { FloatLayer } from '@/components/ui/layer'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { useHeld } from '@/lib/motion'
import { useOffice } from '@/store'
import { manualLabel } from '@shared/manualName'
import { pickManualUser } from '@shared/manualUser'
import type { Lab, Manual, ManualInput, Staff, Team } from '@shared/types'
import { fmtDate, t } from '@shared/i18n'
import { roleLabel } from '@shared/roleLabel'
import { shortPath } from './status'
import { IS_REMOTE_SCREEN } from '@/shell'
import { ManualEditor } from './ManualEditor'
import { NewManualDialog } from './NewManualDialog'
import { Markdown } from '@/components/markdown'
import { Adv, Banner, DetailFrame, DetailHint, DoneBox, DSec, Face, FailBox, FileLine, hhmm, LoadingNote, MoreLink, Pane, PaneNote, Quote, SectionHead, SkDetail, SkRows, SplitLayout, StatusBadge } from './today/parts'
import { CheckRow, DeleteConfirm, errorText, Pill } from './knowhow/parts'
import { WorkDialog } from './work/WorkDialog'
import { ErrorDetail } from './ErrorDetail'
import { friendlyToastText } from '@shared/ipcError'
import { KnowEmpty, KnowhowPage } from './knowhow/KnowhowPage'
import { useKnowhowUi, type ManualAddWay } from './knowhow/knowhowStore'

/** 이보다 많으면 찾기·거르기 줄을 목록 위에 보인다 (시안 #many의 검색·분류 줄 — 적을 땐 거를 일이 없어 숨김) */
const MANY = 8
/** 구역마다 처음에 보이는 줄 수 */
const SECTION_PAGE = 20

type Filter = 'all' | 'idle' | 'process' | 'personal'
type Section = 'idle' | 'process' | 'personal'

/** 매뉴얼 하나를 누가 쓰는지 — 한 명 업무는 직원, 여러 명 업무는 팀·프로젝트(그 구성원이 얼굴로) */
interface Usage {
  staff: Staff[]
  labs: Lab[]
  teams: Team[]
  /** 쓰는 곳 수 (한 명 업무: 직원 수, 여러 명 업무: 팀·프로젝트 수) */
  count: number
  /** 얼굴로 보일 사람 */
  people: Staff[]
}

const membersOf = (staff: Staff[], labs: Lab[], teams: Team[]) => {
  const ids = new Set([...labs.flatMap((l) => [...l.memberIds, ...(l.leadId ? [l.leadId] : [])]), ...staff.filter((s) => teams.some((tm) => tm.id === s.teamId)).map((s) => s.id)])
  return staff.filter((s) => ids.has(s.id))
}

function useUsage() {
  const staff = useOffice(useShallow((s) => s.staff.filter((x) => x.kind === 'hired' && !x.isQuick)))
  const labs = useOffice((s) => s.labs)
  const teams = useOffice(useShallow((s) => s.teams.filter((tm) => tm.kind === 'hired')))
  return useMemo(
    () =>
      (m: Manual): Usage => {
        if (m.kind === 'personal') {
          const users = staff.filter((s) => s.equipment.skills === 'all' || s.equipment.skills.includes(m.name))
          return { staff: users, labs: [], teams: [], count: users.length, people: users }
        }
        const ul = labs.filter((l) => l.manuals?.includes(m.name))
        const ut = teams.filter((tm) => tm.manuals?.includes(m.name))
        return { staff: [], labs: ul, teams: ut, count: ul.length + ut.length, people: membersOf(staff, ul, ut) }
      },
    [staff, labs, teams],
  )
}

const sectionOf = (m: Manual, u: Usage): Section => (u.count === 0 ? 'idle' : m.kind)

/** 매뉴얼 탭: 업무 매뉴얼(스킬)을 만들고·고치고·쓸 수 있게 한다 */
export function ManualsPage() {
  const manuals = useOffice((s) => s.manuals)
  // 밖에서 가져온 능력은 '가져옴' 꼬리표 (같은 폴더로 맞춘다)
  const [importedDirs, setImportedDirs] = useState<Set<string>>(new Set())
  useEffect(() => {
    void window.office.skillImported().then((l) => setImportedDirs(new Set(l.map((x) => x.dir))), () => {})
  }, [manuals])
  const refresh = useOffice((s) => s.refreshManuals)
  const staff = useOffice(useShallow((s) => s.staff.filter((x) => x.kind === 'hired' && !x.isQuick)))
  const labs = useOffice((s) => s.labs)
  const usageOf = useUsage()
  const [isLoaded, setIsLoaded] = useState(false)
  const [loadError, setLoadError] = useState('')
  // '매뉴얼 추가' 창 — 연 갈래(가져오기 등). null = 닫힘
  const [starting, setStarting] = useState<ManualAddWay | null>(null)
  const [editing, setEditing] = useState<{ input: ManualInput; previousPath?: string } | null>(null)
  const [training, setTraining] = useState<{ manual: Manual; isJustSaved?: boolean } | null>(null)
  const [deleting, setDeleting] = useState<Manual | null>(null)
  // 창들은 닫힘 움직임 동안 마지막 값으로 그려 둔다 (29절)
  const { held: heldStarting, isOpen: isStartOpen } = useHeld(starting)
  const { held: heldEditing, isOpen: isEditOpen } = useHeld(editing)
  const { held: heldTraining, isOpen: isTrainOpen } = useHeld(training)
  const { held: heldDeleting, isOpen: isDeleteOpen } = useHeld(deleting)
  const [query, setQuery] = useState('')
  // 폰: 찾기 칸은 위 막대 찾기 버튼을 눌러야 펼친다 (PhoneShell PAGE_SEARCH_VIEWS, 결재함과 같음)
  const pageSearch = usePageSearch(query, () => setQuery(''))
  // 폰: 매뉴얼 추가는 아래 둥근 ＋ (본문 위 버튼은 PC만 — 시안 manuals.js 폰에는 본문 위 버튼이 없다)
  usePageNew(() => setStarting('describe'))
  // 밖(직원 도구 탭 등)에서 '가져오기'로 연 요청 — 한 번만 받는다
  const manualAdd = useKnowhowUi((s) => s.manualAdd)
  useEffect(() => {
    if (!manualAdd) return
    setStarting(manualAdd.way)
    useKnowhowUi.setState({ manualAdd: null })
  }, [manualAdd])
  const [filter, setFilter] = useState<Filter>('all')
  const [owner, setOwner] = useState('')
  const [shownMore, setShownMore] = useState<Section[]>([])
  const [selPath, setSelPath] = useState<string | null>(null)
  const [isPhoneDetail, setIsPhoneDetail] = useState(false)
  const [justSaved, setJustSaved] = useState<{ path: string; at: number } | null>(null)

  const load = () => {
    setLoadError('')
    refresh()
      .then(() => setIsLoaded(true))
      .catch((e) => (setLoadError(errorText(e)), setIsLoaded(true)))
  }
  useEffect(load, [refresh]) // eslint-disable-line react-hooks/exhaustive-deps

  // 휴대폰에서는 랩 폴더에만 만들 수 있다 (PC가 다른 폴더를 막는다)
  const projectDirs = useMemo(() => [...new Set([...(IS_REMOTE_SCREEN ? [] : staff.map((s) => s.cwd)), ...labs.flatMap((l) => (l.cwd ? [l.cwd] : []))])], [staff, labs])
  const scopeLabel = (m: Manual) => (m.scope === 'user' ? t('manuals.scopeUser') : (labs.find((l) => l.cwd === m.projectDir)?.name ?? (m.projectDir ?? '').split(/[\\/]/).filter(Boolean).pop() ?? ''))

  const rows = useMemo(() => manuals.map((m) => ({ m, u: usageOf(m) })), [manuals, usageOf])
  // 분류는 목록 구역과 같게 나눈다 (시안: 전체 48 = 쓰는 곳 없음 3 + 팀 업무 14 + 한 명 업무 31) — 아무도 안 쓰는 매뉴얼은 '쓰는 곳 없음'에만
  const counts = { all: rows.length, idle: 0, process: 0, personal: 0 }
  for (const r of rows) counts[sectionOf(r.m, r.u)]++
  const hasTools = rows.length > MANY
  const q = query.trim().toLowerCase()
  const filtered = rows.filter(
    ({ m, u }) =>
      (filter === 'all' || sectionOf(m, u) === filter) &&
      (!owner || u.people.some((s) => s.id === owner)) &&
      (!q || [manualLabel(m), m.name, m.description].some((f) => f.toLowerCase().includes(q))),
  )
  const bySection = (s: Section) => filtered.filter((r) => sectionOf(r.m, r.u) === s)
  const isFiltering = !!q || filter !== 'all' || !!owner

  const current = filtered.find((r) => r.m.path === selPath) ?? filtered.find((r) => r.u.count === 0) ?? filtered[0] ?? null
  // 고른 줄이 사라졌으면(지움·거르기) 폰은 목록으로
  useEffect(() => {
    if (selPath && !filtered.some((r) => r.m.path === selPath)) setIsPhoneDetail(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selPath, filtered.length])
  const open = (path: string) => {
    setSelPath(path)
    setIsPhoneDetail(true)
  }
  const clearFilters = () => (setQuery(''), setFilter('all'), setOwner(''))

  const handleDelete = async (m: Manual) => {
    try {
      await window.office.deleteManual(m.path)
      showToast({ kind: 'ok', title: t('v3know.manuals.toastDeleted'), desc: manualLabel(m) })
    } catch (e) {
      showToast({ kind: 'err', title: t('v3know.manuals.deleteFail'), desc: friendlyToastText(e, '', 'ManualsPage.delete') || undefined })
    }
    void refresh()
  }
  // 새로 만든 매뉴얼은 내용에 맞는 직원(팀)이 바로 쓴다 — 바꾸고 싶으면 알림의 [바꾸기]. 앱이 고를 수 없을 때만 고르는 창을 연다
  const handleSaved = (saved: Manual) => {
    const isNew = !editing?.previousPath
    setEditing(null)
    setSelPath(saved.path)
    setJustSaved({ path: saved.path, at: Date.now() })
    void refresh()
    if (isNew) void giveManual(saved)
    else showToast({ kind: 'ok', title: t('v3know.manuals.toastEdited'), desc: manualLabel(saved) })
  }
  const giveManual = async (saved: Manual) => {
    const s = useOffice.getState()
    const picked = pickManualUser(
      saved,
      s.staff.filter((x) => x.kind === 'hired' && !x.isQuick),
      s.teams.filter((tm) => tm.kind === 'hired'),
      s.labs,
    )
    const choose = () => setTraining({ manual: saved, isJustSaved: true })
    if (!picked) return choose()
    const { user, isNew } = picked
    try {
      if (isNew) await (user.kind === 'staff' ? window.office.trainStaff(saved.name, user.ids) : window.office.trainGroups(saved.name, user.kind === 'lab' ? [user.id] : [], user.kind === 'team' ? [user.id] : []))
    } catch {
      return choose()
    }
    void refresh()
    const name = user.kind !== 'staff' ? user.name : user.names.length > 1 ? t('v3know.manuals.autoMany', { name: user.names[0], n: user.names.length - 1 }) : user.names[0]
    showToast({ kind: 'ok', title: t('v3know.manuals.autoTitle', { name }), desc: manualLabel(saved), actions: [{ label: t('v3know.manuals.autoChange'), onClick: () => setTraining({ manual: saved }) }] })
  }
  const startEdit = (m: Manual) => setEditing({ input: { ...m, title: manualLabel(m) }, previousPath: m.path })

  const isEmpty = isLoaded && !loadError && manuals.length === 0
  // 찾기 칸: PC는 머리 오른쪽. 폰은 찾기·분류 줄 맨 앞(시안 many .inp.ph-only) — 줄이 없을 때만 머리 찾기 버튼으로 펼친다
  const searchInput = (className: string, ref?: typeof pageSearch.ref) => (
    <FloatLayer className={cn('relative', className)}>
      <SearchIcon aria-hidden className="text-muted-foreground pointer-events-none absolute top-1/2 left-4 z-10 size-4 -translate-y-1/2" />
      <Input ref={ref} value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('v3know.manuals.search')} aria-label={t('v3know.manuals.search')} className="h-10 pl-10" />
    </FloatLayer>
  )
  const search = hasTools ? searchInput('phone:hidden w-[220px]') : searchInput(cn('phone:w-full w-[220px]', !pageSearch.isShown && 'phone:hidden'), pageSearch.ref)

  const section = (s: Section) => {
    const items = bySection(s)
    // 처리 대기 구역은 있을 때만 (시안: 아무도 안 쓰는 매뉴얼이 없으면 구역째 없음)
    if (s === 'idle' && items.length === 0) return null
    const isOpen = shownMore.includes(s)
    const shown = isOpen ? items : items.slice(0, SECTION_PAGE)
    const head = {
      idle: { title: t('v3know.manuals.sec.idle'), note: t('v3know.manuals.sec.idleNote') },
      process: { title: t('manuals.kind.process'), note: t('v3know.manuals.sec.processNote') },
      personal: { title: t('manuals.kind.personal'), note: t('v3know.manuals.sec.personalNote') },
    }[s]
    return (
      <div key={s} className="border-t border-(--line) first:border-t-0">
        <div className="phone:pt-1.5 phone:pb-2">
          <SectionHead title={head.title} n={items.length} note={head.note} />
        </div>
        {items.length === 0 ? (
          <PaneNote>{isFiltering ? t('v3know.manuals.sec.noneFiltered') : t('manuals.empty')}</PaneNote>
        ) : (
          <div className="border-t border-(--line)">
            {shown.map(({ m, u }) => (
              <ManualRow key={m.path} m={m} u={u} scope={scopeLabel(m)} isImported={importedDirs.has(dirOf(m.path))} isSelected={current?.m.path === m.path} onOpen={() => open(m.path)} onTrain={u.count === 0 ? () => setTraining({ manual: m }) : undefined} />
            ))}
          </div>
        )}
        {items.length > shown.length && (
          <div className="border-t border-(--line) px-4">
            <MoreLink onClick={() => setShownMore((v) => [...v, s])}>{t('v3know.manuals.moreN', { total: items.length, n: items.length - shown.length })}</MoreLink>
          </div>
        )}
      </div>
    )
  }

  const list = (
    <Pane>
      {!isLoaded ? (
        <>
          <SectionHead title={t('v3know.tab.manuals')} />
          <SkRows n={5} />
        </>
      ) : filtered.length === 0 ? (
        <PaneNote>
          <span className="min-w-0 flex-1">{q ? t('v3know.manuals.noMatchQ', { q: query.trim() }) : t('v3know.manuals.noMatch')}</span>
          <MoreLink onClick={clearFilters}>{t('v3know.clearSearch')}</MoreLink>
        </PaneNote>
      ) : (
        (['idle', 'process', 'personal'] as const).map(section)
      )}
    </Pane>
  )

  const aside = <ManualsAside manuals={manuals} />

  return (
    // 주 버튼 '매뉴얼 추가'는 빈 상태에도 남긴다 — 가져오기도 이 창의 한 갈래 (옛 '능력 추가' 자리)
    <KnowhowPage tab="manuals" isPhoneHeadHidden={hasTools || !pageSearch.isShown} actions={isEmpty ? undefined : search} primary={{ label: t('manualStart.button'), onClick: () => setStarting('describe') }}>
      {loadError ? (
        <div className="flex flex-col gap-4">
          <FailBox title={t('v3know.manuals.loadFail')}>
            {t('v3know.manuals.loadFailDesc')}
            <ErrorDetail raw={loadError} />
            <div className="mt-2">
              <Button size="sm" onClick={load}>
                {t('v3know.retry')}
              </Button>
            </div>
          </FailBox>
        </div>
      ) : isEmpty ? (
        <KnowEmpty
          tab="manuals"
          action={
            <Button size="lg" onClick={() => setStarting('describe')}>
              <PlusIcon /> {t('manualStart.button')}
            </Button>
          }
        />
      ) : (
        <div className="flex flex-col gap-4">
          {!isLoaded && <LoadingNote text={t('v3know.manuals.loading')} />}
          {isLoaded && hasTools && (
            <div className="flex flex-wrap items-center gap-2">
              {searchInput('hidden phone:block min-w-0 flex-[1_1_200px]', pageSearch.ref)}
              {/* 머리 밑 '하나만 고르기' 줄은 유리 묶음 (25절, 12-06 유리 규칙) */}
              <Segmented<Filter>
                className="flex-wrap rounded-[24px]"
                value={filter}
                onValueChange={setFilter}
                options={[
                  { value: 'all', label: t('v3know.manuals.chip.all', { n: counts.all }) },
                  ...(counts.idle > 0 ? [{ value: 'idle' as const, label: t('v3know.manuals.chip.idle', { n: counts.idle }) }] : []),
                  { value: 'process', label: t('v3know.manuals.chip.process', { n: counts.process }) },
                  { value: 'personal', label: t('v3know.manuals.chip.personal', { n: counts.personal }) },
                ]}
              />
              {/* 직원 거르기 = 머리 밑 펼침 거르기 단추 → 공용 유리 알약 (25절) */}
              <FilterSelect
                icon={<UsersIcon aria-hidden />}
                label={owner ? t('v3know.manuals.staffIs', { name: staff.find((s) => s.id === owner)?.name ?? '' }) : t('v3know.manuals.staffAll')}
                ariaLabel={t('v3know.manuals.staffFilter')}
                value={owner}
                onChange={setOwner}
              >
                <option value="">{t('v3know.manuals.staffAll')}</option>
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {t('v3know.manuals.staffIs', { name: s.name })}
                  </option>
                ))}
              </FilterSelect>
            </div>
          )}
          <SplitLayout
            list={list}
            detail={
              !isLoaded ? (
                <SkDetail tall={160} />
              ) : current ? (
                <ManualDetail
                  m={current.m}
                  u={current.u}
                  scope={scopeLabel(current.m)}
                  justSavedAt={justSaved?.path === current.m.path ? justSaved.at : null}
                  isPhoneOpen={isPhoneDetail}
                  onBack={() => setIsPhoneDetail(false)}
                  onEdit={() => startEdit(current.m)}
                  onTrain={() => setTraining({ manual: current.m })}
                  onDelete={() => setDeleting(current.m)}
                />
              ) : (
                <DetailHint title={t('v3know.manuals.hintTitle')} desc={t('v3know.manuals.hintDesc')} />
              )
            }
            aside={aside}
          />
        </div>
      )}
      {heldStarting && <NewManualDialog open={isStartOpen} initialWay={heldStarting} projectDir={projectDirs[0] ?? null} onClose={() => setStarting(null)} onDone={(input) => (setStarting(null), setEditing({ input }))} />}
      {heldEditing && <ManualEditor open={isEditOpen} initial={heldEditing.input} previousPath={heldEditing.previousPath} projectDirs={projectDirs} onClose={() => setEditing(null)} onSaved={handleSaved} />}
      {heldTraining && <TrainDialog open={isTrainOpen} manual={heldTraining.manual} isJustSaved={heldTraining.isJustSaved} onClose={() => (setTraining(null), void refresh())} />}
      {heldDeleting && (
        <DeleteConfirm
          open={isDeleteOpen}
          onOpenChange={(o) => !o && setDeleting(null)}
          title={t('v3know.manuals.del.title', { name: manualLabel(heldDeleting) })}
          desc={t('v3know.del.desc')}
          confirmLabel={t('manuals.delete')}
          onConfirm={() => void handleDelete(heldDeleting)}
        >
          <ul className="phone:text-base m-0 flex flex-col gap-1.5 pl-5 text-sm leading-[22px]">
            {usageOf(heldDeleting).count > 0 && <li>{t(heldDeleting.kind === 'personal' ? 'v3know.manuals.del.staff' : 'v3know.manuals.del.groups', { n: usageOf(heldDeleting).count })}</li>}
            <li>{t('v3know.manuals.del.file')}</li>
          </ul>
          <Adv tag={t('v3know.more')} note={t('v3know.manuals.del.where')}>
            <span className="selectable phone:text-base font-mono text-xs [overflow-wrap:anywhere]">{shortPath(heldDeleting.path)}</span>
          </Adv>
        </DeleteConfirm>
      )}
    </KnowhowPage>
  )
}

const dirOf = (p: string) => p.replace(/[\\/][^\\/]*$/, '')

/** 목록 한 줄 (시안 mrow): 책 · 이름(두 줄까지) · 쓰는 사람 얼굴 + '쓰는 곳 n' 또는 '쓰는 곳 없음' · 쓰는 범위 · 단계 줄. 아무도 안 쓰면 오른쪽에 [쓸 수 있게 하기] */
function ManualRow({ m, u, scope, isSelected, isImported, onOpen, onTrain }: { m: Manual; u: Usage; scope: string; isSelected: boolean; isImported?: boolean; onOpen: () => void; onTrain?: () => void }) {
  const steps = m.kind === 'process' ? m.steps.map((s) => s.title).filter(Boolean).join(' → ') : ''
  return (
    <div
      className={cn(
        'relative flex min-w-0 items-start gap-2 pr-4',
        '[&+&]:before:absolute [&+&]:before:top-0 [&+&]:before:right-0 [&+&]:before:left-4 [&+&]:before:h-px [&+&]:before:bg-(--line)',
        isSelected ? 'bg-(--sel) before:hidden [&+*]:before:hidden' : 'bg-(--surface) hover:bg-(--fill)',
      )}
    >
      <button
        type="button"
        onClick={onOpen}
        aria-current={isSelected ? 'true' : undefined}
        className="phone:py-4 flex min-h-16 min-w-0 flex-1 items-start gap-3 py-3 pl-4 text-left focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-(--focus) focus-visible:outline-solid"
      >
        <span aria-hidden className="text-primary flex size-8 shrink-0 items-center justify-center">
          <BookOpenIcon className="size-[18px]" />
        </span>
        <span className="min-w-0 flex-1">
          <span className={cn('phone:text-base phone:leading-6 line-clamp-2 block text-sm leading-5 font-[650] [overflow-wrap:anywhere]', !m.title && 'font-mono')}>{manualLabel(m)}</span>
          <span className="text-muted-foreground phone:text-[13px] phone:leading-5 phone:mt-2 mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs leading-[18px]">
            {u.count > 0 ? (
              <>
                {u.people.length > 0 && <Faces people={u.people} />}
                <span>{t('manuals.trainCount', { count: u.count })}</span>
              </>
            ) : (
              <StatusBadge tone="wait">{t('v3know.manuals.idleBadge')}</StatusBadge>
            )}
            {scope && <Pill className="text-foreground">{scope}</Pill>}
            {isImported && <Pill className="text-foreground">{t('skillImport.tag.imported')}</Pill>}
            {m.error && <StatusBadge tone="err">{t('v3know.manuals.brokenBadge')}</StatusBadge>}
          </span>
          {steps && <span className="text-muted-foreground phone:text-[13px] phone:leading-5 phone:text-(--text-3) phone:mt-1 mt-0.5 block text-xs leading-[18px] [overflow-wrap:anywhere]">{steps}</span>}
        </span>
      </button>
      {onTrain ? (
        <Button size="sm" variant="secondary" className="phone:mt-5 mt-4 shrink-0" onClick={onTrain}>
          {t('manuals.train.submit')}
        </Button>
      ) : (
        <ChevronRightIcon aria-hidden className="text-muted-foreground phone:mt-[22px] mt-[18px] size-4 shrink-0" />
      )}
    </div>
  )
}

/** 겹친 얼굴 (최대 3) */
function Faces({ people, size = 20 }: { people: Staff[]; size?: 20 | 28 }) {
  return (
    <span className="inline-flex items-center">
      {people.slice(0, 3).map((s, i) => (
        <span key={s.id} className={cn('rounded-full ring-2 ring-(--surface)', i > 0 && '-ml-1.5')}>
          <Face staff={s} size={size} />
        </span>
      ))}
    </span>
  )
}

/** '오늘 고침' · '12월 1일 고침' */
/**
 * 매뉴얼 설명·본문 인용 상자: SKILL.md는 마크다운이라 **굵게**·목록을 그대로 그린다 (기호가 보이지 않게).
 * 길면 3줄 높이로 접고 '더 보기 (전체 n줄)' — 접힌 높이는 Quote 줄 높이(PC 22·폰 24) × 3
 */
function ClampMarkdown({ text, lines = 3 }: { text: string; lines?: number }) {
  const [isOpen, setIsOpen] = useState(false)
  const total = text.split('\n').filter((l) => l.trim()).length
  const isLong = text.length > 160 || total > lines
  return (
    <Quote className="whitespace-normal">
      <div className={cn(!isOpen && isLong && 'phone:max-h-[72px] max-h-[66px] overflow-hidden')}>
        <Markdown doc>{text}</Markdown>
      </div>
      {isLong && (
        <MoreLink onClick={() => setIsOpen((v) => !v)} className="mt-1 block">
          {isOpen ? t('pending.less') : t('pending.moreLines', { n: Math.max(total, lines + 1) })}
        </MoreLink>
      )}
    </Quote>
  )
}

function editedLabel(at: number) {
  const isToday = new Date(at).toDateString() === new Date().toDateString()
  return isToday ? t('v3know.manuals.editedToday') : t('v3know.manuals.edited', { date: fmtDate(at, { month: 'short', day: 'numeric' }) })
}

/** 읽기 상세 (시안 detail): 언제 쓰나요 · 단계(또는 절차) · 쓰는 직원 · 파일 */
function ManualDetail({
  m,
  u,
  scope,
  justSavedAt,
  isPhoneOpen,
  onBack,
  onEdit,
  onTrain,
  onDelete,
}: {
  m: Manual
  u: Usage
  scope: string
  justSavedAt: number | null
  isPhoneOpen: boolean
  onBack: () => void
  onEdit: () => void
  onTrain: () => void
  onDelete: () => void
}) {
  // 전역 매뉴얼은 모든 프로젝트에 영향 — 고치기·지우기는 PC에서만
  const isLocked = IS_REMOTE_SCREEN && m.scope === 'user'
  const isIdle = u.count === 0
  const section = isIdle ? t('v3know.manuals.sec.idle') : t(m.kind === 'process' ? 'manuals.kind.process' : 'manuals.kind.personal')
  const meta = [t(m.kind === 'process' ? 'v3know.manuals.kindTeam' : 'v3know.manuals.kindOne'), scope, ...(m.updatedAt ? [editedLabel(m.updatedAt)] : [])].filter(Boolean).join(' · ')
  const editBtn = (variant: 'default' | 'secondary') =>
    !isLocked && (
      <Button variant={variant} onClick={onEdit}>
        <PencilIcon /> {t('manuals.edit')}
      </Button>
    )
  const trainBtn = (variant: 'default' | 'secondary') => (
    <Button variant={variant} onClick={onTrain}>
      {isIdle ? t('manuals.train.submit') : t('v3know.manuals.pickWho')}
    </Button>
  )
  const deleteBtn = !isLocked && (
    <Button variant="ghost" onClick={onDelete}>
      <Trash2Icon /> {t('manuals.delete')}
    </Button>
  )
  return (
    <DetailFrame
      crumb={[t('manuals.title'), section]}
      title={manualLabel(m)}
      badge={isIdle ? <StatusBadge tone="wait">{t('v3know.manuals.idleBadge')}</StatusBadge> : <StatusBadge tone="ok" icon={<CheckIcon />}>{t('manuals.trainCount', { count: u.count })}</StatusBadge>}
      meta={meta}
      actions={
        isIdle ? (
          <>
            {trainBtn('default')}
            {editBtn('secondary')}
            {deleteBtn}
          </>
        ) : (
          <>
            {editBtn('default')}
            {trainBtn('secondary')}
            {deleteBtn}
          </>
        )
      }
      phoneActions={
        isIdle ? (
          <>
            {editBtn('secondary')}
            {trainBtn('default')}
          </>
        ) : (
          <>
            {trainBtn('secondary')}
            {editBtn('default')}
          </>
        )
      }
      top={
        <>
          {justSavedAt && (
            <span role="status" className="phone:text-base -mt-3 text-xs font-semibold text-(--ok)">
              {t('v3know.savedAt', { time: hhmm(justSavedAt) })}
            </span>
          )}
          {justSavedAt && isIdle && <DoneBox icon={<CheckIcon className="size-5" />} title={t('v3know.manuals.doneTitle')} desc={t('v3know.manuals.doneDesc')} />}
          {isLocked && <Banner tone="info" title={t('v3know.manuals.lockedTitle')} desc={t('manuals.userPcOnly')} />}
          {m.error && (
            <FailBox title={t('v3know.manuals.brokenTitle')}>
              {t('v3know.manuals.brokenDesc')}
              <ErrorDetail raw={m.error} className="mt-1" />
            </FailBox>
          )}
        </>
      }
      isPhoneOpen={isPhoneOpen}
      onBack={onBack}
      backLabel={t('v3know.tab.manuals')}
      phoneTitle={t('v3know.tab.manuals')}
    >
      <DSec title={t('manuals.editor.descriptionLabel')}>
        <ClampMarkdown text={m.description || t('manuals.noDescription')} />
      </DSec>
      {m.kind === 'process' ? (
        <DSec title={t('v3know.manuals.stepsN', { n: m.steps.length })}>
          {m.steps.length === 0 ? (
            <p className="text-muted-foreground phone:text-base m-0 text-sm">{t('manuals.noSteps')}</p>
          ) : (
            <ol className="m-0 flex list-none flex-col gap-2 p-0">
              {m.steps.map((s, i) => {
                const back = s.onRevise ? m.steps.findIndex((x) => x.id === s.onRevise) : -1
                const sub = [s.role && roleLabel(s.role), s.needsMyCheck && t('v3know.manuals.stepCheck'), back >= 0 && t('v3know.manuals.stepBack', { n: back + 1 })].filter(Boolean).join(' · ')
                return (
                  <li key={s.id} className="phone:text-base phone:leading-6 flex min-w-0 items-start gap-2.5 rounded-(--r-in) bg-(--surface-2) px-3 py-2.5 text-sm leading-5">
                    <span aria-hidden className="flex size-6 shrink-0 items-center justify-center rounded-full bg-(--fill) text-xs font-bold">
                      {i + 1}
                    </span>
                    <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                      <b className="font-semibold">{s.title || t('manuals.editor.untitled')}</b>
                      {sub && <span className="text-muted-foreground phone:text-base block text-xs leading-[18px]">{sub}</span>}
                    </span>
                  </li>
                )
              })}
            </ol>
          )}
        </DSec>
      ) : (
        <DSec title={t('manuals.editor.bodyPersonal')}>
          <ClampMarkdown text={m.body || '—'} />
        </DSec>
      )}
      <DSec title={t(m.kind === 'process' ? 'v3know.manuals.whoGroups' : 'v3know.manuals.whoStaff')}>
        {isIdle ? (
          <p className="text-muted-foreground phone:text-base m-0 text-sm">{t('v3know.manuals.whoNone')}</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {u.staff.map((s) => (
              <span key={s.id} className="phone:text-base inline-flex min-h-10 items-center gap-1.5 rounded-full bg-(--fill) py-0 pr-3 pl-1.5 text-[13px] font-semibold">
                <Face staff={s} size={28} />
                {s.name}
              </span>
            ))}
            {[...u.teams, ...u.labs].map((g) => (
              <span key={g.id} className="phone:text-base inline-flex min-h-10 items-center gap-1.5 rounded-full bg-(--fill) px-3 text-[13px] font-semibold">
                <span aria-hidden className="size-2.5 rounded-full" style={{ background: g.color }} />
                {g.name}
              </span>
            ))}
          </div>
        )}
        {m.kind === 'process' && u.people.length > 0 && (
          <p className="text-muted-foreground phone:text-base mt-2 mb-0 flex items-center gap-2 text-xs">
            <Faces people={u.people} />
            {t('v3know.manuals.peopleN', { n: u.people.length })}
          </p>
        )}
      </DSec>
      <DSec title={t('v3know.manuals.file')}>
        <FileLine name={shortPath(m.path)} sub={m.scope === 'user' ? t('v3know.manuals.fileUser') : t('v3know.manuals.fileProject', { path: shortPath(m.projectDir ?? '') })} />
      </DSec>
    </DetailFrame>
  )
}

/** 넓은 PC 오른쪽 칸: 지식 창고 바로가기 · 최근 고친 매뉴얼 */
function ManualsAside({ manuals }: { manuals: Manual[] }) {
  const setView = useOffice((s) => s.setView)
  const recent = manuals
    .filter((m) => m.updatedAt)
    .sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0))
    .slice(0, 3)
  return (
    <>
      <Pane pad>
        <div className="flex items-center justify-between gap-2">
          <b className="text-sm">{t('v3know.knowledge.title')}</b>
          <MoreLink onClick={() => setView('knowledge')}>{t('v3know.manuals.toKnowledge')}</MoreLink>
        </div>
        <p className="text-muted-foreground phone:text-base m-0 text-xs leading-[18px]">{t('v3know.manuals.toKnowledgeDesc')}</p>
      </Pane>
      {recent.length > 0 && (
        <Pane pad>
          <div className="text-muted-foreground phone:text-base mb-2 text-xs font-bold">{t('v3know.manuals.recent')}</div>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {recent.map((m) => (
              <li key={m.path} className="min-w-0">
                <b className="phone:text-base block truncate text-[13px]">{manualLabel(m)}</b>
                <span className="text-muted-foreground phone:text-base text-xs">{fmtDate(m.updatedAt ?? 0, { month: 'short', day: 'numeric' })}</span>
              </li>
            ))}
          </ul>
        </Pane>
      )}
    </>
  )
}

/** 쓸 사람 고르기 (시안 dlg-knowhow#manual-who): 한 명이 하는 업무는 직원 체크, 여러 명이 이어서 하는 업무는 팀·프로젝트 칩.
 *  기본 선택은 지금 쓰는 곳만(새 매뉴얼은 비어 있음) — 전원 기본 선택은 뜻하지 않게 권한을 넓힌다 */
function TrainDialog({ open, manual, isJustSaved, onClose }: { open: boolean; manual: Manual; isJustSaved?: boolean; onClose: () => void }) {
  const staff = useOffice(useShallow((s) => s.staff.filter((x) => x.kind === 'hired' && !x.isQuick)))
  const labs = useOffice((s) => s.labs)
  const teams = useOffice(useShallow((s) => s.teams.filter((tm) => tm.kind === 'hired')))
  const [staffIds, setStaffIds] = useState(() => staff.filter((s) => s.equipment.skills === 'all' || s.equipment.skills.includes(manual.name)).map((s) => s.id))
  const [labIds, setLabIds] = useState(() => labs.filter((l) => l.manuals?.includes(manual.name)).map((l) => l.id))
  const [teamIds, setTeamIds] = useState(() => teams.filter((tm) => tm.manuals?.includes(manual.name)).map((tm) => tm.id))
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const isPersonal = manual.kind === 'personal'
  const toggle = (list: string[], set: (v: string[]) => void, id: string) => set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id])
  const people = isPersonal
    ? staff.filter((s) => staffIds.includes(s.id))
    : membersOf(
        staff,
        labs.filter((l) => labIds.includes(l.id)),
        teams.filter((tm) => teamIds.includes(tm.id)),
      )
  const handleSave = async () => {
    setIsSaving(true)
    setError('')
    try {
      if (isPersonal) await window.office.trainStaff(manual.name, staffIds)
      else await window.office.trainGroups(manual.name, labIds, teamIds)
      showToast({ kind: 'ok', title: t('v3know.who.toast'), desc: manualLabel(manual) })
      onClose()
    } catch (e) {
      setError(errorText(e))
      setIsSaving(false)
    }
  }
  const selectAll = () => (isPersonal ? setStaffIds(staff.map((s) => s.id)) : (setLabIds(labs.map((l) => l.id)), setTeamIds(teams.map((tm) => tm.id))))
  const isEmpty = isPersonal ? staff.length === 0 : labs.length + teams.length === 0
  const groupN = labIds.length + teamIds.length
  const saveLabel = isPersonal
    ? t('v3know.who.savePeople', { n: staffIds.length })
    : labIds.length === 0
      ? t('v3know.who.saveTeams', { p: people.length, n: teamIds.length })
      : t('v3know.who.saveGroups', { p: people.length, n: groupN })

  return (
    <WorkDialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      size="confirm"
      isVertical
      title={t('manuals.train.title', { name: manualLabel(manual) })}
      desc={isPersonal ? t('manuals.train.descPersonal') : t('manuals.train.descProcess')}
      actions={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('common.close')}
          </Button>
          <Button onClick={() => void handleSave()} disabled={isEmpty || isSaving}>
            {saveLabel}
          </Button>
        </>
      }
    >
      {isJustSaved && <Banner tone="ok" title={t('v3know.who.savedTitle')} desc={t('v3know.who.savedDesc')} />}
      {error && <FailBox title={t('v3know.who.fail')}><ErrorDetail raw={error} /></FailBox>}
      {isEmpty ? (
        <p className="text-muted-foreground phone:text-base m-0 text-sm">{isPersonal ? t('manuals.train.noStaff') : t('manuals.train.noGroups')}</p>
      ) : isPersonal ? (
        <div className="flex min-w-0 flex-col">
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground phone:text-base text-xs font-bold">{t('v3know.who.countStaff', { total: staff.length, n: staffIds.length })}</span>
            <Button variant="ghost" onClick={selectAll}>
              {t('manuals.train.selectAll')}
            </Button>
          </div>
          <div role="group" aria-label={t('v3know.who.staffLabel')} className="flex flex-col">
            {staff.map((s) => {
              const isOn = staffIds.includes(s.id)
              return (
                <CheckRow
                  key={s.id}
                  checked={isOn}
                  onChange={() => toggle(staffIds, setStaffIds, s.id)}
                  className="items-center"
                  label={
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Face staff={s} size={32} />
                      <span className="min-w-0 flex-1">
                        <b className="block truncate font-semibold">{s.name}</b>
                        <span className="text-muted-foreground phone:text-base block truncate text-xs">{roleLabel(s.role)}</span>
                      </span>
                      {isOn ? <StatusBadge tone="ok">{t('v3know.who.on')}</StatusBadge> : <StatusBadge tone="neutral">{t('v3know.who.off')}</StatusBadge>}
                    </span>
                  }
                />
              )
            })}
          </div>
        </div>
      ) : (
        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground phone:text-base text-xs font-bold">{t('v3know.who.groupsLabel')}</span>
            <Button variant="ghost" onClick={selectAll}>
              {t('manuals.train.selectAll')}
            </Button>
          </div>
          <div role="group" aria-label={t('v3know.who.groupsLabel')} className="flex flex-wrap gap-2">
            {teams.map((tm) => (
              <Chip key={tm.id} selected={teamIds.includes(tm.id)} onClick={() => toggle(teamIds, setTeamIds, tm.id)}>
                <span aria-hidden className="size-2.5 rounded-full" style={{ background: tm.color }} />
                {tm.name}
                {teamIds.includes(tm.id) && <CheckIcon />}
              </Chip>
            ))}
            {labs.map((l) => (
              <Chip key={l.id} selected={labIds.includes(l.id)} onClick={() => toggle(labIds, setLabIds, l.id)}>
                <span aria-hidden className="size-2.5 rounded-full" style={{ background: l.color }} />
                {l.name}
                {labIds.includes(l.id) && <CheckIcon />}
              </Chip>
            ))}
          </div>
          {people.length > 0 && (
            <p className="text-muted-foreground phone:text-base m-0 flex flex-wrap items-center gap-2 text-xs">
              <Faces people={people} />
              {t('v3know.who.peopleHint', { names: people.slice(0, 3).map((s) => s.name).join('·'), n: people.length })}
            </p>
          )}
        </div>
      )}
    </WorkDialog>
  )
}
