// 소개 사이트 스크린샷용 '자란 회사' (office3d=1&demo=ko|en|ja|zh와 함께): grow=<회사 레벨>(&fun=1) — 길가의 프로젝트 건물, 고른 목표의 할 일, 회사 신문
// 앱(dist-mobile)에는 들어가지 않는다 — fakeShell.ts·main.ts만 쓴다
import type { Lang } from '@shared/i18n'
import type { Paper3d } from '@shared/office3dPaper'
import type { SiteKind } from '@shared/office3dSites'
import { COMPANY_LEVELS, companyFromXp, type Lab, type OfficeSnapshot, type Task } from '@shared/types'
import { DEMO_STAFF } from './demoData'

type Text = Record<Lang, string>
const DAY_MS = 86_400_000
/** 길가의 프로젝트: 건물 종류 · 지금까지 끝낸 일 수 */
const SITES: { kind: SiteKind; done: number; color: string; name: Text; isEnded?: boolean }[] = [
  { kind: 'rocket', done: 24, color: '#5B9BEF', name: { ko: '예약 앱 만들기', en: 'Booking app', ja: '予約アプリ作り', zh: '制作预约应用' } },
  { kind: 'market', done: 5, color: '#e8925a', name: { ko: '꽃집 알리기', en: 'Flower shop promo', ja: '花屋の宣伝', zh: '花店推广' } },
  { kind: 'books', done: 12, color: '#58b07a', name: { ko: '여행 이야기 쓰기', en: 'Travel stories', ja: '旅の話を書く', zh: '写旅行故事' } },
  { kind: 'stars', done: 40, color: '#8a6fd1', name: { ko: '빔프로젝터 조사', en: 'Projector research', ja: 'プロジェクター調査', zh: '投影仪调研' } },
  { kind: 'garden', done: 2, color: '#d1766f', name: { ko: '우리 집 살림', en: 'Home budget', ja: 'わが家の家計', zh: '家庭收支' } },
  { kind: 'park', done: 26, color: '#4aa8a0', name: { ko: '동아리 발표회', en: 'Club showcase', ja: 'サークル発表会', zh: '社团展示会' }, isEnded: true },
]
const STEPS: Text[] = [
  { ko: '무엇을 만들지 한 장으로 정리', en: 'Sum up the idea on one page', ja: '作るものを1枚にまとめる', zh: '用一页纸整理要做什么' },
  { ko: '첫 화면 만들기', en: 'Build the first screen', ja: '最初の画面を作る', zh: '制作首屏' },
  { ko: '꼭 필요한 기능 하나 만들기', en: 'Build the one key feature', ja: '必要な機能を1つ作る', zh: '制作一个必需功能' },
  { ko: '써 보고 고치기', en: 'Try it and fix it', ja: '使ってみて直す', zh: '试用并修改' },
  { ko: '소개 글 쓰기', en: 'Write the introduction', ja: '紹介文を書く', zh: '撰写介绍' },
]

export function growCompany(snapshot: OfficeSnapshot, lang: Lang, now: number, level: number) {
  snapshot.company = companyFromXp(COMPANY_LEVELS[level - 1].xp + 1)
  const ids = DEMO_STAFF.map((s) => s.id)
  const labs: Lab[] = SITES.map((s) => ({ id: `gl-${s.kind}`, name: s.name[lang], color: s.color, goal: '', cwd: null, leadId: ids[0], memberIds: ids.slice(0, 3), ...(s.isEnded ? { endedAt: now - DAY_MS } : {}) }))
  const task = (id: string, title: string, labId: string, i: number, status: Task['status']) =>
    ({ id, title, detail: '', status, labId, teamId: null, assigneeId: ids[i % ids.length], result: status === 'done' ? title : null, artifacts: status === 'done' ? [{ id: `a-${id}` }] : [], createdAt: now - 20 * DAY_MS, updatedAt: now - (i + 2) * DAY_MS }) as unknown as Task
  const steps = STEPS.map((title, i) => task(`gs${i}`, title[lang], 'gl-rocket', i, i < 2 ? 'done' : 'todo'))
  snapshot.labs = labs.filter((l) => !l.endedAt)
  snapshot.archivedLabs = labs.filter((l) => l.endedAt)
  snapshot.tasks = [...steps, ...SITES.flatMap((s) => Array.from({ length: s.done }, (_, i) => task(`gd-${s.kind}-${i}`, s.name[lang], `gl-${s.kind}`, i, 'done')))]
  snapshot.office3d = {
    ...snapshot.office3d!,
    starts: { 'gl-rocket': { key: 'app', steps: steps.map((s) => s.id), paid: ['gs0', 'gs1'], at: now - 3 * DAY_MS } },
    sites: { look: Object.fromEntries(SITES.map((s) => [`gl-${s.kind}`, { kind: s.kind }])), seen: Object.fromEntries(SITES.map((s) => [`gl-${s.kind}`, 6])) },
  } as OfficeSnapshot['office3d']
}

