// 먼저 읽을 문서 — 시안 dlg-knowhow.js#refdocs. 문서 이름 먼저, 파일 위치는 작게. 없는 파일은 빨간 줄 + [다시 고르기][빼기].
// [파일 고르기][추천 문서 넣기]가 기본이고, 경로 직접 적기는 '고급' 안. 한도는 shared/refDocs REF_DOCS_PER_TARGET(한 곳 5개).
// 저장은 바꿀 때마다 setRefDocs 하나로만 (검사·상한은 main이 최종 판단) — 그래서 따로 [저장] 버튼이 없다
import { useEffect, useState, type FormEvent } from 'react'
import { AlertTriangleIcon, CheckIcon, ChevronRightIcon, FilePlusIcon, FileTextIcon, SparklesIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { osText } from '@/lib/platform'
import type { RefDocTarget } from '@shared/types'
import { REF_DOC_REJECT_LABEL, REF_DOCS_PER_TARGET, splitRefDocPath, suggestRefDocs } from '@shared/refDocs'
import { shortPath } from './status'
import { t } from '@shared/i18n'
import { Adv } from './today/parts'
import { useOffice } from '@/store'
import { hasCompany } from '@shared/companyInfo'

/** 목록·추천 후보 중 없는 파일 (스냅샷마다 새 배열이 와도 경로가 같으면 다시 묻지 않는다) */
function useMissingFiles(paths: string[]) {
  const [missing, setMissing] = useState<string[]>([])
  const key = paths.join('\n')
  useEffect(() => {
    let isCurrent = true
    void window.office.missingFiles(key ? key.split('\n') : []).then((m) => isCurrent && setMissing(m))
    return () => {
      isCurrent = false
    }
  }, [key])
  return missing
}

/**
 * 먼저 읽을 문서 등록: 파일 고르기·추천·경로 입력(고급)으로 넣고 줄마다 뺀다.
 * 팀·랩 카드에서는 접힌 요약 줄로 시작하고(isCollapsible), 랩은 프로젝트 폴더의 CLAUDE.md 등을 "추천 문서 넣기"로 넣는다(suggestFrom)
 */
export function RefDocsEditor({ target, docs, audience, isCollapsible = false, suggestFrom = null }: { target: RefDocTarget; docs: string[]; audience: string; isCollapsible?: boolean; suggestFrom?: string | null }) {
  const [isOpen, setIsOpen] = useState(!isCollapsible)
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  // 추천 후보 경로도 shared 경로 규칙으로 만든다 (윈도우 폴더면 \로 잇는다)
  const candidates = suggestRefDocs(suggestFrom, [], () => true)
  const missing = useMissingFiles([...docs, ...candidates])
  const suggestions = suggestRefDocs(suggestFrom, docs, (p) => !missing.includes(p))
  const missingCount = docs.filter((d) => missing.includes(d)).length
  const isFull = docs.length >= REF_DOCS_PER_TARGET
  const room = suggestions.slice(0, REF_DOCS_PER_TARGET - docs.length)

  const save = async (next: string[]) => {
    const r = await window.office.setRefDocs(target, next)
    setError(r.rejected.map((x) => `${x.input.trim() || t('refDocs.emptyValue')}: ${REF_DOC_REJECT_LABEL[x.reason]}`).join('\n'))
    return r.rejected.length === 0
  }
  const handleAdd = async (e: FormEvent) => {
    e.preventDefault()
    if (draft.trim() && (await save([...docs, draft]))) setDraft('')
  }
  const handlePick = async () => {
    const picked = await window.office.pickFiles()
    if (picked.length) await save([...docs, ...picked])
  }
  // 없는 파일 자리에 새로 고른 파일을 넣는다 (순서 그대로)
  const handleRepick = async (doc: string) => {
    const [picked] = await window.office.pickFiles()
    if (picked) await save(docs.map((d) => (d === doc ? picked : d)))
  }

  const hasCompanyInfo = useOffice((s) => hasCompany(s.settings.company))
  const count = (
    <span className="text-muted-foreground phone:text-base text-[13px] font-bold tabular-nums">
      {t('v3know.ref.count', { n: docs.length, max: REF_DOCS_PER_TARGET })}
    </span>
  )

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        {isCollapsible ? (
          <button type="button" onClick={() => setIsOpen((v) => !v)} aria-expanded={isOpen} className="text-foreground phone:min-h-12 phone:text-base flex min-h-10 min-w-0 flex-1 items-center gap-2 text-left text-sm font-semibold">
            <ChevronRightIcon aria-hidden className={cn('text-muted-foreground size-4 shrink-0 transition-transform motion-reduce:transition-none', isOpen && 'rotate-90')} />
            <FileTextIcon aria-hidden className="text-primary size-4 shrink-0" />
            <span className="min-w-0">{docs.length ? t('v3know.ref.titleN', { n: docs.length }) : t('v3know.ref.noneAdd')}</span>
            {missingCount > 0 && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-(--err)">
                <AlertTriangleIcon aria-hidden className="size-3.5" /> {t('refDocs.missingCount', { n: missingCount })}
              </span>
            )}
            {suggestions.length > 0 && !isFull && <span className="text-primary text-xs">· {t('refDocs.suggestCount', { n: suggestions.length })}</span>}
          </button>
        ) : (
          <b className="phone:text-base min-w-0 flex-1 text-sm">{t('v3know.ref.title')}</b>
        )}
        {isOpen && count}
      </div>
      {isOpen && (
        <>
          <p className="text-muted-foreground phone:text-base phone:leading-6 m-0 text-xs leading-[18px]">{t('refDocs.hint', { audience })}</p>
          {/* 시안 12번: 설정 '우리 회사'를 적어 두면 모든 직원 대화에 붙는다 — 여기서도 보이게 */}
          {hasCompanyInfo && (
            <p className="phone:text-base m-0 flex items-center gap-1.5 text-xs leading-[18px] font-semibold text-(--ok)">
              <CheckIcon aria-hidden className="size-3.5 shrink-0" />
              {t('company.inUse')}
            </p>
          )}
          {docs.length === 0 ? (
            <p className="text-muted-foreground phone:text-base m-0 rounded-(--r-in) bg-(--surface-2) px-3 py-2.5 text-sm">{t('v3know.ref.empty')}</p>
          ) : (
            <ul className="m-0 flex min-w-0 list-none flex-col p-0">
              {docs.map((doc, i) => {
                const { name, dir } = splitRefDocPath(doc)
                const isMissing = missing.includes(doc)
                return (
                  <li key={doc} className={cn('flex min-w-0 flex-wrap items-center gap-2.5 py-2.5', i > 0 && 'border-t border-(--line)')}>
                    {isMissing ? <AlertTriangleIcon aria-hidden className="size-5 shrink-0 text-(--err)" /> : <FileTextIcon aria-hidden className="text-muted-foreground size-5 shrink-0" />}
                    <div className="min-w-0 flex-[1_1_200px]" title={doc}>
                      <b className="phone:text-base block text-sm leading-5 font-semibold [overflow-wrap:anywhere]">{name}</b>
                      {isMissing ? (
                        <span className="phone:text-base block text-xs leading-[18px] font-semibold text-(--err)">{t('v3know.ref.missing')}</span>
                      ) : (
                        <span className="selectable text-muted-foreground phone:text-base block text-xs leading-[18px] [overflow-wrap:anywhere]">{shortPath(dir)}</span>
                      )}
                    </div>
                    {isMissing && (
                      <Button variant="secondary" onClick={() => void handleRepick(doc)}>
                        {t('v3know.ref.repick')}
                      </Button>
                    )}
                    <Button variant="ghost" onClick={() => void save(docs.filter((d) => d !== doc))} aria-label={t('refDocs.remove', { name })}>
                      {t('v3know.remove')}
                    </Button>
                  </li>
                )
              })}
            </ul>
          )}
          {missingCount > 0 && <span className="text-muted-foreground phone:text-base text-xs">{t('refDocs.missingNote', { n: missingCount })}</span>}
          <div className="flex min-w-0 flex-wrap gap-2">
            <Button variant="secondary" onClick={() => void handlePick()} disabled={isFull}>
              <FilePlusIcon /> {t('v3know.pickFile')}
            </Button>
            {room.length > 0 && (
              <Button variant="secondary" onClick={() => void save([...docs, ...room])} title={room.map((p) => splitRefDocPath(p).name).join(', ')}>
                <SparklesIcon /> {t('v3know.ref.suggest', { names: room.map((p) => splitRefDocPath(p).name).join(', ') })}
              </Button>
            )}
          </div>
          {isFull && <span className="text-muted-foreground phone:text-base text-xs">{t('v3know.ref.full', { max: REF_DOCS_PER_TARGET })}</span>}
          {error && (
            <span role="alert" className="phone:text-base text-xs whitespace-pre-line text-(--err)">
              {error}
            </span>
          )}
          <Adv tag={t('v3know.adv')} note={t('v3know.ref.pathTitle')}>
            <form onSubmit={handleAdd} className="flex min-w-0 flex-wrap gap-2">
              <Input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={osText(t('v3know.ref.pathPhMac'), t('v3know.ref.pathPhWin'))} aria-label={t('v3know.ref.pathTitle')} className="min-w-0 flex-[1_1_220px]" disabled={isFull} />
              <Button type="submit" variant="secondary" disabled={!draft.trim() || isFull}>
                {t('v3know.ref.put')}
              </Button>
            </form>
          </Adv>
        </>
      )}
    </div>
  )
}
