// 소개 사이트 스크린샷용 '지출 정리' 이야기 (demo=ko|en|ja|zh와 함께) — 메모 · 업무 대화(착수→단계 보고) · 보고·결과물(엑셀 미리보기)
// 대표가 "이번 달 지출을 엑셀로 정리해 줘" → 나회계(d5)가 3단계로 진행. 직원 이름은 demoData.ts의 DEMO_STAFF(id 기준)
// 결과물 화면(view=gallery)이거나 story=done이면 업무가 끝난 뒤(완료 보고·엑셀 파일), 아니면 2/3 단계까지 진행 중
// story=live: 아직 안 시킨 메모에서 시작해, 화면에서 [시키기]를 누르면 착수→1단계→2단계→완료 보고가 차례로 올라온다 (사용 영상 녹화용 · 첫 보고까지 storyfirst, 그다음 간격 storygap — 밀리초)
// 앱(dist-mobile)에는 들어가지 않는다 — fakeShell.ts만 쓴다
import type { Lang } from '@shared/i18n'
import type { GalleryEntry } from '@shared/gallery'
import { memoCountsOf, memoStateOf, type MemoAssignInput, type MemoAssignResult, type MemoClaimInput, type MemoLine, type MemoLinkView, type MemoNote, type MemoNoteDetail, type MemoNoteSummary, type MemoSaveInput } from '@shared/memo'
import { normalizeRequests } from '@shared/taskRequests'
import type { Attachment, ChatMessage, OfficeSnapshot, Task } from '@shared/types'
import { DEMO_LAB, DEMO_STAFF } from './demoData'

interface Story {
  ask: string
  title: string
  start: string
  step1: string
  step2: string
  result: string
  file: string
  sheet: string
  /** 표: 머리줄 + 항목 5줄 + 합계 */
  rows: string[][]
  memo: { title: string; lines: string[]; others: [string, string[]][] }
  /** 같은 방·메모에 보이는 다른 가게 일 */
  tasks: { notice: [string, string]; replies: [string, string, string]; boxes: string }
}

