// 새 업무 창 보내기 흐름 — 카드 만들기 → (매뉴얼이면) 매뉴얼 시작. 의존성은 인자로 받아 node 시험에서 돌린다(scripts/newTaskManualRetry.test.mts)

export type CreatedCard<T, A> = { key: string; task: T; attachments: A[] }
export type SendResult<T, A> = { ok: true; task: T } | { ok: false; created: CreatedCard<T, A> | null; error: unknown }

export async function createThenStartManual<T extends { id: string }, A>(opts: {
  key: string
  remembered: CreatedCard<T, A> | null
  upload: () => Promise<A[]>
  createTask: (attachments: A[]) => Promise<T>
  startManual: ((task: T, attachments: A[]) => Promise<unknown>) | null
}): Promise<SendResult<T, A>> {
  // 같은 입력으로 다시 시도하면 지난번에 만든 카드(·올린 첨부)를 그대로 쓴다 — 카드 중복 방지. 입력이 바뀌었으면 새로 만든다
  let created = opts.remembered && opts.remembered.key === opts.key ? opts.remembered : null
  try {
    if (!created) {
      const attachments = await opts.upload()
      created = { key: opts.key, task: await opts.createTask(attachments), attachments }
    }
    if (opts.startManual) {
      const run = await opts.startManual(created.task, created.attachments)
      // 시작 결과가 비어 있으면(undefined·null) 시작 못 한 것 — 실패로 본다
      if (run === undefined || run === null) throw new Error('manual run did not start')
    }
    return { ok: true, task: created.task }
  } catch (error) {
    return { ok: false, created, error }
  }
}
