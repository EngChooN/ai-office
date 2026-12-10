// 능력 추가 ① 업무 방법 가져오기 (기획서 §2.3, 대표 결정: 위험 표시가 있으면 '읽었고 그래도 쓰겠어요' 체크 후에만 [설치]).
// 1 가져오기(링크·zip·폴더) → skillPrepare(임시 폴더에서 살펴보기만, 설치 아님) → 2 살펴보고 설치(조심할 점·어디에 둘지·같은 이름 처리)
// → 대표가 [설치]를 누를 때만 skillGrant(1회용 표) → skillApprove. 뒤로·닫기면 skillCancel. 기본 제공 능력(워드·엑셀·PPT 만들기)도 같은 승인 화면으로.
// 가져오기·설치·지우기는 PC에서만(폰은 목록만 보고 안내)
import { useEffect, useState } from 'react'
import { BookOpenIcon, CheckIcon, CircleAlertIcon, FileArchiveIcon, FolderOpenIcon, LinkIcon, LoaderIcon, TriangleAlertIcon } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/select'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { IS_REMOTE_SCREEN } from '@/shell'
import { useOffice } from '@/store'
import { t, tx } from '@shared/i18n'
import { ipcErrorText } from '@shared/ipcError'
import { FriendlyError } from '../ErrorDetail'
import { askConfirm } from '../settingsKit'
import { openCapability } from './capabilityStore'
import { settleSkillLists, skillListStatus, type SkillListStatus } from './skillListState'

type Source = Parameters<typeof window.office.skillPrepare>[0]
type Prepared = Awaited<ReturnType<typeof window.office.skillPrepare>>
type SkillInfo = Prepared['skills'][number]
type Imported = Awaited<ReturnType<typeof window.office.skillImported>>[number]
type Builtin = Awaited<ReturnType<typeof window.office.skillBuiltinList>>[number]

const errText = (e: unknown) => ipcErrorText(e, t('capa.svc.failed'))

export function SkillImportTab() {
  const [review, setReview] = useState<{ prepared: Prepared; source: Source | { kind: 'builtin'; name: string } } | null>(null)
  const [imported, setImported] = useState<Imported[]>([])
  const [builtins, setBuiltins] = useState<Builtin[]>([])
  // 조회 실패를 빈 목록으로 숨기지 않는다: 처음·[다시 시도]는 '불러오는 중', 못 받으면 '실패'
  const [isLoading, setIsLoading] = useState(true)
  const [isFailed, setIsFailed] = useState(false)
  const refresh = async (isRetry = false) => {
    if (isRetry) setIsLoading(true)
    const [a, b] = await Promise.allSettled([window.office.skillImported(), window.office.skillBuiltinList()])
    const r = settleSkillLists(a, b)
    setImported(r.imported)
    setBuiltins(r.builtins)
    setIsFailed(r.isFailed)
    setIsLoading(false)
  }
  useEffect(() => {
    void refresh()
  }, [])
  // 살펴보기 중에 창을 닫으면 임시 폴더를 치운다
  useEffect(() => () => void (review && window.office.skillCancel(review.prepared.importId).catch(() => {})), [review])

  if (review)
    return (
      <ReviewStep
        prepared={review.prepared}
        source={review.source}
        onBack={() => setReview(null)}
        onDone={async () => {
          setReview(null)
          await refresh()
          void useOffice.getState().refreshManuals()
        }}
      />
    )
  return <FetchStep imported={imported} builtins={builtins} isLoading={isLoading} isFailed={isFailed} onRetry={() => void refresh(true)} onPrepared={(prepared, source) => setReview({ prepared, source })} onRemoved={() => void refresh()} />
}

