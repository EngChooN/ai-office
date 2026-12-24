import { useContext, useEffect, useRef, useState, type ClipboardEvent, type DragEvent, type ReactNode } from 'react'
import { FileIcon, PaperclipIcon, XIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ArtifactCards } from '@/components/artifact-card'
import { openImageViewer, ViewerListContext } from '@/components/image-viewer'
import { previewAttachment } from '@/features/doc/docViewer'
import { cn } from '@/lib/utils'
import { keepNewer, useDraft, writeDraft } from '@/lib/drafts'
import { attachmentUrl, isImageAttachment, type Attachment } from '@shared/types'
import { t } from '@shared/i18n'
import { fenceCode, isInsideFence, looksLikeCode } from '@shared/codePaste'

const FILE_MAX_BYTES = 20 * 1024 * 1024

const NO_FILES: File[] = []

/** 화면에 없는 입력칸에도 파일을 더한다 — 붙여 둔 파일·쓰던 글은 그대로 (키는 useDraftAttachments에 준 것과 같게) */
export const addDraftFiles = (key: string, files: File[]) => writeDraft<File[]>(key, (prev) => [...prev, ...files], NO_FILES)

/**
 * 입력창에 붙일 파일 상태: 붙여넣기·끌어다 놓기·파일 선택 → 보낼 때 앱 첨부 폴더에 저장. key를 주면 다른 화면에 갔다 와도 남는다 (lib/drafts)
 * 20MB를 넘은 파일은 빼고 tooBig에 모은다 — 쓰는 쪽은 TooBigNote로 꼭 알린다 (조용히 빠지지 않게)
 */
export function useDraftAttachments(key?: string) {
  const local = useState<File[]>(NO_FILES)
  const kept = useDraft<File[]>(key ?? '', NO_FILES)
  const [files, setFiles] = key ? kept : local
  const [tooBig, setTooBig] = useState<File[]>(NO_FILES)
  const clearTooBig = () => setTooBig(NO_FILES)
  // 방·직원을 옮기면 앞 자리의 안내는 내린다
  useEffect(clearTooBig, [key])
  const add = (list: FileList | File[] | null) => {
    const all = [...(list ?? [])]
    const picked = all.filter((f) => f.size <= FILE_MAX_BYTES)
    if (picked.length) setFiles((prev) => [...prev, ...picked])
    if (picked.length < all.length) setTooBig((prev) => [...prev, ...all.filter((f) => f.size > FILE_MAX_BYTES)])
  }
  const remove = (i: number) => setFiles((prev) => prev.filter((_, idx) => idx !== i))
  const clear = () => {
    setFiles([])
    clearTooBig()
  }
  /** 보내기에 실패했을 때 비웠던 파일을 되돌린다 (그새 새로 붙인 게 있으면 그대로) */
  const restore = (list: File[]) => setFiles((prev) => keepNewer(prev, list))
  /** 보낼 때 호출: 파일을 main에 넘겨 저장하고 첨부 정보를 받는다. list를 주면 그 파일만 (보낼 때 떼어 둔 것 — 그새 붙인 새 파일과 섞이지 않게) */
  const upload = (list: File[] = files) => uploadFiles(list)
  const bind = {
    onPaste: (e: ClipboardEvent) => {
      if (e.clipboardData.files.length) {
        e.preventDefault()
        add(e.clipboardData.files)
        return
      }
      pasteCodeBlock(e)
    },
    onDragOver: (e: DragEvent) => e.preventDefault(),
    onDrop: (e: DragEvent) => {
      if (!e.dataTransfer.files.length) return
      e.preventDefault()
      add(e.dataTransfer.files)
    },
  }
  return { files, tooBig, clearTooBig, add, remove, clear, restore, upload, bind }
}

/** 파일을 main에 넘겨 앱 첨부 폴더에 저장하고 첨부 정보를 받는다 (붙여넣은 그림처럼 이름이 없으면 '붙여넣은 이미지.png') */
export async function uploadFiles(list: File[]): Promise<Attachment[]> {
  if (list.length === 0) return []
  const payload = await Promise.all(list.map(async (f) => ({ name: f.name || `${t('attach.pastedImage')}.${f.type.split('/')[1] ?? 'png'}`, mime: f.type, data: await f.arrayBuffer() })))
  return window.office.saveAttachments(payload)
}

/**
 * 입력칸에 붙여넣은 여러 줄 코드를 ``` 코드 블록으로 감싼다 (#19). 코드처럼 보일 때만, 이미 코드 블록 안이면 그대로.
 * 원문을 먼저 넣고 감싼 글로 바꿔서, ⌘Z·Ctrl+Z 한 번이면 감싸기 전 원문으로 돌아간다. 처리했으면 true
 */
export function pasteCodeBlock(e: ClipboardEvent): boolean {
  const el = e.target
  if (!(el instanceof HTMLTextAreaElement)) return false
  // 입력칸은 윈도우 줄바꿈(\r\n)을 \n 하나로 바꿔 넣는다 — 미리 맞춰야 아래 선택 길이가 실제 넣은 글과 같다
  const text = e.clipboardData.getData('text/plain').replace(/\r\n?/g, '\n')
  const before = el.value.slice(0, el.selectionStart)
  if (!looksLikeCode(text) || isInsideFence(before)) return false
  e.preventDefault()
  const start = el.selectionStart
  // 실행 취소 단계를 남기려고 입력 명령으로 넣는다 (React onChange도 그대로 불린다)
  document.execCommand('insertText', false, text)
  el.setSelectionRange(start, start + text.length)
  document.execCommand('insertText', false, fenceCode(text, before))
  return true
}

