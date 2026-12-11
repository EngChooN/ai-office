// 지식 창고 — 시안 report/a/knowledge.js. 종류 칩(전체/배운 점/피드백/결정) + 찾기 → 지식 목록 + 읽기 상세 (+ 넓은 PC: 자주 쓰는 태그 · 매뉴얼 바로가기).
// 폰: 목록 1칸 → 상세 새 화면. 남기기·고치기는 앱 안 창(시안 dlg-knowhow#knowledge-edit·#knowledge-fail), 지우기도 앱 안 확인 창.
// 찾으면 관련도 순(태그 3·제목 2·내용 1 — shared/knowledge knowledgeScore), 아니면 최근 것이 위. 20건씩 더 보기
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CheckIcon, FunnelIcon, PencilIcon, PlusIcon, RotateCwIcon, SearchIcon, Trash2Icon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { Input } from '@/components/ui/input'
import { usePageSearch } from '@/mobile/ui'
import { Label } from '@/components/ui/label'
import { Segmented } from '@/components/ui/segmented'
import { FilterSelect } from '@/components/ui/filter-pill'
import { Page } from '@/components/ui/page'
import { Textarea } from '@/components/ui/textarea'
import { FloatLayer } from '@/components/ui/layer'
import { copyText } from '@/lib/copyText'
import { clearDraft, readDraft, writeDraft } from '@/lib/drafts'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { useHeld } from '@/lib/motion'
import { useOffice } from '@/store'
import { IS_REMOTE_SCREEN } from '@/shell'
import { KNOWLEDGE_BODY_MAX, KNOWLEDGE_KINDS, KNOWLEDGE_TAGS_MAX, KNOWLEDGE_TITLE_MAX, knowledgeKindLabel, knowledgeScore, terms, type KnowledgeEntry, type KnowledgeInput, type KnowledgeKind } from '@shared/knowledge'
import { fmtDate, t } from '@shared/i18n'
import { countsAsStaff } from '@shared/quickChat'
import type { Manual, ManualInput } from '@shared/types'
import { emptyInput as emptyManual, ManualEditor } from './ManualEditor'
import { requestSettingsSection } from './SettingsPage'
import { SECTION_ID } from './settingsSections'
import { DeviceDot } from './results/parts'
import { useResultDevice } from './results/useResults'
import { shortPath } from './status'
import { WorkDialog } from './work/WorkDialog'
import { ClampQuote, DetailFrame, DetailHint, DoneBox, DSec, EmptyCard, Face, FailBox, FileLine, hhmm, LoadingNote, MoreLink, Pane, PaneNote, SectionHead, SkDetail, SkRows, SplitLayout, StatusBadge } from './today/parts'
import { DeleteConfirm, errorText, KnowTabs, Pill, SavedState } from './knowhow/parts'
import { DocCard, mergeTags, TagChips } from './knowhow/KnowledgeFields'
import { ErrorDetail } from './ErrorDetail'
import { friendlyToastText } from '@shared/ipcError'

/** 한 번에 보이는 줄 수 · 더 보기 한 번에 늘어나는 수 */
const PAGE = 20
/** 넓은 PC 자주 쓰는 태그 수 */
const TOP_TAGS = 7

const KIND_TONE: Record<KnowledgeKind, string> = {
  learning: 'bg-(--sel) text-(--primary-press) dark:text-primary',
  feedback: 'bg-(--wait-bg) text-(--wait)',
  decision: 'bg-(--ok-bg) text-(--ok)',
}

const emptyInput = (): KnowledgeInput => ({ kind: 'learning', title: '', body: '', tags: [], docPath: null })
const toInput = (e: KnowledgeEntry): KnowledgeInput => ({ id: e.id, kind: e.kind, title: e.title, body: e.body, tags: e.tags, docPath: e.docPath })

/** 임시 저장 (시안 dlg-knowhow '고친 내용은 잠깐씩 임시 저장돼요' · '마지막 임시 저장본은 남아 있어요'): 입력을 멈추고 이만큼 지나면 적는다.
 * 닫아도 남아서 같은 지식(새 지식은 새 지식 창)을 다시 열면 이어 쓴다. 저장하거나 지우면 비운다 */
const DRAFT_DELAY_MS = 800
const draftKeyOf = (id?: string) => `knowledge:${id ?? 'new'}:`
type KnowledgeDraft = { form: KnowledgeInput; tagDraft: string; at: number }
const sameForm = (a: KnowledgeInput, b: KnowledgeInput) =>
  a.kind === b.kind && a.title === b.title && a.body === b.body && (a.tags ?? []).join('\n') === (b.tags ?? []).join('\n') && (a.docPath ?? '') === (b.docPath ?? '')
function readKnowledgeDraft(initial: KnowledgeInput): KnowledgeDraft | null {
  try {
    const raw = readDraft<string>(`${draftKeyOf(initial.id)}form`, '')
    const saved = raw ? (JSON.parse(raw) as KnowledgeDraft) : null
    return saved && (!sameForm(saved.form, initial) || saved.tagDraft) ? { ...saved, form: { ...saved.form, id: initial.id } } : null
  } catch {
    return null
  }
}

