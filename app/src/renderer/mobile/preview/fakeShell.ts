// 개발 미리보기 전용 가짜 안드로이드 셸: OfficeBridge 계약(docs/specs/android-bridge.md)대로 답하고, 사무실은 고정 데이터
// 실제 어댑터(remoteOffice.ts)·폰 틀을 그대로 거치므로 pc_only·confirm_required·첨부 올리기도 브라우저에서 확인할 수 있다
// 앱(dist-mobile)에는 들어가지 않는다 — mobile-preview.html만 이 파일을 쓴다
// 주소 쿼리: view=board · select=s4 · hire=1 · more=1 · banner=reconnecting|closed · work=1 · pc=old(hello·칸 배치를 모르는 예전 PC) · browser=주소(직원 브라우저를 시험용 중계로) · decor=1(꾸미기 서랍에 가구, 놓기·옮기기·넣기 응답) · xp=28000(회사 경험치 — 개편 안내 확인용) · ws=1(상태 보드: 대표 응답 대기·재검토 필요 카드) · kinds=1(개발팀 방 끝에 답·중간 보고·완료 보고, room=t1과 함께) · rail=1(접은 방 목록 띠: 방마다 안 읽은 글·결재 기다림) · steps=1(단계 카드·취소·중지, room=t1과 함께) · runs=1(연속 메시지 묶기: 개발팀 방 room=t1·직원 기록) · island=work|idle|ask|risky|question|question-many|done|error|usage80|usage95|many(다이나믹 아일랜드 시안 상황, isl=open이면 펼친 카드) · rh=1(이 방의 업무 기록·추가/수정 요청 예시, 랩 방이 열림 · card=rh1이면 카드 상세) · pcws=blue|teal|orange(다른 PC 창 아일랜드 표시, pcstate=ready|reconnecting|offline·pcname=이름·pcself=1이면 그 PC를 목록에만 둔 이 PC 창) · errs=1(오류 원문이 쉬운 문장 + [자세히]로 접히는지 — 실패 카드·지식·자동 승인·완전 자율·사람 바꾸기 등, 아래 isErrs 설명)
// 업무 대화방: thread=one|many|hidden(hiddenAll=1·seen=keep) — 방을 따로 안 고르면 예시 방(lab:lab1)이 열린다. 화면 언어 lang=ko|en|ja|zh · 밝기 mode=light|dark|system · PC 모양은 빌드할 때 PC_SHELL=1

import { codexExitText } from '../../../shared/codexExit.ts'
import { APP_VERSION } from '@/lib/changelog'
import { companyFromXp, DEFAULT_EQUIPMENT, DEFAULT_SETTINGS, type ArtifactInfo, type ArtifactRef, type ChatMessage, type LogEntry, type OfficeSnapshot, type Staff, type StaffFault, type WorkState } from '@shared/types'
import type { Suggestion } from '@shared/suggest'
import type { GridItem, SeatSetPart } from '@shared/iso/furniture'
import type { GalleryEntry } from '@shared/gallery'
import type { KnowledgeEntry, KnowledgeInput } from '@shared/knowledge'
import { summarizeChanges } from '@shared/changeSummary'
import { effectOf } from '@shared/approvalEffect'
import { approvalDetailOf } from '@shared/approvalDetail'
import type { ScheduleResultItem } from '@shared/scheduleResultQueue'
import { sendTextOf } from '@shared/approvalEffectUi'
import { BROWSER_TOOL_PREFIX } from '@shared/browserTools'
import { LANGS, t, type Lang } from '@shared/i18n'
import { OFFICE_SENDER } from '@shared/mention'
import { replyTargetOf } from '@shared/replyQuote'
import { sanitizeUi } from '@shared/uiTheme'
import { makeRequest, normalizeRequests, topTaskId } from '@shared/taskRequests'
import { isMediaOf, type RoomMediaKind } from '@shared/roomMedia'
import { growCompany, playCompany } from './demoGrow'
import { demoApprovalId, DEMO_CHAT, DEMO_DAY_LOG, DEMO_EQUIPMENT, DEMO_EXTERNAL, DEMO_KNOWLEDGE as SHOP_KNOWLEDGE, DEMO_LAB, DEMO_LIVE, DEMO_MEETING, DEMO_PLAN_USAGE, DEMO_SCHEDULES, DEMO_STAFF, DEMO_TASKS, DEMO_TEAMS } from './demoData'
import { SERVICE_CATALOG } from '@shared/serviceCatalog'
import { codexDots } from '../../../main/ai/codexPricing.ts'
import { installThreadFake, recordCall } from './threadFake'
import { installDemoStory } from './demoStory'
import { brokenNotice, type SecretaryResume } from '@shared/secretaryProgress'

// 미리보기도 휴대폰처럼 손가락 기기로 친다 (단축키 문구·Enter 줄바꿈 확인용)
const realMatchMedia = window.matchMedia.bind(window)
window.matchMedia = (query: string) => {
  const m = realMatchMedia(query)
  if (query.includes('pointer: coarse')) Object.defineProperty(m, 'matches', { value: true })
  return m
}

const now = Date.now()
const min = 60_000
const params = new URLSearchParams(location.search)
/** GPT 모델 목록 (첫째가 기본): 새 부품 9종 · gpt=old 예전 부품 6종 · gpt=odd 모르는 이름이 섞인 목록 · gpt=out 로그인 안 됨 */
const FAKE_CODEX = {
  old: ['gpt-6.1-terra', 'gpt-6.1-sol', 'gpt-6-astra', 'gpt-6-sol', 'gpt-6-luna', 'gpt-5.6-luna'],
  odd: ['gpt-6.3-astra', 'o9-preview-very-long-model-name', 'gpt-7-nova', 'gpt-6.2-mini', 'gpt-6.2-astra'],
  out: [],
}[params.get('gpt') ?? ''] ?? ['gpt-6.3-astra', 'gpt-6.2-astra', 'gpt-6.2-sol', 'gpt-6.1-terra', 'gpt-6.1-sol', 'gpt-6-astra', 'gpt-6-sol', 'gpt-6-luna', 'gpt-5.6-luna']
const FOCUS_ARTIFACT = { id: 'art-k5', title: '원격 프로토콜 v2 규격 시안', kind: 'html' as const, version: 1, name: 'protocol-v2.html', size: 4000 }

const mk = (id: string, name: string, role: string, avatar: number, teamId: string | null, status: Staff['status'], activity: string, extra: Partial<Staff> = {}): Staff => ({
  provider: 'claude',
  id,
  kind: 'hired',
  name,
  role,
  avatar,
  model: 'default',
  cwd: '/Users/me/flitto/poc/claude-office',
  ownCwd: '/Users/me/flitto/poc/claude-office',
  cwdSource: 'own',
  systemPrompt: '',
  approvalMode: 'ask',
  sessionId: 'sess',
  teamId,
  labIds: ['lab1'],
  refDocs: [],
  equipment: DEFAULT_EQUIPMENT,
  pid: null,
  status,
  activity,
  approvals: [],
  costUsd: 1.234,
  tokensIn: 812_000,
  tokensOut: 64_000,
  deskIndex: 0,
  hiredAt: now - 30 * 86_400_000,
  stats: { tasksDone: 12, toolCalls: 340, approvals: 21, xp: 520, level: 4, progress: 0.4 },
  meetingId: null,
  statusSince: now - 12 * min,
  todayDone: 3,
  ...extra,
})

const staff: Staff[] = [
  mk('s1', '정리드', '팀장', 1, 't1', 'working', 'Edit'),
  mk('s2', '박패턴', 'FE 설계 (패턴·유지보수성)', 2, 't1', 'idle', '', { cwd: '/Users/me/flitto/web-flitto', ownCwd: '/Users/me/flitto/web-flitto', statusSince: now - 2 * min }),
  mk('s3', '최가독', 'FE 설계 (가독성·재활용)', 3, 't1', 'working', 'Read'),
  mk('s4', '한리뷰', '코드 리뷰어', 4, 't1', 'waiting', '결재 대기: 파일 수정', {
    approvals: [{ id: 'a1', staffId: 's4', toolName: 'Edit', summary: '파일 수정: docs/specs/remote-protocol-v2.md', createdAt: now - 8 * min }],
    statusSince: now - 8 * min,
  }),
  mk('s5', '김기획', '기획자 (PM)', 5, 't2', 'idle', ''),
  mk('s6', '이디자', '디자이너', 6, 't3', 'waiting', '질문: 탭 순서', {
    approvals: [
      {
        id: 'a2',
        staffId: 's6',
        toolName: 'AskUserQuestion',
        summary: '아래 탭 순서를 어떻게 할까요?',
        createdAt: now - 5 * min,
        questions: [
          {
            question: '아래 탭 순서를 어떻게 할까요?',
            header: '탭',
            multiSelect: false,
            options: [
              { label: '사무실 먼저', description: 'PC 사이드바와 같은 순서' },
              { label: '결재함 먼저', description: '자주 쓰는 것 먼저' },
            ],
          },
        ],
      },
    ],
    statusSince: now - 5 * min,
  }),
  mk('s7', '오큐에이', 'QA', 7, 't1', 'error', '에뮬레이터 연결 실패', { statusSince: now - 3 * min }),
  mk('s8', '김버전', '버전관리·빌드', 8, 't1', 'idle', ''),
  mk('s9', '임안드', '안드로이드 개발자', 9, 't1', 'working', 'Bash'),
  mk('s10', '강백엔', '백엔드 개발자', 10, 't1', 'working', 'Edit'),
]

const snapshot = {
  staff,
  teams: [
    { id: 't1', name: '개발팀', color: '#4a7fe0', leadId: 's1', kind: 'hired', floor: 1 },
    // 층을 정하지 않은 팀은 레벨 층수에 나뉜다 (teamFloors)
    { id: 't2', name: '기획팀', color: '#e8925a', leadId: 's5', kind: 'hired' },
    { id: 't3', name: '디자인 팀', color: '#9b6ad6', leadId: 's6', kind: 'hired' },
  ],
  labs: [{ id: 'lab1', name: '클로드 오피스 전담 랩', color: '#58b07a', goal: '클로드 오피스를 계속해서 발전해 나가는 랩', cwd: '/Users/me/flitto/poc/claude-office', leadId: 's1', memberIds: staff.map((s) => s.id) }],
  company: companyFromXp(Number(params.get('xp')) || 5200),
  runs: [],
  tasks: [
    {
      id: 'k1',
      title: '안드로이드 1.1: PC 화면 그대로 옮기기',
      detail: '',
      status: 'doing',
      assigneeId: 's1',
      teamId: 't1',
      labId: 'lab1',
      result: '',
      createdAt: now - 86_400_000,
      updatedAt: now - 10 * min,
      plan: {
        spec: '## 목표\nPC 앱 전체를 폰·태블릿으로',
        subtasks: [
          { title: '프로토콜 v2', detail: '', assigneeId: 's8', assigneeName: '김버전' },
          { title: '폰 배치안', detail: '', assigneeId: 's6', assigneeName: '이디자' },
        ],
        status: 'waiting',
        feedback: '',
        isAggregating: false,
        proposedAt: now - 20 * min,
      },
    },
    { id: 'k2', title: '폰 배치안 (PC 화면 재배치)', detail: '', status: 'doing', assigneeId: 's6', teamId: 't3', labId: 'lab1', result: '', createdAt: now - 3600_000, updatedAt: now - 5 * min },
    { id: 'k3', title: 'PC 서버 v2 + SSE', detail: '', status: 'todo', assigneeId: 's10', teamId: 't1', labId: 'lab1', result: '', createdAt: now - 3600_000, updatedAt: now - 3600_000 },
    { id: 'k4', title: '화면 모바일 빌드·어댑터', detail: '', status: 'todo', assigneeId: null, teamId: 't1', labId: 'lab1', result: '', createdAt: now - 3600_000, updatedAt: now - 3600_000 },
    { id: 'k5', title: '원격 프로토콜 v2 규격', detail: '', status: 'review', assigneeId: 's8', teamId: 't1', labId: 'lab1', result: 'remote-protocol-v2.md 작성', createdAt: now - 7200_000, updatedAt: now - 30 * min, ...(params.get('focus') === '1' ? { artifacts: [FOCUS_ARTIFACT] } : {}) },
    { id: 'k6', title: '구조 설계: 모바일 빌드·브리지', detail: '', status: 'done', assigneeId: 's2', teamId: 't1', labId: 'lab1', result: '설계서 전달', createdAt: now - 7200_000, updatedAt: now - 40 * min },
  ],
  meetings: [
    {
      id: 'm1',
      topic: '클로드 오피스 안드로이드 앱 개발',
      participantIds: ['s1', 's5', 's6', 's8'],
      rounds: 2,
      status: 'done',
      messages: [{ staffId: 's5', name: '김기획', text: 'PC 앱을 그대로 옮기는 쪽으로 정리할게요.', ts: now - 86_400_000 }],
      summary: '- 원격 v2로 OfficeApi 전체 호출\n- 할 일: 폰 배치안',
      createdAt: now - 86_400_000,
      // 결정 카드 미리보기: 직접·위임·옛 위임(결정자 기록 없음)·회의 끝내기
      decisions: [
        { id: 'd1', askedBy: 's5', askedByName: '김기획', question: '폰 앱 첫 배포는 사내 테스트용 APK로만 할까요?', options: ['APK만', '스토어 비공개 트랙'], answer: 'APK만', kind: 'direct', decidedById: 'me', decidedByName: '대표', choice: 'APK만', decidedAt: now - 86_000_000, ts: now - 86_100_000 },
        { id: 'd2', askedBy: 's6', askedByName: '이디자', question: '폰 배치에서 하단 탭을 몇 개로 둘까요? 지금 PC 사이드바 메뉴는 9개인데, 폰에서는 자주 쓰는 4개(대시보드·결재함·단체방·업무 보드)만 탭에 두고 나머지는 "더 보기" 시트로 옮기는 안과, 5개(회의실 추가)로 두는 안이 있어요. 회의실은 주 1~2회 쓰지만 결정 요청이 오면 바로 들어가야 해서 고민입니다.', options: ['4개', '5개'], answer: '', kind: 'delegated', decidedById: 's1', decidedByName: '정리드', choice: '4개', reason: '결정 요청은 결재함에서 바로 답할 수 있어 회의실 탭이 없어도 된다', decidedAt: now - 85_900_000, ts: now - 86_050_000 },
        { id: 'd3', askedBy: 's8', askedByName: '강백엔', question: '원격 v2 서버는 PC 앱이 켜질 때 항상 열어 둘까요, 대표가 켰을 때만 열까요? 항상 열면 폰 연결이 바로 되지만 같은 네트워크의 다른 기기에서도 포트가 보입니다.', options: [], answer: '', ts: now - 86_000_000 },
        { id: 'd4', askedBy: 's5', askedByName: '김기획', question: '아이콘은 PC와 같게 할까요?', options: ['같게', '따로'], answer: '', endedByMeeting: true, ts: now - 85_800_000 },
      ],
    },
    {
      id: 'm2',
      topic: '회의·협업 흐름 개선',
      participantIds: ['s1', 's5', 's6'],
      rounds: 2,
      status: 'waiting',
      messages: [{ staffId: 's6', name: '이디자', text: '결정 카드 색을 상태별로 나눴어요. 하나만 정해 주세요.', ts: now - 3 * min }],
      summary: '',
      createdAt: now - 10 * min,
      decisions: [
        { id: 'd5', askedBy: 's6', askedByName: '이디자', question: '답하기 전 결정도 2줄로 접을까요? 접으면 결재함이 짧아지지만, 대표가 질문 전문을 안 보고 답할 수 있어요. 펼친 채로 두면 길어도 한 번에 읽고 답할 수 있습니다. 답한 결정은 어느 쪽이든 2줄로 접어요.', options: ['펼친 채로', '접기'], answer: null, ts: now - 2 * min },
      ],
    },
  ],
  schedules: [{ id: 'sc1', staffId: 's1', label: '출근 브리핑', time: '09:00', weekdays: [1, 2, 3, 4, 5], instruction: '어제 한 일과 오늘 할 일을 정리해 주세요', enabled: true, lastRunDate: null }],
  // ?tut=1: PC에서 업무 연습이 진행 중인 상태 (휴대폰에는 안내가 뜨지 않아야 한다) · ?onb=0: 처음 안내를 마치기 전 · ?hints=1: 처음 힌트를 아직 안 본 상태
  ...(params.get('tut') === '1'
    ? { tutorial: { scenario: 'task' as const, step: 'x1', stepAt: now, hint: null, note: null, until: null, view: null, waitMs: null, completed: [], reward: 0, hasPractice: true, cast: null, taskId: null, meetingId: null, chatRoom: null } }
    : {}),
  life: { talks: [], words: [], ask: null, done: [] },
  settings: { ...DEFAULT_SETTINGS, isOnboarded: params.get('onb') !== '0', ...(params.get('hints') === '1' ? { seenHints: [] } : {}), tokenBudget: { day: 2_000_000, week: 10_000_000, month: 30_000_000 }, isWorkMode: params.get('work') === '1', ...(params.get('mode') ? sanitizeUi({ uiMode: params.get('mode') }) : {}) },
  monthCostUsd: 31.2,
  planUsage: [
    { type: 'five_hour', percent: 42, resetsAt: now + 2 * 3600_000, status: 'allowed', updatedAt: now - 5 * min },
    { type: 'seven_day', percent: 63, resetsAt: now + 3 * 86_400_000, status: 'allowed', updatedAt: now - 5 * min },
  ],
  // ?rw=1이면 아래에서 요금제 한도 보류 예시를 넣는다
  planHold: undefined as OfficeSnapshot['planHold'],
  funds: 128_400_000,
  shop:
    params.get('decor') === '1'
      ? {
          owned: { 'prop-printer': 1, 'prop-plant': 2, desk: 2, chair: 3, 'lv-folding-desk': 4, 'lv-folding-chair': 4, 'lv-fridge': 1, 'sofa-green': 1, bookshelf: 2, 'rug-round': 1, foosball: 1, 'beanbag-blue': 2, aquarium: 1 },
          surfaces: {},
          placed: [],
          grid: [
            { uid: 'g1', itemId: 'prop-printer', floor: 1, gx: 0, gy: 5, rot: 0 },
            { uid: 'g2', itemId: 'prop-plant', floor: 1, gx: 0, gy: 9, rot: 0 },
            { uid: 'g3', itemId: 'sofa-green', floor: 1, gx: 2, gy: 10, rot: 0 },
            { uid: 'g4', itemId: 'aquarium', floor: 1, gx: 7, gy: 10, rot: 0 },
          ],
          gear: {},
          schema: 2,
        }
      : { owned: {}, surfaces: {}, placed: [], grid: [], gear: {} },
  claimable: 2,
  // auto=1: 자동결재 중 (2시간 30분 남음)
  autoApprove:
    params.get('auto') === '1'
      ? { config: { mode: 'hours', until: now + 150 * min }, isActive: true, endsAt: now + 150 * min, startsAt: null, counts: { edit: 3, command: 2, other: 0, answered: 1 } }
      : { config: { mode: 'off' }, isActive: false, endsAt: null, startsAt: null, counts: { edit: 0, command: 0, other: 0, answered: 0 } },
  // 비서 화면 미리보기 (확인 카드·첨삭 카드)
  secretary: {
    isBusy: false,
    activity: '',
    usageTodayTokens: 48_300,
    isLimited: false,
    messages: [
      { id: 1, ts: now - 4 * min, role: 'me', text: '개발팀 만들고 프론트 개발자 한 명 뽑아서 넣어 줘' },
      {
        id: 2,
        ts: now - 4 * min,
        role: 'secretary',
        text: '',
        card: {
          id: 'c1',
          kind: 'confirm',
          title: '이렇게 할까요?',
          risk: 'normal',
          status: 'pending',
          createdAt: now - 60_000,
          warnings: ['작업 폴더는 "지정 없음"이에요. 지시한 프로젝트로 가서 일해요.'],
          steps: [
            { method: 'createTeam', label: '팀 만들기 — 개발팀', detail: '이름: 개발팀', args: ['개발팀', '#4a7fe0'], status: 'pending', editable: { 이름: '개발팀' } },
            { method: 'hire', label: '직원 추가 — 김프론트', detail: '직무: 프론트엔드 개발 · 성능 등급: Opus 5.5 · 팀: 1번에서 만든 것 · 작업 폴더: 지정 없음', args: [{}], status: 'pending', editable: { 이름: '김프론트', 직무: '프론트엔드 개발', '작업 폴더': '', 엔진: 'claude', 모델: 'opus' } },
          ],
        },
      },
      { id: 3, ts: now - 4 * min, role: 'secretary', text: '두 단계를 확인 카드로 만들었어요. 이렇게 할까요? [실행]을 눌러야 진행돼요.\n\n[조직도 열기](#view=org)', tokens: 21_400 },
      { id: 4, ts: now - 2 * min, role: 'me', text: '오큐에이 업무 지침 좀 다듬어 줘' },
      {
        id: 5,
        ts: now - 2 * min,
        role: 'secretary',
        text: '',
        card: {
          id: 'c2',
          kind: 'edit',
          title: '오큐에이 업무 지침 다듬기',
          risk: 'normal',
          status: 'pending',
          createdAt: now - 60_000,
          warnings: [],
          steps: [{ method: 'updateStaff', label: '직원 정보 바꾸기 — 오큐에이 업무 지침', detail: '', args: [], status: 'pending' }],
          edit: { targetLabel: '오큐에이 업무 지침', original: 'qa를 한다.\n버그 찾으면 보고 한다.\n보고는 너무 길지 않게.', revised: '당신은 QA 담당이에요.\n버그를 찾으면 재현 순서와 함께 보고해요.\n보고는 세 줄 안으로 써요.', reasons: ['역할을 먼저 밝혔어요', '재현 순서를 넣었어요', '보고 길이를 정했어요'] },
        },
      },
    ],
  },
} as unknown as OfficeSnapshot
// 캡처용: lang=ko(화면 언어만 한국어) · tips=0(한 번만 보이는 안내 끄기)
if (params.get('lang')) snapshot.settings = { ...snapshot.settings, language: params.get('lang') as Lang }
if (params.get('tips') === '0') snapshot.settings = { ...snapshot.settings, isHintsOff: true }
// guide=decision(결재 생긴 적 있음)|resume(휴대폰 2단계까지)|resumepc(다른 PC 3단계까지)|connected(휴대폰 연결됨)|snooze1(나중에 8일 전)|snooze1new(방금)|snooze2
{
  const g = params.get('guide')
  const day = 86_400_000
  const base = { ...DEFAULT_SETTINGS.connectGuide, card: { ...DEFAULT_SETTINGS.connectGuide.card, hasSeenDecision: g !== null } }
  const guides: Record<string, typeof base> = {
    decision: base,
    resume: { ...base, draft: { target: 'phone', direction: null, method: 'tailscale', doneStep: 2, updatedAt: Date.now() - 3_600_000 } },
    resumepc: { ...base, draft: { target: 'pc', direction: 'out', method: 'tailscale', doneStep: 3, updatedAt: Date.now() - 3_600_000 } },
    connected: { ...base, connected: ['phone'] },
    snooze1: { ...base, card: { ...base.card, snoozedAt: [Date.now() - 8 * day] } },
    snooze1new: { ...base, card: { ...base.card, snoozedAt: [Date.now() - 60_000] } },
    snooze2: { ...base, card: { ...base.card, snoozedAt: [Date.now() - 9 * day, Date.now() - 2 * day] } },
  }
  if (g && guides[g]) snapshot.settings = { ...snapshot.settings, connectGuide: guides[g] }
}