/** 클립 버튼: 파일 고르기 */
export function AttachButton({ onPick, className, children }: { onPick: (files: FileList | null) => void; className?: string; children?: ReactNode }) {
  const inputRef = useRef<HTMLInputElement>(null)
  return (
    <>
      <input ref={inputRef} type="file" multiple hidden onChange={(e) => (onPick(e.target.files), (e.target.value = ''))} />
      {/* children이 있으면 메뉴 한 줄 모양 (분할 화면 ＋ 메뉴) */}
      {children ? (
        <button type="button" className={className} onClick={() => inputRef.current?.click()}>
          {children}
        </button>
      ) : (
      <Button type="button" size="icon" variant="ghost" className={cn('size-8', className)} onClick={() => inputRef.current?.click()} aria-label={t('attach.attach')} title={t('attach.attachHint')}>
        <PaperclipIcon className="size-4" />
      </Button>
      )}
    </>
  )
}

/** 빠진 파일 안내 글: '첨부 영상.mp4 (31MB)은 20MB를 넘어 빠졌어요.' */
export const tooBigText = (files: { name: string; size: number }[]) => files.map((f) => t('talk.attach.tooBig', { name: f.name, size: `${Math.max(1, Math.round(f.size / 1024 / 1024))}MB` })).join(' ')

/** 20MB를 넘어 빠진 파일 안내 한 줄 (×로 닫기, 보내면 내려간다). draft = useDraftAttachments가 준 것 */
export function TooBigNote({ draft }: { draft: { tooBig: File[]; clearTooBig(): void } }) {
  if (draft.tooBig.length === 0) return null
  return (
    <p role="status" data-too-big className="text-wait m-0 flex items-start gap-1.5 text-xs max-md:text-sm">
      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{tooBigText(draft.tooBig)}</span>
      <button type="button" onClick={draft.clearTooBig} aria-label={t('common.close')} className="shrink-0">
        <XIcon className="size-3.5" />
      </button>
    </p>
  )
}

/** 보내기 전 첨부 미리보기 */
export function DraftAttachments({ files, onRemove }: { files: File[]; onRemove: (i: number) => void }) {
  // 주소는 effect 안에서 만들고 지운다: useMemo로 만들면 StrictMode 정리 한 번에 첫 주소가 지워져 첫 사진이 깨졌다
  //   파일 목록과 짝으로 두어, 목록이 막 바뀐 한 번의 그리기에서 옛 주소를 다른 파일에 쓰지 않는다
  const [made, setMade] = useState<{ files: File[]; urls: (string | null)[] }>({ files: [], urls: [] })
  useEffect(() => {
    const urls = files.map((f) => (f.type.startsWith('image/') ? URL.createObjectURL(f) : null))
    setMade({ files, urls })
    return () => urls.forEach((u) => u && URL.revokeObjectURL(u))
  }, [files])
  const urls = made.files === files ? made.urls : []
  if (files.length === 0) return null
  return (
    <div className="flex flex-wrap gap-2">
      {files.map((f, i) => (
        <div key={`${f.name}-${i}`} className="bg-muted relative flex items-center gap-1.5 rounded-md border p-1 pr-6 text-xs">
          {urls[i] ? <img src={urls[i]!} alt="" className="size-10 rounded object-cover" /> : <FileIcon className="text-muted-foreground size-4" />}
          <span className="max-w-32 truncate">{f.name || t('attach.pastedImage')}</span>
          <button type="button" onClick={() => onRemove(i)} className="text-muted-foreground hover:text-foreground absolute top-1 right-1" aria-label={t('attach.remove')}>
            <XIcon className="size-3.5" />
          </button>
        </div>
      ))}
    </div>
  )
}

/** 보낸·받은 첨부 보기: 이미지는 썸네일(누르면 크게), 문서(워드·엑셀·PPT·PDF)는 누르면 앱 안 미리보기, 그 밖의 파일은 기본 앱으로 연다, 아티팩트는 카드(누르면 크게 보기) */
const THUMB_CLASS = { sm: 'size-12', md: 'max-h-40 max-w-56', lg: 'max-h-80 max-w-full' } as const

export function AttachmentView({ attachments, size = 'md' }: { attachments?: Attachment[]; size?: keyof typeof THUMB_CLASS }) {
  const list = useContext(ViewerListContext)
  if (!attachments?.length) return null
  const artifacts = attachments.flatMap((a) => (a.artifact ? [a.artifact] : []))
  const files = attachments.filter((a) => !a.artifact)
  // 사진을 누르면 크게 (components/image-viewer): 방·대화 목록 안이면 그 목록 전체에서 넘기고, 아니면 이 메시지의 사진끼리
  const zoom = (a: Attachment) => {
    const at = list?.items.findIndex((x) => x.attachment.id === a.id) ?? -1
    if (list && at >= 0) return openImageViewer(list.items, at, list)
    const own = files.filter(isImageAttachment)
    openImageViewer(own.map((x) => ({ attachment: x })), own.indexOf(a))
  }
  return (
    <div className="flex flex-wrap gap-2">
      <ArtifactCards artifacts={artifacts} className="contents" />
      {files.map((a) =>
        isImageAttachment(a) ? (
          <button key={a.id} type="button" data-attach-id={a.id} onClick={() => zoom(a)} aria-label={`${a.name} · ${t('viewer.label')}`} className="overflow-hidden rounded-md border">
            <img src={attachmentUrl(a)} alt={a.name} className={cn('object-cover', THUMB_CLASS[size])} />
          </button>
        ) : (
          <button key={a.id} type="button" onClick={() => previewAttachment(a, files) || window.office.openAttachment(a.id).catch(() => {})} className="bg-muted flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs">
            <FileIcon className="size-3.5" />
            <span className="max-w-40 truncate">{a.name}</span>
          </button>
        ),
      )}
    </div>
  )
}