/** 지식 창고 목록 — 화면을 열 때와 고친 뒤에 다시 받는다 (직원이 남긴 것은 다시 열면 보인다) */
function useKnowledge() {
  const [entries, setEntries] = useState<KnowledgeEntry[]>([])
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading')
  const [error, setError] = useState('')
  const refresh = useCallback(async () => {
    try {
      setEntries(await window.office.knowledgeList())
      setState('ok')
      setError('')
    } catch (e) {
      setError(errorText(e))
      setState((s) => (s === 'ok' ? 'ok' : 'error'))
      showToast({ kind: 'err', title: t('v3know.knowledge.loadFail'), desc: friendlyToastText(e, '', 'KnowledgePage.load') || undefined })
    }
  }, [])
  useEffect(() => {
    void refresh()
  }, [refresh])
  return { entries, state, error, refresh, retry: () => (setState('loading'), void refresh()) }
}

/** 연결할 수 있는 참고 문서: 직원·팀·랩에 이미 등록한 문서 */
function useRegisteredDocs() {
  const staff = useOffice((s) => s.staff)
  const teams = useOffice((s) => s.teams)
  const labs = useOffice((s) => s.labs)
  return useMemo(() => [...new Set([...staff, ...teams, ...labs].flatMap((x) => x.refDocs ?? []))], [staff, teams, labs])
}

/** 종류 알약 (시안 .knowledge-kind) */
function KindPill({ kind }: { kind: KnowledgeKind }) {
  return <span className={cn('phone:text-base inline-flex h-6 shrink-0 items-center rounded-full px-2.5 text-xs font-semibold whitespace-nowrap', KIND_TONE[kind])}>{knowledgeKindLabel(kind)}</span>
}

/** '오늘' · '어제' · '12월 1일' */
function dayLabel(at: number) {
  const d = new Date(at)
  const n = new Date()
  if (d.toDateString() === n.toDateString()) return t('v3know.today')
  n.setDate(n.getDate() - 1)
  if (d.toDateString() === n.toDateString()) return t('v3know.yesterday')
  return fmtDate(at, { month: 'short', day: 'numeric' })
}