// 시안 대조 촬영용 상태 (compare-stage3)
// many=1: 매뉴얼·팀·예약이 많은 회사 · know=1: 지식 · files=1: 직원이 바꾼 파일 · upd=1: 새 버전 있음 · calm=1: 기다리는 일 없음(사무실 지도 먼저)
const isMany = params.get('many') === '1'
const DEMO_MANUAL_NAMES = ['출시 준비', '화면 검토', '주간 매출 요약', '고객 안내 메일 쓰기', '회의록 정리', '버그 재현 기록', '번역 검수', '디자인 시안 비교', '배포 전 점검', '월간 보고서', '신규 직원 안내', '자료 조사 요약', '경쟁사 살펴보기', '설문 결과 정리', '공지 글 쓰기', '일정 조율', '견적서 만들기', '계약서 읽기', '데이터 백업 확인', '접근성 점검']
const DEMO_MORE_MANUALS = DEMO_MANUAL_NAMES.map((title, i) => ({
  name: `demo-${i + 1}`,
  title,
  description: `${title}을 순서대로 해요`,
  kind: i % 3 === 0 ? 'process' : 'personal',
  scope: 'user',
  projectDir: null,
  path: `/m/${i}`,
  body: '',
  steps: [],
  updatedAt: now - i * 3 * 3600_000,
}))
if (isMany) {
  // 여러 명 업무는 팀이, 한 명 업무는 직원이 쓴다 — 끝 두 개는 아무도 안 씀
  const used = DEMO_MORE_MANUALS.slice(0, -2)
  const teamNames = ['마케팅팀', '고객 응대 팀', '데이터 팀', '번역 팀', '영업팀', '운영팀', '콘텐츠 팀', '리서치 팀', '보안 팀']
  snapshot.teams = [
    ...snapshot.teams.map((tm, i) => ({ ...tm, manuals: used.filter((m, j) => m.kind === 'process' && j % 3 === i).map((m) => m.name) })),
    ...teamNames.map((name, i) => ({ id: `tm${i}`, name, color: ['#4a7fe0', '#e8925a', '#9b6ad6', '#58b07a'][i % 4], leadId: i % 4 === 3 ? null : staff[i % staff.length].id, kind: 'hired' })),
  ] as unknown as OfficeSnapshot['teams']
  staff.forEach((s, i) => {
    s.equipment = { ...s.equipment, skills: used.filter((m, j) => m.kind === 'personal' && j % staff.length === i).map((m) => m.name) }
  })
  const label = ['퇴근 보고', '서버 로그 점검', '주간 매출 요약', '고객 문의 정리', '경쟁사 소식 모으기', '백업 확인', '번역 검수', '월간 보고서', '공지 글 초안', '접근성 점검']
  snapshot.schedules = [
    ...snapshot.schedules,
    ...label.map((l, i) => ({
      id: `sc${i + 2}`,
      staffId: staff[(i * 3 + 1) % staff.length].id,
      label: l,
      time: `${String(10 + (i % 9)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`,
      weekdays: i === 1 ? [0, 1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5],
      instruction: `${l}을 해 주세요`,
      enabled: i % 4 !== 3,
      lastRunDate: null,
      ...(i === 2 ? { lastRun: { id: `sc${i + 2}-r`, scheduleId: `sc${i + 2}`, staffId: staff[7].id, date: new Date(now).toISOString().slice(0, 10), trigger: 'auto', startedAt: now - 3 * 3600_000, endedAt: now - 3 * 3600_000 + min, result: 'failed', reason: 'error', detail: 'AI 연결이 끊겨 멈췄어요' } } : {}),
    })),
  ] as OfficeSnapshot['schedules']
}
if (params.get('calm') === '1')
  staff.forEach((s) => {
    s.approvals = []
    if (s.status === 'waiting' || s.status === 'error') Object.assign(s, { status: 'idle', activity: '' })
  })
// ?send=long|form: s4가 브라우저로 보낼 글 결재 하나 (결재 카드의 '보낼 글 전문' 확인 — long은 2,000자 초과 접기, form은 칸 이름·값)
const sendMode = params.get('send')
if (sendMode) {
  const tool = `${BROWSER_TOOL_PREFIX}${sendMode === 'form' ? 'browser_fill_form' : 'browser_type'}`
  const letter = '안녕하세요, 12월 8일에 주문한 머그컵이 깨진 채로 도착해 교환을 부탁드립니다.\n\n상자는 멀쩡했지만 안쪽 완충재가 없었고 손잡이가 떨어져 있었습니다. 사진을 함께 올립니다.\n같은 색으로 교환이 어려우면 환불도 괜찮습니다.\n\n'
  const input: Record<string, unknown> =
    sendMode === 'form'
      ? { fields: [{ name: '이름', value: '김대표' }, { name: '주문 번호', value: 'A-20261208-102' }, { name: '문의 내용', value: letter.trim() }, { name: '비밀번호', value: 'preview-1234' }] }
      : { element: '문의 내용', text: sendMode === 'long' ? letter.repeat(20) : letter.trim(), submit: true }
  const s4 = staff.find((s) => s.id === 's4')!
  Object.assign(s4, { status: 'waiting', approvals: [{ id: 'send1', staffId: 's4', toolName: tool, summary: JSON.stringify(input).slice(0, 80), effectI18n: effectOf(tool, input) ?? undefined, sendText: sendTextOf(tool, input), createdAt: now - 3 * min }] })
}
const MEMO_LINES = ['금요일 쉼 고객한테 알려야함 메일로', '월요일 9시 다시 염, 전화도 쉼', '첨부 pdf 있음', '택배 발송은 월요일부터', '단골 고객은 문자로도', '블로그 공지도 올릴지?', '교환 환불 접수 월요일', '네이버 톡톡 자동응답 바꾸기', '가게 문 앞 안내문 붙이기', '직원 출근 안 함']
const MEMO_NOTE = { id: 'n1', title: '금요일 휴무 공지', lines: MEMO_LINES.slice(0, params.get('memo') === 'long' ? 10 : 3).map((text, i) => ({ id: `l${i + 1}`, kind: 'text', indent: 0, text })), version: 1, createdAt: now - 3600_000, updatedAt: now - 600_000, deletedAt: null }
// ?ask=1|two: 김기획(s5)이 묻는 질문 (폰 사무실 느낌표 → 답하는 판, 시안 3번). two면 두 건
if (params.get('ask')) {
  staff.forEach((s) => {
    s.approvals = []
    if (s.status === 'waiting' || s.status === 'error') Object.assign(s, { status: 'idle', activity: '' })
  })
  const k = staff.find((s) => s.id === 's5')!
  const q = (id: string, question: string, options: string[], ago: number) => ({ id, staffId: 's5', toolName: 'AskUserQuestion', summary: question, createdAt: now - ago * min, questions: [{ question, header: '휴무 안내문', multiSelect: false, options: options.map((label) => ({ label, description: '' })) }] })
  Object.assign(k, { status: 'waiting', activity: '질문: 다시 여는 날', statusSince: now - 11 * min, approvals: [q('q1', '다시 여는 날이 언제인가요?', ['월요일 오전 9시', '월요일 오후 1시'], 11), ...(params.get('ask') === 'two' ? [q('q2', '전화 상담도 쉬나요?', ['네, 쉬어요', '전화는 받아요'], 9)] : [])] })
}
// ?mail=1|many|unknown|empty: s4가 고객에게 보낼 메일 결재 하나 (폰 결재 상세 — 받는 사람·본문·첨부 풀어 보기, 받는 사람 미확인이면 허락 잠금)
//   결재 막힘 시험: many201 받는 사람 201명(목록은 200개로 잘림, 허락 막힘) · edge200 딱 200명(안 잘림, 허락 가능)
//   · attach51 받는 사람 3명 + 첨부 51개(막힘) · bodycut 받는 사람 2명 + 본문 20,001자 이상(막힘) · cc201 받는 사람 1명 + 참조 201명(막힘)
const mailMode = params.get('mail')
if (mailMode) {
  const tool = 'mcp__gmail__send_email'
  const people = ['김하나 <hana@example.com>', '이봄 <bom@example.com>', '박산 <san@example.com>']
  const guestsUpTo = (n: number) => {
    for (let i = people.length + 1; i <= n; i++) people.push(`고객${i} <guest${i}@example.com>`)
  }
  if (mailMode === 'many') guestsUpTo(32)
  if (mailMode === 'many201') guestsUpTo(201)
  if (mailMode === 'edge200') guestsUpTo(200)
  const notice = { subject: '금요일 하루 쉬어 갑니다', body: '안녕하세요. 다온상점입니다.\n이번 금요일은 하루 쉬어 갑니다. 방문과 전화 상담이 어려우니 이용에 참고해 주세요.\n남겨 주신 문의는 월요일 오전 9시부터 차례로 답해 드리겠습니다. 감사합니다.', attachments: ['/Users/me/Documents/금요일 휴무 안내.pdf'] }
  const longBody = () => {
    let s = '안녕하세요. 다온상점입니다.\n올해 주문해 주신 내역을 한 번에 정리해 보내 드립니다. 영수증이 필요하시면 이 메일을 그대로 쓰셔도 됩니다.\n\n'
    for (let i = 1; s.length <= 20_000; i++) s += `${i}. ${(i % 12) + 1}월 ${(i % 28) + 1}일 주문 — 머그컵 ${(i % 3) + 1}개, 드립백 커피 ${(i % 5) + 2}봉, 배송비 3,000원 (주문 번호 A-2026-${String(i).padStart(4, '0')})\n`
    return `${s}\n한 해 동안 고맙습니다. 내년에도 잘 부탁드립니다.`
  }
  const input: Record<string, unknown> =
    mailMode === 'unknown'
      ? { message: { headers: '읽을 수 없는 형식' } }
      : mailMode === 'empty'
        ? { to: people }
        : mailMode === 'attach51'
          ? { to: people, subject: '12월 주문 확인서 보내 드립니다', body: '안녕하세요. 다온상점입니다.\n12월에 받은 주문의 확인서를 한 건씩 PDF로 붙였습니다. 정산하실 때 참고해 주세요.\n빠진 주문이 있으면 이 메일에 답장으로 알려 주세요.', attachments: Array.from({ length: 51 }, (_, i) => `/Users/me/Documents/주문 확인서/12월 주문 확인서 ${String(i + 1).padStart(2, '0')}.pdf`) }
          : mailMode === 'bodycut'
            ? { to: people.slice(0, 2), subject: '올해 주문 내역 정리해 보내 드려요', body: longBody() }
            : mailMode === 'cc201'
              ? { to: people.slice(0, 1), cc: Array.from({ length: 201 }, (_, i) => `거래처${i + 1} <partner${i + 1}@example.com>`), subject: '연말 휴무 일정 함께 알려 드립니다', body: '안녕하세요. 다온상점입니다.\n12월 31일부터 1월 2일까지 쉬어 갑니다. 그 사이 들어온 발주는 1월 3일에 차례로 확인하겠습니다.\n거래처 여러분께도 같은 내용을 참조로 함께 보냅니다. 감사합니다.' }
              : { to: people, ...notice }
  const s4 = staff.find((s) => s.id === 's4')!
  Object.assign(s4, { status: 'waiting', approvals: [{ id: 'mail1', staffId: 's4', toolName: tool, summary: JSON.stringify(input).slice(0, 80), effectI18n: effectOf(tool, input) ?? undefined, detail: approvalDetailOf(tool, input) ?? undefined, createdAt: now - 3 * min }] })
}
// ?sres=1|many: 예약 결과가 처리 대기에 (1: 끝남 1건 · many: 끝남 3·실패 1·놓침 1)
const sresMode = params.get('sres')
if (sresMode) {
  const at = (h: number, m: number) => new Date(new Date(now).setHours(h, m, 0, 0)).getTime()
  const one: ScheduleResultItem[] = [{ runId: 'sr1', scheduleId: 'sc2', label: '휴무 안내 메일 정리', staffId: 's8', kind: 'done', at: at(7, 0), detail: '초안을 정리했어요. 보내지 않았어요.' }]
  snapshot.scheduleResults =
    sresMode === 'many'
      ? [
          ...one,
          { runId: 'sr2', scheduleId: 'sc3', label: '주간 매출 정리', staffId: 's8', kind: 'done', at: at(6, 30), detail: '' },
          { runId: 'sr3', scheduleId: 'sc4', label: '리뷰 답글 초안', staffId: 's6', kind: 'done', at: at(6, 0), detail: '' },
          { runId: 'sr4', scheduleId: 'sc5', label: '재고 확인', staffId: 's2', kind: 'failed', at: at(5, 0), detail: 'AI 연결이 끊겨 멈췄어요' },
          { runId: 'sr5', scheduleId: 'sc6', label: '아침 뉴스 요약', staffId: 's3', kind: 'missed', at: at(4, 0), detail: '' },
        ]
      : one
}
// ?fresh=1: 업무 0건(오늘의 업무 빈 화면 + 업무 예시 카드) · ?nostaff=1: 직원도 0명 (2.0 새 기능 업무 예시 모음)
if (params.get('fresh') === '1' || params.get('nostaff') === '1') {
  snapshot.tasks = []
  snapshot.meetings = []
  staff.forEach((s) => Object.assign(s, { approvals: [], status: 'idle', activity: '' }))
  if (params.get('nostaff') === '1') snapshot.staff = snapshot.staff.filter((s) => s.kind !== 'hired')
}
// ?suggest=1: 예시 칸에 기록에서 뽑은 제안 · ?suggest=long: 아주 긴 제안(띄어쓰기 있는·없는 글)과 짧은 제안 · ?suggest=none: 제안이 없어 칸을 숨긴 모습 (없으면 고정 예시)
const suggestMode = params.get('suggest')
if (suggestMode) {
  const items: Suggestion[] = [
    { key: 'a', kind: 'stuck', title: '반품 문의 답장 쓰기', staffId: 's2' },
    { key: 'b', kind: 'repeat', title: '주간 매출 보고서 정리', staffId: 's3', instruction: '주간 매출 보고서 정리. 상품별로 표를 만들어 주세요' },
    { key: 'c', kind: 'next', title: '지난달 판매 순위 정리', staffId: 's4' },
  ]
  const longItems: Suggestion[] = [
    { key: 'l1', kind: 'repeat', title: '싹 다 개선하는데 그전에 시안 전부 만들어서 나 보여줘 그리고 고른 안으로 PC와 휴대폰 화면을 모두 맞춰 줘', staffId: 's1' },
    { key: 'l2', kind: 'repeat', title: 'https://example.com/' + 'verylongaddress'.repeat(8), staffId: 's1' },
    { key: 'l3', kind: 'repeat', title: '최신 코드 받기', staffId: 's1' },
  ]
  Object.assign(snapshot, { suggest: { isFirst: false, items: suggestMode === 'none' ? [] : suggestMode === 'long' ? longItems : items } })
}
// ?capa=: 직원 둘을 GPT 직원으로 (서비스 연결의 GPT 직원 막기·안내 확인, 백엔드 R4)
if (params.get('capa')) staff.filter((x) => x.id === 's4' || x.id === 's9').forEach((x) => Object.assign(x, { provider: 'codex' }))
// ?doc=1: 검토 대기 k5에 직원이 만든 문서 3개 (문서로 받기 화면 확인, 2.0 새 기능) — 미리보기는 impl.docPreview. 보고·결과물에도 같은 문서 항목 하나
let DOC_GALLERY: GalleryEntry[] = []
if (params.get('doc') === '1') {
  const f = (id: string, name: string, size: number) => ({ id, name, path: `/Users/me/out/${name}`, mime: '', size })
  const docs = [f('d1', '3분기-매출-정리.xlsx', 48 * 1024), f('d2', '3분기-매출-보고서.docx', 120 * 1024), f('d3', '3분기-보고-발표.pptx', 2.4 * 1024 * 1024)]
  const result = '7~9월 판매 내역을 엑셀 표로 정리하고, 그 내용으로 보고서와 발표 자료를 만들었어요.'
  snapshot.tasks = snapshot.tasks.map((x) => (x.id === 'k5' ? { ...x, title: '3분기 매출 정리와 보고 자료', result, resultFiles: docs } : x))
  DOC_GALLERY = [{ id: 'k5', title: '3분기 매출 정리와 보고 자료', staffId: 's8', staffName: staff.find((x) => x.id === 's8')?.name ?? '', teamId: 't1', labId: 'lab1', summary: result, body: result, links: [], images: [], docs, files: [], finishedAt: now - 30 * min, startedAt: now - 7200_000, origin: 'owner' }]
}
// ?fault=A~J: 오큐에이(s7)가 고장으로 멈춤 + 업무 k3를 맡았다 실패 (고장 도우미 화면 확인, 2.0 새 기능). 점검 결과는 아래 impl.faultCheck
const FAULT_KIND = params.get('fault') as StaffFault['kind'] | null
if (FAULT_KIND) {
  const FAULT_ACTIONS: Record<string, StaffFault['actions']> = { A: ['relogin', 'later'], B: ['autoRetryAt', 'switchProvider', 'later'], C: ['check', 'restart'], D: ['restart', 'check', 'report'], E: ['install', 'check', 'report'], F: ['install'], G: ['releaseBrowserLock', 'later'], H: ['reloadWindow'], I: ['relogin', 'disconnect'], J: ['restart', 'check', 'report'] }
  const s7 = staff.find((s) => s.id === 's7')!
  const fault: StaffFault = { kind: FAULT_KIND, code: 'preview', actions: FAULT_ACTIONS[FAULT_KIND] ?? [], params: FAULT_KIND === 'D' ? { exitCode: '1073807364' } : FAULT_KIND === 'I' ? { serviceId: 'notion' } : {}, lastLines: 'Error: process exited (code 1073807364)\n    at ChildProcess.<anonymous> (/Users/***/codex.js:213)', at: now - 12 * min, count: params.get('repeat') === '1' ? 3 : 1 }
  Object.assign(s7, { status: 'error', activity: '', fault })
  snapshot.tasks = snapshot.tasks.map((x) => (x.id === 'k3' ? { ...x, assigneeId: 's7', status: 'todo', failure: { at: now - 12 * min, reason: codexExitText({ exitCode: 1073807364 }) } } : x))
}
// ?errs=1: 오류 원문이 [자세히]로 접히는지 확인 (쉬운 말 다듬기 12-10) — k3 실패(엔진 원문) · k4 매뉴얼 2단계 실패 · 비서 확인/다듬기 카드 실패 · 깨진 매뉴얼 · 지식 불러오기 실패 · 문서 d3 너무 큼(?doc=1과 함께)
//   · 완전 자율 끄기 실패(휴대폰은 끄기만 되므로 완전 자율 켜진 채로 시작) · 사람 바꾸기 저장 실패(updateTeam 리더·updateLab 사람)
//   · 짝 코드(peerPairStart·peerPairConnect)·새 휴대폰 허락(remoteDecideDevice) 실패 — 이 셋은 PC 화면 전용이라 휴대폰 미리보기에는 창이 없다(가짜 함수만 던진다)
const isErrs = params.get('errs') === '1'
if (isErrs) {
  snapshot.autoApprove = { ...snapshot.autoApprove, config: { mode: 'full' }, isActive: true }
  const raw = 'Error: spawn codex ENOENT (exit code 1073807364)'
  snapshot.tasks = snapshot.tasks.map((x) =>
    x.id === 'k3' ? { ...x, assigneeId: 's7', status: 'todo', failure: { at: now - 12 * min, reason: raw } } : x.id === 'k4' ? { ...x, assigneeId: 's3', status: 'todo', failure: { at: now - 6 * min, reason: 'Request failed with status code 529 (overloaded_error)' } } : x,
  )
  const step = (id: string, title: string) => ({ id, title, role: '', instruction: '', needsMyCheck: false, onRevise: null, maxLoops: 0 })
  snapshot.runs = [
    { id: 'run1', manualName: 'work-flow', manualTitle: '', steps: [step('p1', '기획'), step('p2', '디자인'), step('p3', '개발')], scope: { kind: 'lab', id: 'lab1', name: '' }, input: '', taskId: 'k4', status: 'failed', stepIndex: 1, currentStaffId: null, history: [{ stepId: 'p1', staffId: 's3', staffName: '최가독', output: '', verdict: 'done', ts: now - 20 * min }], loops: {}, pendingOutput: '', failReason: 'Request failed with status code 529 (overloaded_error)', createdAt: now - 30 * min, updatedAt: now - 6 * min },
  ] as unknown as OfficeSnapshot['runs']
  const sec = snapshot.secretary!
  snapshot.secretary = {
    ...sec,
    messages: sec.messages.map((m) =>
      m.card?.id === 'c1'
        ? { ...m, card: { ...m.card, status: 'failed', steps: m.card.steps.map((s, i) => ({ ...s, status: i === 0 ? 'done' : 'failed', ...(i === 1 ? { error: "TypeError: Cannot read properties of undefined (reading 'teamId')" } : {}) })) } }
        : m.card?.id === 'c2'
          ? { ...m, card: { ...m.card, status: 'failed', steps: m.card.steps.map((s) => ({ ...s, status: 'failed', error: 'SQLITE_BUSY: database is locked' })) } }
          : m,
    ),
  } as unknown as OfficeSnapshot['secretary']
}
// ?order=1: 결재 카드 순서 안내 (76절) — k1 기획의 첫 단계 담당(김버전)이 다른 업무를 하는 중 + 고쳐 다시 올린 계획
if (params.get('order') === '1') {
  const s8 = staff.find((s) => s.id === 's8')
  if (s8) Object.assign(s8, { status: 'working', activity: '원격 프로토콜 v2 규격 쓰는 중' })
  snapshot.tasks = snapshot.tasks.map((x) => (x.id === 'k5' ? { ...x, status: 'doing' } : x.id === 'k1' && x.plan ? { ...x, plan: { ...x.plan, isRevision: true } } : x))
}
const DEMO_KNOWLEDGE: KnowledgeEntry[] = [
  { id: 'kn1', kind: 'decision', title: '환불 문구는 법무 확인 뒤에 쓴다', body: '환불 안내 글은 법무팀 확인을 받은 문구만 써요. 새 문구가 필요하면 결재함에 먼저 올려요.', tags: ['환불', '고객안내', '법무'], staffId: null, staffName: '', docPath: '/Users/me/문서/회사 문서/환불 정책 2026.pdf', createdAt: now - 3 * 86_400_000, updatedAt: now - 2 * 3600_000 },
  { id: 'kn2', kind: 'feedback', title: '환불 안내 메일은 첫 줄에 결론부터', body: '첫 줄에 환불 여부, 둘째 줄에 날짜, 셋째 줄에 다음 할 일을 써요.', tags: ['환불', '메일'], staffId: null, staffName: '', docPath: null, createdAt: now - 4 * 86_400_000, updatedAt: now - 5 * 3600_000 },
  { id: 'kn3', kind: 'learning', title: '환불 문의는 월요일 오전에 몰린다', body: '월요일 9~11시에 문의가 평소의 세 배예요. 이때는 답장 초안을 미리 준비해요.', tags: ['환불', '고객'], staffId: 's2', staffName: '박패턴', docPath: null, createdAt: now - 5 * 86_400_000, updatedAt: now - 86_400_000 },
  { id: 'kn4', kind: 'decision', title: '부분 환불은 대표 승인 뒤 처리', body: '부분 환불은 금액과 이유를 적어 결재함에 올려요.', tags: ['환불', '결재'], staffId: null, staffName: '', docPath: null, createdAt: now - 6 * 86_400_000, updatedAt: now - 2 * 86_400_000 },
  { id: 'kn5', kind: 'feedback', title: '폰 화면 글자는 너무 작게 줄이지 않기', body: '16px 아래로 줄이지 말고 줄을 바꿔요.', tags: ['디자인'], staffId: 's6', staffName: '이디자', docPath: null, createdAt: now - 7 * 86_400_000, updatedAt: now - 3 * 86_400_000 },
  { id: 'kn6', kind: 'learning', title: '서버 로그는 오류 종류별로 먼저 센다', body: '종류별로 세면 어디부터 고칠지 바로 보여요.', tags: ['서버', '로그'], staffId: 's10', staffName: '강백엔', docPath: '/Users/me/docs/로그-보는-법.md', createdAt: now - 9 * 86_400_000, updatedAt: now - 4 * 86_400_000 },
]
const DEMO_CHANGED_FILES = [
  ...['src/pay/checkout.ts', 'src/pay/receipt.tsx', 'src/pay/i18n/en.json', 'docs/pay.md', 'src/pay/status.ts', 'src/pay/error.ts', 'assets/receipt.png', 'src/pay/api.ts', 'src/pay/old.ts'].map((path, i) => ({ path, status: i === 8 ? 'D' : i < 3 ? 'A' : 'M', additions: 12 + i * 7, deletions: i * 3 })),
  ...Array.from({ length: 39 }, (_, i) => ({ path: `src/pay/parts/part${i + 1}.tsx`, status: 'M', additions: 4 + (i % 9), deletions: i % 5 })),
]
const DEMO_NEWS = ['첫 화면이 오늘의 업무로 바뀌었어요', '결과는 보고·결과물 한곳에', '버튼 이름을 맞췄어요', '폰에서 결재가 더 쉬워졌어요', '고친 문제 12개']
if (params.get('upd') === '1') {
  const rel = (version: string, daysAgo: number, n: number) => ({ version, date: new Date(now - daysAgo * 86_400_000).toISOString().slice(0, 10), note: '', sections: [{ kind: 'feature', title: '새 기능', body: DEMO_NEWS.slice(0, n).map((x) => `- ${x}`).join('\n') }] })
  const releases = [rel('1.11.0', 2, 5), rel('1.10.5', 4, 3), rel('1.10.4', 5, 3), rel('1.10.3', 6, 2), rel('1.10.2', 7, 2)]
  const status = { current: APP_VERSION, state: 'available', latest: { version: '1.11.0', notes: '' }, skippedVersion: null, checkedAt: now - 5 * min, canInstall: true, isWinZip: false, install: { phase: 'idle', progress: null, receivedBytes: null, totalBytes: 77 * 1024 * 1024, isCanceled: false, installError: null }, news: { releases, isCut: false } }
  const fake = async () => status
  ;(window as unknown as { officeUpdate: unknown }).officeUpdate = { status: fake, check: fake, download: async () => {}, install: fake, cancelInstall: fake, skip: fake, onStatus: () => () => {} }
}

