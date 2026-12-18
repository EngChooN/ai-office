// 메모 화면 (docs/specs/memo.md, 시안 A안): 왼쪽 노트 목록, 오른쪽 쓰는 칸. 글 쓰는 부품이 무거워 이 화면을 열 때만 불러온다 (layout/pages.ts)
import { useEffect } from 'react'
import { NotebookPenIcon, PlusIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Page } from '@/components/ui/page'
import { LoadingNote, Pane } from '@/features/today/parts'
import { FirstHint } from '@/features/FirstHint'
import { cn } from '@/lib/utils'
import { onPhoneBack } from '@/mobile/backStack'
import { usePageNew } from '@/mobile/ui'
import { t } from '@shared/i18n'
import type { MemoLine } from '@shared/memo'
import { BackButton } from './BackButton'
import { newLineId } from './editor/lineId'
import { LoadFail } from './LoadFail'
import { createNote, deleteNote, enterPage, openNote, useMemoUi } from './memoStore'
import { NoteEditor } from './NoteEditor'
import { NoteList } from './NoteList'
import { CAN_WRITE, useIsOneColumn, useMemoTab } from './phoneMemo'

function createExample() {
  const line = (kind: MemoLine['kind'], text: string, x: Partial<MemoLine> = {}): MemoLine => ({ id: newLineId(), kind, indent: 0, text, ...x })
  void createNote(t('memo.example.title'), [
    line('text', t('memo.example.intro')),
    line('heading', t('memo.example.head'), { level: 2 }),
    line('todo', t('memo.example.todo1'), { checked: false }),
    line('todo', t('memo.example.todo2'), { checked: false }),
    line('text', t('memo.example.note'), { indent: 1 }),
    line('heading', t('memo.example.head2'), { level: 2 }),
    line('list', t('memo.example.item1')),
    line('list', t('memo.example.item2')),
  ])
}

export function MemoPage() {
  const { notes, load, openId, session, openState, fresh } = useMemoUi()
  useEffect(enterPage, [])
  // 폰 한 칸: 목록과 글이 번갈아 보인다. 글을 열면 위 막대·아래 탭이 숨고(index.css data-phone-room), 뒤로 가기는 목록으로
  const isOneColumn = useIsOneColumn()
  const isNote = isOneColumn && openId !== null
  const isListWanted = useMemoTab((s) => s.isListWanted)
  useEffect(() => {
    if (!isListWanted) return
    useMemoTab.setState({ isListWanted: false })
    void openNote(null)
  }, [isListWanted])
  useEffect(() => (isNote ? onPhoneBack(() => (void openNote(null), true)) : undefined), [isNote])
  usePageNew(() => void createNote())
  const isEmpty = load === 'ok' && !notes.some((n) => n.deletedAt === null)
  const open = notes.find((n) => n.id === openId)
  return (
    <Page
      title={t('nav.memo')}
      description={t('memo.desc')}
      fill
      isPhoneHeadHidden
      isFootUnder
      className={cn('flex gap-4 pb-6 phone:p-0', !isNote && 'phone:px-2.5')}
      actions={
        CAN_WRITE && (
          <Button onClick={() => void createNote()}>
            <PlusIcon />
            {t('memo.new')}
          </Button>
        )
      }
    >
      {!isNote && <NoteList className={isOneColumn ? 'min-w-0 flex-1 rounded-b-none' : 'w-[220px] shrink-0 @min-[860px]/page:w-[280px] phone:rounded-b-none'} onExample={isEmpty && CAN_WRITE && isOneColumn ? createExample : undefined} />}
      {isNote && <span data-phone-room hidden />}
      {/* 처음 한 번: 노트를 열었을 때 쓰는 칸을 가리킨다 (폰은 화면 아래, 글쓰기 없이 [시키기]만 알리는 글) */}
      <FirstHint id="memo" target="memo-note" sides={['below', 'above']} isOn={Boolean(session && openState === 'ok')} />
      <div data-tour="memo-note" className={cn('flex min-h-0 min-w-0 flex-1 flex-col *:flex-1', isOneColumn && !isNote && 'hidden')}>
        {session && openState === 'ok' ? (
          <NoteEditor key={session.id} session={session} focusSeq={fresh?.id === session.id ? fresh.n : 0} onDelete={() => open && void deleteNote(open)} />
        ) : (
          <>
            {isNote && (
              <div className="flex-none! px-3 pt-1.5 pb-2">
                <BackButton />
              </div>
            )}
            <Pane className="flex flex-col items-center justify-center gap-2 p-8 text-center text-[13.5px] leading-[1.6] text-muted-foreground">
              {openState !== 'none' && openState !== 'loading' && openState !== 'ok' ? (
                <LoadFail why={openState} onRetry={() => void openNote(openId, { isForced: true })} />
              ) : isEmpty ? (
                <>
                  <NotebookPenIcon aria-hidden className="text-primary size-8" strokeWidth={1.7} />
                  <b className="text-foreground text-[15px]">{t('memo.empty.title')}</b>
                  <span>{t(CAN_WRITE ? 'memo.empty.desc' : 'memo.readOnly')}</span>
                  {CAN_WRITE && (
                    <span className="mt-2 flex flex-wrap justify-center gap-2">
                      <Button onClick={() => void createNote()}>{t('memo.new')}</Button>
                      <Button variant="secondary" onClick={createExample}>
                        {t('memo.empty.example')}
                      </Button>
                    </span>
                  )}
                </>
              ) : openState === 'loading' || load === 'loading' ? (
                <LoadingNote text={t('memo.loading')} />
              ) : (
                load === 'ok' && <span>{t('memo.pickNote')}</span>
              )}
            </Pane>
          </>
        )}
      </div>
    </Page>
  )
}