const STORY: Record<Lang, Story> = {
  ko: {
    ask: '이번 달 지출을 엑셀로 정리해 줘',
    title: '이번 달 지출 정리',
    start: '이번 달 지출 정리를 시작할게요. 카드·계좌 내역 모으기 → 항목별로 나누기 → 엑셀 표 만들기, 3단계로 진행해요.',
    step1: '카드·계좌 내역 42건을 모았어요. 이제 항목별로 나눠요.',
    step2: '재료비·택배비·광고비·사무용품·기타 다섯 항목으로 나눴어요. 이제 엑셀 표를 만들어요.',
    result: '12월 지출 42건을 항목별로 나눠 엑셀 표로 정리했어요. 합계는 2,215,500원이에요.',
    file: '12월-지출-정리.xlsx',
    sheet: '지출',
    rows: [
      ['항목', '건수', '금액(원)'],
      ['재료비', '18', '1,240,000'],
      ['택배비', '12', '386,000'],
      ['광고비', '4', '450,000'],
      ['사무용품', '5', '87,500'],
      ['기타', '3', '52,000'],
      ['합계', '42', '2,215,500'],
    ],
    memo: {
      title: '12월 할 일',
      lines: ['이번 달 지출 엑셀로 정리하기', '연말 행사 안내 문자 쓰기', '단골 손님 감사 카드 문구 정하기', '택배 상자 주문하기'],
      others: [
        ['거래처 연락처 정리', ['포장재 업체 담당자 번호 받기', '택배사 기사님 연락처 바뀐 것 고치기']],
        ['새 상품 아이디어', ['겨울 한정 선물 세트', '작은 크기 시험용 묶음']],
      ],
    },
    tasks: { notice: ['연말 행사 안내 문자 쓰기', '안내 문자를 세 가지로 써 뒀어요.'], replies: ['단골 손님 문의 답장', '문의 12건에 모두 답장했어요.', '단골 손님 문의에 답장해 줘'], boxes: '택배 상자 가격 알아보기' },
  },
  en: {
    ask: 'Please put this month’s expenses into an Excel sheet',
    title: 'This month’s expenses',
    start: 'I’m starting on this month’s expenses. Three steps: gather card and bank records → sort them by category → build the Excel sheet.',
    step1: 'I gathered 42 card and bank records. Sorting them by category next.',
    step2: 'I sorted them into five categories: materials, shipping, ads, office supplies, and other. Building the Excel sheet next.',
    result: 'I sorted December’s 42 expenses by category into an Excel sheet. The total is $2,215.50.',
    file: 'december-expenses.xlsx',
    sheet: 'Expenses',
    rows: [
      ['Category', 'Count', 'Amount ($)'],
      ['Materials', '18', '1,240.00'],
      ['Shipping', '12', '386.00'],
      ['Ads', '4', '450.00'],
      ['Office supplies', '5', '87.50'],
      ['Other', '3', '52.00'],
      ['Total', '42', '2,215.50'],
    ],
    memo: {
      title: 'December to-dos',
      lines: ['Put this month’s expenses in Excel', 'Write the year-end sale text', 'Pick words for regulars’ thank-you cards', 'Order shipping boxes'],
      others: [
        ['Supplier contacts', ['Get the packaging supplier’s number', 'Update the courier’s new phone number']],
        ['New product ideas', ['Winter gift set', 'Small trial-size bundle']],
      ],
    },
    tasks: { notice: ['Write the year-end sale text', 'I wrote three versions of the text.'], replies: ['Reply to regulars’ questions', 'I replied to all 12 questions.', 'please reply to our regulars’ questions'], boxes: 'Compare shipping box prices' },
  },
  ja: {
    ask: '今月の支出をExcelにまとめて',
    title: '今月の支出まとめ',
    start: '今月の支出まとめを始めます。カード・口座の明細を集める → 項目別に分ける → Excelの表を作る、の3段階で進めます。',
    step1: 'カード・口座の明細を42件集めました。次は項目別に分けます。',
    step2: '材料費・送料・広告費・事務用品・その他の5項目に分けました。次はExcelの表を作ります。',
    result: '12月の支出42件を項目別に分けて、Excelの表にまとめました。合計は221,550円です。',
    file: '12月の支出まとめ.xlsx',
    sheet: '支出',
    rows: [
      ['項目', '件数', '金額(円)'],
      ['材料費', '18', '124,000'],
      ['送料', '12', '38,600'],
      ['広告費', '4', '45,000'],
      ['事務用品', '5', '8,750'],
      ['その他', '3', '5,200'],
      ['合計', '42', '221,550'],
    ],
    memo: {
      title: '12月のやること',
      lines: ['今月の支出をExcelにまとめる', '年末セールの案内メッセージを書く', '常連さんへのお礼カードの文面を決める', '配送用の段ボールを注文する'],
      others: [
        ['取引先の連絡先まとめ', ['梱包材の業者さんの番号をもらう', '配送ドライバーさんの新しい番号に直す']],
        ['新商品のアイデア', ['冬限定のギフトセット', 'お試しサイズのセット']],
      ],
    },
    tasks: { notice: ['年末セールの案内メッセージを書く', '案内メッセージを3案書きました。'], replies: ['常連さんのお問い合わせに返信', 'お問い合わせ12件すべてに返信しました。', '常連さんのお問い合わせに返信して'], boxes: '段ボールの値段を調べる' },
  },
  zh: {
    ask: '把这个月的支出整理成 Excel',
    title: '本月支出整理',
    start: '开始整理本月支出。分三步进行：收集刷卡和银行流水 → 按类别分类 → 制作 Excel 表格。',
    step1: '已收集 42 笔刷卡和银行流水。接下来按类别分类。',
    step2: '已分成材料费、快递费、广告费、办公用品、其他五类。接下来制作 Excel 表格。',
    result: '已将 12 月的 42 笔支出按类别整理成 Excel 表格。合计 11,080 元。',
    file: '12月支出整理.xlsx',
    sheet: '支出',
    rows: [
      ['类别', '笔数', '金额(元)'],
      ['材料费', '18', '6,200'],
      ['快递费', '12', '1,930'],
      ['广告费', '4', '2,250'],
      ['办公用品', '5', '440'],
      ['其他', '3', '260'],
      ['合计', '42', '11,080'],
    ],
    memo: {
      title: '12月待办',
      lines: ['把本月支出整理成 Excel', '写年末促销通知短信', '定下给老顾客的感谢卡文案', '订购快递纸箱'],
      others: [
        ['供应商联系方式整理', ['要到包装材料商的电话', '更新快递员的新号码']],
        ['新品点子', ['冬季限定礼盒', '小份试用装']],
      ],
    },
    tasks: { notice: ['写年末促销通知短信', '写了 3 版通知短信。'], replies: ['回复老顾客咨询', '12 条咨询已全部回复。', '回复一下老顾客的咨询'], boxes: '比较快递纸箱价格' },
  },
}

