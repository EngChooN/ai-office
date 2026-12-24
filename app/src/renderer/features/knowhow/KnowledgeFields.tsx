// 지식 고치기 창 전용 칸 — 시안 dlg-knowhow.js#knowledge-edit.
// 태그: 진한 알약(＃이름 + ×) + [＋ 태그] → 그 자리에 입력칸, Enter·쉼표로 넣기. 저장 형식은 그대로 string[].
// 연결 문서: 이름·(기기 · 종류) 카드 + [빼기]. 비었으면 [문서 연결하기](파일 고르기), 경로 직접 적기·등록한 문서 고르기는 '고급' 안.
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { FilePlusIcon, FileTextIcon, PlusIcon, XIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { IS_REMOTE_SCREEN } from '@/shell'
import { splitRefDocPath } from '@shared/refDocs'
import { t } from '@shared/i18n'
import { Adv } from '../today/parts'
import { useResultDevice } from '../results/useResults'
import { shortPath } from '../status'

/** 입력한 글을 태그 낱개로 (쉼표·공백으로 나누고 맨 앞 # 떼기) */
export const splitTags = (text: string) =>
  text
    .split(/[,，、\s]+/)
    .map((g) => g.trim().replace(/^#+/, ''))
    .filter(Boolean)

/** 기존 태그에 새 태그를 더한다 — 겹치면 한 번만, 최대 max개 */
export const mergeTags = (tags: string[], text: string, max: number) => [...new Set([...tags, ...splitTags(text)])].slice(0, max)

/** 태그 알약 줄 (시안 .chips: #환불 · #고객문의 · ＋ 태그) */
export function TagChips({ id, tags, max, draft, onDraft, onChange }: { id: string; tags: string[]; max: number; draft: string; onDraft: (v: string) => void; onChange: (tags: string[]) => void }) {
  const [isAdding, setIsAdding] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  // Esc로 닫을 때는 뒤따르는 blur가 적던 글을 넣지 않게
  const isCancelled = useRef(false)
  const isFull = tags.length >= max
  // 창(Radix)은 문서 capture 단계에서 Esc를 받아 닫힌다 — 태그 입력칸의 Esc는 그보다 먼저(window capture) 가로채 입력칸만 닫는다
  useEffect(() => {
    if (!isAdding) return
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape' || e.target !== inputRef.current || e.isComposing) return
      e.stopPropagation()
      isCancelled.current = true
      onDraft('')
      setIsAdding(false)
    }
    window.addEventListener('keydown', onKey, { capture: true })
    return () => window.removeEventListener('keydown', onKey, { capture: true })
  }, [isAdding, onDraft])
  const commit = (close: boolean) => {
    if (isCancelled.current) return
    if (draft.trim()) onChange(mergeTags(tags, draft, max))
    onDraft('')
    if (close) setIsAdding(false)
  }
  const handleKey = (e: KeyboardEvent<HTMLInputElement>) => {
    // 한글 조합 중 Enter는 글자 확정이라 넘긴다
    if (e.nativeEvent.isComposing) return
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault()
      commit(tags.length + splitTags(draft).length >= max)
    } else if (e.key === 'Backspace' && draft === '' && tags.length > 0) {
      onChange(tags.slice(0, -1))
    }
  }
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div role="group" aria-labelledby={`${id}-label`} className="flex min-w-0 flex-wrap items-center gap-2">
        {tags.map((g) => (
          <span key={g} className="phone:min-h-12 phone:text-base dark:text-foreground inline-flex min-h-10 max-w-full items-center gap-0.5 rounded-(--r-pill) bg-foreground pr-1 pl-4 text-[13px] font-semibold text-white dark:bg-(--sel)">
            <span className="min-w-0 [overflow-wrap:anywhere]">#{g}</span>
            <button
              type="button"
              onClick={() => onChange(tags.filter((x) => x !== g))}
              aria-label={t('v3know.knowledge.tagRemove', { tag: g })}
              className="phone:size-10 inline-flex size-8 shrink-0 items-center justify-center rounded-full hover:bg-white/15 focus-visible:outline-3 focus-visible:outline-(--focus) focus-visible:outline-solid dark:hover:bg-(--fill-hover)"
            >
              <XIcon aria-hidden className="size-4" />
            </button>
          </span>
        ))}
        {isAdding && !isFull ? (
          <Input
            ref={inputRef}
            id={id}
            autoFocus
            value={draft}
            onChange={(e) => onDraft(e.target.value)}
            onKeyDown={handleKey}
            onBlur={() => commit(true)}
            placeholder={t('v3know.knowledge.tagPh')}
            aria-label={t('v3know.knowledge.tagPh')}
            className="h-10 w-48 min-w-0 rounded-(--r-pill)"
          />
        ) : (
          !isFull && (
            <Chip id={id} onClick={() => ((isCancelled.current = false), setIsAdding(true))}>
              <PlusIcon /> {t('v3know.knowledge.tagAdd')}
            </Chip>
          )
        )}
      </div>
      {(isFull || isAdding) && <span className="text-muted-foreground phone:text-base text-xs">{t('v3know.knowledge.tagsMax', { n: max })}</span>}
    </div>
  )
}