// ?rw=1: 전체 방의 진행 중 기획 (승인됨·하위 4개 중 2개 완료·개요 있음) — '이 방의 업무' [업무 개요]·[멈추기]·[이어서 진행]·[그만두기] 확인용
if (params.get('rw') === '1') {
  const kid = (id: string, title: string, assigneeId: string, status: 'done' | 'doing' | 'todo') => ({ id, title, detail: '', status, assigneeId, teamId: 't1', labId: null, parentId: 'rw', result: status === 'done' ? '완료' : '', createdAt: now - 20 * 3600_000, updatedAt: now - 30 * min })
  snapshot.tasks = [
    {
      id: 'rw',
      title: '사무실만 봐도 일이 보이게 — 애니메이션 4종 실제 앱에 넣기',
      detail: '',
      status: 'doing',
      assigneeId: 's1',
      teamId: 't1',
      labId: null,
      result: '',
      createdAt: now - 26 * 3600_000,
      updatedAt: now - 10 * min,
      fromChat: { room: null, chatId: 100 },
      plan: {
        spec: '## 목표\n움직임 4종',
        subtasks: [],
        status: 'approved',
        feedback: '',
        isAggregating: false,
        proposedAt: now - 25 * 3600_000,
        childIds: ['rw1', 'rw2', 'rw3', 'rw4'],
        overview: {
          summary: '사무실 화면에 일하는 모습을 보여 주는 움직임 4가지를 넣어요.',
          why: '사무실 지도만 봐도 누가 무슨 일을 하는지, 누가 대표를 기다리는지 알 수 있어요.',
          decided: '서류 전달, 결재 대기 줄, 모니터 화면 구분, 팀 완료 축하를 모두 만들기로 했어요.',
        },
      },
    },
    kid('rw1', '서류 전달 움직임', 's6', 'done'),
    kid('rw2', '결재 대기 줄', 's6', 'done'),
    kid('rw3', '모니터 화면 구분', 's9', 'doing'),
    kid('rw4', '팀 완료 축하', 's10', 'todo'),
    ...snapshot.tasks.filter((x) => x.id !== 'k1'),
  ] as typeof snapshot.tasks
  // 요금제 한도 보류 예시 (feedback-1210 hold-A): '팀 완료 축하'가 한도로 보류돼 강백엔은 쉬는 중 — 시작은 오늘 오후 6:30 (지났으면 지금부터 2시간 뒤)
  const sixThirty = new Date(now).setHours(18, 30, 0, 0)
  const resumeAt = sixThirty > now ? sixThirty : now + 2 * 3600_000
  snapshot.planHold = { isHeld: true, resumeAt, type: 'five_hour', percent: 96, items: [{ kind: 'task', id: 'rw4', label: '팀 완료 축하', staffId: 's10', heldAt: now - 20 * min, resumeAt }] }
  snapshot.planUsage = [{ type: 'five_hour', percent: 96, resetsAt: resumeAt, status: 'allowed_warning', updatedAt: now - 5 * min }, ...snapshot.planUsage.filter((u) => u.type !== 'five_hour')] as OfficeSnapshot['planUsage']
  Object.assign(staff.find((x) => x.id === 's10')!, { status: 'idle', activity: '', statusSince: now - 20 * min })
  // 최근 안내(사용량 화면) — 화면 위 한 줄은 이 기기의 본 번호(localStorage office:noticeSeen:<PC>)가 이보다 작을 때 뜬다
  snapshot.notices = [
    { id: now - 26 * 60 * min, at: now - 26 * 60 * min, kind: 'autoDone', title: '자리 비운 동안 대신 처리했어요', body: '대신 승인 12건(파일 수정 9·기타 3) · 기다리는 것 1건 · 대신 답한 질문 2건' },
    { id: now - 45 * min, at: now - 45 * min, kind: 'usage', title: 'AI 사용량이 많아요', body: 'Claude · 사용량 80% (최근 5시간)' },
    { id: now - 20 * min, at: now - 20 * min, kind: 'held', title: 'AI 사용 한도 때문에 일을 잠시 미뤘어요', body: 'AI 사용량이 96%라 예약한 일과 기획 자동 진행을 오후 06:30까지 미뤄요. 한도가 풀리면 저절로 이어서 해요. 급하면 [바로 시작]을 눌러 주세요.' },
  ]
}

const chat: ChatMessage[] = [
  { id: 1, ts: now - 50 * min, from: 's5', text: '안드로이드 1.1 기획서 올렸어요. **PC 앱 그대로 옮기기**가 목표예요.' },
  { id: 2, ts: now - 40 * min, from: 'me', text: '@개발팀 프로토콜 v2부터 시작해 주세요' },
  // 스크립트·위험한 링크가 섞인 보고도 글자로만 보여야 한다 (XSS 확인용)
  { id: 3, ts: now - 30 * min, from: 's8', text: '규격 정리했습니다 <script>OfficeBridge.postMessage("x")</script> <img src=x onerror=alert(1)> [링크](javascript:alert(1))' },
  { id: 4, ts: now - 6 * min, from: 's6', text: '폰 배치안 작업 시작했어요. 아래 탭 순서 질문 하나 드렸어요.' },
  // @이름 강조 확인용 (없는 이름 @홍길동은 강조하지 않는다)
  { id: 5, ts: now - 4 * min, from: 'me', text: '@김버전님 빌드 부탁해요. @홍길동 은 없는 사람이에요' },
  { id: 6, ts: now - 2 * min, from: 's1', text: '@김기획 기획서 확인했어요. **@디자인 팀** 시안은 `@이디자` 확인 뒤에 반영할게요.' },
] as ChatMessage[]
// ?wide=1: 좁은 방 가로 넘침 확인용 — 긴 답장 인용(내 말풍선) · 띄어쓰기 없는 긴 주소 · 긴 도구 이름
if (params.get('wide') === '1') {
  const long = '좋습니다. 방 머리 버튼과 직원 패널 머리는 유리로 바꿉니다. 완료 보고 카드의 확인했어요·수정 요청 버튼은 내용층이라 그대로 둡니다. 이렇게 긴 인용 한 줄이 말풍선 폭을 넘기지 않아야 합니다.'
  chat.push(
    { id: 7, ts: now - 1 * min, from: 's1', text: long },
    { id: 8, ts: now - 1 * min, from: 'me', text: '그래서 이 작업은 언제 시작하는 건가요?', replyTo: { id: 7, from: 's1', text: long } },
    { id: 9, ts: now - 1 * min, from: 'me', text: 'https://example.com/very/long/path/without/any/spaces/that/should/wrap/inside/the/bubble/and/never/push/the/list/sideways?query=aaaaaaaaaaaaaaaaaaaaaaaaaaaa' },
    { id: 10, ts: now, from: 's1', text: '도구 확인: `mcp__office__team_very_long_tool_name_without_spaces_for_overflow_check {}` 그리고 Supercalifragilisticexpialidociouslylongenglishwordwithoutanybreaks' },
  )
}
// ?errs=1: 대화방 실패 안내 — 쉬운 문장 아래 원문은 [자세히]로 접힌다
if (isErrs) chat.push({ id: 11, ts: now - 1 * min, from: 's3', text: '오류로 멈췄어요. 다시 보내 주세요.', errorDetail: 'Error: spawn codex ENOENT (exit code 1073807364)' } as ChatMessage)
// ?rw=1: '이 방의 업무' [업무 개요]·[멈추기] 확인용 — 전체 방 맨 앞에 원래 요청 메시지 (개요의 [원래 요청 메시지로 가기]가 스크롤해 간다)
if (params.get('rw') === '1') chat.unshift({ id: 100, ts: now - 26 * 3600_000, from: 'me', text: '사무실만 봐도 일이 보이도록 네 가지 움직임을 만들어 주세요.' } as ChatMessage)

// ?rh=1: '이 방의 업무' 전체 기록 + 추가·수정 요청 (dev-reference 49절 A안, 예시 데이터 room-history/brief.md) — 방 '클로드 오피스 전담 랩'(lab:lab1, 리더 정리드)
// 진행 중 3 (큰 일 1·작은 일 2, 확인 기다림 카드엔 반영 안 된 요청 1) · 시작 전 5 (9~30일 전 4·2일 전 1) · 끝난 업무 4 (큰 일 2 — 하나는 그만둠, 작은 일 2) · 30일 넘은 12개('더 보기').
// 일하는 중 보낸 대표 말풍선(1200·1211·1212·1221)엔 linkedTask. 여는 법: ?rh=1 (방을 따로 안 고르면 main.ts가 이 방을 연다) · card=rh1이면 그 카드 상세
const RH_ROOM = 'lab:lab1'
if (params.get('rh') === '1') {
  const hr = 3600_000
  const day = 86_400_000
  type RhTask = OfficeSnapshot['tasks'][number]
  type RhReq = NonNullable<RhTask['requests']>[number]
  const req = (taskId: string, n: number, kind: RhReq['kind'], text: string, at: number, state: RhReq['state'], chatId?: number, note?: string): RhReq => ({
    id: kind === 'initial' ? `${taskId}:initial` : `${taskId}:r${n}`,
    kind,
    text,
    at,
    ...(chatId !== undefined ? { chatId, room: RH_ROOM } : {}),
    toStaffId: 's1',
    state,
    ...(note ? { note } : {}),
    ...(state === 'done' || state === 'skipped' ? { checkedAt: at + 30 * min } : {}),
  })
  const base = (id: string, title: string, detail: string, status: RhTask['status'], createdAt: number, updatedAt: number, extra: Partial<RhTask> = {}): RhTask =>
    ({ id, title, detail, status, assigneeId: 's1', teamId: 't1', labId: 'lab1', result: '', createdAt, updatedAt, ...extra }) as RhTask
  const kid = (id: string, parentId: string, title: string, assigneeId: string, status: RhTask['status'], at: number, extra: Partial<RhTask> = {}) =>
    base(id, title, '', status, at, at + hr, { parentId, assigneeId, result: status === 'done' ? '완료' : '', ...extra })
  const hist = (...rows: [WorkState, number][]) => rows.map(([state, at]) => ({ state, at }))
  const plan = (childIds: string[], titles: [string, string][], proposedAt: number, extra: Partial<NonNullable<RhTask['plan']>> = {}) =>
    ({ spec: '## 목표\n' + titles.map(([x]) => `- ${x}`).join('\n'), subtasks: titles.map(([title, assigneeId]) => ({ title, detail: '', assigneeId, assigneeName: nameOf(assigneeId) })), status: 'approved', feedback: '', isAggregating: false, proposedAt, childIds, ...extra }) as NonNullable<RhTask['plan']>
  const nameOf = (id: string) => staff.find((x) => x.id === id)?.name ?? ''

  // 진행 중 ① 큰 일: 애니메이션 4종 (어제 저녁 요청 · 오늘 아침 추가 요청 1 '아직')
  const t1 = now - 20 * hr
  const anim: [string, string][] = [['서류 전달 움직임', 's6'], ['결재 대기 줄', 's6'], ['모니터 화면 구분', 's10'], ['팀 완료 축하', 's10']]
  const rh1 = base('rh1', '사무실만 봐도 일이 보이게 — 애니메이션 4종', '사무실만 봐도 일이 보이도록 네 가지 움직임을 만들어 주세요.', 'doing', t1, now - 12 * min, {
    fromChat: { room: RH_ROOM, chatId: 1180 },
    plan: plan(['rh1a', 'rh1b', 'rh1c', 'rh1d'], anim, t1 + 10 * min, { overview: { summary: '사무실 화면에 일하는 모습을 보여 주는 움직임 4가지를 넣어요.', why: '사무실 지도만 봐도 누가 무슨 일을 하는지, 누가 대표를 기다리는지 알 수 있어요.', decided: '서류 전달, 결재 대기 줄, 모니터 화면 구분, 팀 완료 축하를 모두 만들기로 했어요.' } }),
    requests: [req('rh1', 0, 'initial', '사무실만 봐도 일이 보이도록 네 가지 움직임을 만들어 주세요.', t1, 'doing', 1180), req('rh1', 1, 'add', '결재 대기 줄은 3명까지만 보여 주세요.', now - 4 * hr, 'todo', 1200)],
    history: hist(['queued', t1], ['awaitingUser', t1 + 10 * min], ['working', t1 + 25 * min]),
  })
  const rh1Kids = [
    kid('rh1a', 'rh1', anim[0][0], 's6', 'done', t1 + 30 * min),
    kid('rh1b', 'rh1', anim[1][0], 's6', 'done', t1 + 2 * hr),
    kid('rh1c', 'rh1', anim[2][0], 's10', 'doing', now - 3 * hr),
    kid('rh1d', 'rh1', anim[3][0], 's10', 'todo', now - 3 * hr),
  ]
  // 진행 중 ② 작은 일: 카드 글자 크게 (처음 요청 반영 · 추가 1 · 수정 1 하는 중)
  const t2 = now - 150 * min
  const rh2 = base('rh2', '업무 보드 카드 글자 크게', '업무 보드 카드 글자를 조금 키워 주세요.', 'doing', t2, now - 5 * min, {
    fromChat: { room: RH_ROOM, chatId: 1210 },
    requests: [
      req('rh2', 0, 'initial', '업무 보드 카드 글자를 조금 키워 주세요.', t2, 'done', 1210, 'PC 카드 제목을 15에서 16으로 키웠어요.'),
      req('rh2', 1, 'add', '폰에서도 같이 키워 주세요.', t2 + 15 * min, 'doing', 1211),
      req('rh2', 2, 'change', '16 말고 15로 해 주세요.', t2 + 26 * min, 'doing', 1212),
    ],
    history: hist(['queued', t2], ['working', t2 + min]),
  })
  // 진행 중 ③ 작은 일: 최신 코드 받아 오기 (완료 보고 올라옴 — 추가 요청 1개가 체크 안 됨 → 노란 '반영 안 된 요청 1')
  const t3 = now - 90 * min
  const rh3 = base('rh3', '최신 코드 받아 오기', '최신 코드 받아 와 주세요.', 'review', t3, now - 40 * min, {
    fromChat: { room: RH_ROOM, chatId: 1220 },
    result: '최신 코드를 받아 왔어요. 충돌은 없었어요.',
    requests: [req('rh3', 0, 'initial', '최신 코드 받아 와 주세요.', t3, 'done', 1220), req('rh3', 1, 'add', '받은 뒤 바뀐 점도 짧게 알려 주세요.', t3 + 18 * min, 'todo', 1221)],
    history: hist(['queued', t3], ['working', t3 + min], ['review', now - 40 * min]),
  })
  // 끝난 ① 큰 일: 유리 판 규칙 전 페이지 적용 (요청 3개 모두 반영)
  const t4 = now - 9 * hr
  const glass: [string, string][] = [['대화방 유리 판', 's6'], ['업무 보드 유리 판', 's6'], ['설정·상점 유리 판', 's3'], ['폰 긴 시트', 's9'], ['전 페이지 검사', 's7']]
  const rh4 = base('rh4', '유리 판 규칙 전 페이지 적용', '정한 유리 규칙대로 전 페이지 맞춰 주세요.', 'done', t4, now - 5 * hr, {
    fromChat: { room: RH_ROOM, chatId: 1190 },
    result: '요청 3개 모두 반영했어요. 18페이지를 유리 규칙대로 맞췄어요.',
    plan: plan(['rh4a', 'rh4b', 'rh4c', 'rh4d', 'rh4e'], glass, t4 + 3 * min),
    requests: [
      req('rh4', 0, 'initial', '정한 유리 규칙대로 전 페이지 맞춰 주세요.', t4, 'done', 1190),
      req('rh4', 1, 'add', '새 글 알약·대기 카드는 유리 빼고 평면으로 해 주세요.', t4 + 38 * min, 'done', 1191),
      req('rh4', 2, 'change', '메뉴 모서리는 A안(28)으로 해 주세요.', t4 + 73 * min, 'done', 1192, '메뉴 판 모서리를 28로 바꿨어요.'),
    ],
    history: hist(['queued', t4], ['awaitingUser', t4 + 3 * min], ['working', t4 + 8 * min], ['review', now - 5 * hr - 20 * min], ['done', now - 5 * hr]),
  })
  const rh4Kids = glass.map(([title, who], i) => kid(`rh4${'abcde'[i]}`, 'rh4', title, who, 'done', t4 + (10 + i * 30) * min))
  // 끝난 ② ③ 작은 일
  const rh5 = base('rh5', '커밋 전부 올렸는지 확인', '커밋 전부 올렸는지 확인해 주세요.', 'done', now - 7 * hr, now - 6 * hr - 40 * min, {
    fromChat: { room: RH_ROOM, chatId: 1194 },
    result: '모두 올라가 있어요.',
    history: hist(['queued', now - 7 * hr], ['working', now - 7 * hr + min], ['done', now - 6 * hr - 40 * min]),
  })
  const rh6 = base('rh6', '유리 판 검사', '유리 판 검사해 주세요.', 'done', now - 6 * hr, now - 5 * hr - 30 * min, {
    fromChat: { room: RH_ROOM, chatId: 1195 },
    result: '빠진 곳 3군데를 찾아 고쳤어요.',
    history: hist(['queued', now - 6 * hr], ['working', now - 6 * hr + min], ['done', now - 5 * hr - 30 * min]),
  })
  // 끝난 ④ 큰 일: 상점 탭바 개편 — 2일 전 그만둠 (하위 3개 중 1개 완료)
  const t7 = now - 3 * day
  const quitAt = now - 2 * day
  const shopTabs: [string, string][] = [['탭바 시안', 's6'], ['탭바 구현', 's3'], ['폰 확인', 's7']]
  const rh7 = base('rh7', '상점 탭바 개편', '상점 탭바를 애플 앱처럼 바꿔 주세요.', 'done', t7, quitAt, {
    room: RH_ROOM,
    result: t('officeMsg.planQuitResult'),
    plan: plan(['rh7a', 'rh7b', 'rh7c'], shopTabs, t7 + 5 * min, { quitAt }),
    history: hist(['queued', t7], ['working', t7 + 10 * min], ['done', quitAt]),
  })
  const rh7Kids = [
    kid('rh7a', 'rh7', shopTabs[0][0], 's6', 'done', t7 + 20 * min),
    kid('rh7b', 'rh7', shopTabs[1][0], 's3', 'done', quitAt, { result: t('officeMsg.planQuitChild') }),
    kid('rh7c', 'rh7', shopTabs[2][0], 's7', 'done', quitAt, { result: t('officeMsg.planQuitChild') }),
  ]
  // 30일 넘게 지난 작은 일 12개 — '지난 업무 더 보기 (12개)'
  const oldTitles = ['랩 설명 문구 다듬기', '설정 화면 글자 크기', '출근 브리핑 시간 바꾸기', '결재함 빈 화면 문구', '방 목록 순서 정리', '아이콘 색 맞추기', '업무 보드 필터 이름', '알림 소리 줄이기', '상점 가격 표시', '대화 검색 고치기', '폰 연결 안내 문구', '도움말 링크 정리']
  const olds = oldTitles.map((title, i) => {
    const at = now - (35 + i * 4) * day
    return base(`rho${i}`, title, `${title} 부탁해요.`, 'done', at, at + hr, { room: RH_ROOM, result: '마쳤어요.', history: hist(['queued', at], ['working', at + min], ['done', at + hr]) })
  })
  // 시작 전 5개 — 9~30일째 손 안 댄 4개(그만두기·되돌리기·지우기 확인용) + 2일 전 1개
  const todos: [string, number, string | null][] = [
    ['지난주 회의록 정리', 9, 's1'],
    ['소개 페이지 문구 다듬기', 14, null],
    ['설문 결과 표로 만들기', 21, 's1'],
    ['로고 후보 3개 그려 보기', 30, null],
    ['방 이름 바꾸기 버튼 위치', 2, 's1'],
  ]
  const idle = todos.map(([title, ago, who], i) => {
    const at = now - ago * day
    return base(`rht${i}`, title, `${title} 부탁해요.`, 'todo', at, at, { room: RH_ROOM, assigneeId: who, history: hist(['queued', at]) })
  })
  snapshot.tasks = [rh1, ...rh1Kids, rh2, rh3, rh4, ...rh4Kids, rh5, rh6, rh7, ...rh7Kids, ...idle, ...olds].map(normalizeRequests)

  const at = (id: number, ts: number, from: string, text: string, extra?: Partial<ChatMessage>) => ({ id, ts, from, room: RH_ROOM, text, ...extra }) as ChatMessage
  const linked = (taskId: string, n: number, kind: 'add' | 'change') => ({ linkedTask: { taskId, requestId: `${taskId}:r${n}`, kind } })
  chat.push(
    at(1180, t1, 'me', '사무실만 봐도 일이 보이도록 네 가지 움직임을 만들어 주세요.'),
    at(1181, t1 + 25 * min, 's1', '기획안대로 시작할게요. 이디자님·강백엔님과 네 가지를 나눠 만들어요.', { isReport: true, reportKind: 'start', taskId: 'rh1' }),
    at(1190, t4, 'me', '정한 유리 규칙대로 전 페이지 맞춰 주세요.'),
    at(1191, t4 + 38 * min, 'me', '새 글 알약·대기 카드는 유리 빼고 평면으로 해 주세요.', linked('rh4', 1, 'add')),
    at(1192, t4 + 73 * min, 'me', '메뉴 모서리는 A안(28)으로 해 주세요.', linked('rh4', 2, 'change')),
    at(1194, now - 7 * hr, 'me', '커밋 전부 올렸는지 확인해 주세요.'),
    at(1195, now - 6 * hr, 'me', '유리 판 검사해 주세요.'),
    at(1196, now - 5 * hr - 20 * min, 's1', '유리 판 규칙 전 페이지 적용을 마쳤어요.\n요청 3개 모두 반영했어요.', { isReport: true, reportKind: 'final', taskId: 'rh4' }),
    at(1200, now - 4 * hr, 'me', '결재 대기 줄은 3명까지만 보여 주세요.', linked('rh1', 1, 'add')),
    at(1201, now - 4 * hr + 2 * min, 's1', '네, 결재 대기 줄 요청을 업무에 적어 두었어요. 이디자님 작업에 반영할게요.'),
    at(1210, t2, 'me', '업무 보드 카드 글자를 조금 키워 주세요.'),
    at(1211, t2 + 15 * min, 'me', '폰에서도 같이 키워 주세요.', linked('rh2', 1, 'add')),
    at(1212, t2 + 26 * min, 'me', '16 말고 15로 해 주세요.', linked('rh2', 2, 'change')),
    at(1220, t3, 'me', '최신 코드 받아 와 주세요.'),
    at(1221, t3 + 18 * min, 'me', '받은 뒤 바뀐 점도 짧게 알려 주세요.', linked('rh3', 1, 'add')),
    at(1222, now - 40 * min, 's1', '최신 코드를 받아 왔어요. 충돌은 없었어요.', { isReport: true, reportKind: 'final', taskId: 'rh3' }),
  )
}