const MIN = 60_000
const HOUR = 60 * MIN
const DAY = 24 * HOUR
/** 엑셀 파일 id (docPreview·docSave가 받는 값) */
const FILE_ID = 'ds-file-1'
const TASK = 'ds1'

/** 결과물 화면(또는 story=done)이면 업무를 끝낸 뒤로 보여 준다 */
export const isStoryDone = (q: URLSearchParams) => q.get('story') === 'done' || (q.get('view') === 'gallery' && q.get('story') !== 'doing')

/**
 * 이야기 데이터를 스냅샷·단체방 글에 더하고, 메모·문서 미리보기·결과물 통로를 돌려준다 (fakeShell의 impl에 덮어 쓴다).
 * 업무 대화(taskThread)·방 글(chatPage)은 기존 가짜 통로가 snapshot·chat에서 그대로 읽는다
 */
export function installDemoStory(lang: Lang, { snapshot, chat, push }: { snapshot: OfficeSnapshot; chat: ChatMessage[]; /** 화면에 알림을 보낸다 (story=live) */ push: (name: 'snapshot' | 'chat' | 'memoChanged' | 'galleryChanged', data?: unknown) => void }): Record<string, (...args: never[]) => unknown> {
  const s = STORY[lang]
  const now = Date.now()
  const query = new URLSearchParams(location.search)
  const isLive = query.get('story') === 'live'
  const isDone = !isLive && isStoryDone(query)
  const nameOf = (id: string) => DEMO_STAFF.find((x) => x.id === id)?.name[lang] ?? ''
  const teamOf = (id: string) => DEMO_STAFF.find((x) => x.id === id)?.teamId ?? 'dt1'
  // 회계 담당의 팀 방에서 지시하고 보고받는다
  const room = teamOf('d5')
  const labRoom = `lab:${DEMO_LAB.id}`

  // ── 단체방 글 (기존 글 뒤에 이어 붙인다) ──
  let id = chat.reduce((max, m) => Math.max(max, m.id), 0)
  const say = (agoMin: number, from: string, text: string, extra: Partial<ChatMessage> = {}) => {
    chat.push({ id: ++id, ts: now - agoMin * MIN, from, text, room, ...extra } as ChatMessage)
    return id
  }
  const report = (agoMin: number, kind: 'start' | 'step' | 'final', text: string, extra: Partial<ChatMessage> = {}) =>
    say(agoMin, 'd5', text, { isReport: true, reportKind: kind, taskId: TASK, ...(kind === 'final' ? {} : { threadOnly: true }), ...extra })
  // 어제 끝난 다른 가게 일 (방에 완료 보고만)
  const repliesAsk = say(26 * 60, 'me', `@${nameOf('d6')} ${s.tasks.replies[2]}`)
  say(25 * 60, 'd6', s.tasks.replies[1], { isReport: true, reportKind: 'final', taskId: 'ds3' })
  // story=live는 메모 줄 그대로 시킨다
  const ask = isLive ? s.memo.lines[0] : s.ask
  const title = isLive ? s.memo.lines[0] : s.title
  const sayAsk = (agoMin: number) => say(agoMin, 'me', ask, { linkedTask: { taskId: TASK, requestId: `${TASK}:initial`, kind: 'initial' }, deliveries: [{ staffId: 'd5', state: 'received' }] })
  const askId = isLive ? 0 : sayAsk(40)
  if (!isLive) {
    report(38, 'start', s.start)
    report(25, 'step', s.step1, { reportStep: { index: 1, total: 3 } })
    report(10, 'step', s.step2, { reportStep: { index: 2, total: 3 } })
  }

  // ── 업무 카드 ──
  const file: Attachment = { id: FILE_ID, name: s.file, path: `/Users/me/Documents/shop/${s.file}`, mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', size: 18 * 1024 }
  const card = (x: Partial<Task> & Pick<Task, 'id' | 'title' | 'status' | 'assigneeId'>): Task => {
    const t = normalizeRequests({ detail: '', teamId: teamOf(x.assigneeId ?? 'd1'), labId: null, result: '', createdAt: now - HOUR, updatedAt: now - HOUR, room, ...x } as Task)
    // 끝난 업무는 요청도 반영됨으로
    return t.status === 'done' ? { ...t, requests: t.requests?.map((r) => ({ ...r, state: 'done' as const })) } : t
  }
  const finishedAt = now - 2 * MIN
  if (isDone) report(2, 'final', s.result, { attachments: [file] })
  const tasks: Task[] = [
    ...(isLive ? [] : [card({
      id: TASK,
      title: s.title,
      detail: s.ask,
      status: isDone ? 'done' : 'doing',
      assigneeId: 'd5',
      createdAt: now - 40 * MIN,
      updatedAt: isDone ? finishedAt : now - 10 * MIN,
      fromChat: { room, chatId: askId },
      history: [{ state: 'working', at: now - 39 * MIN }, ...(isDone ? [{ state: 'done' as const, at: finishedAt }] : [])],
      ...(isDone ? { result: s.result, resultFiles: [file] } : {}),
    })]),
    card({ id: 'ds4', title: s.tasks.boxes, status: 'doing', assigneeId: 'd8', createdAt: now - 3 * HOUR, updatedAt: now - 30 * MIN }),
    card({ id: 'ds3', title: s.tasks.replies[0], status: 'done', assigneeId: 'd6', result: s.tasks.replies[1], createdAt: now - 26 * HOUR, updatedAt: now - 25 * HOUR, fromChat: { room, chatId: repliesAsk }, history: [{ state: 'done', at: now - 25 * HOUR }] }),
    // 메모에서 시킨 연말 행사 문자 — 행사 랩 방의 일
    card({ id: 'ds2', title: s.tasks.notice[0], status: 'done', assigneeId: 'd3', labId: DEMO_LAB.id, room: labRoom, result: s.tasks.notice[1], createdAt: now - 5 * HOUR, updatedAt: now - 3 * HOUR, history: [{ state: 'done', at: now - 3 * HOUR }] }),
  ]
  snapshot.tasks = [...tasks, ...snapshot.tasks.filter((x) => !tasks.some((y) => y.id === x.id))]
  // 처음 뜨는 '휴대폰 연결이 바뀌었어요' 창이 이야기 화면을 가리지 않게
  snapshot.settings = { ...snapshot.settings, isFullAccessNoticeSeen: true }

  // ── 메모 ──
  const L = (key: string, text: string, kind: MemoLine['kind'] = 'todo'): MemoLine => ({ id: key, kind, indent: 0, text, ...(kind === 'todo' ? { checked: false } : {}) })
  const notes: MemoNote[] = [
    { id: 'dm1', title: s.memo.title, lines: s.memo.lines.map((x, i) => L(`l${i + 1}`, x)), version: 3, createdAt: now - 2 * DAY, updatedAt: now - 40 * MIN, deletedAt: null },
    ...s.memo.others.map(([title, lines], i) => ({ id: `dm${i + 2}`, title, lines: lines.map((x, j) => L(`l${j + 1}`, x, 'list')), version: 1, createdAt: now - (5 + i * 4) * DAY, updatedAt: now - (1 + i * 2) * DAY, deletedAt: null })),
  ]
  const taskOf = (taskId: string) => snapshot.tasks.find((x) => x.id === taskId)
  const linkView = (n: number, lineId: string, taskId: string, sentAgo: number): MemoLinkView => {
    const task = taskOf(taskId)!
    const line = notes[0].lines.find((x) => x.id === lineId)!
    const taskRoom = task.room ?? room
    const roomName = taskRoom.startsWith('lab:') ? (snapshot.labs.find((x) => `lab:${x.id}` === taskRoom)?.name ?? null) : (snapshot.teams.find((x) => x.id === taskRoom)?.name ?? null)
    return {
      link: { id: `dml${n}`, noteId: 'dm1', taskId, lineIds: [lineId], bundle: false, sentText: line.text, baseLines: [{ id: lineId, text: line.text }], sentAt: now - sentAgo * MIN, end: 'none', quitAt: null, editSentAt: null },
      status: memoStateOf(task),
      taskTitle: task.title,
      room: taskRoom,
      roomName,
      staffId: task.assigneeId,
      staffName: nameOf(task.assigneeId ?? ''),
      presentLineIds: [lineId],
      isTextGone: false,
      isEdited: false,
      canSendEdit: task.status !== 'done',
    }
  }
  const linksOf = (noteId: string) => (noteId === 'dm1' ? [...(taskOf(TASK) ? [linkView(1, 'l1', TASK, isLive ? 0 : 40)] : []), linkView(2, 'l2', 'ds2', 5 * 60)] : [])
  const summary = (n: MemoNote): MemoNoteSummary => ({
    id: n.id,
    title: n.title,
    displayTitle: n.title,
    preview: n.lines[0]?.text ?? '',
    version: n.version,
    createdAt: n.createdAt,
    updatedAt: n.updatedAt,
    deletedAt: null,
    lineCount: n.lines.length,
    counts: memoCountsOf(linksOf(n.id).map((x) => x.status)),
  })
  const noteOf = (noteId: string) => notes.find((x) => x.id === noteId)

  // ── 보고·결과물 ──
  const done = (taskId: string): GalleryEntry | null => {
    const t = taskOf(taskId)
    if (!t || t.status !== 'done') return null
    return { id: t.id, title: t.title, staffId: t.assigneeId ?? '', staffName: nameOf(t.assigneeId ?? ''), teamId: t.teamId, labId: t.labId, summary: t.result, body: t.result, links: [], images: [], docs: t.resultFiles ?? [], files: [], finishedAt: t.updatedAt, startedAt: t.createdAt, ...(t.fromChat ? { fromChat: t.fromChat } : {}), ...(t.room !== undefined ? { room: t.room } : {}), origin: 'owner' }
  }
  // ── story=live: [시키기]를 누른 뒤의 진행 ──
  const gap = Number(query.get('storygap')) || 1500
  const first = Number(query.get('storyfirst')) || gap
  const d5 = snapshot.staff.find((x) => x.id === 'd5')
  // 이 이야기의 담당은 쉬는 중에서 시작한다 (다른 질문을 기다리는 모습과 섞이지 않게)
  if (isLive && d5) Object.assign(d5, { status: 'idle', activity: '', approvals: [] })
  const patchTask = (x: Partial<Task>) => {
    snapshot.tasks = snapshot.tasks.map((t) => (t.id === TASK ? { ...t, ...x, updatedAt: Date.now() } : t))
  }
  const sync = () => {
    push('snapshot')
    push('chat', chat.at(-1))
    push('memoChanged', { noteId: 'dm1', version: null, kind: 'links' })
  }
  const liveAgo = () => (now - Date.now()) / MIN
  const startLive = () => {
    if (taskOf(TASK)) return
    const chatId = sayAsk(liveAgo())
    const at = Date.now()
    snapshot.tasks = [card({ id: TASK, title, detail: ask, status: 'doing', assigneeId: 'd5', createdAt: at, updatedAt: at, fromChat: { room, chatId }, history: [{ state: 'working', at }] }), ...snapshot.tasks]
    if (d5) Object.assign(d5, { status: 'working', activity: title, statusSince: at })
    sync()
    const steps = [
      () => report(liveAgo(), 'start', s.start),
      () => report(liveAgo(), 'step', s.step1, { reportStep: { index: 1, total: 3 } }),
      () => report(liveAgo(), 'step', s.step2, { reportStep: { index: 2, total: 3 } }),
      () => {
        const t = Date.now()
        patchTask({ status: 'done', result: s.result, resultFiles: [file], history: [{ state: 'working', at }, { state: 'done', at: t }], requests: taskOf(TASK)?.requests?.map((x) => ({ ...x, state: 'done' as const })) })
        if (d5) Object.assign(d5, { status: 'idle', activity: '' })
        report(liveAgo(), 'final', s.result, { attachments: [file] })
        push('galleryChanged')
      },
    ]
    steps.forEach((run, i) => setTimeout(() => (run(), sync()), first + gap * i))
  }

  const cell = (c: string) => c.replace(/&/g, '&amp;').replace(/</g, '&lt;')

  return {
    memoList: () => notes.map(summary),
    memoGet: (noteId: string): MemoNoteDetail | null => {
      const note = noteOf(noteId)
      return note ? { note, links: linksOf(noteId), claim: null } : null
    },
    memoClaim: (input: MemoClaimInput) => {
      const note = noteOf(input.noteId)
      return note ? { ok: true, claim: { noteId: note.id, deviceId: input.deviceId, deviceKind: input.deviceKind, seenAt: Date.now(), expiresAt: Date.now() + 30_000 }, note } : { ok: false, reason: 'gone' }
    },
    ...(isLive
      ? {
          memoAssign: (input: MemoAssignInput): MemoAssignResult => {
            const note = noteOf(input.noteId)
            if (!note) return { ok: false, reason: 'noNote' }
            startLive()
            const roomName = snapshot.teams.find((x) => x.id === room)?.name ?? null
            return { ok: true, created: [{ linkId: 'dml1', taskId: TASK, title, lineIds: ['l1'] }], failed: [], rejected: [], total: 1, note, to: { staffId: 'd5', staffName: nameOf('d5'), room, roomName } }
          },
        }
      : {}),
    memoRelease: () => {},
    memoSave: (input: MemoSaveInput) => {
      const note = noteOf(input.id)
      if (!note) return { ok: false, reason: 'gone' }
      Object.assign(note, { title: input.title, lines: input.lines, version: note.version + 1, updatedAt: Date.now() })
      return { ok: true, note }
    },
    galleryList: () => [TASK, 'ds2', 'ds3'].map(done).filter((x): x is GalleryEntry => x !== null),
    artifactList: () => [],
    docPreview: async (fileId: string) => {
      await new Promise((r) => setTimeout(r, 300))
      if (fileId !== FILE_ID) return { ok: false, reason: 'encrypted' }
      const table = `<table><tbody>${s.rows.map((r) => `<tr>${r.map((c) => `<td>${cell(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`
      return { ok: true, kind: 'xlsx', truncated: false, html: `<div class="doc-preview doc-xlsx"><ul class="sheets"><li class="active">${cell(s.sheet)}</li></ul>${table}</div>` }
    },
    docSave: () => `/Users/me/Downloads/${s.file}`,
  }
}
