import { useEffect } from 'react'
import { useOffice } from '@/store'

/** 다른 곳이 넣어 달라는 글(setChatDraft)을 지금 열린 대화 입력칸이 받는다. 대화 입력칸마다 써야 한다 — 안 쓰는 칸이 있으면 그 글이 다음에 여는 다른 방으로 샌다 */
export function useChatDraftFill(fill: (draft: NonNullable<ReturnType<typeof useOffice.getState>['chatDraft']>) => void) {
  const chatDraft = useOffice((s) => s.chatDraft)
  useEffect(() => {
    if (!chatDraft) return
    fill(chatDraft)
    // 넣었으면 비운다 — 남겨 두면 대화방에 다시 들어올 때마다 옛 글이 또 채워진다
    useOffice.setState({ chatDraft: null })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 새로 넣으라고 할 때만
  }, [chatDraft?.nonce])
}

/** 다시 그려진 뒤 입력칸 글 끝에 커서를 둔다 */
export function focusInputEnd(inputId: string) {
  requestAnimationFrame(() => {
    const el = document.getElementById(inputId)
    if (!(el instanceof HTMLTextAreaElement)) return
    el.focus()
    el.setSelectionRange(el.value.length, el.value.length)
  })
}