/** 회사 지식 창고: 직원이 배운 점 · 대표 피드백 · 결정. 일을 시작할 때 관련 있는 몇 개만 짧게 붙는다 */
export function KnowledgePage() {
  const { entries, state, error: loadError, refresh, retry } = useKnowledge()
  const staff = useOffice((s) => s.staff)
  const manualsN = useOffice((s) => s.manuals.length)
  const [kind, setKind] = useState<KnowledgeKind | 'all'>('all')
  const [query, setQuery] = useState('')
  // 폰: 찾기 칸은 위 막대 찾기 버튼을 눌러야 펼친다 (PhoneShell PAGE_SEARCH_VIEWS, 결재함과 같음)
  const pageSearch = usePageSearch(query)
  const [limit, setLimit] = useState(PAGE)
  const [editing, setEditing] = useState<KnowledgeInput | null>(null)
  const [deleting, setDeleting] = useState<KnowledgeEntry | null>(null)
  const [selId, setSelId] = useState<string | null>(null)
  const [isPhoneDetail, setIsPhoneDetail] = useState(false)
  const [justSaved, setJustSaved] = useState<{ id: string; at: number; isNew: boolean } | null>(null)
  // [매뉴얼에 넣기]: 지식 제목·내용으로 미리 채운 새 매뉴얼(한 명 업무) 편집 창
  const [manualDraft, setManualDraft] = useState<{ input: ManualInput; from: string } | null>(null)
  // 창들은 닫힘 움직임 동안 마지막 값으로 그려 둔다 (29절)
  const { held: heldEditing, isOpen: isEditOpen } = useHeld(editing)
  const { held: heldDeleting, isOpen: isDeleteOpen } = useHeld(deleting)
  const { held: heldManualDraft, isOpen: isManualOpen } = useHeld(manualDraft)
  const labs = useOffice((s) => s.labs)
  const setView = useOffice((s) => s.setView)
  const refreshManuals = useOffice((s) => s.refreshManuals)
  // 휴대폰에서는 랩 폴더에만 만들 수 있다 (ManualsPage와 같음)
  const projectDirs = useMemo(() => [...new Set([...(IS_REMOTE_SCREEN ? [] : staff.filter((x) => x.kind === 'hired' && !x.isQuick).map((x) => x.cwd)), ...labs.flatMap((l) => (l.cwd ? [l.cwd] : []))])], [staff, labs])
  const device = useResultDevice()

  // 찾는 말 낱말이 모두 들어 있는 것만, 관련도 순 (같으면 최근 것)
  const matched = useMemo(() => {
    const q = terms(query)
    if (q.size === 0) return [...entries].sort((a, b) => b.updatedAt - a.updatedAt)
    return entries
      .filter((e) => [...q].every((w) => terms(`${e.title} ${e.body} ${e.tags.join(' ')}`).has(w)))
      .map((e) => ({ e, score: knowledgeScore(e, q) }))
      .sort((a, b) => b.score - a.score || b.e.updatedAt - a.e.updatedAt)
      .map((x) => x.e)
  }, [entries, query])
  const shown = matched.filter((e) => kind === 'all' || e.kind === kind)
  const visible = shown.slice(0, limit)
  const countOf = (k: KnowledgeKind) => matched.filter((e) => e.kind === k).length
  const isSearching = query.trim() !== ''
  const isFiltering = isSearching || kind !== 'all'
  useEffect(() => setLimit(PAGE), [query, kind])

  const current = shown.find((e) => e.id === selId) ?? shown[0] ?? null
  useEffect(() => {
    if (selId && !shown.some((e) => e.id === selId)) setIsPhoneDetail(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selId, shown.length])
  const open = (id: string) => {
    setSelId(id)
    setIsPhoneDetail(true)
  }
  const clearSearch = () => (setQuery(''), setKind('all'))

  const handleSaved = (saved: KnowledgeEntry, isNew: boolean) => {
    setEditing(null)
    setJustSaved({ id: saved.id, at: Date.now(), isNew })
    // 저장한 지식이 보이게 거르기를 푼다
    if (!shown.some((e) => e.id === saved.id)) clearSearch()
    setSelId(saved.id)
    void refresh()
    showToast({ kind: 'ok', title: t(isNew ? 'v3know.knowledge.toastSaved' : 'v3know.knowledge.toastEdited'), desc: `${knowledgeKindLabel(saved.kind)} · ${saved.title}` })
  }
  const startManual = (e: KnowledgeEntry) => setManualDraft({ from: e.title, input: { ...emptyManual('personal', projectDirs[0] ?? null), title: e.title, description: e.title, body: e.body } })
  const handleManualSaved = (saved: Manual) => {
    const from = manualDraft?.from ?? ''
    setManualDraft(null)
    void refreshManuals()
    showToast({ kind: 'ok', title: t('v3know.knowledge.toManualToast', { title: from }), desc: saved.title || saved.name, actions: [{ label: t('v3know.knowledge.seeManuals'), onClick: () => setView('manuals') }] })
  }
  const openDeviceLink = () => {
    requestSettingsSection(SECTION_ID.remote)
    setView('settings')
  }
  const handleDelete = async (e: KnowledgeEntry) => {
    try {
      await window.office.deleteKnowledge(e.id)
      clearDraft(draftKeyOf(e.id))
      showToast({ kind: 'ok', title: t('v3know.knowledge.toastDeleted'), desc: e.title })
    } catch (err) {
      showToast({ kind: 'err', title: t('v3know.knowledge.deleteFail'), desc: friendlyToastText(err, '', 'KnowledgePage.delete') || undefined })
    }
    void refresh()
  }

  const isEmpty = state === 'ok' && entries.length === 0
  // 113절(12-11 대표 결정 ①, 매뉴얼 틀로): 찾기 칸·종류 막대는 머리 오른쪽('새 지식' 왼쪽)에 — 따로 있던 줄을 없애 목록 판이 매뉴얼과 같은 높이에서 시작한다
  const filters = (
    <>
      {/* 좁은 PC(1024 창)에선 찾기 칸을 줄이고 종류 개수를 숨겨 머리가 한 줄·설명도 한 줄로 — 꺾이면 목록 판이 매뉴얼보다 내려간다 */}
      <FloatLayer className={cn('phone:w-full relative w-[220px] @max-[1000px]/page:w-[170px]', !pageSearch.isShown && 'phone:hidden')}>
        <SearchIcon aria-hidden className="text-muted-foreground pointer-events-none absolute top-1/2 left-4 z-10 size-4 -translate-y-1/2" />
        <Input ref={pageSearch.ref} value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('v3know.knowledge.search')} aria-label={t('v3know.knowledge.search')} className="h-10 pl-10" />
      </FloatLayer>
      {/* 머리 밑 종류 고르기는 유리 묶음 — 개수는 글자 옆에 흐리게 (25절, 상점 PC 탭과 같게) */}
      <Segmented<KnowledgeKind | 'all'>
        aria-label={t('v3know.knowledge.kindLabel')}
        className="phone:hidden flex-wrap rounded-[24px]"
        value={kind}
        onValueChange={setKind}
        options={[
          {
            value: 'all',
            label: (
              <>
                {t('knowledge.kind.all')}
                {state === 'ok' && <span className="text-muted-foreground tabular-nums @max-[1000px]/page:hidden">{matched.length}</span>}
              </>
            ),
          },
          ...KNOWLEDGE_KINDS.map((k) => ({
            value: k,
            label: (
              <>
                {knowledgeKindLabel(k)}
                {state === 'ok' && <span className="text-muted-foreground tabular-nums @max-[1000px]/page:hidden">{countOf(k)}</span>}
              </>
            ),
          })),
        ]}
      />
    </>
  )

  // 폰: 머리 줄 없이(매뉴얼과 같게) 종류 고르기·새 지식은 목록 판 탭 줄 오른쪽에 — 결재함 '종류' 거르기 단추와 같은 모양 (113절·106절)
  const phoneTools = (
    <span className="hidden items-center gap-2 phone:flex">
      <FilterSelect
        label={t('v2results.kindFilter', { name: kind === 'all' ? t('knowledge.kind.all') : knowledgeKindLabel(kind) })}
        value={kind}
        onChange={(v) => setKind(v as KnowledgeKind | 'all')}
        isOn={kind !== 'all'}
        icon={<FunnelIcon aria-hidden className="hidden @max-[360px]/tabs:block" />}
        labelClassName="@max-[360px]/tabs:hidden"
        className="@max-[360px]/tabs:size-12 @max-[360px]/tabs:justify-center @max-[360px]/tabs:px-0"
      >
        {(['all', ...KNOWLEDGE_KINDS] as const).map((k) => (
          <option key={k} value={k}>
            {k === 'all' ? t('knowledge.kind.all') : knowledgeKindLabel(k)}
          </option>
        ))}
      </FilterSelect>
      <Button size="icon" className="size-12" aria-label={t('v3know.knowledge.add')} onClick={() => setEditing(emptyInput())}>
        <PlusIcon />
      </Button>
    </span>
  )

  const list = (
    <Pane>
      <KnowTabs value="knowledge" manualsN={manualsN || undefined} knowledgeN={state === 'ok' ? entries.length : '–'} right={phoneTools} />
      <SectionHead title={isSearching ? t('v3know.knowledge.found') : kind === 'all' ? t('v3know.knowledge.all') : knowledgeKindLabel(kind)} n={state === 'ok' ? shown.length : undefined} note={isSearching ? t('v3know.knowledge.byRelevance') : t('v3know.knowledge.byRecent')} />
      {state === 'loading' ? (
        <SkRows n={4} />
      ) : shown.length === 0 ? (
        <PaneNote>
          <span className="min-w-0 flex-1">{isSearching ? t('v3know.knowledge.noMatchQ', { q: query.trim() }) : t('knowledge.noMatch')}</span>
          {isFiltering && <MoreLink onClick={clearSearch}>{t('v3know.clearSearch')}</MoreLink>}
        </PaneNote>
      ) : (
        <div className="border-t border-(--line)">
          {visible.map((e) => (
            <KnowledgeRow key={e.id} e={e} staffOf={staff} isSelected={current?.id === e.id} isJustSaved={justSaved?.id === e.id} onOpen={() => open(e.id)} />
          ))}
        </div>
      )}
      {shown.length > visible.length && (
        <div className="border-t border-(--line) px-4">
          <MoreLink onClick={() => setLimit((n) => n + PAGE)}>{t('v3know.knowledge.moreN', { n: Math.min(PAGE, shown.length - visible.length) })}</MoreLink>
        </div>
      )}
    </Pane>
  )

  return (
    <Page
      title={t('v3know.knowledge.title')}
      description={t('v3know.knowledge.desc')}
      // 폰 머리엔 찾기 칸만(위 막대 돋보기로 열 때) — 종류·새 지식은 목록 판 탭 줄에
      isPhoneHeadHidden={!pageSearch.isShown}
      actions={
        isEmpty ? undefined : (
          <>
            {filters}
            <Button className="phone:hidden" onClick={() => setEditing(emptyInput())}>
              <PlusIcon /> {t('v3know.knowledge.add')}
            </Button>
          </>
        )
      }
    >
      {isEmpty ? (
        <SplitLayout
          list={
            // 비어 있어도 목록 판 맨 위 '매뉴얼 · 지식' 탭은 남겨 매뉴얼로 돌아갈 수 있게 (113절)
            <Pane>
              <KnowTabs value="knowledge" manualsN={manualsN || undefined} knowledgeN={0} />
              <EmptyCard
                // 시안 R.empty({ f: 'ryu' }): 직원 얼굴 48 (직원이 없으면 빈 얼굴 원)
                face={<Face staff={staff.find((s) => s.kind === 'hired' && countsAsStaff(s))} size={48} />}
                title={t('v3know.knowledge.emptyTitle')}
                desc={t('v3know.knowledge.emptyDesc')}
                action={
                  <Button size="lg" onClick={() => setEditing(emptyInput())}>
                    <PlusIcon /> {t('v3know.knowledge.emptyStart')}
                  </Button>
                }
              />
            </Pane>
          }
          detail={<DetailHint title={t('v3know.knowledge.hintTitle')} desc={t('v3know.knowledge.hintDesc')} />}
        />
      ) : (
        <div className="flex flex-col gap-4">
          {state === 'loading' && <LoadingNote text={t('v3know.knowledge.loading')} />}
          {/* 많을 때·찾을 때: '전체 n건 중 m건' + 찾기 지우기 */}
          {state === 'ok' && isFiltering && (
            <div className="text-muted-foreground phone:text-base flex flex-wrap items-center gap-x-2 text-[13px]">
              <b className="text-foreground">{t('v3know.knowledge.ofTotal', { total: entries.length, n: shown.length })}</b>
              {isSearching && <span>· {t('v3know.knowledge.searchNote', { q: query.trim() })}</span>}
              <MoreLink onClick={clearSearch}>{t('v3know.clearSearch')}</MoreLink>
            </div>
          )}
          {state === 'error' ? (
            <SplitLayout
              list={
                <FailBox title={t('v3know.knowledge.loadFail')}>
                  {t('v3know.knowledge.loadFailDesc')}
                  <ErrorDetail raw={loadError} />
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Button size="sm" onClick={retry}>
                      <RotateCwIcon /> {t('v3know.retry')}
                    </Button>
                    {!IS_REMOTE_SCREEN && (
                      <Button size="sm" variant="ghost" onClick={openDeviceLink}>
                        {t('v2results.deviceLink')}
                      </Button>
                    )}
                  </div>
                </FailBox>
              }
              detail={
                <Pane pad className="phone:hidden flex flex-col gap-2">
                  <h2 className="m-0 text-lg leading-[26px] font-semibold">{t('v3know.knowledge.connTitle')}</h2>
                  <div className="min-w-0 py-1">
                    <b className="block text-sm leading-5 font-semibold [overflow-wrap:anywhere]">{device.name}</b>
                    <DeviceDot name={device.isOn ? t('v2results.device.on') : t('v2results.device.off')} isOn={device.isOn} showOff={false} />
                  </div>
                  <p className="text-muted-foreground m-0 text-xs leading-[18px]">{t('v3know.knowledge.connDesc')}</p>
                </Pane>
              }
            />
          ) : (
            <SplitLayout
              list={list}
              detail={
                state === 'loading' ? (
                  <SkDetail />
                ) : current ? (
                  <KnowledgeDetail
                    e={current}
                    staffOf={staff}
                    justSaved={justSaved?.id === current.id ? justSaved : null}
                    isPhoneOpen={isPhoneDetail}
                    onBack={() => setIsPhoneDetail(false)}
                    onEdit={() => setEditing(toInput(current))}
                    onToManual={() => startManual(current)}
                    onDelete={() => setDeleting(current)}
                  />
                ) : (
                  <DetailHint title={t('v3know.knowledge.hintTitle')} desc={t('v3know.knowledge.hintDesc')} />
                )
              }
              aside={<KnowledgeAside entries={entries} onTag={(tag) => setQuery(`#${tag}`)} />}
            />
          )}
        </div>
      )}
      {heldManualDraft && <ManualEditor open={isManualOpen} initial={heldManualDraft.input} projectDirs={projectDirs} onClose={() => setManualDraft(null)} onSaved={handleManualSaved} />}
      {heldEditing && <KnowledgeEditor open={isEditOpen} initial={heldEditing} onClose={() => setEditing(null)} onSaved={handleSaved} />}
      {heldDeleting && (
        <DeleteConfirm
          open={isDeleteOpen}
          onOpenChange={(o) => !o && setDeleting(null)}
          title={t('v3know.knowledge.del.title', { title: heldDeleting.title })}
          desc={t('v3know.del.desc')}
          confirmLabel={t('knowledge.delete')}
          onConfirm={() => void handleDelete(heldDeleting)}
        >
          <ul className="phone:text-base m-0 flex flex-col gap-1.5 pl-5 text-sm leading-[22px]">
            <li>{t('v3know.knowledge.del.point')}</li>
            {heldDeleting.docPath && <li>{t('v3know.knowledge.del.doc')}</li>}
          </ul>
        </DeleteConfirm>
      )}
    </Page>
  )
}