/** 쉬는 직원이 직접 쓰는 놀이 가구와 자리 (레벨 7의 1층) */
const TOYS: readonly (readonly [itemId: string, x: number, z: number])[] = [
  ['d3-boardGame', 1.25, 4], ['pool-table', 8.5, 0], ['d3-karaoke', 11.25, 1], ['d3-footBath', 1.25, 0],
  ['d3-danceMachine', -2.75, 4], ['d3-miniTramp', 0.75, 1.75], ['d3-bunCart', 9, 1.5], ['yoga-mat', 2.75, 2],
]
/** 손님·택배·계절 행사에서 받아 둔 가구 */
const PRESENTS = ['luckyCat', 'snowGlobe', 'paperMoon', 'nestingDolls', 'robotDog', 'toyTrain', 'ufoLamp', 'petalLamp', 'scarecrow']
/** fun=1: 일을 마친 직원들이 쉬면서 논다 — 놀이 가구를 놓고, 두 명만 일한다. 모두 1층에 있도록 한 팀으로 모은다 */
export function playCompany(snapshot: OfficeSnapshot) {
  snapshot.staff = snapshot.staff.map((s, i) => (i < 2 ? s : { ...s, teamId: 'dt1', status: 'idle' as const, pendingApprovals: [] }))
  snapshot.office3d = {
    ...snapshot.office3d!,
    items: TOYS.map(([itemId, x, z], i) => ({ uid: `toy${i}`, itemId, floor: 1, x, z, rot: 0 })),
    owned: Object.fromEntries(PRESENTS.map((id) => [`d3-${id}`, 1])),
    goals: ['dex.3', 'wish.1', 'pal.1', 'season.1'],
    seasons: ['spring', 'autumn'],
  } as OfficeSnapshot['office3d']
}

const TOPIC: Text = { ko: '연말 할인 행사 준비', en: 'Getting ready for the year-end sale', ja: '年末セールの準備', zh: '年末促销准备' }
const ANSWER: Text = { ko: '안내 문자부터 먼저 보낸다', en: 'Send the notice first', ja: '先に案内を送る', zh: '先发送通知' }

/** 지난주 신문 한 장: 자주 함께 일한 두 직원 이야기 */
export function demoPaper(lang: Lang): Paper3d {
  const who = (i: number) => ({ id: DEMO_STAFF[i].id, name: DEMO_STAFF[i].name[lang], avatar: DEMO_STAFF[i].avatar })
  const to = new Date(2026, 11, 21).getTime()
  return {
    id: 'w:demo',
    no: 5,
    kind: 'people',
    at: to,
    from: to - 7 * DAY_MS,
    to,
    title: { set: 'pair', v: 0 },
    done: 9,
    lead: { kind: 'people', pair: [who(1), who(2)], meetings: 3, shared: 2, quip: 0, hires: [{ ...who(4), day: 2 }] },
    corners: [
      { key: 'boss', n: 6, sec: 260 },
      { key: 'meet', topic: TOPIC[lang], answer: ANSWER[lang] },
      { key: 'talk', who: who(6), v: 5, taste: 'plant' },
    ],
  }
}