function FetchStep({ imported, builtins, isLoading, isFailed, onRetry, onPrepared, onRemoved }: { imported: Imported[]; builtins: Builtin[]; isLoading: boolean; isFailed: boolean; onRetry: () => void; onPrepared: (p: Prepared, s: Source | { kind: 'builtin'; name: string }) => void; onRemoved: () => void }) {
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState('')
  const prepare = async (key: string, getSource: () => Promise<Source | null>) => {
    setError('')
    // 파일·폴더 선택 창이 열리지 않아도(throw) 조용히 끝내지 않고 화면에 알린다
    let source: Source | null
    try {
      source = await getSource()
    } catch {
      setError(t('capa.sk.pickFailed'))
      return
    }
    if (!source) return
    setBusy(key)
    try {
      onPrepared(await window.office.skillPrepare(source), source)
    } catch (e) {
      setError(errText(e))
    } finally {
      setBusy(null)
    }
  }
  const prepareBuiltin = async (name: string) => {
    setError('')
    setBusy(name)
    try {
      onPrepared(await window.office.skillBuiltinPrepare(name), { kind: 'builtin', name })
    } catch (e) {
      setError(errText(e))
    } finally {
      setBusy(null)
    }
  }
  const remove = async (s: Imported) => {
    if (!(await askConfirm({ title: t('capa.sk.removeConfirm', { name: s.name }), desc: t('capa.sk.removeDesc'), confirmLabel: t('capa.sk.remove'), isDanger: true }))) return
    try {
      await window.office.skillRemove(s.name, { scope: s.scope, ...(s.projectDir ? { projectDir: s.projectDir } : {}) })
      showToast({ kind: 'ok', title: t('capa.sk.removed', { name: s.name }) })
      onRemoved()
      void useOffice.getState().refreshManuals()
    } catch (e) {
      setError(errText(e))
    }
  }
  const isPc = !IS_REMOTE_SCREEN
  const card = 'flex min-w-0 flex-col gap-2 rounded-(--r-card) bg-(--surface-2) p-4'
  const label = 'text-sm leading-5 font-semibold phone:text-base phone:leading-6'
  const notBuiltin = imported.filter((s) => !builtins.some((b) => b.name === s.name))
  const listStatus: SkillListStatus = skillListStatus({ isLoading, isFailed, count: notBuiltin.length })
  return (
    <div className="flex flex-col gap-5">
      <Steps step={1} />
      <p className="text-muted-foreground m-0 text-sm phone:text-base">{t('capa.sk.lead')}</p>
      {isPc ? (
        <div className="grid grid-cols-3 gap-3 max-[900px]:grid-cols-1">
          <div className={cn(card, 'max-[900px]:col-span-1')}>
            <span className="flex items-center gap-2">
              <LinkIcon className="size-5 text-primary" />
              <b className="text-base font-semibold">{t('capa.sk.link')}</b>
            </span>
            <span className="text-muted-foreground text-[13px] phone:text-[15px]">{t('capa.sk.linkDesc')}</span>
            <Input type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder={t('capa.sk.linkPh')} aria-label={t('capa.sk.link')} onKeyDown={(e) => e.key === 'Enter' && url.trim() && void prepare('link', async () => ({ kind: 'link', url: url.trim() }))} />
            <Button disabled={!url.trim() || busy !== null} onClick={() => void prepare('link', async () => ({ kind: 'link', url: url.trim() }))} className="self-start">
              {busy === 'link' && <LoaderIcon className="animate-spin" />}
              {t('capa.sk.fetch')}
            </Button>
          </div>
          <button type="button" disabled={busy !== null} onClick={() => void prepare('zip', async () => ((p) => (p ? { kind: 'zip' as const, path: p } : null))(await window.office.skillPickZip()))} className={cn(card, 'focus-ring text-left hover:bg-(--fill)')}>
            <span className="flex items-center gap-2">
              {busy === 'zip' ? <LoaderIcon className="size-5 animate-spin" /> : <FileArchiveIcon className="size-5 text-primary" />}
              <b className="text-base font-semibold">{t('capa.sk.zip')}</b>
            </span>
            <span className="text-muted-foreground text-[13px] phone:text-[15px]">{t('capa.sk.zipDesc')}</span>
          </button>
          <button type="button" disabled={busy !== null} onClick={() => void prepare('folder', async () => ((p) => (p ? { kind: 'folder' as const, path: p } : null))(await window.office.pickFolder()))} className={cn(card, 'focus-ring text-left hover:bg-(--fill)')}>
            <span className="flex items-center gap-2">
              {busy === 'folder' ? <LoaderIcon className="size-5 animate-spin" /> : <FolderOpenIcon className="size-5 text-primary" />}
              <b className="text-base font-semibold">{t('capa.sk.folder')}</b>
            </span>
            <span className="text-muted-foreground text-[13px] phone:text-[15px]">{t('capa.sk.folderDesc')}</span>
          </button>
        </div>
      ) : (
        <p className="m-0 rounded-(--r-in) bg-(--fill) p-4 text-sm phone:text-base">{t('capa.pcOnly')}</p>
      )}
      {busy && <p className="text-muted-foreground m-0 text-sm phone:text-base">{t('capa.sk.checking')}</p>}
      {error && (
        <div role="alert" className="m-0 text-sm font-semibold text-(--err) phone:text-base">
          <FriendlyError error={error} fallback={t('capa.svc.failed')} />
        </div>
      )}

      {builtins.length > 0 && (
        <section className="flex flex-col gap-2">
          <span className={label}>{t('capa.sk.builtin')}</span>
          <span className="text-muted-foreground text-[13px] phone:text-[15px]">{t('capa.sk.builtinDesc')}</span>
          <div className="flex flex-col rounded-(--r-in) bg-(--surface-2) px-4">
            {builtins.map((b) => (
              <div key={b.name} className="flex min-h-14 items-center gap-3 border-b border-(--line) py-2 last:border-b-0">
                <BookOpenIcon className="size-5 shrink-0 text-primary" />
                <span className="min-w-0 flex-1 text-sm font-semibold phone:text-base">{tx(`capa.sk.builtin.${b.name}`, b.name)}</span>
                {b.installed ? (
                  <span className="inline-flex h-6 items-center gap-1 rounded-full bg-(--ok-bg) px-2 text-xs font-semibold text-(--ok) phone:text-[13px]">
                    <CheckIcon className="size-3.5" strokeWidth={3} />
                    {t('capa.sk.installedTag')}
                  </span>
                ) : (
                  isPc && (
                    <Button size="sm" variant="secondary" className="text-primary" disabled={busy !== null} onClick={() => void prepareBuiltin(b.name)}>
                      {busy === b.name && <LoaderIcon className="animate-spin" />}
                      {t('capa.sk.add')}
                    </Button>
                  )
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="flex flex-col gap-2">
        <span className={label}>{t('capa.sk.mine')}</span>
        {listStatus === 'loading' ? (
          <p role="status" className="text-muted-foreground m-0 flex items-center gap-2 rounded-(--r-in) bg-(--fill) p-4 text-sm phone:text-base">
            <LoaderIcon aria-hidden className="size-4 shrink-0 animate-spin" />
            {t('capa.sk.loading')}
          </p>
        ) : listStatus === 'failed' ? (
          <div role="alert" className="flex flex-col items-start gap-3 rounded-(--r-in) bg-(--err-bg) p-4">
            <p className="m-0 flex items-start gap-2 text-sm font-semibold text-(--err) phone:text-base">
              <CircleAlertIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
              {t('capa.sk.loadFailed')}
            </p>
            <Button variant="secondary" className="text-primary" onClick={onRetry}>
              {t('capa.sk.retry')}
            </Button>
          </div>
        ) : listStatus === 'empty' ? (
          <div className="flex flex-col items-start gap-3 rounded-(--r-in) bg-(--fill) p-4">
            <p className="text-muted-foreground m-0 text-sm phone:text-base">{t('capa.sk.empty')}</p>
            <Button variant="secondary" className="text-primary" onClick={() => openCapability('service')}>
              {t('capa.tab.service')}
            </Button>
          </div>
        ) : (
          <div className="flex flex-col rounded-(--r-in) bg-(--surface-2) px-4">
            {notBuiltin.map((s) => (
              <div key={s.dir} className="flex min-h-14 items-center gap-3 border-b border-(--line) py-2 last:border-b-0">
                <span className="flex min-w-0 flex-1 flex-col">
                  <b className="text-sm font-semibold [overflow-wrap:anywhere] phone:text-base">{s.name}</b>
                  <span className="text-muted-foreground text-[13px] [overflow-wrap:anywhere] phone:text-[15px]">
                    {tx('skillImport.tag.imported', '')} · {s.scope === 'project' ? t('capa.sk.whereProject') : t('capa.sk.whereUser')}
                    {s.level !== 'green' && ` · ${tx(`skillImport.level.${s.level}`, '')}`}
                  </span>
                </span>
                {isPc && (
                  <Button size="sm" variant="ghost" className="text-(--err)" onClick={() => void remove(s)}>
                    {t('capa.sk.remove')}
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

function Steps({ step }: { step: 1 | 2 }) {
  return (
    <div className="text-muted-foreground flex items-center gap-2 text-sm phone:text-base" aria-label={step === 1 ? t('capa.sk.step1') : t('capa.sk.step2')}>
      <span className={cn(step === 1 && 'font-semibold text-foreground')}>{t('capa.sk.step1')}</span>
      <span aria-hidden>›</span>
      <span className={cn(step === 2 && 'font-semibold text-foreground')}>{t('capa.sk.step2')}</span>
    </div>
  )
}

function ReviewStep({ prepared, source, onBack, onDone }: { prepared: Prepared; source: Source | { kind: 'builtin'; name: string }; onBack: () => void; onDone: () => void }) {
  const labs = useOffice(useShallow((s) => s.labs.filter((l) => l.cwd)))
  const installable = prepared.skills.filter((s) => s.level !== 'blocked')
  const [names, setNames] = useState<string[]>(installable.map((s) => s.name))
  const [scope, setScope] = useState<'user' | 'project'>('user')
  const [projectDir, setProjectDir] = useState(labs[0]?.cwd ?? '')
  const [onExists, setOnExists] = useState<'rename' | 'skip'>('rename')
  const [isAck, setIsAck] = useState(false)
  const [isBusy, setIsBusy] = useState(false)
  const [error, setError] = useState('')
  const chosen = prepared.skills.filter((s) => names.includes(s.name))
  const risks = chosen.flatMap((s) => s.risks.map((r) => ({ ...r, skill: s.name })))
  const reds = risks.filter((r) => r.level === 'red')
  const yellows = risks.filter((r) => r.level === 'yellow')
  const blocked = prepared.skills.filter((s) => s.level === 'blocked')
  const canInstall = names.length > 0 && (reds.length === 0 || isAck) && !IS_REMOTE_SCREEN && (scope === 'user' || Boolean(projectDir))
  const fileCount = chosen.reduce((n, s) => n + s.fileCount, 0)
  const where = source.kind === 'link' ? source.url.replace(/^https?:\/\//, '') : source.kind === 'builtin' ? 'AI Office' : source.path.split(/[\\/]/).pop()

  const back = () => {
    void window.office.skillCancel(prepared.importId).catch(() => {})
    onBack()
  }
  // 대표가 직접 누른 [설치] 한 번에만 승인 표를 받는다 (자동으로 부르지 않는다)
  const install = async () => {
    if (!canInstall) return setError(names.length === 0 ? t('capa.sk.pickOne') : '')
    setIsBusy(true)
    setError('')
    try {
      const { approvalTicket } = await window.office.skillGrant({ importId: prepared.importId, names, acknowledgedRisks: reds.length > 0 && isAck })
      const r = await window.office.skillApprove({ importId: prepared.importId, approvalTicket, names, scope, ...(scope === 'project' ? { projectDir } : {}), onExists })
      if (r.installed.length) showToast({ kind: 'ok', title: r.installed.length === 1 ? t('capa.sk.installed', { name: r.installed[0].name }) : t('capa.sk.installedMany', { n: r.installed.length }), ...(r.skipped.length ? { desc: t('capa.sk.skipped', { names: r.skipped.map((s) => s.name).join(', ') }) } : {}) })
      else if (r.skipped.length) showToast({ title: t('capa.sk.skipped', { names: r.skipped.map((s) => s.name).join(', ') }) })
      onDone()
    } catch (e) {
      setError(errText(e))
    } finally {
      setIsBusy(false)
    }
  }

  const label = 'text-sm leading-5 font-semibold phone:text-base phone:leading-6'
  return (
    <div className="flex flex-col gap-5">
      <Steps step={2} />
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-6 max-[900px]:grid-cols-1">
        <div className="flex min-w-0 flex-col gap-4">
          {prepared.skills.map((s) => (
            <SkillRow key={s.name} s={s} isPicked={names.includes(s.name)} isMany={prepared.skills.length > 1} onToggle={() => setNames(names.includes(s.name) ? names.filter((n) => n !== s.name) : [...names, s.name])} />
          ))}
          <p className="text-muted-foreground m-0 text-[13px] [overflow-wrap:anywhere] phone:text-[15px]">
            {t('capa.sk.from', { how: source.kind === 'builtin' ? 'AI Office' : t(`capa.sk.how.${source.kind}`), where: where ?? '', n: fileCount })}
            {prepared.sourceTrust === 'official' && ` · ${t('capa.sk.official')}`}
          </p>
          <div className="flex flex-col gap-2">
            <span className={label}>{t('capa.sk.where')}</span>
            <div role="radiogroup" aria-label={t('capa.sk.where')} className="flex flex-wrap gap-2">
              <Chip role="radio" aria-checked={scope === 'user'} selected={scope === 'user'} onClick={() => setScope('user')}>
                {t('capa.sk.whereUser')}
              </Chip>
              {labs.length > 0 && (
                <Chip role="radio" aria-checked={scope === 'project'} selected={scope === 'project'} onClick={() => setScope('project')}>
                  {t('capa.sk.whereProject')}
                </Chip>
              )}
            </div>
            {scope === 'project' && (
              <NativeSelect value={projectDir} onChange={(e) => setProjectDir(e.target.value)} aria-label={t('capa.sk.whereProject')} className="w-full">
                {labs.map((l) => (
                  <option key={l.id} value={l.cwd ?? ''}>
                    {l.name}
                  </option>
                ))}
              </NativeSelect>
            )}
            <span className="text-muted-foreground text-[13px] phone:text-[15px]">{t('capa.sk.whoNote')}</span>
          </div>
          <div className="flex flex-col gap-2">
            <span className={label}>{t('capa.sk.exists')}</span>
            <div role="radiogroup" aria-label={t('capa.sk.exists')} className="flex flex-wrap gap-2">
              <Chip role="radio" aria-checked={onExists === 'rename'} selected={onExists === 'rename'} onClick={() => setOnExists('rename')}>
                {tx('skillImport.exists', 'rename')}
              </Chip>
              <Chip role="radio" aria-checked={onExists === 'skip'} selected={onExists === 'skip'} onClick={() => setOnExists('skip')}>
                {tx('skillImport.skip', 'skip')}
              </Chip>
            </div>
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-2">
          <span className={cn(label, 'flex flex-wrap items-center gap-2')}>
            {t('capa.sk.careful')}
            {reds.length > 0 && <span className="inline-flex h-6 items-center rounded-full bg-(--err-bg) px-2 text-xs font-semibold text-(--err)">{t('capa.sk.danger', { n: reds.length })}</span>}
            {yellows.length > 0 && <span className="inline-flex h-6 items-center rounded-full bg-(--wait-bg) px-2 text-xs font-semibold text-(--wait)">{t('capa.sk.caution', { n: yellows.length })}</span>}
          </span>
          {blocked.map((s) => (
            <RiskRow key={`b-${s.name}`} level="blocked" text={tx('skillImport.level.blocked', '')} hint={s.name} />
          ))}
          {risks.length === 0 && blocked.length === 0 && (
            <div className="flex items-center gap-2 rounded-(--r-in) bg-(--ok-bg) p-3 text-sm font-semibold text-(--ok) phone:text-base">
              <CheckIcon className="size-4" strokeWidth={3} />
              {tx('skillImport.level.green', '')}
            </div>
          )}
          {[...reds, ...yellows].map((r, i) => (
            <RiskRow key={`${r.skill}-${r.code}-${i}`} level={r.level} text={tx(`skillImport.risk.${r.code}`, r.code)} hint={[prepared.skills.length > 1 ? r.skill : '', r.fileHint ?? ''].filter(Boolean).join(' · ')} />
          ))}
        </div>
      </div>

      {error && (
        <div role="alert" className="m-0 text-sm font-semibold text-(--err) phone:text-base">
          <FriendlyError error={error} fallback={t('capa.svc.failed')} />
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3 border-t border-(--line) pt-4">
        {reds.length > 0 ? (
          <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
            <input type="checkbox" checked={isAck} onChange={(e) => setIsAck(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-(--primary)" />
            <span className="flex min-w-0 flex-col">
              <b className="text-sm font-semibold phone:text-base">{tx('skillImport.acknowledge', '')}</b>
              <span className="text-muted-foreground text-[13px] phone:text-[15px]">{t('capa.sk.ackNote')}</span>
            </span>
          </label>
        ) : (
          <span className="text-muted-foreground min-w-0 flex-1 text-[13px] phone:text-[15px]">{t('capa.sk.ackNote')}</span>
        )}
        <Button variant="secondary" className="text-primary" onClick={back}>
          {t('capa.back')}
        </Button>
        <Button disabled={!canInstall || isBusy} onClick={() => void install()}>
          {isBusy && <LoaderIcon className="animate-spin" />}
          {t('capa.sk.install')}
        </Button>
      </div>
    </div>
  )
}

function SkillRow({ s, isPicked, isMany, onToggle }: { s: SkillInfo; isPicked: boolean; isMany: boolean; onToggle: () => void }) {
  const isBlocked = s.level === 'blocked'
  // 여럿 중에 고를 때는 행 전체(label)가 체크칸 누름 영역 — 20px 체크칸만 누르지 않아도 되게
  const Row = isMany ? 'label' : 'div'
  return (
    <Row className={cn('flex min-w-0 gap-3 rounded-(--r-card) bg-(--surface-2) p-4', isMany && !isBlocked && 'cursor-pointer hover:bg-(--fill)', isBlocked && 'opacity-60')}>
      {isMany && <input type="checkbox" checked={isPicked} disabled={isBlocked} onChange={onToggle} aria-label={s.name} className="mt-1 size-5 shrink-0 accent-(--primary)" />}
      <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#6E56CF] text-white">
        <BookOpenIcon className="size-6" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <b className="text-base leading-6 font-semibold [overflow-wrap:anywhere]">{s.name}</b>
        {s.description && <span className="text-muted-foreground line-clamp-3 text-sm leading-5 phone:text-[15px]">{s.description}</span>}
        {!s.providers.includes('codex') && <span className="mt-1 inline-flex h-6 self-start items-center rounded-full bg-(--fill) px-2 text-xs font-semibold phone:text-[13px]">{t('capa.sk.claudeOnly')}</span>}
      </span>
    </Row>
  )
}

function RiskRow({ level, text, hint }: { level: 'red' | 'yellow' | 'blocked'; text: string; hint?: string }) {
  const isRed = level !== 'yellow'
  const Icon = isRed ? CircleAlertIcon : TriangleAlertIcon
  return (
    <div className={cn('flex min-w-0 items-start gap-3 rounded-(--r-in) p-3', isRed ? 'bg-(--err-bg)' : 'bg-(--wait-bg)')}>
      <Icon aria-hidden className={cn('mt-0.5 size-5 shrink-0', isRed ? 'text-(--err)' : 'text-(--wait)')} />
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="text-sm font-semibold phone:text-base">
          <span className={cn('mr-1.5 inline-flex h-5 items-center rounded-full px-1.5 align-[1px] text-[11px] font-bold text-white', isRed ? 'bg-[#C0231B]' : 'bg-[#8A5A00]')}>{t(level === 'blocked' ? 'capa.sk.blockedTag' : isRed ? 'capa.sk.dangerTag' : 'capa.sk.cautionTag')}</span>
          {text}
        </span>
        {hint && <span className="text-muted-foreground text-[13px] [overflow-wrap:anywhere] phone:text-[15px]">{hint}</span>}
      </span>
    </div>
  )
}