/** 목록 한 줄 (시안 krow): 얼굴(대표면 '대표') · 제목 두 줄 · 요약 두 줄 · 종류 · (방금 저장) · 누가 · 언제 */
function KnowledgeRow({ e, staffOf, isSelected, isJustSaved, onOpen }: { e: KnowledgeEntry; staffOf: { id: string; avatar: number; name: string; teamId: string | null }[]; isSelected: boolean; isJustSaved: boolean; onOpen: () => void }) {
  const author = e.staffId ? staffOf.find((s) => s.id === e.staffId) : undefined
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-current={isSelected ? 'true' : undefined}
      className={cn(
        'relative flex min-h-16 w-full min-w-0 items-start gap-3 px-4 py-3 text-left focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-(--focus) focus-visible:outline-solid',
        '[&+&]:before:absolute [&+&]:before:top-0 [&+&]:before:right-0 [&+&]:before:left-4 [&+&]:before:h-px [&+&]:before:bg-(--line)',
        isSelected ? 'bg-(--sel) before:hidden [&+*]:before:hidden' : 'bg-(--surface) hover:bg-(--fill)',
      )}
    >
      <AuthorFace e={e} author={author} />
      <span className="min-w-0 flex-1">
        <b className="phone:text-base phone:leading-6 line-clamp-2 block text-sm leading-5 font-[650] [overflow-wrap:anywhere]">{e.title}</b>
        <span className="text-muted-foreground phone:text-base mt-1 line-clamp-2 block text-xs leading-[18px] [overflow-wrap:anywhere]">{e.body}</span>
        <span className="text-muted-foreground phone:text-base mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs leading-[18px]">
          <KindPill kind={e.kind} />
          {isJustSaved && (
            <StatusBadge tone="ok" icon={<CheckIcon />}>
              {t('v3know.knowledge.justSaved')}
            </StatusBadge>
          )}
          <span>
            {e.staffName || t('knowledge.byMe')} · {dayLabel(e.updatedAt)}
          </span>
        </span>
      </span>
    </button>
  )
}