const DOC_KIND = [
  [/\.(xlsx?|csv|tsv|numbers)$/i, 'v3know.knowledge.docKind.sheet'],
  [/\.(pptx?|key)$/i, 'v3know.knowledge.docKind.slides'],
  [/\.(png|jpe?g|gif|webp|svg|heic)$/i, 'v3know.knowledge.docKind.image'],
  [/\.(md|txt|pdf|docx?|hwpx?|rtf|pages|html?)$/i, 'v3know.knowledge.docKind.doc'],
] as const
/** 파일 종류 이름 (문서 · 표 · 발표 자료 · 사진 · 파일) */
export const docKindLabel = (path: string) => t(DOC_KIND.find(([re]) => re.test(path))?.[1] ?? 'v3know.knowledge.docKind.file')

/** 연결할 참고 문서 칸: 연결한 문서 카드 또는 [문서 연결하기] + 고급(경로 직접 적기·등록한 문서) */
export function DocCard({ path, registered, onChange }: { path: string | null; registered: string[]; onChange: (path: string | null) => void }) {
  const device = useResultDevice()
  const [draft, setDraft] = useState('')
  const handlePick = async () => {
    const [picked] = await window.office.pickFiles()
    if (picked) onChange(picked)
  }
  const handlePut = (e: FormEvent) => {
    e.preventDefault()
    if (!draft.trim()) return
    onChange(draft.trim())
    setDraft('')
  }

  if (path) {
    const { name, dir } = splitRefDocPath(path)
    return (
      <div className="flex min-w-0 flex-wrap items-center gap-2.5 rounded-(--r-in) bg-(--surface-2) px-3 py-2.5" title={path}>
        <FileTextIcon aria-hidden className="text-muted-foreground size-5 shrink-0" />
        <div className="min-w-0 flex-[1_1_200px]">
          <b className="phone:text-base block text-sm leading-5 font-semibold [overflow-wrap:anywhere]">{name}</b>
          <span className="text-muted-foreground phone:text-base block text-xs leading-[18px] [overflow-wrap:anywhere]">
            {device.name} · {docKindLabel(path)} · {shortPath(dir)}
          </span>
        </div>
        <div className="flex shrink-0 gap-1">
          {!IS_REMOTE_SCREEN && (
            <Button variant="ghost" onClick={() => void handlePick()}>
              {t('v3know.knowledge.docChange')}
            </Button>
          )}
          <Button variant="ghost" onClick={() => onChange(null)} aria-label={t('refDocs.remove', { name })}>
            {t('v3know.remove')}
          </Button>
        </div>
      </div>
    )
  }

  // 경로 직접 적기 — 파일을 고를 수 없는 휴대폰 화면에서는 바로 보인다
  const pathForm = (
    <form onSubmit={handlePut} className="flex min-w-0 flex-wrap gap-2">
      <Input value={draft} onChange={(e) => setDraft(e.target.value)} list="knowledge-ref-docs" placeholder={t('knowledge.editor.docHint')} aria-label={t('v3know.knowledge.docPathTitle')} className="min-w-0 flex-[1_1_220px]" />
      <datalist id="knowledge-ref-docs">
        {registered.map((d) => (
          <option key={d} value={d} />
        ))}
      </datalist>
      <Button type="submit" variant="secondary" disabled={!draft.trim()}>
        {t('v3know.ref.put')}
      </Button>
    </form>
  )
  if (IS_REMOTE_SCREEN) return pathForm
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <button
        type="button"
        onClick={() => void handlePick()}
        className={cn(
          'text-primary phone:min-h-14 phone:text-base flex min-h-12 w-full min-w-0 items-center gap-2.5 rounded-(--r-in) border border-dashed border-(--input) bg-(--surface) px-3 text-left text-sm font-semibold',
          'hover:bg-(--fill) focus-visible:outline-3 focus-visible:outline-(--focus) focus-visible:outline-solid',
        )}
      >
        <FilePlusIcon aria-hidden className="size-5 shrink-0" />
        <span className="min-w-0 flex-1">{t('v3know.knowledge.docAdd')}</span>
      </button>
      <Adv tag={t('v3know.adv')} note={t('v3know.knowledge.docPathTitle')}>
        {pathForm}
      </Adv>
    </div>
  )
}