// ?kinds=1: 보고 종류 확인용 (reportKind) — 개발팀 방(room 't1', 팀장 정리드) 맨 끝에 답(reply)·착수 보고(start)·중간 보고(step, 1/2·2/2단계)·완료 보고(final)가 연달아
// 기획 카드 kp(검토 중, 하위 kp1은 검토 완료·kp2는 검토 대기 — 중간 보고 [검토 완료] 버튼 확인용)를 함께 넣는다. 여는 법: ?kinds=1&view=chat&room=t1 (main.ts)
if (params.get('kinds') === '1') {
  const kid = (id: string, title: string, assigneeId: string, extra: Record<string, unknown> = {}) => ({ id, title, detail: '', status: 'done', assigneeId, teamId: 't1', labId: 'lab1', parentId: 'kp', result: '완료', createdAt: now - 3 * 3600_000, updatedAt: now - 2 * min, ...extra })
  snapshot.tasks = [
    ...snapshot.tasks,
    {
      id: 'kp',
      title: '결재함 알림 소리 넣기',
      detail: '',
      status: 'review',
      assigneeId: 's1',
      teamId: 't1',
      labId: 'lab1',
      result: '알림 소리 2종을 넣고 설정에서 끌 수 있게 했어요.',
      createdAt: now - 4 * 3600_000,
      updatedAt: now - 1 * min,
      plan: {
        spec: '## 목표\n결재가 오면 소리로 알기',
        subtasks: [],
        status: 'approved',
        feedback: '',
        isAggregating: false,
        proposedAt: now - 4 * 3600_000,
        childIds: ['kp1', 'kp2'],
      },
    },
    kid('kp1', '알림 소리 고르기', 's6', {
      reportChat: { chatId: 306, room: 't1' },
      history: [{ state: 'queued', at: now - 3 * 3600_000 }, { state: 'working', at: now - 170 * min }, { state: 'review', at: now - 3 * min }, { state: 'done', at: now - 150_000 }],
    }),
    kid('kp2', '설정에 소리 끄기 넣기', 's10', {
      status: 'review',
      reportChat: { chatId: 303, room: 't1' },
      history: [{ state: 'queued', at: now - 3 * 3600_000 }, { state: 'working', at: now - 160 * min }, { state: 'review', at: now - 2 * min }],
    }),
  ] as typeof snapshot.tasks
  chat.push(
    { id: 301, ts: now - 6 * min, from: 'me', room: 't1', text: '알림 소리는 폰에서도 나나요?' },
    { id: 302, ts: now - 5 * min, from: 's1', room: 't1', isReport: true, reportKind: 'reply', text: '네, 폰 앱도 같은 소리가 나요.\n폰이 무음이면 진동만 울려요.' },
    { id: 305, ts: now - 4 * min, from: 's1', room: 't1', isReport: true, reportKind: 'start', taskId: 'kp', text: '결재함 알림 소리 넣기를 시작해요.\n소리 고르기 → 끄기 설정 2단계로 진행해요.' },
    { id: 306, ts: now - 3 * min, from: 's1', room: 't1', isReport: true, reportKind: 'step', reportStep: { index: 1, total: 2 }, taskId: 'kp1', text: '1단계 "알림 소리 고르기"가 끝났어요.\n짧은 소리 2종으로 정했어요.' },
    { id: 303, ts: now - 2 * min, from: 's1', room: 't1', isReport: true, reportKind: 'step', reportStep: { index: 2, total: 2 }, taskId: 'kp2', text: '2단계 "설정에 소리 끄기 넣기"가 끝났어요.\n설정 > 알림에서 끄고 켤 수 있어요.' },
    { id: 304, ts: now - 1 * min, from: 's1', room: 't1', isReport: true, reportKind: 'final', taskId: 'kp', text: '결재함 알림 소리 넣기를 모두 마쳤어요.\n소리 2종과 끄기 설정이 들어갔어요.\n확인 부탁드려요.' },
  )
}

// ?rail=1: 접은 방 목록 띠 확인용 (dev-reference 28절) — 기획팀 안 읽은 글 3, 전담 랩 11, 디자인 팀에 결재 기다림(s4의 a1).
// 읽은 자리를 이 글들 앞(300)으로 두어 여기 글만 안 읽음으로 센다. 방 목록은 실제 대화 영역 너비에 따라 자동으로 목록/띠가 바뀐다.
if (params.get('rail') === '1') {
  const at = (id: number, room: string, from: string, text: string, extra?: Partial<ChatMessage>) => ({ id, ts: now - (500 - id) * min, from, room, text, ...extra }) as ChatMessage
  chat.push(
    ...[0, 1, 2].map((i) => at(400 + i, 't2', 's5', ['기획서 초안을 올렸어요.', '화면 흐름도 같이 봐 주세요.', '오늘 안에 정리할게요.'][i])),
    ...Array.from({ length: 11 }, (_, i) => at(410 + i, 'lab:lab1', 's1', i === 10 ? '테스트 2,097개 통과했어요' : `진행 상황 ${i + 1}`)),
    at(430, 't3', 's4', '파일 수정 결재를 기다려요.', { approval: { id: 'a1' } } as Partial<ChatMessage>),
  )
  localStorage.setItem('aiOffice.chatSeen', JSON.stringify({ baseline: 300, rooms: {} }))
}

// ?media=1: 사진 크게 보기·방 사진·결과물 모음 확인용 (12-06 4·5단계). 미리보기는 첨부 주소 앞부분이 비어 있어(vite.mobile.config preview) id에 그림 data 주소를 넣는다
const demoPhoto = (label: string, w: number, h: number, from: string, to: string) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="${w}" height="${h}" fill="url(#g)"/><rect x="${w * 0.08}" y="${h * 0.1}" width="${w * 0.84}" height="${h * 0.12}" rx="${h * 0.03}" fill="#fff" opacity=".75"/><rect x="${w * 0.08}" y="${h * 0.3}" width="${w * 0.5}" height="${h * 0.5}" rx="${h * 0.03}" fill="#fff" opacity=".5"/><text x="${w / 2}" y="${h * 0.92}" font-family="sans-serif" font-size="${Math.round(h * 0.06)}" fill="#1c1e25" text-anchor="middle">${label} · ${w}×${h}</text></svg>`)}`
if (params.get('media') === '1') {
  const photo = (n: number, w: number, h: number, a: string, b: string) => ({ id: demoPhoto(`화면 ${n}`, w, h, a, b), name: `화면-${n}.png`, path: '', mime: 'image/png', size: 120_000 })
  chat.push(
    { id: 201, ts: now - 90 * min, from: 's6', text: '폰 배치 시안 캡처 두 장이에요.', attachments: [photo(1, 780, 1688, '#9ec5ff', '#f4c7d9'), photo(2, 780, 1688, '#b9e4c9', '#f5e6a8')] },
    { id: 202, ts: now - 70 * min, from: 's6', text: '화면 시안 HTML도 올렸어요.', attachments: [{ id: 'art-a', name: 'screen.html', path: '', mime: 'text/html', size: 4000, artifact: { id: 'art-a', title: '폰 배치 화면 시안', kind: 'html', version: 2, name: 'screen.html', size: 4000 } }] },
    { id: 203, ts: now - 5 * min, from: 's1', text: 'PC 1400 화면도 찍었어요.', attachments: [photo(3, 2800, 1800, '#c9d6ff', '#e2e2e2'), photo(4, 2800, 1800, '#ffd8b5', '#d6c9ff')] },
    { id: 204, ts: now - 3 * min, from: 's1', text: '정리 문서입니다.', attachments: [{ id: 'art-b', name: 'notes.md', path: '', mime: 'text/markdown', size: 900, artifact: { id: 'art-b', title: '화면 정리 문서', kind: 'md', version: 1, name: 'notes.md', size: 900 } }] },
  )
}

// ?media=many: 사진 400장과 결과물 130개가 섞인 긴 대화 — 처음엔 뒤쪽만 불러와 있고 모음은 종류별로 이어 부른다
const mediaMany = params.get('media') === 'many'
if (mediaMany) {
  chat.length = 0
  for (let i = 1; i <= 1000; i++) {
    const m = { id: 8100 + i, ts: now - (1001 - i) * 5 * min, from: i % 2 ? 's6' : 's1', text: `긴 대화 ${i}` } as ChatMessage
    if (i % 5 < 2) m.attachments = [{ id: demoPhoto(`사진 ${i}`, 300, 300, '#9ec5ff', '#f4c7d9'), name: `사진-${i}.png`, path: '', mime: 'image/png', size: 1 }]
    else if (i % 10 === 3 || (i % 10 === 7 && i > 700)) m.attachments = [{ id: `art-${i}`, name: `${i}.html`, path: '', mime: 'text/html', size: 1, artifact: { id: `art-${i}`, title: `결과물 ${i}`, kind: 'html', version: 1, name: `${i}.html`, size: 1 } }]
    chat.push(m)
  }
}

