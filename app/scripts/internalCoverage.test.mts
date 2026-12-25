// 앱이 직원에게 보내는 문구(staff.msg.*)가 직원 창에서 '나' 말풍선으로 새지 않는지: 사전을 전부 훑는다.
// 새 문구를 더했는데 여기서 실패하면 — 지시 기록에 남는 글이면 shared/instructionHead.ts INTERNALS에, 대표 말 뒤에 붙는 글이면 shared/replyQuote.ts NOTE_KEYS에 넣고,
// 지시 기록의 맨 앞에 오지 않는 글이면 아래 EXEMPT에 까닭과 함께 적는다
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DICT } from '../src/shared/i18n/dict/index.ts'
import { tr } from '../src/shared/i18n/index.ts'
import { internalLabel, internalText, splitInstruction } from '../src/shared/instructionHead.ts'
import { bubbleTextOf } from '../src/shared/replyQuote.ts'
import { REMOTE_MARK } from '../src/shared/recordDay.ts'

const LANGS = ['ko', 'en', 'ja', 'zh'] as const
type Lang = (typeof LANGS)[number]
const VARS = { title: '메모 지우기', name: '정리드', lead: '정리드', from: '정리드', role: '개발', i: 2, n: 3, next: '확인', text: '본문', instruction: '본문', question: '질문?', answer: '네', feedback: '고칠 점', report: '보고', tool: 'Bash', summary: 'ls', reason: '한도', tasks: 'build', cwd: '/tmp', chatId: '7', requestId: 'r1', list: '- 표', parent: '상위', total: 9, sent: 9 }
const make = (key: string, lang: Lang) => tr({ key, params: VARS } as Parameters<typeof tr>[0], lang)

const INSIDE = '안내·지시 글의 가운데나 뒤에 들어가는 조각 — 맨 앞에 오지 않는다'
const AFTER_LOG = '기록을 남긴 뒤 직원에게 보낼 때만 붙는다 — 지시 기록에 없다'
const EXEMPT: Record<string, string> = {
  'staff.msg.boardMark': "'업무 보드'라는 낱말 — 문장이 아니다",
  'staff.msg.reworkPrevReport': INSIDE,
  'staff.msg.memberReportCut': INSIDE,
  'staff.msg.proxyAnswer': INSIDE,
  'staff.msg.pastDecision': INSIDE,
  'staff.msg.parent': INSIDE,
  'staff.msg.spec': INSIDE,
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