function AuthorFace({ e, author }: { e: KnowledgeEntry; author?: { avatar: number; name: string; teamId: string | null } }) {
  if (author) return <Face staff={author} size={32} />
  // 대표가 남긴 것(또는 떠난 직원)은 글자 원
  return (
    <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full bg-(--fill) text-[11px] font-bold text-(--primary-press) dark:text-primary">
      {(e.staffName || t('knowledge.byMe')).slice(0, 2)}
    </span>
  )
}

/** 읽기 상세: 내용 · 태그 · 연결 문서. '쓰이는 곳'은 읽은 기록이 없어 뺐다 */
function KnowledgeDetail({
  e,
  staffOf,
  justSaved,
  isPhoneOpen,
  onBack,
  onEdit,
  onToManual,
  onDelete,
}: {
  e: KnowledgeEntry
  staffOf: { id: string; avatar: number; name: string; teamId: string | null }[]
  justSaved: { at: number; isNew: boolean } | null
  isPhoneOpen: boolean
  onBack: () => void
  onEdit: () => void
  onToManual: () => void
  onDelete: () => void
}) {
  const author = e.staffId ? staffOf.find((s) => s.id === e.staffId) : undefined
  const copy = async () => showToast(t((await copyText(`${e.title}\n\n${e.body}`)) ? 'v3know.knowledge.copied' : 'v3know.knowledge.copyFail'))
  const lines = e.body.split('\n').filter((l) => l.trim()).length
  // 긴 글(ClampQuote가 접는 글)만 '원문 복사'를 머리 버튼 줄에 (시안 knowledge long: 고치기·원문 복사·지우기). 짧은 글은 복사 버튼 없음 (시안 기본 상세 버튼 줄은 고치기·매뉴얼에 넣기·지우기)
  const isLong = e.body.length > 160 || lines > 3
  const openDoc = () => window.office.openKnowledgeDoc(e.id).catch((err) => showToast({ kind: 'err', title: t('v3know.knowledge.openDocFail'), desc: friendlyToastText(err, '', 'KnowledgePage.openDoc') || undefined }))
  const isEdited = e.updatedAt - e.createdAt > 60_000
  const meta = `${dayLabel(e.updatedAt)} ${hhmm(e.updatedAt)}${isEdited ? ` · ${t('v3know.knowledge.edited')}` : ''}`
  return (
    <DetailFrame
      crumb={[t('v3know.knowledge.title'), knowledgeKindLabel(e.kind)]}
      title={e.title}
      // 직원이 남긴 지식만 얼굴 + 이름 — 대표(또는 떠난 직원)는 빈 얼굴 원 없이 이름만 (시안 knowledge 상세: '결정 대표 · 오늘 11:20')
      badge={
        author ? (
          <KindPill kind={e.kind} />
        ) : (
          <>
            <KindPill kind={e.kind} />
            <b className="text-foreground font-semibold">{e.staffName || t('knowledge.byMe')}</b>
          </>
        )
      }
      staff={author ?? null}
      name={author ? e.staffName || author.name : undefined}
      meta={meta}
      actions={
        <>
          <Button onClick={onEdit}>
            <PencilIcon /> {t('manuals.edit')}
          </Button>
          {isLong && (
            <Button variant="secondary" onClick={() => void copy()}>
              {t('v3know.knowledge.copy')}
            </Button>
          )}
          <Button variant="secondary" onClick={onToManual}>
            {t('v3know.knowledge.toManual')}
          </Button>
          <Button variant="ghost" onClick={onDelete}>
            <Trash2Icon /> {t('knowledge.delete')}
          </Button>
        </>
      }
      phoneActions={
        <>
          <Button variant="secondary" onClick={onToManual}>
            {t('v3know.knowledge.toManual')}
          </Button>
          <Button onClick={onEdit}>{t('manuals.edit')}</Button>
        </>
      }
      top={
        justSaved && (
          <>
            <span role="status" className="phone:text-base -mt-3 text-xs font-semibold text-(--ok)">
              {t('v3know.savedAt', { time: hhmm(justSaved.at) })}
            </span>
            {justSaved.isNew && <DoneBox icon={<CheckIcon className="size-5" />} title={t('v3know.knowledge.doneTitle')} desc={t('v3know.knowledge.doneDesc')} />}
          </>
        )
      }
      isPhoneOpen={isPhoneOpen}
      onBack={onBack}
      backLabel={t('v3know.tab.knowledge')}
      phoneTitle={t('v3know.tab.knowledge')}
    >
      <DSec
        title={t('knowledge.editor.body')}
        // 짧은 글은 내용 옆에 아무것도 두지 않는다 (시안 기본 상세 — 3차 검수로 '원문 복사' 뺌, 짧은 글은 글자를 골라 복사)
        side={isLong && lines > 3 && t('v3know.knowledge.linesN', { n: lines })}
      >
        <ClampQuote text={e.body} />
      </DSec>
      {e.tags.length > 0 && (
        // 시안: 태그가 적으면 '태그', 많으면 '태그 6'
        <DSec title={e.tags.length > 3 ? t('v3know.knowledge.tagsN', { n: e.tags.length }) : t('knowledge.editor.tags')}>
          <div className="flex flex-wrap gap-1.5">
            {/* 시안 .knowledge-tags span: 회색 알약 · 12px 보통 굵기 · 위아래 3 */}
            {e.tags.map((g) => (
              <Pill key={g} className="min-h-0 py-[3px] font-normal">
                #{g}
              </Pill>
            ))}
          </div>
        </DSec>
      )}
      {e.docPath && (
        <DSec title={t('v3know.knowledge.doc')}>
          <FileLine
            name={e.docPath.split(/[\\/]/).pop() ?? e.docPath}
            sub={shortPath(e.docPath)}
            action={
              // 파일은 PC에서만 열린다 — 휴대폰 화면에서는 숨긴다
              !IS_REMOTE_SCREEN && (
                <Button variant="ghost" onClick={() => void openDoc()}>
                  {t('v3know.knowledge.openDoc')}
                </Button>
              )
            }
          />
        </DSec>
      )}
    </DetailFrame>
  )
}