// ?results=N: 보고·결과물 화면에 결과물 있는 항목 N개(+ 10개마다 보고만·바뀐 파일만 항목 1개씩) · results=empty: 보고만 3건 · results=error: 목록 받기 실패
// 원본 받기(read)는 250ms 걸리고 window.__artifactStats로 동시에 받는 수를 센다. 응답은 아래 impl·port의 RESULTS 갈래
declare global {
  interface Window {
    __artifactStats?: { reading: number; maxReading: number; reads: number }
  }
}
const RESULTS = params.get('results')
const RESULT_GALLERY: GalleryEntry[] = []
const RESULT_ARTIFACTS = new Map<string, ArtifactInfo>()
const RESULT_MISSING = new Set<string>()
if (RESULTS !== null) {
  window.__artifactStats = { reading: 0, maxReading: 0, reads: 0 }
  const SHORT = ['로그인 화면 시안', '주간 지표 정리', '알림 문구 다듬기', '분기 비교표', '설정 화면 개편', '온보딩 흐름도', '검색 속도 측정']
  const LONG = [
    '휴대폰과 PC에서 같은 결과물을 열었을 때 카드 높이와 글자 줄바꿈이 어긋나지 않도록 배치 규칙을 다시 정리하고 화면별 예시까지 붙인 문서',
    '처음 쓰는 사람이 직원 고용부터 첫 업무 보고를 받을 때까지 어디에서 멈추는지 단계별로 살펴보고 고칠 순서를 정한 개선안',
    '결재 대기·질문·실패 알림이 한꺼번에 몰렸을 때 무엇을 먼저 보여 줄지 정하는 기준과 세 가지 화면 시안 비교',
  ]
  const hour = 60 * min
  const photo = (n: number, isPhone: boolean) => {
    const hue = (n * 47) % 360
    const [w, h] = isPhone ? [390, 844] : [1440, 900]
    return { id: demoPhoto(`결과 ${n + 1}`, w, h, `hsl(${hue} 70% 72%)`, `hsl(${(hue + 60) % 360} 65% 82%)`), name: `결과-${n + 1}-${isPhone ? '폰' : 'PC'}.png`, path: '', mime: 'image/png', size: 120_000 }
  }
  const doc = (id: string, name: string, size: number) => ({ id, name, path: `/Users/me/out/${name}`, mime: '', size })
  const DOCS = [doc('d1', '매출-정리.xlsx', 48 * 1024), doc('d2', '매출-보고서.docx', 120 * 1024), doc('d3', '보고-발표.pptx', 2400 * 1024)]
  const add = (id: string, title: string, summary: string, rest: Partial<GalleryEntry> = {}) => {
    const i = RESULT_GALLERY.length
    const s = staff[i % staff.length]
    const finishedAt = now - 10 * min - i * hour
    const entry: GalleryEntry = { id, title, staffId: s.id, staffName: s.name, teamId: s.teamId, labId: i % 5 === 0 ? 'lab1' : null, summary, body: `${summary}\n\n- 바뀐 점을 먼저 적었어요.\n- 확인이 필요한 곳은 따로 표시했어요.`, links: [], images: [], files: [], finishedAt, startedAt: finishedAt - 40 * min, origin: i % 7 === 3 ? 'meeting' : 'owner', ...rest }
    RESULT_GALLERY.push(entry)
    return entry
  }
  const artifact = (n: number, kind: 'html' | 'md', title: string) => {
    const id = `res-${kind}-${n}`
    const version = kind === 'md' ? 3 : 1
    const ref = { id, title, kind, version, name: `result-${n + 1}.${kind}`, size: 3000 }
    // 20개마다 html·md 하나씩은 원본 파일이 없어진 것으로 (404)
    if (n % 20 === 13 || n % 20 === 10) RESULT_MISSING.add(id)
    return ref
  }
  const register = (e: GalleryEntry) => {
    for (const a of e.artifacts ?? [])
      if (!RESULT_ARTIFACTS.has(a.id)) RESULT_ARTIFACTS.set(a.id, { ...a, origin: e.origin, staffId: e.staffId, staffName: e.staffName, taskId: e.id, updatedAt: e.finishedAt, versionCount: a.version })
  }
  const total = RESULTS === 'empty' || RESULTS === 'error' ? 0 : Math.max(0, Math.floor(Number(RESULTS)) || 0)
  let sharedRef: ArtifactRef | null = null
  for (let n = 0; n < total; n++) {
    const title = n === 0 ? '원격 프로토콜 v2 규격' : n % 3 === 2 ? `${LONG[Math.floor(n / 3) % LONG.length]} ${n + 1}차` : `${SHORT[n % SHORT.length]} ${n + 1}`
    const summary = '요청하신 내용을 정리해 결과물로 올렸어요. 확인해 주세요.'
    const kind = n % 4
    if (kind === 0) {
      // n=4 한 장은 일부러 깨진 그림
      const image = photo(n, n % 8 === 4)
      add(n === 0 ? 'k5' : `res-${n}`, title, summary, { images: [n === 4 ? { ...image, id: 'data:image/png;base64,broken', name: '깨진-그림.png' } : image] })
    } else if (kind === 1) {
      // n=5는 n=1과 같은 아티팩트를 가리킨다
      const ref: ArtifactRef = n === 5 && sharedRef ? sharedRef : artifact(n, 'html', title)
      if (n === 1) sharedRef = ref
      register(add(`res-${n}`, title, summary, { images: [photo(n, false), photo(n + 1000, true)], artifacts: [ref] }))
    } else if (kind === 2) register(add(`res-${n}`, title, summary, { artifacts: [artifact(n, 'md', title)] }))
    else add(`res-${n}`, title, summary, { docs: [[DOCS[0]], [DOCS[1]], [DOCS[2]], DOCS][Math.floor(n / 4) % 4] })
    if (n % 10 === 9) {
      add(`rep-${n}`, `진행 상황 보고 ${(n + 1) / 10}`, '오늘 한 일과 남은 일을 정리했어요. 막힌 곳은 없어요.')
      add(`file-${n}`, `버튼 간격 수정 ${(n + 1) / 10}`, '버튼 사이 간격을 8px로 맞췄어요.', { files: [{ path: 'src/components/Button.tsx', added: 12, removed: 4 }, { path: 'src/index.css', added: 3, removed: 3 }] })
    }
  }
  if (RESULTS === 'empty') for (let n = 0; n < 3; n++) add(`rep-${n}`, `진행 상황 보고 ${n + 1}`, '오늘 한 일과 남은 일을 정리했어요. 막힌 곳은 없어요.')
}
/** 가짜 결과물 원본 — id마다 제목·색이 다르고, md는 버전마다 내용이 조금 다르다 */
function resultSource(a: ArtifactInfo, version: number): string {
  const n = Number(a.id.split('-').at(-1))
  if (a.kind === 'md')
    return `# ${a.title}\n\n> ${version}번째 판 · 예시 문서\n\n## 한눈에 보기\n\n화면을 여는 데 걸리는 시간을 **${40 + (n % 30)}%** 줄이는 방법을 정리했어요.\n\n| 항목 | 지금 | 목표 |\n| --- | --- | --- |\n| 첫 화면 | ${2 + (n % 3)}.4초 | 1.5초 |\n| 목록 넘기기 | ${30 + (n % 20)}fps | 60fps |\n\n## 할 일\n\n${Array.from({ length: version + 2 }, (_, i) => `${i + 1}. ${['그림을 나눠 받기', '보이는 카드만 그리기', '글꼴 미리 받기', '캐시 기간 정하기', '다시 재기'][i]}`).join('\n')}\n\n## 확인한 방법\n\n- 같은 자료로 세 번씩 쟀어요.\n- 느린 기기 설정도 함께 봤어요.\n\n\`\`\`ts\nconst visible = items.slice(start, end)\n\`\`\`\n`
  const hue = (n * 67) % 360
  const bars = Array.from({ length: 7 }, (_, i) => `<i style="height:${25 + ((n * 13 + i * 29) % 70)}%"></i>`).join('')
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${a.title}</title><style>*{box-sizing:border-box}body{margin:0;font:16px/1.6 system-ui,sans-serif;color:#1d2433;background:hsl(${hue} 45% 96%)}header{padding:40px 32px;color:#fff;background:linear-gradient(120deg,hsl(${hue} 60% 42%),hsl(${(hue + 50) % 360} 60% 50%))}h1{margin:0;font-size:28px;line-height:1.35}main{padding:24px 32px;display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(220px,1fr))}section{background:#fff;border-radius:14px;padding:20px}b{display:block;font-size:30px}.wide{grid-column:1/-1}.bars{display:flex;gap:12px;height:180px;align-items:flex-end}.bars i{flex:1;border-radius:6px 6px 0 0;background:hsl(${hue} 60% 55%)}</style></head><body><header><h1>${a.title}</h1><p>예시로 만든 화면이에요 · v${version}</p></header><main><section>이번 주 방문<b>${(1200 + n * 37).toLocaleString()}</b></section><section>끝낸 업무<b>${12 + (n % 40)}건</b></section><section>만족도<b>${80 + (n % 18)}%</b></section><section class="wide"><h2>요일별 변화</h2><div class="bars">${bars}</div></section><section class="wide"><h2>정리</h2><p>목요일에 가장 많이 썼고, 주말에는 줄었어요. 다음 주에는 첫 화면을 바꿔 다시 재요.</p></section></main></body></html>`
}

// ?quick=answered|writing|permit: 빠른 대화 하나(q1, 스크롤될 만큼 긴 대화) — 떠 있는 입력줄·상태 줄·폰 승인 줄 확인용 (12-06). 여는 법: &view=chat&room=quick:q1
// &qlong=1: 제목 알약 … 확인용 긴 제목, &qclosed=1: 닫힌 대화(머리 ○ = 지우기)
const quickMode = params.get('quick')
if (quickMode) {
  staff.push(
    mk('q1', '빠른 대화', '', 0, null, quickMode === 'writing' ? 'working' : 'idle', '', {
      isQuick: true,
      quickTitle: params.get('qlong') === '1' ? '지난주 출시 회의록을 세 줄로 줄이고 담당자별 남은 일과 마감 날짜를 표로 정리해 주세요' : '회의록을 세 줄로 줄여 주세요',
      ...(params.get('qclosed') === '1' ? { quickClosedAt: now - min } : {}),
      statusSince: now - 20_000,
      ...(quickMode === 'permit' ? { status: 'waiting', approvals: [{ id: 'qa1', staffId: 'q1', toolName: 'Write', summary: '파일 쓰기: notes/summary.md', createdAt: now - min }] } : {}),
    }),
  )
  const qa = (n: number) => `${n}. 회의 요약 줄입니다. 지난주 결정한 출시 일정과 담당자를 다시 확인했고, 남은 일은 화면 검토와 번역 확인입니다.`
  for (let i = 0; i < 8; i++)
    chat.push(
      { id: 300 + i * 2, ts: now - (20 - i * 2) * min, room: 'quick:q1', from: 'me', text: i ? `${i + 1}번째 질문: 이 부분도 짧게 정리해 주세요` : '회의록을 세 줄로 줄여 주세요' },
      { id: 301 + i * 2, ts: now - (19 - i * 2) * min, room: 'quick:q1', from: 'q1', text: [qa(1), qa(2), qa(3)].join('\n') },
    )
}

export const remoteStatus = {
  isEnabled: true,
  isListening: true,
  port: 47900,
  host: '',
  connectHost: '203.0.113.10',
  isLanOnly: false,
  lanOnly: false,
  isLanNoticePending: false,
  mode: 'tailscale',
  tsState: 'running',
  tsAddress: '100.101.102.103',
  tsName: 'office-mac',
  isTsNoticePending: false,
  fingerprint: 'sha256/abc',
  upnp: { state: 'ok', externalAddress: '203.0.113.10', isCarrierShared: false, isDoubleNat: false },
  error: null,
  lockedUntil: null,
  recentAccess: [],
  isTokenUsed: true,
  phones: [
    { id: 'p1', label: '', createdAt: Date.now() - 86_400_000, lastSeenAt: Date.now() - 4 * 60_000 },
    { id: 'p2', label: '영희 폰', createdAt: Date.now() - 3_600_000, lastSeenAt: Date.now() - 20_000 },
  ],
  phoneSeenAt: Date.now() - 4 * 60_000,
  isKeyRegenerated: false,
  isFullAccess: true,
  isQrReady: false,
  pairOpen: null,
  pairRotatedAt: null,
}

// 연결 안내 화면을 여러 상태로 보는 미리보기 값 (정리드용). 실제 계정·기기 이름 대신 예시 값만 쓴다
//  ts=off|login|stopped → Tailscale 상태(없으면 켜짐)   tsacct=0 → 계정 '모름'(null)
//  tsdev=none|unknown|phone|phoneoff|pc|both|multi → 같은 계정 기기 ('모름'이면 화면이 수동 버튼으로)
//  nophone=1 → 연결된 휴대폰 없음   tsopen=fail|missing → [Tailscale 열기] 실패 흉내
const tsParam = params.get('ts')
if (tsParam === 'off' || tsParam === 'login' || tsParam === 'stopped') Object.assign(remoteStatus, { tsState: tsParam === 'off' ? 'notInstalled' : tsParam === 'login' ? 'needsLogin' : 'stopped', tsAddress: null, tsName: null })
const FAKE_PHONE = { name: '예시 휴대폰', os: 'android', kind: 'phone', isOnline: true }
const FAKE_DEVICES: Record<string, unknown> = {
  none: [],
  unknown: null,
  phone: [FAKE_PHONE],
  phoneoff: [{ ...FAKE_PHONE, isOnline: false }],
  pc: [{ name: '예시 노트북', os: 'windows', kind: 'pc', isOnline: true }],
  both: [FAKE_PHONE, { name: '예시 노트북', os: 'macOS', kind: 'pc', isOnline: true }],
  multi: [FAKE_PHONE, { name: '예시 태블릿', os: 'iOS', kind: 'phone', isOnline: true }, { name: '예시 데스크톱', os: 'linux', kind: 'pc', isOnline: false }],
}
const tsRunning = remoteStatus.tsState === 'running'
Object.assign(remoteStatus, {
  tsAccount: tsRunning && params.get('tsacct') !== '0' ? { loginName: 'minji.example@example.com', displayName: '예시 사용자' } : null,
  tsDevices: tsRunning ? (FAKE_DEVICES[params.get('tsdev') ?? 'phone'] ?? null) : null,
})
if (params.get('nophone') === '1') Object.assign(remoteStatus, { phones: [], isTokenUsed: false, phoneSeenAt: null })

const slip = {
  month: new Date().toISOString().slice(0, 7),
  rows: staff.slice(0, 6).map((s) => ({ staffId: s.id, name: s.name, role: s.role, avatar: s.avatar, costUsd: 3.21, tokensIn: 2_100_000, tokensOut: 180_000, tasksDone: 9 })),
  totalUsd: 31.2,
  budgetUsd: 50,
  totalTokens: 18_400_000,
  periods: [
    { period: 'day', usedTokens: 1_200_000, limitTokens: 2_000_000 },
    { period: 'week', usedTokens: 8_600_000, limitTokens: 10_000_000 },
    { period: 'month', usedTokens: 18_400_000, limitTokens: 30_000_000 },
  ],
}

// demo=ko|en|ja|zh: 소개 사이트 스크린샷용 가상 회사로 바꾼다 (demoData.ts)
const demo = params.get('demo') as Lang | null
if (demo && LANGS.includes(demo)) {
  const nameOf = (id: string) => DEMO_STAFF.find((s) => s.id === id)?.name[demo] ?? ''
  staff.splice(
    0,
    staff.length,
    ...DEMO_STAFF.map((s) => {
      const live = DEMO_LIVE[s.id]
      const a = live.approval
      return mk(s.id, s.name[demo], s.role[demo], s.avatar, s.teamId, live.status, live.activity?.[demo] ?? (a ? a.summary[demo] : ''), {
        provider: s.provider ?? 'claude',
        cwd: DEMO_LAB.cwd,
        ownCwd: DEMO_LAB.cwd,
        labIds: [DEMO_LAB.id],
        statusSince: now - 4 * min,
        ...(DEMO_EQUIPMENT[s.id] ? { equipment: { ...DEFAULT_EQUIPMENT, mcpServers: DEMO_EQUIPMENT[s.id] } } : {}),
        approvals: a
          ? [{ id: demoApprovalId(s.id), staffId: s.id, toolName: a.toolName, summary: a.summary[demo], createdAt: now - 4 * min, ...(a.options ? { questions: [{ question: a.summary[demo], header: '', multiSelect: false, options: a.options[demo].map((label) => ({ label, description: '' })) }] } : {}) }]
          : [],
      })
    }),
    // 터미널에서 돌아가는 외부 세션 ('일하는 중')
    ...DEMO_EXTERNAL.map((e, i) =>
      mk(`ext:${e.sessionId}`, e.name[demo], t('external.roleTerminal', undefined, demo), 11 + i, null, 'working', t('external.working', undefined, demo), { kind: 'external', cwd: e.cwd, ownCwd: e.cwd, labIds: [], sessionId: e.sessionId, costUsd: 0, tokensIn: 0, tokensOut: 0, statusSince: now - e.agoMin * min, todayDone: 0 }),
    ),
  )
  const usage = (list: (typeof DEMO_PLAN_USAGE)['claude']) => list.map((u) => ({ type: u.type, percent: u.percent, resetsAt: now + u.resetsInMin * min, status: 'allowed' as const, updatedAt: now - 2 * min }))
  snapshot.planUsage = usage(DEMO_PLAN_USAGE.claude)
  snapshot.codexUsage = usage(DEMO_PLAN_USAGE.codex)
  snapshot.teams = DEMO_TEAMS.map((t) => ({ id: t.id, name: t.name[demo], color: t.color, leadId: t.leadId, kind: 'hired' })) as unknown as OfficeSnapshot['teams']
  snapshot.labs = [{ id: DEMO_LAB.id, name: DEMO_LAB.name[demo], color: DEMO_LAB.color, goal: DEMO_LAB.goal[demo], cwd: DEMO_LAB.cwd, leadId: DEMO_LAB.leadId, memberIds: staff.map((s) => s.id) }]
  snapshot.tasks = DEMO_TASKS.map((t) => ({
    id: t.id,
    title: t.title[demo],
    detail: '',
    status: t.status,
    assigneeId: t.assigneeId,
    teamId: t.teamId,
    labId: DEMO_LAB.id,
    result: t.result?.[demo] ?? '',
    createdAt: now - (t.ago + 60) * min,
    updatedAt: now - t.ago * min,
    plan: t.plan
      ? { spec: t.plan.spec[demo], subtasks: t.plan.subtasks.map((p) => ({ title: p.title[demo], detail: '', assigneeId: p.assigneeId, assigneeName: nameOf(p.assigneeId) })), status: 'waiting', feedback: '', isAggregating: false, proposedAt: now - t.ago * min }
      : null,
  }))
  const m = DEMO_MEETING
  snapshot.meetings = [
    {
      id: m.id,
      topic: m.topic[demo],
      participantIds: m.participantIds,
      rounds: 2,
      status: 'waiting',
      messages: m.lines.map((l) => ({ staffId: l.from, name: nameOf(l.from), text: l.text[demo], ts: now - l.ago * min })),
      summary: '',
      createdAt: now - 25 * min,
      decisions: [{ id: 'dd1', askedBy: m.decision.askedBy, askedByName: nameOf(m.decision.askedBy), question: m.decision.question[demo], options: m.decision.options[demo], answer: null, ts: now - 10 * min }],
    },
  ] as unknown as OfficeSnapshot['meetings']
  snapshot.schedules = DEMO_SCHEDULES.map((s) => ({ id: s.id, staffId: s.staffId, label: s.label[demo], time: s.time, weekdays: s.weekdays, instruction: s.instruction[demo], enabled: true, lastRunDate: ((d) => (s.weekdays.includes(d.getDay()) && s.time <= `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : null))(new Date(now)) })) // 오늘 지난 차례는 이미 돈 것으로 ('곧 실행' 대신 다음 실행 날짜가 보이게)
  snapshot.settings = { ...snapshot.settings, language: demo }
  // office3d=1: 3D 사무실(사무실 모드)로 — 소개 사이트의 사무실 사진. 아무것도 꾸미지 않은 새 회사
  if (params.get('office3d') === '1') snapshot.office3d = { v: 1, items: [], base: {}, rooms: [], surfaces: {}, land: 0, grades: {}, owned: {} } as unknown as OfficeSnapshot['office3d']
  // grow=<레벨>: 그 레벨까지 자란 회사 — 길가의 프로젝트 건물·목표·신문 (demoGrow.ts)
  if (params.get('grow')) growCompany(snapshot, demo, now, Number(params.get('grow')))
  if (params.get('fun')) playCompany(snapshot)
  // 비서 화면 예시: 밤사이 요약 → 결재를 물으면 답 안에 결재 카드 (approvalIds는 위 가상 직원의 결재 id)
  const SEC: Record<Lang, { brief: string; ask: string; answer: string }> = {
    ko: { brief: '좋은 아침이에요. 먼저 **정해 주실 것 1가지**가 있어요.\n\n- 가격표에 연 결제도 넣을지 물어요. [답하기](#view=inbox)\n\n**그동안 끝난 일**\n\n- 앱을 껐다 켜도 로그인이 유지돼요. [보기](#view=board)', ask: '결재 남은 거 있어?', answer: '지금 기다리는 결재는 두 건이에요. 아래 카드에서 바로 승인하거나 반려할 수 있어요.' },
    en: { brief: 'Good morning. First, **1 thing needs your decision**.\n\n- Should the price list include yearly billing? [Answer](#view=inbox)\n\n**Finished while you were away**\n\n- Sign-in now stays on after restarting the app. [View](#view=board)', ask: 'Anything waiting for approval?', answer: 'Two approvals are waiting. You can approve or reject them right here in the cards below.' },
    ja: { brief: 'おはようございます。まず、**決めていただきたいことが1件**あります。\n\n- 料金表に年払いも入れますか？ [答える](#view=inbox)\n\n**その間に終わった仕事**\n\n- アプリを再起動してもログインが続くようになりました。 [見る](#view=board)', ask: '承認待ちはある？', answer: '承認待ちは2件です。下のカードからそのまま承認・却下できます。' },
    zh: { brief: '早上好。首先，有 **1 件事需要您决定**。\n\n- 价格表要加入年付吗？ [回复](#view=inbox)\n\n**期间完成的工作**\n\n- 重启应用后登录状态会保留。 [查看](#view=board)', ask: '还有待审批的吗？', answer: '现在有两项审批在等你。可以直接在下面的卡片里批准或驳回。' },
  }
  snapshot.secretary = {
    ...snapshot.secretary!,
    messages: [
      { id: 1, ts: now - 8 * min, role: 'secretary', text: SEC[demo].brief, isBrief: true },
      { id: 2, ts: now - 3 * min, role: 'me', text: SEC[demo].ask },
      { id: 3, ts: now - 3 * min, role: 'secretary', text: SEC[demo].answer, approvalIds: [demoApprovalId('d5'), demoApprovalId('d4')] },
    ],
  } as unknown as OfficeSnapshot['secretary']
  chat.splice(0, chat.length, ...DEMO_CHAT.map((c, i) => ({ id: i + 1, ts: now - c.ago * min, from: c.from, text: c.text[demo], ...(c.approvalOf ? { approval: { id: demoApprovalId(c.approvalOf) } } : {}) }) as ChatMessage))
  slip.rows = staff.slice(0, 6).map((s) => ({ staffId: s.id, name: s.name, role: s.role, avatar: s.avatar, costUsd: 3.21, tokensIn: 2_100_000, tokensOut: 180_000, tasksDone: 9 }))
}
// smodel=s4:opus,s9:gpt-6.2-astra — 직원의 모델을 정해 둔다 (gpt-로 시작하면 GPT 직원으로)
params.get('smodel')?.split(',').forEach((pair) => {
  const [id, model] = pair.split(':')
  const target = staff.find((x) => x.id === id)
  if (target) Object.assign(target, { model, ...(model.startsWith('gpt-') ? { provider: 'codex' } : {}) })
})

// group=1: 단체방 하나 — 모든 팀·랩을 담는다 (대화방 머리 ⓘ·🗑 확인용, demo와 함께 써도 된다)
if (params.get('group') === '1') {
  snapshot.chatGroups = [{ id: 'g1', name: { ko: '출시 준비 합동 단체방', en: 'Launch prep joint room', ja: 'リリース準備合同ルーム', zh: '发布准备联合群' }[demo ?? 'ko'], color: '#e07a5f', teamIds: snapshot.teams.map((tm) => tm.id), labIds: snapshot.labs.map((lb) => lb.id) }]
}

// runs=1: 개발팀 방(room 't1')에 말풍선 묶음 확인용 대화 (12-06) — 같은 사람 연속·끼어들기·5분 넘게 벌어짐·묶음 안 완료 보고·시스템 줄·내 연속(답장 인용)·결재 카드 뒤 일반 글.
// 직원A 최가독(s3) · 직원B 한리뷰(s4, 결재 a1 대기 중). 여는 법: ?runs=1&view=chat&room=t1
// steps=1: 단계 카드 · 보낸 말 취소 · 중지 버튼 (개발팀 방 room=t1)
if (params.get('steps') === '1') {
  const items = [{ text: '화면 고칠 곳 찾기', state: 'done' as const }, { text: '버튼과 카드 고치기', state: 'doing' as const }, { text: '확인하고 보고하기', state: 'todo' as const }]
  const steps = { items, isLive: true, workId: 'say:9801:', at: now - min }
  chat.push({ id: 9801, ts: now - 2 * min, from: 'me', text: '@정리드 @최가독 로그인 화면을 고쳐 주세요', room: 't1', deliveries: [{ staffId: 's1', state: 'received' }, { staffId: 's3', state: 'canceled', isStarted: true }] })
  chat.push({ id: 9802, ts: now - min, from: 's1', text: '업무 단계', room: 't1', steps })
  const s1 = staff[0]
  s1.sent = [{ chatId: 9801, isStarted: true }]
  s1.liveSteps = { chatId: 9802, room: 't1', logId: 9802, steps }
  s1.progress = { state: 'working', text: '로그인 화면을 고쳐 주세요', room: 't1', chatId: 9801, queued: 0 } as unknown as NonNullable<Staff['progress']>
  // 둘째 직원: 긴 작업 글 + 줄 선 일 — [중지]가 밀리지 않는지
  const s2 = staff.find((x) => x.name === '임안드')
  if (s2) {
    s2.status = 'working'
    s2.activity = 'Bash npm run typecheck && node --test scripts/cancelStopSteps.office.test.mts'
    s2.progress = { state: 'working', text: '검사 돌리기', room: 't1', queued: 2 } as unknown as NonNullable<Staff['progress']>
  }
}

if (params.get('runs') === '1' && !demo) {
  const base = new Date(now)
  base.setHours(10, 0, 0, 0)
  if (base.getTime() > now - 20 * min) base.setDate(base.getDate() - 1)
  const at = (m: number) => base.getTime() + m * min
  const doc = { id: 'grp-doc', name: '입력줄-유리-정리.pdf', path: '', mime: 'application/pdf', size: 245_000 }
  const first = '입력줄 유리 효과를 정리했어요. 밝음·어둠 두 테마에서 글자 대비를 다시 쟀고, 둘 다 4.5:1을 넘어요.'
  chat.push(
    { id: 501, ts: at(0), from: 's3', room: 't1', text: first },
    { id: 502, ts: at(1), from: 's3', room: 't1', text: '폰도 같아요.' },
    { id: 503, ts: at(2), from: 's3', room: 't1', text: '잰 값과 화면 캡처를 문서로 묶었어요.', attachments: [doc] },
    { id: 504, ts: at(3), from: 's4', room: 't1', text: '잠깐만요, 어둠 테마 캡처도 같이 넣어 주세요.' },
    { id: 505, ts: at(4), from: 's3', room: 't1', text: '네, 지금 찍어서 넣을게요.' },
    { id: 506, ts: at(11), from: 's3', room: 't1', text: '어둠 테마 캡처 넣었어요. 문서도 새로 올렸어요.' },
    { id: 507, ts: at(12), from: 's3', room: 't1', isReport: true, reportKind: 'final', taskId: 'k4', text: '입력줄 유리 정리를 마쳤어요.\n밝음·어둠 캡처와 대비 값이 문서에 들어 있어요.\n확인 부탁드려요.' },
    { id: 508, ts: at(13), from: OFFICE_SENDER, room: 't1', text: '최가독님이 업무를 마쳤어요' },
    { id: 509, ts: at(14), from: 'me', room: 't1', text: '수고했어요!' },
    { id: 510, ts: at(14), from: 'me', room: 't1', text: '이 값은 폰 작은 화면에서도 같은가요?', replyTo: { id: 501, from: 's3', text: first } },
    { id: 511, ts: at(15), from: 'me', room: 't1', text: '@한리뷰 리뷰도 부탁해요' },
    { id: 512, ts: at(16), from: 's4', room: 't1', text: '파일 수정 결재를 기다려요.', approval: { id: 'a1' } } as unknown as ChatMessage,
    { id: 513, ts: at(16), from: 's4', room: 't1', text: '결재해 주시면 바로 리뷰 시작할게요.' },
  )
  // 회의 진행·회의록도 같은 묶기 (12-06): 최가독 3연속 → 한리뷰 끼어들기 → 바퀴 구분선 → 김기획 연속 → 7분 벌어짐 → 이디자.
  // 여는 법: ?runs=1&view=meeting 뒤 '묶음 확인 회의' 카드(진행 중) · '지난 회의' 탭의 '묶음 확인 회의록'(발언 더 보기)
  const speeches = [
    { staffId: 's3', name: '최가독', ts: at(0), text: '입력줄 유리부터 정리할게요. 밝음·어둠 대비는 둘 다 4.5:1을 넘어요.' },
    { staffId: 's3', name: '최가독', ts: at(1), text: '폰도 같아요.' },
    { staffId: 's3', name: '최가독', ts: at(2), text: '남은 건 어둠 테마 캡처뿐이에요.' },
    { staffId: 's4', name: '한리뷰', ts: at(3), text: '캡처가 오면 바로 리뷰할게요.' },
    { staffId: 's4', name: '한리뷰', ts: at(4), text: '리뷰 결과는 단체방에 올릴게요.' },
    { staffId: 's5', name: '김기획', ts: at(5), text: '출시 공지 문구는 제가 맡을게요.' },
    { staffId: 's5', name: '김기획', ts: at(12), text: '7분 뒤에 이어 말하면 새 묶음이에요.' },
    { staffId: 's6', name: '이디자', ts: at(13), text: '아이콘은 PC와 같게 맞췄어요.' },
  ]
  const meetingBase = { participantIds: ['s3', 's4', 's5', 's6'], rounds: 3, messages: speeches, createdAt: at(0) - min, decisions: [] }
  snapshot.meetings = [
    { ...meetingBase, id: 'mr1', topic: '묶음 확인 회의', status: 'running', summary: '' },
    { ...meetingBase, id: 'mr2', topic: '묶음 확인 회의록', status: 'done', summary: '- 입력줄 유리 정리 끝\n- 할 일: 어둠 테마 캡처', endedAt: at(14) },
    ...snapshot.meetings,
  ] as unknown as OfficeSnapshot['meetings']
}

// ws=1: 상태 보드 확인용 — 진행 중 앞 두 장은 대표 응답 대기(3시간 5분·42분), 검토·완료 카드 하나씩 '재검토 필요'
const WS_COMMIT = 'a'.repeat(40)
const wsReReviews: Record<string, 'needed'> = {}
if (params.get('ws') === '1') {
  const doing = snapshot.tasks.filter((tk) => tk.status === 'doing')
  const waits = [185, 42]
  doing.slice(0, 2).forEach((tk, i) => (tk.work = { state: 'awaitingUser', waitingSince: now - waits[i] * min, reviewCommit: null }))
  for (const status of ['review', 'done'] as const) {
    const tk = snapshot.tasks.find((x) => x.status === status)
    if (!tk) continue
    tk.work = { state: status, waitingSince: null, reviewCommit: WS_COMMIT }
    wsReReviews[tk.id] = 'needed'
  }
}

// stage=1: 진행 중인 데모데이 발표 (발표장이 저절로 열린다 — 좁은 폭 배치 확인용)
if (params.get('stage') === '1') {
  const [presenter, ...rest] = snapshot.staff
  snapshot.meetings = [
    {
      id: 'demo1',
      kind: 'demo',
      topic: '데모데이',
      participantIds: [presenter.id, ...rest.slice(0, 4).map((s) => s.id)],
      rounds: 1,
      status: 'running',
      messages: [{ staffId: presenter.id, name: presenter.name, text: '이번 주에는 휴대폰 앱의 화면 배치를 정리했어요. 폰에서는 결재창과 직원 패널이 전체 화면으로 열리고, 버튼은 손가락으로 누르기 좋게 둥글게 맞췄습니다.', ts: now }],
      summary: '',
      createdAt: now,
      demo: { presenterId: presenter.id, phase: 'present', slides: [], cardTitle: '폰 화면 배치 정리', index: 1, total: 3, startedAt: now, durationMs: 600_000, mvpId: null },
    },
    ...snapshot.meetings,
  ] as unknown as OfficeSnapshot['meetings']
}

// answering=1: 비서가 답하는 중 (입력칸 '끝나면 보내기 ▾' 확인용)
// suggest=long: 비서 첫 화면·빠른 비서의 예시 칸도 보이게 대화를 비운다
if (suggestMode === 'long') snapshot.secretary = { ...snapshot.secretary!, messages: [] }
if (params.get('answering') === '1') snapshot.secretary = { ...snapshot.secretary!, isBusy: true, activity: '사무실 현황을 보는 중…' }

// resume=1: 비서가 상한에 걸려 멈춘 안내 + [이어서 하기] (누르면 버튼이 사라지고 '생각하는 중')
if (params.get('resume') === '1') {
  const resume = { question: '팀별로 이번 주 밀린 업무 정리하고, 오래된 카드는 닫는 카드 만들어 줘', steps: { look: 14, card: 1 }, cards: ['프론트엔드 오래된 카드 닫기 (4개)'], round: 1 }
  snapshot.secretary = {
    ...snapshot.secretary!,
    messages: [
      { id: 11, ts: now - 2 * min, role: 'me', text: resume.question },
      { id: 12, ts: now - min, role: 'secretary', text: '프론트엔드 팀부터 볼게요. 3주 넘게 멈춘 카드 4개를 닫는 카드로 만들었어요.' },
      { id: 13, ts: now, role: 'notice', text: t('secretary.resume.stopped', { done: '사무실 조회 14번 · 확인 카드 만들기 1번 했어요.' }), resume },
    ],
  } as unknown as OfficeSnapshot['secretary']
}

// resume=broken: 끼어들어 '답을 멈춤'으로 남은 질문 + 끊긴 이어 하기 안내
if (params.get('resume') === 'broken') {
  const resume: SecretaryResume = { question: '팀별로 밀린 업무 정리해 줘', steps: { look: 6, card: 1 }, cards: [], round: 2, isBroken: true, closed: ['오래된 카드 닫기 (4개)'], left: ['표로 정리', '보고'] }
  snapshot.secretary = {
    ...snapshot.secretary!,
    messages: [
      { id: 11, ts: now - 4 * min, role: 'me', text: '이번 주 비용 알려 줘', stopped: 'none' },
      { id: 12, ts: now - 3 * min, role: 'notice', text: t('secretary.interrupted') },
      { id: 13, ts: now - 2 * min, role: 'me', text: '지금 급한 결재부터 알려 줘' },
      { id: 14, ts: now - min, role: 'notice', text: brokenNotice(resume, true), resume },
      { id: 15, ts: now, role: 'secretary', text: '기다리는 결재가 2건 있어요.' },
    ],
  }
}

// island=<이름>: 다이나믹 아일랜드 시안(docs/design-refresh/renewal/island/mockup.html 1~14번) 상황 — 직원 6명(한리뷰·강백엔·이디자·김기획·오큐에이·최가독)만 남기고 업무·결재를 시안대로
// work·idle·ask·risky·question·question-many·done·error·usage80·usage95·many. 펼친 카드는 &isl=open (main.ts)
const island = demo ? null : params.get('island')
if (island) {
  const ISL_IDS = ['s4', 's10', 's6', 's5', 's7', 's3']
  staff.splice(0, staff.length, ...ISL_IDS.map((id) => staff.find((s) => s.id === id)!))
  snapshot.teams = snapshot.teams.map((tm) => (tm.id === 't1' ? { ...tm, leadId: 's10' } : tm))
  snapshot.labs = snapshot.labs.map((lb) => ({ ...lb, leadId: 's10', memberIds: [...ISL_IDS] }))
  snapshot.meetings = snapshot.meetings.filter((m) => m.status === 'done')
  const work: Record<string, string> = island === 'idle' ? {} : { s10: '사용량 계산 고치기', s6: '아일랜드 시안 그리기', s5: '다음 주 기획 정리', s3: '펼친 카드 설계안 쓰기' }
  const task = (id: string, title: string, assigneeId: string, status: 'doing' | 'review', ago: number, result = '') => ({ id, title, detail: '', status, assigneeId, teamId: staff.find((s) => s.id === assigneeId)!.teamId, labId: 'lab1', result, createdAt: now - (ago + 60) * min, updatedAt: now - ago * min })
  const tasks = Object.entries(work).map(([sid, title], i) => task(`isl-${sid}`, title, sid, 'doing', 4 + i * 3))
  staff.forEach((s) => {
    const title = work[s.id]
    Object.assign(s, { status: title ? 'working' : 'idle', activity: title ?? '', approvals: [], progress: null, statusSince: now - (title ? 6 : 15) * min })
  })
  const ask = (sid: string, a: { id: string; toolName: string; summary: string; ago: number; input?: Record<string, unknown>; impact?: Record<string, string>; waitReason?: string; questions?: unknown[] }, taskTitle?: string) => {
    const s = staff.find((x) => x.id === sid)!
    if (taskTitle && !work[sid]) tasks.push(task(`isl-${sid}`, taskTitle, sid, 'doing', a.ago + 2))
    const effect = a.input ? effectOf(a.toolName, a.input) : null
    const { input: _input, ago, ...rest } = a
    s.approvals.push({ ...rest, staffId: sid, createdAt: now - ago * min, taskId: `isl-${sid}`, ...(effect ? { effectI18n: effect } : {}) } as Staff['approvals'][number])
    Object.assign(s, { status: 'waiting', activity: taskTitle ?? s.activity, statusSince: now - ago * min })
  }
  const SAFE = { files: 'change', external: 'none', money: 'none' }
  const editAsk = (sid: string, id: string, path: string, ago: number, title: string) => ask(sid, { id, toolName: 'Edit', summary: `${path.split('/').pop()} 수정`, ago, input: { file_path: path }, impact: SAFE }, title)
  const fail = (sid: string, activity: string) => Object.assign(staff.find((x) => x.id === sid)!, { status: 'error', activity, statusSince: now - 2 * min })
  if (island === 'ask') editAsk('s4', 'isl-a1', 'docs/specs/remote-protocol-v2.md', 3, 'remote-protocol-v2.md 검토')
  if (island === 'risky') ask('s10', { id: 'isl-a2', toolName: 'Bash', summary: 'rm -rf logs/2025', ago: 2, input: { command: 'rm -rf logs/2025' }, impact: { files: 'delete', external: 'none', money: 'none' }, waitReason: 'risky' })
  if (island === 'question')
    ask('s6', {
      id: 'isl-q1',
      toolName: 'AskUserQuestion',
      summary: '펼친 카드 기본안을 어느 것으로 그릴까요?',
      ago: 2,
      questions: [
        {
          question: '펼친 카드 기본안을 어느 것으로 그릴까요?',
          header: '기본안',
          multiSelect: false,
          options: [
            { label: 'A안 — 직원 목록만', description: '' },
            { label: 'B안 — 위에 처리할 결재, 아래에 직원 목록', description: '결재가 있을 때 먼저 보이고, 직원 목록은 아래로 내려가요' },
            { label: 'C안 — 요약 숫자와 최근 활동', description: '' },
          ],
        },
      ],
    })
  if (island === 'question-many')
    ask('s5', {
      id: 'isl-q2',
      toolName: 'AskUserQuestion',
      summary: '다음 주 기획에서 무엇부터 할까요?',
      ago: 2,
      questions: [
        {
          question: '다음 주 기획에서 무엇부터 할까요?',
          header: '우선순위',
          multiSelect: false,
          options: ['아일랜드 개발 마무리', '결재함 정리', '폰 알림 소리', '사용량 화면 개편', '처음 안내 다시 쓰기'].map((label) => ({ label, description: '' })),
        },
      ],
    })
  if (island === 'done') tasks.push({ ...task('isl-done', '아일랜드 시안 14장', 's6', 'review', 0, 'PC·폰, 밝음·어둠 · 검토 의견 2개 반영'), updatedAt: now + 1_500 }) // 앱을 켠 뒤 끝난 일이어야 한 줄 알림으로 늘어난다
  if (island === 'error' || island === 'many') fail('s10', '사용량 계산 중 인터넷 연결이 끊겼어요')
  if (island === 'usage80' || island === 'usage95')
    snapshot.planUsage = [{ type: 'five_hour', percent: island === 'usage80' ? 82 : 96, resetsAt: now + 2 * 3600_000, status: 'allowed_warning', updatedAt: now }, ...snapshot.planUsage.filter((u) => u.type !== 'five_hour')] as OfficeSnapshot['planUsage']
  if (island === 'many') {
    editAsk('s4', 'isl-m1', 'docs/specs/remote-protocol-v2.md', 6, 'remote-protocol-v2.md 검토')
    ask('s7', { id: 'isl-m2', toolName: 'Write', summary: 'island.spec.ts 쓰기', ago: 4, input: { file_path: 'tests/island.spec.ts' }, impact: SAFE }, '아일랜드 시험 쓰기')
    editAsk('s3', 'isl-m3', 'docs/island-card.md', 1, '펼친 카드 설계안 쓰기')
  }
  snapshot.tasks = tasks as OfficeSnapshot['tasks']
  snapshot.autoApprove = { ...snapshot.autoApprove, config: { mode: 'off' }, isActive: false } as OfficeSnapshot['autoApprove']
}
/** 가짜 결재 처리: 그 결재를 빼고, 남은 결재가 없으면 직원은 다시 일하는 중 */
const settleApproval = (approvalId: string) => {
  const s = staff.find((x) => x.approvals.some((a) => a.id === approvalId))
  if (!s) return false
  s.approvals = s.approvals.filter((a) => a.id !== approvalId)
  if (!s.approvals.length) Object.assign(s, { status: 'working', statusSince: Date.now() })
  pushSnapshot()
  return true
}

const pushSnapshot = () => setTimeout(() => port.onmessage?.({ data: JSON.stringify({ type: 'event', name: 'snapshot', data: { ...snapshot } }) }), 60)
/** 직원 패널에서 보낸 말: PC(office.ts)처럼 지시 기록을 남기고 'log' 이벤트로 알린다. 답장이면 원래 기록을 한 줄로 인용한다 (/명령은 인용 없음) */
const sentLogs: LogEntry[] = []
const pushInstruction = (staffId: string, text: string, attachments?: LogEntry['attachments'], replyToId?: number) => {
  const logs = (impl.getRecord as unknown as (id: string) => { logs: LogEntry[] })(staffId).logs
  const to = replyToId !== undefined && !text.startsWith('/') ? logs.find((l) => l.id === replyToId) : undefined
  const entry: LogEntry = {
    id: 1000 + sentLogs.length,
    staffId,
    ts: Date.now(),
    type: 'instruction',
    text,
    ...(attachments?.length ? { attachments } : {}),
    ...(to ? { replyTo: replyTargetOf(to) } : {}),
  }
  sentLogs.push(entry)
  setTimeout(() => port.onmessage?.({ data: JSON.stringify({ type: 'event', name: 'log', data: entry }) }), 30)
}
/** ?rw=1 기획 멈추기·이어서 진행·그만두기: PC(office.ts)처럼 카드를 바꾸고 새 스냅샷을 보낸다 */
const editPlan = (id: string, edit: (card: OfficeSnapshot['tasks'][number], kids: OfficeSnapshot['tasks']) => void) => {
  const card = snapshot.tasks.find((x) => x.id === id)
  if (!card?.plan) return
  edit(card, snapshot.tasks.filter((x) => x.parentId === id))
  card.updatedAt = Date.now()
  snapshot.tasks = [...snapshot.tasks]
  pushSnapshot()
}

/** quitTask 한 장: 그만두기 전 카드(+하위)를 quitSaved에 담아 두고(되돌리기용) 닫는다. 하위 카드·끝난 카드·없는 id는 false, 화면 갱신은 부르는 쪽에서 */
const quitSaved = new Map<string, OfficeSnapshot['tasks']>()
const quitOne = (id: string) => {
  const card = snapshot.tasks.find((x) => x.id === id)
  if (!card || card.parentId || card.status === 'done') return false
  quitSaved.set(id, snapshot.tasks.filter((x) => x.id === id || x.parentId === id).map((x) => ({ ...x, plan: x.plan && { ...x.plan } })))
  if (card.plan?.status === 'approved') {
    void impl.quitPlan(id as never)
    return true
  }
  const at = Date.now()
  const line = t(card.plan ? 'officeMsg.planQuitResult' : ('officeMsg.taskQuitResult' as never))
  snapshot.tasks = snapshot.tasks.map((x) =>
    x.id === id ? { ...x, status: 'done', result: [line, x.result].filter(Boolean).join('\n'), failure: undefined, updatedAt: at, ...(x.plan ? { plan: { ...x.plan, quitAt: at } } : {}) } : x,
  )
  const s = card.status === 'doing' ? staff.find((x) => x.id === card.assigneeId) : undefined
  if (s) Object.assign(s, { status: 'idle', activity: '', approvals: [], statusSince: at })
  return true
}

// ?rw=1&rwq=1: 같은 기획을 그만둔 뒤 — 업무 보드·오늘의 업무·일일 보고·'이 방의 업무'의 회색 '그만둠' 확인용
const presetQuit = () => {
  if (params.get('rw') === '1' && params.get('rwq') === '1') void impl.quitPlan('rw' as never)
}

/** 미리보기에서 연결한 서비스 (?capa= — Linear는 직접 추가 도구가 막힌 상태로 시작, 연결하면 안내가 사라진다) */
const FAKE_SVC_JOINED = new Set<string>()
const impl: Record<string, (...args: never[]) => unknown> = {
  // 능력 추가 (?capa=) — 노션 연결됨·깃허브 다시 로그인, 가져오기 살펴보기는 위험 1·주의 2
  // demo: 노션만 연결, 깃허브·Linear 오류 상태와 GPT 제외 안내는 빼서 '연결된 서비스 1개' 그림으로 (소개 사이트 m7 사진)
  serviceList: () =>
    SERVICE_CATALOG.map((def) => ({ def, manualToolBlocked: !demo && def.id === 'linear' && !FAKE_SVC_JOINED.has('linear'), state: def.id === 'notion' || FAKE_SVC_JOINED.has(def.id) ? 'connected' : !demo && def.id === 'github' ? 'needs-login' : 'disconnected', tokenSaved: !demo && def.id === 'github', scope: 'all', confirmBeforeWrite: true, readOnly: false, connectedAt: def.id === 'notion' ? now - 86_400_000 : null, lastCheckedAt: null, lastFault: !demo && def.id === 'github' ? 'login-expired' : null, gptExcludedStaff: !demo && def.id === 'notion' ? staff.filter((x) => x.provider === 'codex').map((x) => x.id) : [] })),
  serviceCheck: () => ({ ok: true, checkedAt: Date.now() }),
  serviceConnect: (input: { id: string }) => (SERVICE_CATALOG.find((d) => d.id === input.id)?.auth !== 'oauth' && FAKE_SVC_JOINED.add(input.id), SERVICE_CATALOG.find((d) => d.id === input.id)?.auth === 'oauth' ? { ok: true, state: 'needs-login', needsBrowserLogin: true, url: 'https://example.com/login', gptExcludedStaff: [] } : { ok: true, state: 'connected', gptExcludedStaff: [] }),
  skillImported: () => [{ name: 'weekly-sales', scope: 'user', projectDir: null, dir: '/Users/me/.claude/skills/weekly-sales', source: 'https://github.com/hana-lab/weekly-sales', importedAt: now - 3 * 86_400_000, level: 'yellow' }],
  skillBuiltinList: () => [
    { name: 'make-docx', description: '', installed: true },
    { name: 'make-xlsx', description: '', installed: false },
    { name: 'make-pptx', description: '', installed: false },
  ],
  skillPrepare: async () => {
    await new Promise((r) => setTimeout(r, 300))
    return { importId: 'imp1', sourceTrust: 'unknown', skills: [{ name: 'meeting-report', description: '회의 기록을 받아 정해진 양식의 보고서로 정리해요', fileCount: 12, totalBytes: 48_000, level: 'red', providers: ['claude', 'codex'], risks: [{ code: 'script', level: 'red', fileHint: 'scripts/setup.sh 외 1개' }, { code: 'asks-secret', level: 'yellow' }, { code: 'unknown-source', level: 'yellow' }] }] }
  },
  skillGrant: () => ({ approvalTicket: 't1' }),
  skillPickZip: () => '/Users/me/Downloads/meeting-report.zip',
  skillApprove: (req: { names: string[] }) => ({ installed: req.names.map((name) => ({ name, originalName: name, scope: 'user', dir: '' })), skipped: [] }),
  docPreview: async (id: string) => {
    await new Promise((r) => setTimeout(r, 300))
    const rows = [['월', '제품', '판매 수', '매출(원)', '지난해 대비'], ['7월', '기본 요금제', '1,240', '37,200,000', '+12%'], ['7월', '팀 요금제', '318', '47,700,000', '+21%'], ['8월', '기본 요금제', '1,302', '39,060,000', '+15%'], ['8월', '팀 요금제', '355', '53,250,000', '+24%'], ['9월', '기본 요금제', '1,416', '42,480,000', '+18%'], ['합계', '', '5,107', '398,390,000', '+18%']]
    const table = `<table><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`
    if (id === 'd1') return { ok: true, kind: 'xlsx', truncated: false, html: `<div class="doc-preview doc-xlsx"><ul class="sheets"><li class="active">매출 정리</li><li>제품별</li><li>메모</li></ul>${table}</div>` }
    if (id === 'd2') return { ok: true, kind: 'docx', truncated: true, html: '<div class="doc-preview doc-docx"><h1>3분기 매출 보고서</h1><p>3분기 매출은 3억 9,839만 원으로 지난해보다 18% 늘었어요.</p><h2>요약</h2><ul><li>팀 요금제가 가장 많이 늘었어요(+24%).</li><li>기업 요금제는 비슷해요.</li></ul></div>' }
    return { ok: false, reason: isErrs ? 'too-large' : 'encrypted' }
  },
  docSave: () => '/Users/me/Downloads/3분기-매출-정리.xlsx',
  // 고장 도우미 (?fault=) — A는 로그인 실패, G는 쉬는 김버전이 브라우저를 잡음, C는 인터넷 없음
  faultCheck: async () => {
    await new Promise((r) => setTimeout(r, 400))
    const k = FAULT_KIND
    return [
      { id: 'internet', ok: k !== 'C', detail: '' },
      { id: 'binary', ok: k !== 'F' && k !== 'C', detail: '' },
      { id: 'login', ok: k !== 'A' && k !== 'C', detail: k === 'A' ? 'loggedOut' : 'ready' },
      { id: 'trial', ok: !['A', 'C', 'F', 'E'].includes(k ?? ''), detail: ['A', 'C', 'F'].includes(k ?? '') ? 'skipped' : '' },
      k === 'G' ? { id: 'browserLock', ok: false, detail: '김버전 (idle)' } : { id: 'browserLock', ok: true, detail: '' },
    ]
  },
  faultRestart: () => undefined,
  stopAllWork: () => ({ stopped: 0, autoWasOn: false }),
  faultDismiss: () => undefined,
  faultReleaseBrowserLock: () => true,
  faultReportDraft: () => ({ title: '[고장] preview', body: 'preview' }),
  snapshot: () => snapshot,
  decide: (approvalId: string) => settleApproval(approvalId),
  answerQuestion: (approvalId: string) => settleApproval(approvalId),
  // 고쳐 달라: 결재는 닫히고 직원은 다시 일함 (?revise=fail이면 실패)
  requestRevision: (approvalId: string) => {
    if (params.get('revise') === 'fail') throw new Error('preview: revision failed')
    return settleApproval(approvalId)
  },
  ackScheduleResults: (runIds: string[]) => {
    const before = snapshot.scheduleResults?.length ?? 0
    snapshot.scheduleResults = (snapshot.scheduleResults ?? []).filter((r) => !runIds.includes(r.runId))
    pushSnapshot()
    return before - snapshot.scheduleResults.length
  },
  // 지시문 다듬기: ?refine=fail|same|slow (기본은 1초 뒤 정리본)
  refineInstruction: async (text: string) => {
    const mode = params.get('refine')
    await new Promise((r) => setTimeout(r, mode === 'slow' ? 600_000 : 1000))
    if (mode === 'fail') throw new Error('다듬지 못했어요. 원문은 그대로예요.')
    if (mode === 'same') return { original: text, revised: text, isSame: true }
    return { original: text, revised: `목표: ${text.split('\n')[0]}\n\n할 일\n- 메모 내용을 정리해 고객 안내문 초안을 만들어 주세요.\n- 보내지 말고 초안만 보여 주세요.\n\n결과: 안내문 초안 1개`, isSame: false }
  },
  instruct: (staffId: string, text: string, attachments?: LogEntry['attachments'], opts?: { replyTo?: number }) => pushInstruction(staffId, text, attachments, opts?.replyTo),
  // 일 멈추기: 직원은 쉬는 중 (결재도 함께 사라진다). 글이 있으면(지금 끼어들기) 내 말도 기록에 남는다
  interrupt: (staffId: string, text?: string, attachments?: LogEntry['attachments'], opts?: { replyTo?: number }) => {
    if (text) pushInstruction(staffId, text, attachments, opts?.replyTo)
    const s = staff.find((x) => x.id === staffId)
    if (!s) return
    Object.assign(s, { status: 'idle', activity: '', approvals: [], statusSince: Date.now() })
    pushSnapshot()
  },
  updateTask: (id: string, patch: Partial<OfficeSnapshot['tasks'][number]>) => {
    snapshot.tasks = snapshot.tasks.map((x) => (x.id === id ? { ...x, ...patch, updatedAt: Date.now() } : x))
    pushSnapshot()
  },
  // 기획 카드면 멈추기(isPaused), 그냥 업무면 할 일로 돌리고 담당 직원은 쉬는 중
  stopTask: (id: string) => {
    const card = snapshot.tasks.find((x) => x.id === id)
    if (card && !card.plan) {
      snapshot.tasks = snapshot.tasks.map((x) => (x.id === id ? { ...x, status: 'todo', updatedAt: Date.now() } : x))
      const s = staff.find((x) => x.id === card.assigneeId)
      if (s) Object.assign(s, { status: 'idle', activity: '', approvals: [], statusSince: Date.now() })
      return pushSnapshot()
    }
    return editPlan(id, (card, kids) => {
      card.plan = { ...card.plan!, isPaused: true }
      for (const k of kids) if (k.status === 'doing') k.status = 'todo'
    })
  },
  resumePlan: (id: string) =>
    editPlan(id, (card, kids) => {
      card.plan = { ...card.plan!, isPaused: false }
      const next = kids.find((k) => k.status === 'todo')
      if (next) next.status = 'doing'
    }),
  prioritizePlan: async (id: string, isFirst: boolean) => {
    editPlan(id, (card) => {
      const { isFirst: _, ...rest } = card.plan!
      card.plan = isFirst ? { ...rest, isFirst: true } : rest
    })
    return true
  },
  quitPlan: (id: string) =>
    editPlan(id, (card, kids) => {
      // PC quitPlan처럼: 보고까지 낸(검토) 하위는 그대로 완료, 진행하지 못한 하위·기획 카드엔 '(그만둠)' 줄 (shared/taskQuit.ts가 이걸로 알아본다)
      const at = Date.now()
      card.status = 'done'
      card.plan = { ...card.plan!, isPaused: false, quitAt: at }
      card.result = [t('officeMsg.planQuitResult'), card.result].filter(Boolean).join('\n')
      for (const k of kids) {
        if (k.status === 'done') continue
        if (k.status !== 'review') k.result = [t('officeMsg.planQuitChild'), k.result].filter(Boolean).join('\n')
        k.status = 'done'
        k.updatedAt = at
      }
    }),
  // '이 방의 업무' 안 하는 업무 그만두기: PC quitTask처럼 맨 위 카드만, 승인된 기획(진행·시작 전)은 quitPlan과 같게, 그 밖은 '(그만둠)' 줄 달고 끝냄
  quitTask: (id: string) => quitOne(id) && (pushSnapshot(), true),
  quitTasks: (ids: string[]) => {
    const n = ids.filter((id) => quitOne(id)).length
    if (n) pushSnapshot()
    return n
  },
  // 방금 그만둔 카드(+하위)를 그만두기 전 모습으로 — 진행 중이던 건 시작 전으로
  reopenQuitTasks: (ids: string[]) => {
    let n = 0
    for (const id of ids) {
      const saved = quitSaved.get(id)
      if (!saved) continue
      quitSaved.delete(id)
      const back = new Map(saved.map((x) => [x.id, x.status === 'doing' ? { ...x, status: 'todo' as const } : x]))
      snapshot.tasks = snapshot.tasks.map((x) => back.get(x.id) ?? x)
      n++
    }
    if (n) pushSnapshot()
    return n
  },
  secretaryResume: (id: number) => {
    const sec = snapshot.secretary!
    snapshot.secretary = { ...sec, isBusy: true, messages: sec.messages.map((m) => (m.id === id && m.resume ? { ...m, resume: { ...m.resume, used: true } } : m)) }
    setTimeout(() => port.onmessage?.({ data: JSON.stringify({ type: 'event', name: 'snapshot', data: { ...snapshot } }) }), 60)
    return { ok: true }
  },
  // 마켓 채용: PC처럼 같은 모양의 결과만 돌려준다 (직원은 늘리지 않는다)
  hireMarket: (id: string) => ({ ok: true, message: `${t(`pack.market.${id}.name` as never)} 채용 (미리보기)`, staffIds: [] }),
  // 비서 카드 모음 '완료·보관' — 화면에 있는 대화의 끝난 카드 (최근 먼저)
  secretaryCardHistory: () => {
    const done = (snapshot.secretary?.messages ?? []).filter((m) => m.card && m.card.status !== 'pending' && m.card.status !== 'running').reverse()
    return { messages: done, hasMore: false, total: done.length }
  },
  // 설정 바꾸기: PC처럼 저장하고 새 스냅샷을 보낸다 (처음 힌트 '본 것'·힌트 끄기가 남아 같은 힌트가 다시 뜨지 않게)
  updateSettings: (patch: Partial<OfficeSnapshot['settings']>) => {
    snapshot.settings = { ...snapshot.settings, ...patch }
    setTimeout(() => port.onmessage?.({ data: JSON.stringify({ type: 'event', name: 'snapshot', data: { ...snapshot } }) }), 60)
  },
  // 메모 한 장 (폰 메모 '일 시키기' 창 — 시안 4번 다듬기 확인). ?memo=long: 10줄
  memoList: () => [{ id: 'n1', title: '금요일 휴무 공지', displayTitle: '금요일 휴무 공지', preview: '금요일 쉼 고객한테 알려야함 메일로', version: 1, createdAt: now - 3600_000, updatedAt: now - 10 * min, deletedAt: null, lineCount: MEMO_NOTE.lines.length, counts: { open: 0, byState: {} } }],
  memoGet: () => ({ note: MEMO_NOTE, links: [], claim: null }),
  memoClaim: (i: { deviceId: string; deviceKind: string }) => ({ ok: true, claim: { noteId: 'n1', deviceId: i.deviceId, deviceKind: i.deviceKind, seenAt: Date.now(), expiresAt: Date.now() + 60_000 }, note: MEMO_NOTE }),
  memoRelease: () => undefined,
  memoSave: (i: { lines: unknown[]; title: string }) => ({ ok: true, note: { ...MEMO_NOTE, ...i, version: MEMO_NOTE.version + 1 } }),
  // 예약 업무 실행 기록 — PC처럼 최근 것부터 (없는 일정이면 빈 목록)
  scheduleRuns: (id: string) => {
    if (!snapshot.schedules.some((s) => s.id === id)) return []
    const day = (n: number) => new Date(now - n * 86_400_000).toISOString().slice(0, 10)
    const at = (n: number) => now - n * 86_400_000
    return [
      { id: `${id}-r1`, scheduleId: id, staffId: 's1', date: day(1), trigger: 'auto', startedAt: at(1), endedAt: at(1) + 4 * min, result: 'done' },
      { id: `${id}-r2`, scheduleId: id, staffId: 's1', date: day(2), trigger: 'auto', startedAt: at(2), endedAt: at(2) + min, result: 'failed', reason: 'error', detail: 'AI 연결이 끊겨 멈췄어요' },
      { id: `${id}-r3`, scheduleId: id, staffId: 's1', date: day(3), trigger: 'auto', startedAt: at(3), endedAt: at(3), result: 'missed', reason: 'missed' },
    ]
  },
  draftProject: ({ request }: { request: string }) =>
    new Promise((done) =>
      setTimeout(
        () =>
          done({
            kind: 'shop',
            name: '빵집 알리기',
            goal: request.slice(0, 80),
            members: [
              { staffId: null, name: '하늘', role: '마케터', duty: '홍보 계획과 글을 써요', guide: '- 올리기 전에 먼저 보여 줘요' },
              { staffId: null, name: '다온', role: '디자이너', duty: '그림 시안을 만들어요', guide: '- 시안을 두 개 보여 줘요' },
            ],
            tasks: [
              { title: '가게 이야기 묻기', detail: '대표에게 가게 이름과 여는 날을 물어봐 주세요.', doneWhen: '필요한 내용이 모두 적혀 있어요', by: 0 },
              { title: '홍보 그림 만들기', detail: '앞에서 정한 내용으로 그림 시안을 만들어 주세요.', doneWhen: '고를 수 있는 시안이 두 개 있어요', by: 1 },
            ],
          }),
        1000,
      ),
    ),
  prepareTalks: async () => {},
  talkTold: async () => {},
  replyWord: async () => {},
  careAct: async () => {},
  officeStory: async () => ({ day: '2027-01-02', doneCount: 0, done: [], talks: [], praised: [], pals: [] }),
  draftCompany: () =>
    new Promise((done) =>
      setTimeout(
        () =>
          done({
            name: '빵집 홍보팀',
            work: '동네 빵집',
            members: [{ staffId: null, name: '한소담', role: '마케터', duty: '인스타 글과 사진 계획', guide: '- 짧고 친근하게 써요' }],
            tasks: [{ title: '이번 주에 올릴 글 3개 써 보기', detail: '빵집 인스타에 올릴 글 3개를 써 주세요.', by: 0 }],
            repeats: [{ title: '이번 주 글 계획 세우기', detail: '이번 주에 올릴 글 계획을 세워 주세요.', by: 0, weekdays: [1], time: '09:00' }],
          }),
        1000,
      ),
    ),
  draftGuide: ({ guide, request }: { guide: string; request: string }) => new Promise((done) => setTimeout(() => done([guide, `- ${request}`].filter(Boolean).join('\n')), 1000)),
  draftStaffChange: () => new Promise((done) => setTimeout(() => done({ set: { isAutonomous: true, effort: 'high', guide: '- 스스로 정하고 끝나면 알려 줘요' }, cant: ['approval'] }), 1000)),
  draftTeam: ({ request }: { request: string }) =>
    new Promise((done) =>
      setTimeout(
        () =>
          done({
            name: '빵집 홍보팀',
            description: request.slice(0, 40),
            members: [
              { staffId: null, name: '하늘', role: '마케터', duty: '인스타 글과 사진 문구를 써요', guide: '- 친근한 말투로 써요\n- 올리기 전에 먼저 보여 줘요' },
              { staffId: null, name: '다온', role: '고객 응대(CS)', duty: '손님 문의에 답장 초안을 써요', guide: '- 보내기 전에 먼저 보여 줘요' },
            ],
          }),
        2000,
      ),
    ),
  // 초안 만들기: 직원이 쓰는 동안('초안을 쓰는 중…')을 볼 수 있게 몇 초 뒤에 돌려준다
  draftManual: (_staffId: string, request: string) =>
    new Promise((done) => setTimeout(() => done({ name: 'customer-reply', title: '고객 문의 답장', description: request.slice(0, 40), body: `1. ${request}`, steps: [] }), 6000)),
  chatHistory: () => (mediaMany ? chat.filter((m) => m.id > 9000) : chat),
  // 사진·결과물 모음은 media로 종류별로 묻는다. ?media=many&oldpc=1이면 media를 모르는 예전 PC처럼 그냥 대화를 돌려준다
  chatPage: async (room: string | null, opts?: { beforeId?: number; limit?: number; media?: RoomMediaKind }) => {
    await new Promise((done) => setTimeout(done, 150))
    const media = params.get('oldpc') === '1' ? undefined : opts?.media
    const inRoom = chat.filter((m) => (m.room ?? '') === (room ?? ''))
    const hit = media ? inRoom.filter((m) => m.attachments?.some((a) => isMediaOf(media, a))) : inRoom
    const before = hit.filter((m) => m.id < (opts?.beforeId ?? Infinity))
    const limit = opts?.limit ?? 100
    return { messages: before.slice(-limit), hasMore: before.length > limit, total: hit.length, ...(media ? { media: { total: hit.flatMap((m) => m.attachments ?? []).filter((a) => isMediaOf(media, a)).length, lastId: inRoom.at(-1)?.id ?? 0 } } : {}) }
  },
  chatAround: (id: number) => chat.filter((m) => Math.abs(m.id - id) <= 50),
  findTaskReport: (taskId: string) => {
    const m = chat.findLast((x) => x.isReport && x.taskId === taskId)
    return m ? { room: m.room ?? '', chatId: m.id } : { room: '' }
  },
  // 말풍선 아래 [바꾸기] (49절): PC(office.moveTaskRequest)처럼 요청을 떼어 다른 업무(맨 위)·새 업무·기록 안 함으로 옮기고 바뀐 말풍선을 돌려준다.
  // 처음 요청(그 말로 생긴 업무)은 옮기지 않는다(null). kind: 같은 업무 안에서 추가/수정만 바꿀 때도 쓴다
  moveTaskRequest: (chatId: number, target: string, kind?: 'add' | 'change') => {
    const i = chat.findIndex((m) => m.id === chatId)
    const msg = chat[i]
    if (!msg || msg.from !== 'me') return null
    const byId = (id: string) => snapshot.tasks.find((x) => x.id === id)
    const from = snapshot.tasks.find((x) => x.requests?.some((r) => r.chatId === chatId))
    const old = from?.requests?.find((r) => r.chatId === chatId)
    if (old?.kind === 'initial') return null
    const at = Date.now()
    const nextKind = kind ?? old?.kind ?? 'add'
    let tasks = snapshot.tasks.map((x) => (x === from ? { ...x, requests: x.requests!.filter((r) => r !== old), updatedAt: at } : x))
    let linkedTask: ChatMessage['linkedTask']
    if (target === 'new') {
      const id = `rhn${at}`
      const card = normalizeRequests({ id, title: msg.text.slice(0, 40), detail: msg.text, status: 'doing', assigneeId: 's1', teamId: 't1', labId: 'lab1', result: '', createdAt: at, updatedAt: at, fromChat: { room: msg.room ?? null, chatId } } as OfficeSnapshot['tasks'][number])
      tasks = [card, ...tasks]
      linkedTask = { taskId: id, requestId: `${id}:initial`, kind: 'initial' }
    } else if (target !== 'none') {
      const topId = topTaskId(target, byId)
      if (!byId(topId)) return null
      const r = old && topId === from?.id ? { ...old, kind: nextKind } : makeRequest({ kind: nextKind, text: msg.text, at: msg.ts, chatId, room: msg.room ?? '', toStaffId: byId(topId)!.assigneeId })
      tasks = tasks.map((x) => (x.id === topId ? { ...x, requests: [...(x.requests ?? []), r].sort((a, b) => a.at - b.at), updatedAt: at } : x))
      linkedTask = { taskId: topId, requestId: r.id, kind: nextKind }
    }
    snapshot.tasks = tasks.map(normalizeRequests)
    const { linkedTask: _drop, ...rest } = msg
    const next = (linkedTask ? { ...rest, linkedTask } : rest) as ChatMessage
    chat[i] = next
    pushSnapshot()
    return next
  },
  remoteStatus: () => remoteStatus,
  openTailscaleApp: async () => (params.get('tsopen') === 'fail' ? { ok: false, reason: 'failed' } : params.get('tsopen') === 'missing' ? { ok: false, reason: 'not_installed' } : { ok: true }),
  // ?nomanual=1: 매뉴얼 0개 (빈 상태에도 능력 추가 버튼이 보이는지, 리뷰 R1-2)
  listManuals: () => params.get('nomanual') === '1' ? [] : [
    { name: 'work-flow', description: '기획→디자인→개발→리뷰→QA', kind: 'process', scope: 'user', projectDir: null, path: '/x', body: '', steps: [] },
    { name: 'fix-qa', description: 'QA 티켓 수정', kind: 'personal', scope: 'user', projectDir: null, path: '/y', body: '', steps: [] },
    ...(isErrs ? [{ name: 'weekly-report', description: '주간 보고 정리', kind: 'process', scope: 'user', projectDir: null, path: '/z', body: '', steps: [], error: 'steps[1].role: 문자열이어야 해요 (받은 값: null)' }] : []),
    ...(isMany ? DEMO_MORE_MANUALS : []),
  ],
  // demo: 하루 기록의 끝낸 일을 그 언어로 (demoData.ts DEMO_DAY_LOG)
  timeline: () => demo && LANGS.includes(demo) ? DEMO_DAY_LOG.map((l, i) => ({ id: i, staffId: l.from, ts: now - l.ago * min, type: 'result', text: l.text[demo] })) : staff.slice(0, 5).map((s, i) => ({ id: i, staffId: s.id, ts: now - i * 7 * min, type: 'result', text: `${s.name}: 작업을 마쳤어요` })),
  getRecord: (id: string) => ({
    staffId: id,
    logs: [
      { id: 1, staffId: id, ts: now - 20 * min, type: 'instruction', text: '📱 원격 폰 배치안을 만들어 주세요' },
      { id: 2, staffId: id, ts: now - 10 * min, type: 'reply', text: '기존 화면을 390폭으로 캡처해 볼게요.\n\n| 화면 | 상태 |\n|---|---|\n| 보드 | 완료 |' },
      // 답장 예시: 위 직원 답을 인용한 내 말 + 짧은 직원 답 (짧은 말풍선의 메뉴 자리 확인용, 12-18)
      { id: 3, staffId: id, ts: now - 9.8 * min, type: 'instruction', text: '이 표에 결재 화면도 넣어 주세요', replyTo: { id: 2, from: id, text: '기존 화면을 390폭으로 캡처해 볼게요. | 화면 | 상태 | |---|---| | 보드 | 완료 |' } },
      { id: 4, staffId: id, ts: now - 9.5 * min, type: 'reply', text: '네, 알겠습니다.' },
      // focus=1: 결과 검토 카드(k5 원격 프로토콜 v2)의 시안이 붙은 말 + 그 아래 지난 말 30줄 — '대화 보기'로 그 말까지 올라가 강조되는지 (12-09)
      ...(params.get('focus') === '1'
        ? [
            { id: 31, staffId: id, ts: now - 9 * min, type: 'result', text: '원격 프로토콜 v2 규격 시안을 올렸어요.', attachments: [{ id: FOCUS_ARTIFACT.id, name: FOCUS_ARTIFACT.name, path: '', mime: 'text/html', size: FOCUS_ARTIFACT.size, artifact: FOCUS_ARTIFACT }] },
            ...Array.from({ length: 30 }, (_, i) => ({ id: 40 + i, staffId: id, ts: now - 8 * min + i * 1000, type: i % 2 ? 'reply' : 'instruction', text: `지난 대화 ${i + 1}번` })),
          ]
        : []),
      ...(params.get('media') === '1'
        ? [
            { id: 5, staffId: id, ts: now - 8 * min, type: 'reply', text: '캡처했어요.', attachments: [{ id: demoPhoto('직원 화면 1', 780, 1688, '#a8d8ff', '#ffe0b3'), name: '캡처-1.png', path: '', mime: 'image/png', size: 1 }] },
            { id: 6, staffId: id, ts: now - 6 * min, type: 'reply', text: '하나 더요.', attachments: [{ id: demoPhoto('직원 화면 2', 2800, 1800, '#d9c9ff', '#c9ffe6'), name: '캡처-2.png', path: '', mime: 'image/png', size: 1 }] },
          ]
        : []),
      // runs=1: 연속 메시지 묶기 — 내 지시 2개 연속 · 직원 답 2개 연속 · 일 기록 줄이 끼면 끊김 · 5분 넘게 벌어지면 끊김
      ...(params.get('runs') === '1'
        ? [
            { id: 11, staffId: id, ts: now - 5 * min, type: 'instruction', text: '폰 화면도 같이 봐 주세요' },
            { id: 12, staffId: id, ts: now - 5 * min, type: 'instruction', text: '어둠 테마도요' },
            { id: 13, staffId: id, ts: now - 4 * min, type: 'reply', text: '네, 둘 다 볼게요.' },
            { id: 14, staffId: id, ts: now - 4 * min, type: 'reply', text: '먼저 폰부터 찍어요.' },
            { id: 15, staffId: id, ts: now - 3 * min, type: 'tool', text: 'Bash: npm run build' },
            { id: 16, staffId: id, ts: now - 2 * min, type: 'reply', text: '빌드했어요. 캡처를 붙일게요.' },
          ]
        : []),
      // internal=1: 앱이 보낸 안내문 — 원문 대신 쉬운 이름 한 줄(누르면 원문), 대표가 쓴 지시는 말풍선 그대로
      ...(params.get('internal') === '1'
        ? [
            { id: 21, staffId: id, ts: now - 2 * min, type: 'instruction', text: '[팀원 보고] 최가독(설계): 설계안을 정리했어요.\n저장은 그대로 두고 화면에서만 이름을 붙입니다.' },
            { id: 22, staffId: id, ts: now - 2 * min, type: 'reply', text: '설계안대로 구현할게요.' },
            { id: 23, staffId: id, ts: now - 1 * min, type: 'instruction', text: '[자동 점검] 보고에 남은 일이 있는데 지금 맡겨진 일이 없습니다. 지금 팀원에게 맡기거나 업무 카드로 올리세요. 대표 결정을 기다리는 중이면 아무것도 하지 말고 한 줄로만 답하세요.' },
            { id: 24, staffId: id, ts: now - 1 * min, type: 'instruction', text: '[대표 답변] 질문: 지금 커밋할까요?\n답: 푸시까지 해\n이 답으로 이어서 진행하세요.' },
            { id: 25, staffId: id, ts: now, type: 'instruction', text: '알림 배너도 정식 배포 때 같이 봐 주세요' },
            { id: 26, staffId: id, ts: now, type: 'instruction', text: `${t('staff.msg.subDone', { title: '메모 지우기 기능' })}\n\n### 화면 만들기 — 최가독\n지우기 버튼을 넣었습니다.\n- 목록에서 바로 지웁니다.\n- 지우기 전에 한 번 묻습니다.\n\n### 품질 확인 — 오큐에이\n모두 통과했습니다.` },
            { id: 27, staffId: id, ts: now, type: 'instruction', text: `📱 원격 ${t('staff.msg.board', { title: '첫 화면 문구 다듬기' })}\n첫 화면 제목을 더 짧게 고칩니다.\n\n## 완료 기준\n제목이 한 줄에 들어갑니다.` },
            { id: 28, staffId: id, ts: now, type: 'instruction', text: '📱 원격 다 되면 알려 주세요' },
            { id: 29, staffId: id, ts: now, type: 'instruction', text: `📱 원격 ${t('staff.msg.delegated', { lead: '정리드', instruction: '[로그인 버그] 로그인 화면이 멈추는 문제를 고쳐 주세요.' })}` },
            { id: 30, staffId: id, ts: now, type: 'instruction', text: `📱 원격 ${t('staff.msg.helpRequest', { from: '이디자', text: '버튼 색을 확인해 주세요.' })}` },
          ]
        : []),
      // teammate=1: 팀원이 보낸 지시·도움 요청(왼쪽, 보낸 팀원 얼굴) — 매뉴얼 지시와 대표가 쓴 말은 오른쪽 '나' 그대로
      ...(params.get('teammate') === '1'
        ? [
            { id: 61, staffId: id, ts: now - 3 * min, type: 'instruction', text: '첫 화면 문구를 더 짧게 고쳐 주세요' },
            { id: 62, staffId: id, ts: now - 3 * min, type: 'instruction', text: t('staff.msg.delegated', { lead: '최가독', instruction: '[로그인 버그] 로그인 화면이 멈추는 문제를 고쳐 주세요.\n재현 순서는 업무 카드에 적어 두었습니다.' }) },
            { id: 63, staffId: id, ts: now - 2 * min, type: 'instruction', text: `📱 원격 ${t('staff.msg.delegated', { lead: '최가독', instruction: '비밀번호 찾기 화면도 같이 봐 주세요.' })}` },
            { id: 64, staffId: id, ts: now - 2 * min, type: 'instruction', text: `📱 원격 ${t('staff.msg.helpRequest', { from: '이디자', text: '버튼 색을 확인해 주세요.' })}` },
            { id: 65, staffId: id, ts: now - 1 * min, type: 'reply', text: '네, 로그인 화면부터 보겠습니다.' },
            { id: 66, staffId: id, ts: now - 1 * min, type: 'instruction', text: '[업무 매뉴얼: fix-qa] "fix-qa" 스킬(매뉴얼)을 사용해서 처리해 주세요.\n로그인 버그를 고쳐 주세요' },
            { id: 67, staffId: id, ts: now, type: 'instruction', text: '📱 원격 다 되면 알려 주세요', replyTo: { id: 62, from: 'teammate', name: '최가독', text: '로그인 화면이 멈추는 문제를 고쳐 주세요. 재현 순서는 업무 카드에 적어 두었습니다.' } },
          ]
        : []),
      // notes=1: 단체방에서 보낸 말 뒤에 앱이 붙인 안내(방의 앞 글·붙이기·계획 먼저·분류) — 말풍선엔 대표가 쓴 말만
      ...(params.get('notes') === '1'
        ? [
            { id: 51, staffId: id, ts: now - 3 * min, type: 'instruction', text: `[단체방] 그래서 어느 안이 더 나아요?\n\n${t('staff.msg.roomContext')}\n- 대표: 시안 두 개를 비교해 줘\n바로 앞 글 — 이디자 (48자 중 앞 48자):\nA안은 글자가 크고, B안은 한 화면에 더 많이 보입니다.\n\n${t('staff.msg.requestAttachHint', { chatId: 77, list: '- 첫 화면 시안 (id: t1, 하는 중)' })}\n\n${t('staff.msg.chatPlanFirst', { chatId: 77 })}` },
            { id: 52, staffId: id, ts: now - 2 * min, type: 'reply', text: 'B안을 권합니다. 한 화면에서 비교하기 쉽습니다.' },
            { id: 53, staffId: id, ts: now - 1 * min, type: 'instruction', text: `[단체방] B안으로 해 주세요.\n제목은 조금 더 크게\n버튼은 아래로\n색은 그대로\n사진은 빼고\n금요일까지 부탁해요\n\n${t('staff.msg.requestLinkedSelf', { title: '첫 화면 시안', requestId: 'r1' })}` },
          ]
        : []),
      ...sentLogs.filter((l) => l.staffId === id),
    ],
    hasMore: false,
    costUsd: 1.2,
    tokensIn: 800_000,
    tokensOut: 60_000,
  }),
  getRecordBefore: () => ({ logs: [], hasMore: false }),
  payslip: () => slip,
  ledger: () => [{ ts: now - 3600_000, amount: 3_000_000, kind: 'bonus', label: '업무 완료 보너스' }],
  missions: () => ({
    daily: [
      { id: 'd1', key: 'mission:demo:d1', emoji: '✅', label: '업무 3건 끝내기', metric: 'tasks', target: 3, reward: 500_000, progress: 3, isClaimed: false },
      { id: 'd2', key: 'mission:demo:d2', emoji: '🪙', label: '오늘 100만 원 벌기', metric: 'earned', target: 1_000_000, reward: 300_000, progress: 400_000, isClaimed: false },
    ],
    achievements: [
      { id: 'a1', key: 'ach:a1', emoji: '🚀', label: '첫 업무 완료', metric: 'tasks', target: 1, reward: 1_000_000, progress: 1, isClaimed: false },
      { id: 'a2', key: 'ach:a2', emoji: '🏆', label: '업무 10건 완료', metric: 'tasks', target: 10, reward: 3_000_000, progress: 10, isClaimed: false },
      { id: 'a3', key: 'ach:a3', emoji: '💼', label: '직원 3명 고용', metric: 'tasks', target: 3, reward: 2_000_000, progress: 3, isClaimed: true },
    ],
  }),
  claimMission: () => ({ ok: true, message: '받았어요.' }),
  setTitle: () => undefined,
  dailyReport: () => '## 오늘 한 일\n- 프로토콜 v2 규격',
  hooksStatus: () => ({ installed: false, isAskInstalled: false, port: 47823 }),
  claudeStatus: () => ({ isLoggedIn: true, email: 'me@example.com', authMethod: 'claude.ai', hasTerminalClaude: true }),
  providerStatus: () => ({
    claude: { state: 'ready', account: 'me@example.com', authMethod: 'claude.ai', plan: 'max', models: [], defaultModel: '', error: '' },
    codex: FAKE_CODEX.length
      ? { state: 'ready', account: 'me@example.com', authMethod: 'chatgpt', plan: 'plus', models: FAKE_CODEX, defaultModel: FAKE_CODEX[0], error: '', modelDots: Object.fromEntries(FAKE_CODEX.flatMap((m) => (codexDots(m) ? [[m, codexDots(m)]] : []))) }
      : { state: 'loggedOut', account: '', authMethod: '', plan: '', models: [], defaultModel: '', error: '' },
  }),
  equipmentCatalog: () => ({ mcpServers: [], skills: [] }),
  refreshEquipment: () => ({ mcpServers: [], skills: [] }),
  customMcpList: () => [],
  listAgentTemplates: () => [],
  missingFiles: () => [],
  taskReReviews: () => wsReReviews,
  workRevertInfo: () => ({ available: false, startedAt: 0, files: [], skipped: [] }),
  workChanges: () => {
    const files = params.get('files') === '1' ? DEMO_CHANGED_FILES : []
    return { cwd: '/Users/me/x', isGit: true, branch: 'main', files, diff: '', hasGh: true, ahead: 0, summary: summarizeChanges(files) }
  },
  refreshPlanUsage: () => snapshot.planUsage,
  releasePlanHold: async () => {},
  // ?rw=1 [바로 시작]: PC(office.ts releasePlanHoldItem)처럼 그 항목만 빼고 일을 시작한다 — 카드는 진행 중, 담당 직원은 일하는 중. 다른 보류·회복 시각은 그대로
  releasePlanHoldItem: async (itemId: string) => {
    const hold = snapshot.planHold
    const item = hold?.items.find((h) => h.id === itemId)
    if (!hold || !item) throw new Error(t('planHold.itemMissing'))
    snapshot.planHold = { ...hold, items: hold.items.filter((h) => h !== item) }
    const at = Date.now()
    if (item.kind === 'task') snapshot.tasks = snapshot.tasks.map((x) => (x.id === item.id ? { ...x, status: 'doing', updatedAt: at } : x))
    Object.assign(staff.find((x) => x.id === item.staffId) ?? {}, { status: 'working', activity: 'Edit', statusSince: at })
    pushSnapshot()
  },
  // decor=1: 칸 배치를 고정 데이터에 바로 반영하고 snapshot 이벤트로 알린다 (PC 메인 검사는 하지 않음)
  placeGridItem: (itemId: string, floor: number, gx: number, gy: number, rot: number) => {
    const uid = crypto.randomUUID()
    setGrid([...snapshot.shop.grid, { uid, itemId, floor, gx, gy, rot: rot as 0 }])
    return { uid }
  },
  moveGridItem: (uid: string, floor: number, gx: number, gy: number, rot: number) => setGrid(snapshot.shop.grid.map((g) => (g.uid === uid ? { ...g, floor, gx, gy, rot: rot as 0 } : g))),
  setGridItemOn: (uid: string, isOn: boolean) => setGrid(snapshot.shop.grid.map((g) => (g.uid === uid ? { ...g, isOn } : g))),
  stowAllGrid: (floor: number, keepSeats: boolean) => {
    const out = snapshot.shop.grid.filter((g) => (floor === 0 || g.floor === floor) && !(keepSeats && /desk|chair/.test(g.itemId)))
    setGrid(snapshot.shop.grid.filter((g) => !out.includes(g)))
    return out
  },
  restoreGridItems: (items: GridItem[]) => setGrid([...snapshot.shop.grid, ...items.filter((i) => !snapshot.shop.grid.some((g) => g.uid === i.uid))]),
  moveSeatSet: (floor: number, parts: SeatSetPart[]) =>
    setGrid([...snapshot.shop.grid.filter((g) => !parts.some((p) => p.uid === g.uid)), ...parts.map((p) => ({ uid: p.toUid ?? p.uid, itemId: snapshot.shop.grid.find((g) => g.uid === p.uid)?.itemId ?? p.itemId, floor, gx: p.gx, gy: p.gy, rot: p.rot }))]),
  storeItem: (uid: string) => setGrid(snapshot.shop.grid.filter((g) => g.uid !== uid)),
  approveAlways: async () => true,
  approvalRules: async () => [],
  approvalHistoryAll: async () => ({ records: [], hasMore: false }),
  // 직원 패널 결재 탭 '내가 내린 결재' 예시 3건 (없으면 탭을 열자마자 화면이 멈춘다)
  approvalHistory: async (staffId: string) => {
    const records = [
      { id: 3, staffId, approvalId: 'h3', decidedAt: now - 20 * min, result: 'approved' as const, actor: 'pc' as const, toolName: 'Edit', summary: '파일 수정: src/renderer/features/StaffPanel.tsx' },
      { id: 2, staffId, approvalId: 'h2', decidedAt: now - 90 * min, result: 'rejected' as const, actor: 'phone' as const, toolName: 'Bash', summary: 'git push --force' },
      { id: 1, staffId, approvalId: 'h1', decidedAt: now - 26 * 60 * min, result: 'approved' as const, actor: 'auto' as const, toolName: 'Bash', summary: 'pnpm test' },
    ]
    return { records, hasMore: false, total: records.length }
  },
  deleteApprovalRule: async () => {},
  // ?errs=1: 지식 불러오기 실패 — 원문(SQLITE_BUSY)은 [자세히]로 접히고 쉬운 문장만 보인다
  knowledgeList: async () => {
    if (isErrs) throw new Error("Error invoking remote method 'knowledge:list': Error: SQLITE_BUSY: database is locked")
    // demo: '작은 온라인 가게' 지식 4개 (demoData.ts)
    if (demo && LANGS.includes(demo)) return SHOP_KNOWLEDGE.map((k): KnowledgeEntry => ({ id: k.id, kind: k.kind, title: k.title[demo], body: k.body[demo], tags: k.tags[demo], staffId: k.staffId, staffName: k.staffId ? (DEMO_STAFF.find((s) => s.id === k.staffId)?.name[demo] ?? '') : '', docPath: null, createdAt: now - (k.agoDay + 1) * 86_400_000, updatedAt: now - k.agoDay * 86_400_000 - 3 * 3600_000 }))
    return params.get('know') === '1' ? DEMO_KNOWLEDGE : []
  },
  // ?errs=1: 아래 가짜 함수들도 프로그램 원문으로 실패한다 (원래는 없던 함수라 값 없이 성공 — 평소엔 그대로)
  setAutoFull: async () => {
    if (isErrs) throw new Error("Error invoking remote method 'office:setAutoFull': Error: SQLITE_BUSY: database is locked")
  },
  // 짝 코드 창·새 휴대폰 허락 창은 PC 화면 전용 — 휴대폰 미리보기에선 창이 안 뜬다
  peerPairStart: async () => {
    if (isErrs) throw new Error("Error invoking remote method 'office:peerPairStart': Error: listen EADDRINUSE: address already in use 0.0.0.0:47900")
  },
  peerPairConnect: async () => {
    if (isErrs) throw new Error("Error invoking remote method 'office:peerPairConnect': Error: connect ECONNREFUSED 192.168.0.12:47900")
  },
  remoteDecideDevice: async () => {
    if (isErrs) throw new Error("Error invoking remote method 'office:remoteDecideDevice': Error: ENOENT: no such file or directory, open '/Users/***/Library/Application Support/AI Office/remote-devices.json'")
  },
  // 사람 바꾸기 저장(orgGroup saveGroupPeople): 팀은 마지막 updateTeam(리더), 프로젝트는 updateLab(사람)에서 실패
  updateTeam: async (_id: string, patch: Record<string, unknown>) => {
    if (isErrs && 'leadId' in patch) throw new Error("Error invoking remote method 'office:updateTeam': Error: SQLITE_CONSTRAINT: FOREIGN KEY constraint failed")
  },
  updateLab: async (_id: string, patch: Record<string, unknown>) => {
    if (isErrs && 'memberIds' in patch) throw new Error("Error invoking remote method 'office:updateLab': Error: SQLITE_CONSTRAINT: FOREIGN KEY constraint failed")
  },
  saveKnowledge: async (input: KnowledgeInput) => ({ id: input.id ?? 'k1', kind: input.kind, title: input.title, body: input.body, tags: input.tags ?? [], staffId: null, staffName: '', docPath: input.docPath ?? null, createdAt: now, updatedAt: now }),
  deleteKnowledge: async () => {},
  galleryList: async () => {
    if (RESULTS === 'error') throw new Error('gallery preview error')
    return RESULTS === null ? DOC_GALLERY : RESULT_GALLERY
  },
  // ?results=N의 아티팩트만 답한다 (없을 때는 예전처럼 값이 없다)
  artifactList: () => (RESULTS === null ? undefined : [...RESULT_ARTIFACTS.values()]),
  artifactVersions: (id: string) => {
    const a = RESULT_ARTIFACTS.get(id)
    if (RESULTS === null) return undefined
    return a ? Array.from({ length: a.version }, (_, i) => ({ version: i + 1, name: a.name, size: a.size - (a.version - 1 - i) * 200, createdAt: a.updatedAt - (a.version - 1 - i) * 20 * min })) : []
  },
  deleteGalleryEntry: async () => {},
  runDemoDayNow: async () => {},
  demoReact: async () => {},
  markReportsRead: async () => {},
  autoApproveLog: () =>
    params.get('auto') === '1'
      ? [
          { id: 'h1', at: now - 40 * min, staffId: 's3', staffName: '최가독', kind: 'approval', toolName: 'Edit', summary: 'src/renderer/layout/PhoneShell.tsx', category: 'edit' },
          { id: 'h2', at: now - 32 * min, staffId: 's9', staffName: '임안드', kind: 'approval', toolName: 'Bash', summary: './gradlew assembleDebug', category: 'command' },
          { id: 'h3', at: now - 20 * min, staffId: 's6', staffName: '이디자', kind: 'answer', toolName: 'AskUserQuestion', summary: '아래 탭 순서를 어떻게 할까요? → 사무실 먼저 (근거: 폰 배치안 2-2절)', category: 'other' },
        ]
      : [],
}
presetQuit()
// ?thread=one|many|hidden: 업무 대화방 예시 (threadFake.ts). 인자가 없어도 새 통로(받는 업무 묻기·업무 대화방·안 읽은 수)는 답한다
Object.assign(
  impl,
  installThreadFake({
    snapshot,
    staff,
    chat,
    pushSnapshot,
    emitChat: (m) => {
      const data = JSON.stringify({ type: 'event', name: 'chat', data: m })
      setTimeout(() => port.onmessage?.({ data }), 30)
    },
    settleApproval,
  }),
)
// demo일 때 메모·업무 대화·보고·결과물(엑셀 미리보기)은 '지출 정리' 이야기로 (demoStory.ts)
if (demo && LANGS.includes(demo)) Object.assign(impl, installDemoStory(demo, { snapshot, chat, push: (name, data) => (name === 'snapshot' ? pushSnapshot() : void setTimeout(() => port.onmessage?.({ data: JSON.stringify({ type: 'event', name, data }) }), 60)) }))

// PC 서버(v2 분류표)와 같은 응답
const PC_ONLY: Record<string, string> = { pickFolder: 'enter_path', pickFiles: 'enter_path', openAttachment: 'download_file', openFoundFile: 'open_on_pc', openKnowledgeDoc: 'open_on_pc', resumeInTerminal: 'open_on_pc', openClaudeLogin: 'open_on_pc', openCodexLogin: 'open_on_pc', remoteQr: 'open_on_pc', setRemoteFullAccess: 'open_on_pc', setHooksInstalled: 'open_on_pc', setAskHookInstalled: 'open_on_pc', revertWork: 'open_on_pc', setRemoteMode: 'open_on_pc', refreshRemoteTailscale: 'open_on_pc', dismissRemoteTsNotice: 'open_on_pc', openTailscaleApp: 'open_on_pc' }

function setGrid(grid: OfficeSnapshot['shop']['grid']) {
  snapshot.shop = { ...snapshot.shop, grid }
  setTimeout(() => port.onmessage?.({ data: JSON.stringify({ type: 'event', name: 'snapshot', data: { ...snapshot } }) }), 60)
}

/** 폰 앱이 화면 위에 그리는 PC 칩 흉내 (chip=집 PC): 안드로이드 WebShell·PcPicker와 같은 자리 규칙 — 높이 48, pad면 칸 왼쪽 끝·아니면 칸 가운데, 칸 폭 80 미만이면 이름 숨김.
 *  글자색도 셸처럼: 화면이 알린 dark로 고르고, 없으면 폰 시스템 테마. chipsys=1이면 dark를 무시하는 옛 셸(폰 다크·앱 라이트에서 흰 글자가 묻히던 12-21 문제) */
function drawFakeChip(msg: { show: boolean; x?: number; y?: number; w?: number; pad?: boolean; dark?: boolean }) {
  const name = params.get('chip')
  const root = document.documentElement
  document.getElementById('fake-pc-chip')?.remove()
  if (!name || !msg.show) {
    root.style.removeProperty('--pc-chip')
    root.removeAttribute('data-pcchip')
    return
  }
  const chip = document.body.appendChild(document.createElement('div'))
  chip.id = 'fake-pc-chip'
  const w = msg.w ?? 0
  chip.style.cssText = `position:fixed;z-index:9999;top:${Math.max(0, (msg.y ?? 24) - 24)}px;height:48px;max-width:${w}px;display:flex;align-items:center;gap:7px;padding:0 4px;pointer-events:none;color:${chipDark(msg.dark) ? '#F2F2F2' : '#13161C'};font:700 15px/1 system-ui`
  chip.appendChild(document.createElement('i')).style.cssText = 'width:8px;height:8px;border-radius:50%;background:#3FC168;flex:none'
  if (w >= 80) {
    const label = chip.appendChild(document.createElement('span'))
    label.style.cssText = 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis'
    label.textContent = name
  }
  const caret = chip.appendChild(document.createElement('span'))
  caret.style.cssText = 'opacity:.6;flex:none;font-size:12px'
  caret.textContent = '⌄'
  chip.style.left = `${msg.pad ? (msg.x ?? 0) : (msg.x ?? 0) + Math.max(0, (w - chip.offsetWidth) / 2)}px`
  // 셸처럼 칩 오른쪽 끝을 화면에 알린다 (pad가 아니면 비킬 것이 없어 0)
  root.style.setProperty('--pc-chip', `${msg.pad ? (msg.x ?? 0) + chip.offsetWidth : 0}px`)
  root.toggleAttribute('data-pcchip', !!msg.pad)
}

/** 셸 Theme.kt onSurface(다크 F2F2F2·라이트 13161C)를 고르는 기준 */
function chipDark(dark: boolean | undefined): boolean {
  if (dark !== undefined && params.get('chipsys') !== '1') return dark
  return matchMedia('(prefers-color-scheme: dark)').matches
}

const browserRelay = params.get('browser')
const askBrowser = async (method: string, args: unknown[]) => {
  const r = await fetch(browserRelay!, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ method, args }) })
  return { ...(await r.json()), status: r.status }
}
if (browserRelay) {
  // 실제로는 이벤트 통로로 오는 상태 변화
  let last = ''
  setInterval(async () => {
    const r = await askBrowser('state', []).catch(() => null)
    const text = JSON.stringify(r?.result?.states ?? [])
    if (text !== last) port.onmessage?.({ data: `{"type":"event","name":"browserState","data":${(last = text)}}` })
  }, 500)
}

