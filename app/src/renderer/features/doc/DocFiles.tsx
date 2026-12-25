// 문서로 받기 (대표 결정 A안, 시안 f4a): 업무 카드 파일 줄 — 종류 아이콘·이름·크기 + [미리보기] [열기] [내려받기], 그리고 앱 안 미리보기 창.
// 미리보기는 백엔드 docPreview가 만든 정적 html을 스크립트 없는 샌드박스 iframe에만 그린다(간단 보기 — 정확한 모양은 [열기]).
// 열기 = PC 기본 프로그램(openAttachment), 내려받기 = PC 저장 창(docSave) / 폰은 기기에 내려받기(openAttachment). 폰에는 [열기]가 없다
import { useEffect, useState } from 'react'
import { CheckIcon, DownloadIcon, PaperclipIcon, ExternalLinkIcon, EyeIcon, InfoIcon, LoaderIcon, RotateCcwIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useHeld } from '@/lib/motion'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { IS_REMOTE_SCREEN } from '@/shell'
import { t, tx } from '@shared/i18n'
import { friendlyToastText } from '@shared/ipcError'
import { docFailKey, DOC_LABEL_KEY, PDF_PREVIEW_MAX, type DocFailReason, type PreviewKind } from '@shared/docKinds'
import { WorkDialog } from '../work/WorkDialog'
import { docGroups, previewDocument, sizeLabel } from './docView'
import { PdfPages } from './PdfPages'
import { closeDocViewer, openDocViewer, useDocViewer, type DocFile } from './docViewer'

export type { DocFile }
type Preview = Awaited<ReturnType<typeof window.office.docPreview>>

const KIND_STYLE: Record<PreviewKind, { color: string; letter: string }> = {
  docx: { color: '#2B62C8', letter: 'W' },
  xlsx: { color: '#1E7B46', letter: 'X' },
  pptx: { color: '#C9502A', letter: 'P' },
  pdf: { color: '#B3261E', letter: 'A' },
}

/** 문서 종류 아이콘 (흰 글자라 밝은·어두운 화면 같은 색) */
export function DocIcon({ kind, size = 44 }: { kind: PreviewKind; size?: number }) {
  const k = KIND_STYLE[kind]
  return (
    <span aria-hidden className="relative grid shrink-0 place-items-center font-extrabold text-white" style={{ width: size, height: Math.round(size * 1.18), borderRadius: Math.round(size / 5), background: k.color, fontSize: Math.round(size * 0.42) }}>
      {k.letter}
    </span>
  )
}

const kindName = (f: DocFile) => tx(DOC_LABEL_KEY[f.docKind], f.docKind)

export async function openFile(f: DocFile) {
  try {
    await window.office.openAttachment(f.id)
  } catch {
    showToast({ kind: 'err', title: t('docUi.openFail') })
  }
}
export async function downloadFile(f: DocFile) {
  try {
    if (IS_REMOTE_SCREEN) return await window.office.openAttachment(f.id)
    const saved = await window.office.docSave(f.id)
    if (saved) showToast({ kind: 'ok', title: t('docUi.saved'), desc: saved })
  } catch (e) {
    showToast({ kind: 'err', title: friendlyToastText(e, t('docUi.openFail'), 'DocFiles.download') })
  }
}

/** 업무 카드·검토 상세의 문서 파일 줄 — 직원이 만든 문서와 지시에 붙인 문서는 칸을 나눈다(리뷰 R1-4). onFix가 있으면 맨 아래 '이 파일 수정 요청' */
export function DocFileList({ files, sub, onFix, className }: { files: DocFile[]; sub?: string; onFix?: () => void; className?: string }) {
  if (files.length === 0) return null
  const groups = docGroups(files)
  return (
    <div className={cn('flex min-w-0 flex-col gap-3', className)}>
      {groups.map((g) => (
        <DocGroup key={g.kind} kind={g.kind} files={g.files} sub={sub} />
      ))}
      <span className="text-muted-foreground flex items-start gap-1.5 text-[13px] phone:text-[15px]">
        <InfoIcon className="mt-0.5 size-4 shrink-0" />
        {t(IS_REMOTE_SCREEN ? 'docUi.phoneNote' : 'docUi.openNote')}
      </span>
      {onFix && groups.some((g) => g.kind === 'made') && (
        <div className="flex flex-wrap items-center gap-2 rounded-(--r-in) bg-(--fill) px-4 py-2">
          <RotateCcwIcon className="size-4 shrink-0" />
          <span className="min-w-0 flex-1 text-sm phone:text-base">{t('docUi.fixRequest')}</span>
          <Button size="sm" variant="ghost" className="text-primary" onClick={onFix}>
            {t('docUi.fixButton')}
          </Button>
        </div>
      )}
    </div>
  )
}

