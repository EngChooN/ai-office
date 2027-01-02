// 앱이 직원에게 보내는 문구(staff.msg.*)가 직원 창에서 '나' 말풍선으로 새지 않는지: 사전을 전부 훑는다.
// 새 문구를 더했는데 여기서 실패하면 — 지시 기록에 남는 글이면 shared/instructionHead.ts INTERNALS에, 대표 말 뒤에 붙는 글이면 shared/replyQuote.ts NOTE_KEYS에 넣고,
// 지시 기록의 맨 앞에 오지 않는 글이면 아래 EXEMPT에 까닭과 함께 적는다
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DICT } from '../src/shared/i18n/dict/index.ts'
import { tr } from '../src/shared/i18n/index.ts'
import { internalLabel, internalText, splitInstruction } from '../src/shared/instructionHead.ts'
import { bubbleTextOf, quoteBodyOf } from '../src/shared/replyQuote.ts'
import { REMOTE_MARK } from '../src/shared/recordDay.ts'

const LANGS = ['ko', 'en', 'ja', 'zh'] as const
type Lang = (typeof LANGS)[number]
const VARS = { title: '메모 지우기', name: '정리드', lead: '정리드', from: '정리드', role: '개발', i: 2, n: 3, next: '확인', text: '본문', instruction: '본문', question: '질문?', answer: '네', feedback: '고칠 점', report: '보고', tool: 'Bash', summary: 'ls', reason: '한도', tasks: 'build', cwd: '/tmp', chatId: '7', requestId: 'r1', list: '- 표', parent: '상위', total: 9, sent: 9 }
const make = (key: string, lang: Lang) => tr({ key, params: VARS } as Parameters<typeof tr>[0], lang)

const INSIDE = '안내·지시 글의 가운데나 뒤에 들어가는 조각 — 맨 앞에 오지 않는다'
const AFTER_LOG = '기록을 남긴 뒤 직원에게 보낼 때만 붙는다 — 지시 기록에 없다'
const EXEMPT: Record<string, string> = {
  'staff.msg.aside': '일하는 중에 도구 결과 뒤로 들려주는 글 — 지시 기록에는 대표가 쓴 말만 남는다',
  'staff.msg.asideHow': '일하는 중에 도구 결과 뒤로 들려주는 글 — 지시 기록에는 대표가 쓴 말만 남는다',
  'staff.msg.resumeWork': AFTER_LOG,
  'staff.msg.boardMark': "'업무 보드'라는 낱말 — 문장이 아니다",
  'staff.msg.reworkPrevReport': INSIDE,
  'staff.msg.memberReportCut': INSIDE,
  'staff.msg.proxyAnswer': INSIDE,
  'staff.msg.pastDecision': INSIDE,
  'staff.msg.parent': INSIDE,
  'staff.msg.spec': INSIDE,
  'staff.msg.ownerWords': INSIDE,
  'staff.msg.feedback': INSIDE,
  'staff.msg.prev': INSIDE,
  'staff.msg.leadNote': INSIDE,
  'staff.msg.doneWhen': INSIDE,
  'staff.msg.checkHow': INSIDE,
  'staff.msg.noProof': INSIDE,
  'staff.msg.noAssignee': INSIDE,
  'staff.msg.noReport': INSIDE,
  'staff.msg.roomContext.post': INSIDE,
  'staff.msg.roomContext.owner': INSIDE,
  'staff.msg.requestAttachOpen': INSIDE,
  'staff.msg.requestAttachDone': INSIDE,
  'staff.msg.helpLeaderOptions': INSIDE,
  'staff.msg.sameFolder': INSIDE,
  'staff.msg.pace.fast': INSIDE,
  'staff.msg.pace.careful': INSIDE,
  'staff.msg.fullAutonomous': AFTER_LOG,
}

const KEYS = Object.keys(DICT).filter((k) => k.startsWith('staff.msg.'))
/** 말풍선에 새지 않는 글: 안내 줄이 되거나, 보낸 사람 칩이 붙거나, 대표 말 뒤에서 잘린다 */
const isCovered = (text: string) => Boolean(internalLabel(text) || splitInstruction(text).source) || bubbleTextOf(`대표 말\n\n${text}`) === '대표 말'
const uncovered = (key: string) => LANGS.filter((l) => !isCovered(make(key, l)))

test('staff.msg.* 문구는 4개 언어 모두 걸러지거나 예외 목록에 있다', () => {
  assert.ok(KEYS.length > 40, `사전을 못 읽었다: ${KEYS.length}`)
  const missing = KEYS.filter((k) => !(k in EXEMPT)).flatMap((k) => uncovered(k).map((l) => `${k} (${l}): ${make(k, l).slice(0, 40)}`))
  assert.deepEqual(missing, [], '파일 맨 위 설명대로 INTERNALS·NOTE_KEYS·EXEMPT 중 하나에 넣으세요')
})

test('예외 목록에 없어진 문구나 이미 걸러지는 문구가 남아 있지 않다', () => {
  assert.deepEqual(Object.keys(EXEMPT).filter((k) => !KEYS.includes(k) || uncovered(k).length === 0), [])
})

