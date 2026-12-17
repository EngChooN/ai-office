// 메모 화면 (docs/specs/memo.md, 시안 A안): 왼쪽 노트 목록, 오른쪽 쓰는 칸. 글 쓰는 부품이 무거워 이 화면을 열 때만 불러온다 (layout/pages.ts)
import { useEffect } from 'react'
import { NotebookPenIcon, PlusIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Page } from '@/components/ui/page'
import { LoadingNote, Pane } from '@/features/today/parts'
import { t } from '@shared/i18n'
import type { MemoLine } from '@shared/memo'
import { newLineId } from './editor/lineId'
import { createNote, deleteNote, enterPage, openNote, useMemoUi } from './memoStore'
import { NoteEditor } from './NoteEditor'
import { NoteList } from './NoteList'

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
  const isEmpty = load === 'ok' && !notes.some((n) => n.deletedAt === null)
  const open = notes.find((n) => n.id === openId)
  return (
    <Page
      title={t('nav.memo')}
      description={t('memo.desc')}
      fill
      className="flex gap-4 pb-6"
      actions={
        <Button onClick={() => void createNote()}>
          <PlusIcon />
          {t('memo.new')}
        </Button>
      }
    >
      <NoteList className="w-[220px] shrink-0 @min-[860px]/page:w-[280px]" />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col *:flex-1">
        {session && openState === 'ok' ? (
          <NoteEditor key={session.id} session={session} focusSeq={fresh?.id === session.id ? fresh.n : 0} onDelete={() => open && void deleteNote(open)} />
        ) : (
          <Pane className="flex flex-col items-center justify-center gap-2 p-8 text-center text-[13.5px] leading-[1.6] text-muted-foreground">
            {openState === 'error' ? (
              <>
                <span role="alert">{t('memo.loadFail')}</span>
                <Button size="sm" variant="secondary" onClick={() => void openNote(openId, { isForced: true })}>
                  {t('memo.retry')}
                </Button>
              </>
            ) : isEmpty ? (
              <>
                <NotebookPenIcon aria-hidden className="text-primary size-8" strokeWidth={1.7} />
                <b className="text-foreground text-[15px]">{t('memo.empty.title')}</b>
                <span>{t('memo.empty.desc')}</span>
                <span className="mt-2 flex flex-wrap justify-center gap-2">
                  <Button onClick={() => void createNote()}>{t('memo.new')}</Button>
                  <Button variant="secondary" onClick={createExample}>
                    {t('memo.empty.example')}
                  </Button>
                </span>
              </>
            ) : openState === 'loading' || load === 'loading' ? (
              <LoadingNote text={t('memo.loading')} />
            ) : (
              <span>{t('memo.pickNote')}</span>
            )}
          </Pane>
        )}
      </div>
    </Page>
  )
}