/** 문서 한 묶음: 제목 줄(만든 문서 ✓ / 지시 첨부 📎) + 파일 줄. 미리보기 창의 앞뒤 넘기기는 이 묶음 안에서 */
function DocGroup({ kind, files, sub }: { kind: 'made' | 'input'; files: DocFile[]; sub?: string }) {
  const title = t(kind === 'made' ? 'docUi.made' : 'docUi.inputs', { n: files.length })
  return (
    <section className="flex min-w-0 flex-col gap-3" aria-label={title}>
      <span className="flex items-center gap-2 text-sm font-semibold phone:text-base">
        {kind === 'made' ? (
          <span aria-hidden className="grid size-5 place-items-center rounded-full bg-(--ok-bg) text-(--ok)">
            <CheckIcon className="size-3.5" strokeWidth={3} />
          </span>
        ) : (
          <PaperclipIcon aria-hidden className="text-muted-foreground size-4" />
        )}
        {title}
      </span>
      <div className="flex flex-col gap-2">
        {files.map((f, i) => (
          <div key={f.id} className="flex min-w-0 flex-wrap items-center gap-3 rounded-(--r-card) bg-(--surface) p-3 shadow-(--shadow-card) phone:p-3">
            <DocIcon kind={f.docKind} size={36} />
            <span className="flex min-w-0 flex-1 basis-40 flex-col">
              <b className="text-sm leading-5 font-semibold [overflow-wrap:anywhere] phone:text-base">{f.name}</b>
              <span className="text-muted-foreground text-[13px] phone:text-[15px]">{[kindName(f), sizeLabel(f.size)].filter(Boolean).join(' · ')}</span>
            </span>
            <span className="flex flex-wrap gap-2 phone:w-full">
              <Button size="sm" variant="secondary" className="text-primary phone:h-11 phone:flex-1" onClick={() => openDocViewer(files, i, sub)}>
                <EyeIcon />
                {t('docUi.preview')}
              </Button>
              {!IS_REMOTE_SCREEN && (
                <Button size="sm" variant="secondary" onClick={() => void openFile(f)}>
                  <ExternalLinkIcon />
                  {t('docUi.open')}
                </Button>
              )}
              <Button size="sm" variant="secondary" className="phone:h-11 phone:flex-1" onClick={() => void downloadFile(f)}>
                <DownloadIcon />
                {t('docUi.download')}
              </Button>
            </span>
          </div>
        ))}
      </div>
    </section>
  )
}

const Loading = () => (
  <p className="text-muted-foreground m-0 flex items-center gap-2 p-4 text-sm phone:text-base">
    <LoaderIcon className="size-4 animate-spin" />
    {t('docUi.loading')}
  </p>
)
const FailNote = ({ reason }: { reason?: DocFailReason }) => (
  <p role="alert" className="m-0 rounded-(--r-in) bg-(--err-bg) p-4 text-sm font-semibold text-(--err) phone:text-base">
    {tx(docFailKey(reason, IS_REMOTE_SCREEN), t('doc.fail.broken'))}
  </p>
)

/** 미리보기 창 안쪽 — 미리보기 창과 결과물 크게 보기가 같이 쓴다 */
export const DocPreviewBody = ({ file }: { file: DocFile }) => (file.docKind === 'pdf' ? <PdfPreview key={file.id} file={file} /> : <OfficePreview file={file} />)

/** PDF: 쪽 모양 그대로 */
function PdfPreview({ file }: { file: DocFile }) {
  const [fail, setFail] = useState<DocFailReason | null>(file.size > PDF_PREVIEW_MAX ? 'too-large' : null)
  return fail ? <FailNote reason={fail} /> : <PdfPages file={file} loading={<Loading />} onFail={setFail} />
}