/** 넓은 PC 오른쪽 칸: 자주 쓰는 태그(누르면 그 태그로 찾기) · 매뉴얼실 바로가기 */
function KnowledgeAside({ entries, onTag }: { entries: KnowledgeEntry[]; onTag: (tag: string) => void }) {
  const setView = useOffice((s) => s.setView)
  const tags = useMemo(() => {
    const n = new Map<string, number>()
    for (const e of entries) for (const g of e.tags) n.set(g, (n.get(g) ?? 0) + 1)
    return [...n.entries()].sort((a, b) => b[1] - a[1]).slice(0, TOP_TAGS)
  }, [entries])
  return (
    <>
      {tags.length > 0 && (
        <Pane pad>
          <div className="text-muted-foreground phone:text-base mb-2 text-xs font-bold">{t('v3know.knowledge.topTags')}</div>
          <div className="flex flex-wrap gap-1.5">
            {tags.map(([g, n]) => (
              <button key={g} type="button" onClick={() => onTag(g)} className="phone:text-base phone:min-h-12 max-w-full rounded-full bg-(--fill) px-2.5 py-[3px] text-xs leading-[18px] [overflow-wrap:anywhere] hover:bg-(--fill-hover) focus-visible:outline-3 focus-visible:outline-(--focus) focus-visible:outline-solid">
                #{g} <span className="tabular-nums">{n}</span>
              </button>
            ))}
          </div>
        </Pane>
      )}
      <Pane pad>
        <div className="flex items-center justify-between gap-2">
          <b className="text-sm">{t('manuals.title')}</b>
          <MoreLink onClick={() => setView('manuals')}>{t('v3know.knowledge.toManuals')}</MoreLink>
        </div>
        <p className="text-muted-foreground phone:text-base m-0 text-xs leading-[18px]">{t('v3know.knowledge.toManualsDesc')}</p>
      </Pane>
    </>
  )
}