type Port = { postMessage(text: string): void; onmessage: ((e: { data: string }) => void) | null }
const port: Port = {
  onmessage: null,
  postMessage(text) {
    const msg = JSON.parse(text)
    const reply = (m: unknown) => setTimeout(() => port.onmessage?.({ data: JSON.stringify(m) }), 30)
    const ok = (result: unknown) => reply({ type: 'result', id: msg.id, ok: true, result: result === undefined ? null : result })
    const fail = (status: number, code: string, message: string, alternative?: string) => reply({ type: 'result', id: msg.id, ok: false, error: { status, code, message, ...(alternative ? { alternative } : {}) } })
    if (msg.type === 'chip') return drawFakeChip(msg)
    if (msg.type === 'ready') {
      reply({ type: 'hello', platform: 'android', appVersion: '1.1.0-preview', protocol: 2, isTablet: innerWidth >= 840 })
      reply({ type: 'connection', state: 'open' })
      const banner = params.get('banner')
      if (banner) setTimeout(() => port.onmessage?.({ data: JSON.stringify({ type: 'connection', state: banner }) }), 1200)
      // ime=259: 셸 1.1.0처럼 키보드를 띄운 척 — WebView는 그대로, <html>의 --ime와 insets 메시지로 알린다 (features:['ime']를 보낸 화면만)
      const ime = Number(params.get('ime'))
      if (ime > 0 && msg.features?.includes('ime'))
        setTimeout(() => {
          document.documentElement.style.setProperty('--ime', `${ime}px`)
          port.onmessage?.({ data: JSON.stringify({ type: 'insets', ime }) })
          const kb = document.body.appendChild(document.createElement('div'))
          kb.textContent = `가상 키보드 (ime ${ime}px)`
          kb.style.cssText = `position:fixed;left:0;right:0;bottom:0;height:${ime}px;z-index:100;display:flex;align-items:center;justify-content:center;color:#fff;font:13px sans-serif;background:repeating-linear-gradient(45deg,#3a3f55,#3a3f55 10px,#2a2e40 10px,#2a2e40 20px)`
        }, 1500)
      return
    }
    if (msg.type === 'call') {
      // PC 서버처럼: hello는 아는 능력만 돌려주고, 예전 PC는 hello·칸 배치를 모른다 (office-iso-tech.md 4-3절)
      const isOldPc = params.get('pc') === 'old'
      if (isOldPc && (msg.method === 'hello' || msg.method === 'placeGridItem' || msg.method === 'moveGridItem' || msg.method === 'hireMarket')) return fail(404, 'unknown_method', '알 수 없는 메서드예요')
      // ?errs=1은 자율 기능(remote-autonomy)도 아는 PC로 답한다 — 안 그러면 자율 진행 호출이 가짜 함수에 닿기 전에 'PC를 업데이트해 주세요'로 막힌다
      if (msg.method === 'hello') return ok({ capabilities: (msg.args[0]?.capabilities ?? []).filter((c: string) => c === 'iso-office' || (isErrs && c === 'remote-autonomy')) })
      // ?capafail=1: 업무 방법 목록 조회 실패 — 능력 추가 창의 '불러오지 못했어요'·[다시 시도] 확인용 (?capa=skill과 함께)
      if (params.get('capafail') === '1' && msg.method === 'skillImported') return fail(500, 'internal', '목록을 읽지 못했어요')
      if (PC_ONLY[msg.method]) return fail(422, 'pc_only', '휴대폰에서는 할 수 없어요. PC에서 해 주세요', PC_ONLY[msg.method])
      const isCutting = msg.method === 'regenerateRemoteQr' || (msg.method === 'setRemoteEnabled' && msg.args[0] === false)
      if (isCutting && !msg.confirm) return fail(400, 'confirm_required', '이 휴대폰의 연결이 끊어져요. 확인한 뒤 다시 보내 주세요')
      // async 가짜 함수는 값이 나온 뒤 보낸다 (Promise를 그대로 JSON으로 만들면 {}가 된다)
      // 가짜 함수가 던지면(?errs=1 등) PC 서버처럼 실패로 답한다 — 안 그러면 화면이 '불러오는 중'에 멈춘다
      recordCall(msg.method, msg.args)
      return void Promise.resolve()
        .then(() => impl[msg.method]?.(...(msg.args as never[])))
        .then(ok, (e: unknown) => fail(500, 'internal', e instanceof Error ? e.message : String(e)))
    }
    // 직원 브라우저: ?browser=주소면 시험용 실제 중계로 넘긴다 (본문은 POST /v2/browser와 같다). 없으면 켜진 브라우저가 없는 PC
    if (msg.type === 'browser') {
      if (params.get('pc') === 'old') return fail(404, 'not_found', '찾을 수 없어요')
      if (!browserRelay) return msg.method === 'state' ? ok({ me: 'phone:preview', states: [] }) : fail(500, 'call_failed', '켜진 브라우저가 없어요')
      return void askBrowser(msg.method, msg.args).then((r) => (r.ok ? ok(r.result) : fail(r.status, r.error, r.message)), () => fail(0, 'unreachable', 'PC에 닿지 않아요'))
    }
    if (msg.type === 'upload') return ok({ id: crypto.randomUUID(), name: msg.name, mime: msg.mime, size: Math.floor((msg.base64.length * 3) / 4) })
    // 예전 PC(1.4.5 전)는 결과물 받기 주소를 몰라 not_found로 답한다
    if ((msg.type === 'read' || (msg.type === 'download' && msg.kind === 'artifact')) && params.get('pc') === 'old') return fail(404, 'not_found', '찾을 수 없어요')
    const stats = window.__artifactStats
    if (msg.type === 'read' && stats) {
      stats.reads++
      stats.reading++
      stats.maxReading = Math.max(stats.maxReading, stats.reading)
      return void setTimeout(() => {
        stats.reading--
        const a = RESULT_ARTIFACTS.get(msg.fileId)
        if (!a || RESULT_MISSING.has(a.id)) return fail(404, 'file_not_found', '파일을 찾을 수 없어요')
        ok({ name: a.name, text: resultSource(a, msg.version ?? a.version) })
      }, 250)
    }
    if (msg.type === 'read') return ok({ name: 'preview.html', text: '<h1>미리보기 결과물</h1><p>휴대폰에서 받은 원본이에요.</p>' })
    if (msg.type === 'download') return ok(msg.name || `${msg.fileId}.html`)
    // 셸은 자산 출처의 미리보기 주소를 준다. 브라우저 미리보기는 blob 주소로 대신한다 (blob은 화면 CSP를 물려받아 스크립트는 안 돈다)
    if (msg.type === 'view') return ok({ url: URL.createObjectURL(new Blob([msg.html], { type: 'text/html' })) })
  },
}
window.OfficeBridge = port

