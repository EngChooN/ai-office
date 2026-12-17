// 결과물 미리보기 그림 (결과물 카드·작은 그림 공용): 화면에 보이는 것만 만들고 벗어나면 비운다.
// 아래에는 늘 종류 아이콘과 제목이 있는 문서 모양을 깔아 둔다 — 불러오는 중이거나 못 만들어도 빈 카드가 되지 않는다
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { FileTextIcon, ImageIcon, ImageOffIcon } from 'lucide-react'
import { previewArtifact } from '@/lib/artifactPreview'
import { createLoadCache } from '@/lib/loadCache'
import { cn } from '@/lib/utils'
import { IS_REMOTE_SCREEN } from '@/shell'
import type { ItemSource, ResultItem } from '@shared/resultsView'
import { attachmentUrl } from '@shared/types'
import { DocIcon } from '../doc/DocFiles'
import { previewDocument } from '../doc/docView'

// ── 문서 대기열 ── 원격 창·휴대폰은 맡긴 문서를 최근 4개만 들고 있다(main/workspace/artifactViews.ts KEEP).
// 뜨기 전에 밀려나 빈 화면이 되지 않게 한 번에 3개까지만, 틀이 다 뜬 뒤 다음 것을 부른다
const MAX_LOADING = 3
/** 틀이 다 떴다는 소식이 없어도 이만큼 지나면 자리를 비운다 */
const LOAD_WAIT_MS = 8000
let loading = 0
let isPaused = false
let waiting: (() => void)[] = []

function pump() {
  while (!isPaused && loading < MAX_LOADING && waiting.length) {
    loading++
    waiting.shift()!()
  }
}

/** 차례가 오면 start를 부른다. 돌려준 함수로 자리를 비운다(기다리는 중이면 줄에서 뺀다) */
function enqueue(start: () => void): () => void {
  let state: 'waiting' | 'running' | 'done' = 'waiting'
  const run = () => {
    state = 'running'
    start()
  }
  waiting.push(run)
  pump()
  return () => {
    if (state === 'waiting') waiting = waiting.filter((w) => w !== run)
    if (state === 'running') loading--
    state = 'done'
    pump()
  }
}

/** 크게 보기가 열려 있는 동안 카드 문서를 새로 부르지 않는다 — 크게 보는 문서가 밀려나지 않게 */
export function usePausePreviews(shouldPause: boolean) {
  useEffect(() => {
    if (!shouldPause) return
    isPaused = true
    return () => {
      isPaused = false
      pump()
    }
  }, [shouldPause])
}

/** 이보다 큰 문서는 작은 그림을 위해 통째로 받지 않는다 (원격은 통신량 때문에 더 작게) */
const PREVIEW_MAX_BYTES = IS_REMOTE_SCREEN ? 1024 * 1024 : 4 * 1024 * 1024

/** 작은 그림 틀에 넣을 것. 원본 글은 버리고 주소(또는 간단 보기 html)만 남긴다 */
type Frame = { url: string; html?: undefined } | { url?: undefined; html: string }

/** 워드·엑셀·PPT 간단 보기로 만든 글 — 카드를 다시 지나가도 또 만들거나 받지 않는다. null = 간단 보기로 만들 수 없는 파일 */
const DOC_HTML_MAX_BYTES = 16 * 1024 * 1024
const docHtml = createLoadCache<string | null>(DOC_HTML_MAX_BYTES, (html) => (html?.length ?? 0) * 2 + 200)

async function loadFrame(source: Exclude<ItemSource, { type: 'image' }>): Promise<Frame | null> {
  if (source.type === 'artifact') {
    const view = await previewArtifact(source.artifact)
    return view ? { url: view.url } : null
  }
  const html = await docHtml.load(source.doc.id, async () => {
    const r = await window.office.docPreview(source.doc.id)
    return r.ok ? r.html : null
  })
  return html === null ? null : { html: previewDocument(html, document.documentElement.dataset.mode === 'dark') }
}

/** 스크롤 칸에서 보이는(조금 앞까지) 동안만 true. 빠르게 지나가는 것은 건너뛴다 */
const NEAR_MARGIN = '320px 0px'
const NEAR_DELAY_MS = 120
function useNear(ref: RefObject<HTMLElement | null>): boolean {
  const [isNear, setIsNear] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const io = new IntersectionObserver(
      (list) => {
        const isIn = list[list.length - 1].isIntersecting
        clearTimeout(timer)
        if (isIn) timer = setTimeout(() => setIsNear(true), NEAR_DELAY_MS)
        else setIsNear(false)
      },
      { root: el.closest('[data-page-scroll]'), rootMargin: NEAR_MARGIN },
    )
    io.observe(el)
    return () => {
      clearTimeout(timer)
      io.disconnect()
    }
  }, [ref])
  return isNear
}