/** 워드·엑셀·PPT: 간단 보기 안내 + 내용(또는 실패 까닭) */
function OfficePreview({ file }: { file: DocFile }) {
  const [preview, setPreview] = useState<Preview | null>(null)
  const [isFailed, setIsFailed] = useState(false)
  useEffect(() => {
    let isLive = true
    setPreview(null)
    setIsFailed(false)
    window.office.docPreview(file.id).then(
      (r) => isLive && setPreview(r),
      () => isLive && setIsFailed(true),
    )
    return () => {
      isLive = false
    }
  }, [file.id])
  const isDark = document.documentElement.dataset.mode === 'dark'
  return (
    <>
      <p className="text-muted-foreground m-0 flex items-start gap-1.5 rounded-(--r-in) bg-(--fill) px-3 py-2 text-[13px] phone:text-[15px]">
        <InfoIcon className="mt-0.5 size-4 shrink-0" />
        {t(IS_REMOTE_SCREEN ? 'doc.noticePhone' : 'doc.notice')}
        {preview?.ok && preview.truncated && ` ${t('doc.truncated')}`}
      </p>
      {isFailed || (preview && !preview.ok) ? (
        <FailNote reason={preview && !preview.ok ? preview.reason : undefined} />
      ) : !preview ? (
        <Loading />
      ) : (
        // 스크립트·같은 출처 없이 가둔다 (sandbox 빈 값) — 문서 안 매크로·링크는 동작하지 않는다
        <iframe sandbox="" srcDoc={previewDocument(preview.html, isDark)} title={file.name} className="min-h-[60vh] w-full flex-1 rounded-(--r-in) border-0 shadow-(--shadow-card)" />
      )}
    </>
  )
}

/** 앱 안 간단 미리보기 창 (App에 한 번) — 파일 탭으로 같은 업무의 다른 문서로 옮겨 간다 */
export function DocViewer() {
  const { held, isOpen } = useHeld(useDocViewer((s) => s.open))
  const [index, setIndex] = useState(0)
  useEffect(() => {
    if (held) setIndex(held.index)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [held?.nonce])
  const file = held?.files[index]
  if (!held || !file) return null
  return (
    <WorkDialog
      open={isOpen}
      onOpenChange={(o) => !o && closeDocViewer()}
      size="viewer"
      title={
        <span className="flex min-w-0 items-center gap-3">
          <DocIcon kind={file.docKind} size={36} />
          <span className="min-w-0 [overflow-wrap:anywhere]">{file.name}</span>
        </span>
      }
      desc={[kindName(file), sizeLabel(file.size), held.sub].filter(Boolean).join(' · ')}
      head={
        held.files.length > 1 && (
          <div role="tablist" aria-label={t('docUi.preview')} className="-mr-14 -ml-6 flex gap-2 overflow-x-auto pr-14 pb-1 pl-6 [scrollbar-width:none] phone:-ml-4 phone:pl-4">
            {held.files.map((f, i) => (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={i === index}
                onClick={() => setIndex(i)}
                className={cn('focus-ring inline-flex min-h-9 shrink-0 items-center gap-2 rounded-full px-3 text-[13px] font-semibold phone:min-h-11 phone:text-[15px]', i === index ? 'bg-foreground text-white dark:bg-(--sel) dark:text-foreground' : 'bg-(--fill) hover:bg-(--fill-hover)')}
              >
                <DocIcon kind={f.docKind} size={16} />
                {f.name}
              </button>
            ))}
          </div>
        )
      }
      bodyClassName="h-full min-h-0"
      actions={
        <>
          {!IS_REMOTE_SCREEN && (
            <Button variant="secondary" onClick={() => void openFile(file)}>
              <ExternalLinkIcon />
              {t('docUi.open')}
            </Button>
          )}
          <Button onClick={() => void downloadFile(file)}>
            <DownloadIcon />
            {t('docUi.download')}
          </Button>
        </>
      }
    >
      <DocPreviewBody file={file} />
    </WorkDialog>
  )
}