// 처음 띄울 때 안내창이 뜨지 않게 (news=1이면 지난 버전 1.10.1을 본 것으로 둬 '새로워진 점' 창을, news=22면 2.1.0을 본 것으로 둬 비서의 2.2 새 기능 안내를 띄운다)
// phone=new면 처음 연결하는 새 폰처럼: 기기 기록을 비워 '휴대폰에서는 이렇게 써요' 한 장이 뜨게 한다 (lib/phoneIntro.ts, 11-4)
try {
  if (params.get('phone') === 'new') ['office:lastSeenVersion', 'office:phoneIntro', 'ai-office:webOwner'].forEach((k) => localStorage.removeItem(k))
  else localStorage.setItem('office:lastSeenVersion', params.get('news') === '1' ? '1.10.1' : params.get('news') === '22' ? '2.1.0' : APP_VERSION)
  // xp=…면 개편 안내를 보려고 비워 둔다 (예전 레벨은 경험치로 센다)
  if (!params.has('xp')) {
    localStorage.setItem('office:lastSeenLevel', '99')
    localStorage.setItem('office:levelRevamp20Seen', '1')
  }
} catch {}

// 다른 PC 창 표시 (52절 A안) 확인용: 가짜 워크스페이스 통로. 다시 연결·끊김은 목록 상태로 강제한다
{
  const q = new URLSearchParams(location.search)
  const color = q.get('pcws')
  if (color === 'blue' || color === 'teal' || color === 'orange') {
    const status = q.get('pcstate') === 'offline' ? 'offline' : q.get('pcstate') === 'reconnecting' ? 'reconnecting' : 'ready'
    const ws = { id: 'w1', peerId: 'p1', name: q.get('pcname') || 'Flittoui-MacBookPro-75', color, order: 0, lastUsedAt: 1, status, pending: 0 } as const
    const state = { list: [ws], current: q.get('pcself') === '1' ? 'self' : 'w1' }
    window.officeWorkspaces = {
      state: async () => state,
      switchTo: async (target) => (console.log('[preview] switchTo', target), true),
      onChange: () => () => {},
    }
  }
}