/** 지식 남기기·고치기 창 (시안 #knowledge-edit·#knowledge-fail): 종류 칩 · 제목 · 내용 · 태그 알약 · 연결할 참고 문서 카드. 저장에 실패하면 원인 + 적은 내용은 그대로 */
function KnowledgeEditor({ open, initial, onClose, onSaved }: { open: boolean; initial: KnowledgeInput; onClose: () => void; onSaved: (saved: KnowledgeEntry, isNew: boolean) => void }) {
  const docs = useRegisteredDocs()
  const draftKey = draftKeyOf(initial.id)
  // 고치던 임시 저장본이 있으면 그것부터 이어 쓴다
  const [restored] = useState(() => readKnowledgeDraft(initial))
  const [form, setForm] = useState(restored?.form ?? initial)
  const [tagDraft, setTagDraft] = useState(restored?.tagDraft ?? '')
  const [draftAt, setDraftAt] = useState<number | null>(restored?.at ?? null)
  const [error, setError] = useState<{ text: string; at: number } | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const update = (patch: Partial<KnowledgeInput>) => setForm((f) => ({ ...f, ...patch }))
  const isValid = form.title.trim() !== '' && form.body.trim() !== ''

  // 적는 값이 바뀌면 잠깐 뒤 임시 저장 (처음 그릴 때는 건너뜀). 기다리는 중에 창을 닫아도 마지막 내용은 적고 닫는다
  const isFirst = useRef(true)
  const pending = useRef<(() => void) | null>(null)
  useEffect(() => {
    if (isFirst.current) {
      isFirst.current = false
      return
    }
    const write = () => {
      pending.current = null
      if (!sameForm(form, initial) || tagDraft.trim()) {
        const at = Date.now()
        writeDraft(`${draftKey}form`, JSON.stringify({ form, tagDraft, at } satisfies KnowledgeDraft), '')
        return at
      }
      clearDraft(draftKey)
      return null
    }
    pending.current = write
    const timer = setTimeout(() => setDraftAt(write()), DRAFT_DELAY_MS)
    return () => clearTimeout(timer)
  }, [form, tagDraft, draftKey, initial])
  useEffect(() => () => pending.current?.(), [])

  const handleSave = async () => {
    setIsSaving(true)
    try {
      // 입력칸에 적다 만 태그도 함께 넣는다
      const tags = mergeTags(form.tags ?? [], tagDraft, KNOWLEDGE_TAGS_MAX)
      const saved = await window.office.saveKnowledge({ ...form, tags, docPath: form.docPath?.trim() || null })
      pending.current = null
      clearDraft(draftKey)
      onSaved(saved, !initial.id)
    } catch (e) {
      setError({ text: errorText(e) || t('knowledge.error.save'), at: Date.now() })
      setIsSaving(false)
    }
  }

  return (
    <WorkDialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      size="confirm"
      isVertical
      title={initial.id ? t('knowledge.edit') : t('v3know.knowledge.newTitle')}
      desc={t('v3know.knowledge.editorDesc')}
      // 확인 창 모양(세로 알약)은 버튼 줄에 버튼만 두므로 저장 상태는 머리에 (86절 A2)
      head={error ? <SavedState isFailed /> : <SavedState at={draftAt} />}
      actions={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('common.close')}
          </Button>
          <Button disabled={!isValid || isSaving} onClick={() => void handleSave()}>
            {error && <RotateCwIcon />}
            {isSaving ? t('v3know.saving') : error ? t('v3know.retry') : t('common.save')}
          </Button>
        </>
      }
    >
      {error && (
        <FailBox title={t('v3know.knowledge.saveFail')}>
          {t('v3know.knowledge.saveFailDesc', { time: hhmm(error.at) })}
          <ErrorDetail raw={error.text} />
        </FailBox>
      )}
      <div className="flex min-w-0 flex-col gap-1.5">
        <Label>{t('knowledge.editor.kind')}</Label>
        <div role="group" aria-label={t('knowledge.editor.kind')} className="flex flex-wrap gap-2">
          {KNOWLEDGE_KINDS.map((k) => (
            <Chip key={k} selected={form.kind === k} onClick={() => update({ kind: k })}>
              {form.kind === k && <CheckIcon />}
              {knowledgeKindLabel(k)}
            </Chip>
          ))}
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-1.5">
        <Label htmlFor="knowledge-title">
          {t('knowledge.editor.title')} <span className="text-muted-foreground font-normal">{t('v3know.required')}</span>
        </Label>
        <Input id="knowledge-title" value={form.title} maxLength={KNOWLEDGE_TITLE_MAX} onChange={(e) => update({ title: e.target.value })} placeholder={t('v3know.knowledge.titlePh')} />
      </div>
      <div className="flex min-w-0 flex-col gap-1.5">
        <Label htmlFor="knowledge-body">
          {t('knowledge.editor.body')} <span className="text-muted-foreground font-normal">{t('v3know.required')}</span>
        </Label>
        <Textarea id="knowledge-body" value={form.body} maxLength={KNOWLEDGE_BODY_MAX} rows={5} onChange={(e) => update({ body: e.target.value })} />
        <span className="text-muted-foreground phone:text-base self-end text-xs tabular-nums">
          {form.body.length}/{KNOWLEDGE_BODY_MAX}
        </span>
      </div>
      <div className="flex min-w-0 flex-col gap-1.5">
        <Label id="knowledge-tags-label" htmlFor="knowledge-tags">
          {t('knowledge.editor.tags')}
        </Label>
        <TagChips id="knowledge-tags" tags={form.tags ?? []} max={KNOWLEDGE_TAGS_MAX} draft={tagDraft} onDraft={setTagDraft} onChange={(tags) => update({ tags })} />
      </div>
      <div className="flex min-w-0 flex-col gap-1.5">
        <Label>{t('knowledge.editor.doc')}</Label>
        <DocCard path={form.docPath?.trim() || null} registered={docs} onChange={(docPath) => update({ docPath })} />
      </div>
    </WorkDialog>
  )
}