test('걸러지지 않는 새 꼬리표 문구는 잡아낸다', () => {
  assert.equal(isCovered('[새 안내] 아직 등록하지 않은 문구입니다.'), false)
})

test('업무 진행 안내: 4개 언어에서 종류와 이름을 읽는다', () => {
  const want = {
    'staff.msg.subDone': { key: 'subDone', name: '메모 지우기' },
    'staff.msg.stepReview': { key: 'stepReview', name: '메모 지우기' },
    'staff.msg.stepReviewMany': { key: 'stepReview', name: '메모 지우기' },
    'staff.msg.delegateFailed.error': { key: 'delegateFailed', name: '정리드' },
    'staff.msg.delegateFailed.stopped': { key: 'delegateFailed', name: '정리드' },
    'staff.msg.netResume': { key: 'netResume' },
    'staff.msg.replaced': { key: 'replaced' },
    'staff.msg.restoredApproved': { key: 'approved' },
    'staff.msg.restoredRejected': { key: 'rejected' },
    'staff.msg.autonomousContinue': { key: 'autonomous' },
    'staff.msg.requestLinked': { key: 'sorting' },
    'staff.msg.requestToLeadNoTask': { key: 'sorting' },
    'staff.msg.sentCanceled': { key: 'sentCanceled' },
  }
  for (const [k, label] of Object.entries(want)) for (const l of LANGS) assert.deepEqual(internalLabel(`${make(k, l)}\n\n### 결과`), label, `${k} ${l}`)
})

test('사전에 없이 조립하는 안내(기획 다시 요청·프로세스 단계)', () => {
  assert.deepEqual(internalLabel('[대표 피드백] "첫 화면" 기획안을 다시 봐 주세요.\n더 짧게\n고친 뒤 …'), { key: 'planFeedback', name: '첫 화면' })
  assert.deepEqual(internalLabel('[프로세스 "기능 만들기" · 2/5단계: 설계]\n설계하세요\n\n## 일감\n메모'), { key: 'process', name: '설계' })
})

test('뒤 문구가 다른 옛 기록은 이름 없이, 끝에 쌍점도 없이', () => {
  const label = internalLabel('[하위 업무 완료] 옛 문구')
  assert.deepEqual(label, { key: 'subDone' })
  assert.doesNotMatch(internalText(label!), /[:：]\s*$/)
})

test('휴대폰에서 시작한 일: 앱 안내는 안내 줄, 대표가 쓴 말은 말풍선', () => {
  for (const l of LANGS) {
    assert.deepEqual(internalLabel(`${REMOTE_MARK} ${make('staff.msg.board', l)}\n설명`), { key: 'board', name: '메모 지우기' }, l)
    assert.deepEqual(internalLabel(`${REMOTE_MARK} ${make('staff.msg.subDone', l)}`), { key: 'subDone', name: '메모 지우기' }, l)
  }
  for (const s of [`${REMOTE_MARK} 로그인 고쳐 주세요`, `${REMOTE_MARK} [개발팀 방] 이걸로 해 줘`, '[대표 피드백] 버튼이 커요', '[프로세스 개선] 의견이에요', '[예약 업무 · 매일 9시] 메일을 정리해 주세요', '하위 업무 완료했나요?']) assert.equal(internalLabel(s), undefined, s)
})

test('휴대폰에서 시작한 일을 맡기거나 도움을 청하면: 표시 없는 글과 똑같이 나뉜다', () => {
  const vars = { ...VARS, text: '[로그인 버그] 화면이 멈춰요', instruction: '[로그인 버그] 화면이 멈춰요' }
  const heads = LANGS.flatMap((l) => (['staff.msg.helpRequest', 'staff.msg.delegated'] as const).map((key) => ({ kind: key === 'staff.msg.delegated' ? 'delegated' : 'help', name: '정리드', text: tr({ key, params: vars }, l) })))
  heads.push({ kind: 'manual', name: '배포', text: '[업무 매뉴얼: 배포] "배포" 스킬(매뉴얼)을 사용해서 처리해 주세요.\n[로그인 버그] 화면이 멈춰요' })
  for (const { kind, name, text } of heads) {
    const marked = splitInstruction(`${REMOTE_MARK} ${text}`)
    assert.deepEqual(marked.source, { kind, name }, text)
    assert.equal(marked.title, '로그인 버그', text)
    assert.equal(marked.body, '화면이 멈춰요', text)
    assert.deepEqual(marked, splitInstruction(text), text)
    assert.equal(quoteBodyOf(`${REMOTE_MARK} ${text}`), quoteBodyOf(text), '답장 인용은 표시가 없을 때와 같다')
  }
})

test('휴대폰에서 대표가 직접 쓴 말은 표시까지 그대로 남는다', () => {
  for (const s of [`${REMOTE_MARK} 로그인 고쳐 주세요`, `${REMOTE_MARK} [개발팀 방] 이걸로 해 줘`, `${REMOTE_MARK} [제목] 본문`, `${REMOTE_MARK} 어제 [정리드의 지시] 봤어요`, `${REMOTE_MARK}근무 안내문 써 줘`, `${REMOTE_MARK} `]) {
    assert.deepEqual(splitInstruction(s), { body: s }, s)
    assert.equal(bubbleTextOf(s), s, s)
  }
})