/** 바깥 크기는 className이 정한다. isSmall = 작은 그림(제목 없이 아이콘만) */
export function ResultPreview({ item, isSmall, className }: { item: ResultItem; isSmall?: boolean; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const isNear = useNear(ref)
  return (
    // 누르기·초점은 바깥 단추가 맡는다
    <span ref={ref} aria-hidden className={cn('pointer-events-none relative block overflow-hidden bg-(--surface-2)', className)}>
      {item.source.type === 'image' ? <ImagePicture url={attachmentUrl(item.source.image)} isNear={isNear} isSmall={isSmall} /> : <DocPicture key={item.key} source={item.source} title={item.title} isNear={isNear} isSmall={isSmall} />}
    </span>
  )
}

function ImagePicture({ url, isNear, isSmall }: { url: string; isNear: boolean; isSmall?: boolean }) {
  const [shape, setShape] = useState<'wide' | 'tall' | 'broken' | null>(null)
  const Icon = shape === 'broken' ? ImageOffIcon : ImageIcon
  return (
    <>
      {(shape === null || shape === 'broken' || !isNear) && <Icon className={cn('text-muted-foreground absolute inset-0 m-auto', isSmall ? 'size-5' : 'size-7')} />}
      {isNear && shape !== 'broken' && (
        <img
          src={url}
          alt=""
          decoding="async"
          draggable={false}
          // 넓은 화면은 위쪽부터 채우고, 세로로 긴 화면(폰 캡처)은 잘리지 않게 통째로
          onLoad={(e) => setShape(e.currentTarget.naturalHeight > e.currentTarget.naturalWidth * 0.8 ? 'tall' : 'wide')}
          onError={() => setShape('broken')}
          className={cn('relative size-full', shape === null && 'opacity-0', shape === 'tall' ? (isSmall ? 'object-contain p-1' : 'object-contain p-2.5') : 'object-cover object-top')}
        />
      )}
    </>
  )
}

function DocPicture({ source, title, isNear, isSmall }: { source: Exclude<ItemSource, { type: 'image' }>; title: string; isNear: boolean; isSmall?: boolean }) {
  const [frame, setFrame] = useState<Frame | null>(null)
  const [isShown, setIsShown] = useState(false)
  const releaseRef = useRef<(() => void) | null>(null)
  const file = source.type === 'artifact' ? source.artifact : source.doc
  const canLoad = isNear && file.size <= PREVIEW_MAX_BYTES

  useEffect(() => {
    if (!canLoad) return
    let isLive = true
    let isFetching = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const release = enqueue(() => {
      isFetching = true
      loadFrame(source)
        .catch(() => null)
        .then((f) => {
          isFetching = false
          if (!isLive || !f) return release()
          setFrame(f)
          timer = setTimeout(release, LOAD_WAIT_MS)
        })
    })
    releaseRef.current = release
    return () => {
      isLive = false
      clearTimeout(timer)
      setFrame(null)
      setIsShown(false)
      // 받는 중이면 다 받은 뒤 자리를 비운다 — 겹쳐 받는 수가 늘지 않게
      if (!isFetching) release()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 같은 결과물이면 목록을 다시 받아도 그대로 둔다
  }, [canLoad, file.id, source.type === 'artifact' ? source.artifact.version : 0])

  const isPage = source.type === 'artifact' && source.artifact.kind === 'html'
  const handleLoad = () => {
    setIsShown(true)
    releaseRef.current?.()
  }
  return (
    <>
      {!isShown && <DocShape source={source} title={title} isSmall={isSmall} />}
      {frame && <ScaledFrame frame={frame} width={isPage ? PAGE_WIDTH : TEXT_WIDTH} isShown={isShown} onLoad={handleLoad} isPage={isPage} />}
    </>
  )
}

/** 작은 그림에서 문서를 펼쳐 볼 폭 — 웹 화면은 넓게, 글 문서는 글자가 보이게 */
const PAGE_WIDTH = 1200
const TEXT_WIDTH = 680

/** 정해진 폭으로 그린 문서를 칸 폭에 맞게 줄인다. 크게 보기 창과 같은 격리(앱과 다른 출처), 누름은 막는다 */
function ScaledFrame({ frame, width, isShown, isPage, onLoad }: { frame: Frame; width: number; isShown: boolean; isPage: boolean; onLoad: () => void }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [box, setBox] = useState<{ w: number; h: number } | null>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const read = () => setBox({ w: el.clientWidth, h: el.clientHeight })
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const scale = box ? box.w / width : 1
  return (
    <span ref={ref} className={cn('absolute inset-0 block overflow-hidden', isPage ? 'bg-white' : 'bg-(--surface)', !isShown && 'opacity-0')}>
      {box && box.w > 0 && (
        <iframe
          {...(frame.url !== undefined ? { src: frame.url, sandbox: 'allow-scripts' } : { srcDoc: frame.html, sandbox: '' })}
          title=""
          tabIndex={-1}
          onLoad={onLoad}
          className="pointer-events-none block origin-top-left border-0"
          style={{ width, height: box.h / scale, transform: `scale(${scale})` }}
        />
      )}
    </span>
  )
}

/** 문서 모양: 종류 아이콘 + 제목 (미리보기 전·못 만들 때) */
function DocShape({ source, title, isSmall }: { source: Exclude<ItemSource, { type: 'image' }>; title: string; isSmall?: boolean }) {
  const docKind = source.type === 'doc' ? source.docKind : null
  const icon = (size: number) => (docKind ? <DocIcon kind={docKind} size={size} /> : <FileTextIcon className="text-muted-foreground shrink-0" style={{ width: size, height: size }} />)
  if (isSmall) return <span className="absolute inset-0 flex items-center justify-center">{icon(22)}</span>
  return (
    <span className="absolute inset-0 flex items-end justify-center px-[14%] pt-[7%]">
      <span className="flex h-full w-full flex-col items-start gap-3 rounded-t-(--r-in) bg-(--surface) p-5 shadow-(--shadow-card)">
        {icon(32)}
        <b className="line-clamp-3 text-[15px] leading-[22px] font-semibold [overflow-wrap:anywhere]">{title}</b>
      </span>
    </span>
  )
}
