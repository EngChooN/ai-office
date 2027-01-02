// 창 아래 '비서에게 말하기' (01-02 대표, 시안 feedback-0102/alive 4번): 보고 있는 창에서 바로 말로 바꾼다.
// 답과 확인 카드도 이 자리에서 본다 — 바꾸는 일은 비서 화면과 똑같이 확인 카드를 눌러야 된다
import { useState, type KeyboardEvent } from 'react'
import { ChevronDownIcon } from 'lucide-react'
import { COMPOSER_TEXT, ComposerField, ComposerSend } from '@/components/composer-field'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { handleComposerKey } from '@/lib/composerKeys'
import { useOffice, type View } from '@/store'
import { t } from '@shared/i18n'
import { isTutorialRunning } from '@shared/tutorial'
import { FailBand, SecretaryMessages, type SendFail } from '../secretary/SecretaryChat'

/** 이미 말하는 칸이 있는 화면 */
const OWN_COMPOSER = new Set<View>(['secretary', 'chat', 'memo', 'map'])

export function WindowSay({ view, place }: { view: View; place: string }) {
  const [draft, setDraft] = useState('')
  const [since, setSince] = useState<number | null>(null)
  const [fail, setFail] = useState<SendFail | null>(null)
  const isTutorial = useOffice((s) => isTutorialRunning(s.tutorial))
  if (OWN_COMPOSER.has(view) || isTutorial) return null
  const send = () => {
    const text = draft.trim()
    if (!text) return
    setDraft('')
    setFail(null)
    // 이 기기 시계가 아니라 대화 기록의 시각으로 — 시계가 다른 폰에서도 방금 한 말이 보이게
    setSince((at) => at ?? (useOffice.getState().secretary?.messages.at(-1)?.ts ?? 0) + 1)
    // 받지 않았으면 쓴 글을 돌려준다 (그사이 새로 쓴 글은 덮지 않는다)
    const restore = (why: SendFail) => {
      setDraft((now) => now || text)
      setFail(why)
    }
    // 어느 창인지는 아는 PC에만 보낸다 (옛 PC는 모르는 값을 거절한다)
    const ask = useOffice.getState().life ? window.office.secretaryAsk(text, undefined, undefined, place) : window.office.secretaryAsk(text)
    ask.then(
      (r) => r && !r.ok && r.reason !== 'empty' && restore({ kind: r.reason }),
      () => restore({ kind: 'failed' }),
    )
  }
  return (
    <div data-window-say className="border-line flex max-h-[55%] shrink-0 flex-col gap-2 border-t px-4 pt-2.5 pb-3">
      {since !== null && (
        <>
          <Button size="sm" variant="ghost" className="self-end" onClick={() => (setSince(null), setFail(null))}>
            <ChevronDownIcon /> {t('life.say.close')}
          </Button>
          <div data-secretary-scroll className="min-h-0 flex-1 overflow-y-auto">
            <SecretaryMessages since={since} />
          </div>
        </>
      )}
      {fail && <FailBand fail={fail} />}
      <ComposerField className="pl-4">
        <Textarea
          value={draft}
          rows={1}
          onChange={(e) => {
            setDraft(e.target.value)
            setFail(null)
          }}
          onKeyDown={(e: KeyboardEvent<HTMLTextAreaElement>) => handleComposerKey(e, send, setDraft)}
          aria-label={t('life.say.ph')}
          placeholder={t('life.say.ph')}
          className={COMPOSER_TEXT}
        />
        <ComposerSend onClick={send} disabled={!draft.trim()} aria-label={t('secretary.send')} />
      </ComposerField>
    </div>
  )
}
