// 확인 카드에 보일 글을 앱이 실제 인자로 만든다 (한리뷰 H1) — 모델이 쓴 설명은 보조로만
// 실행될 값(지시 문장 전체·시간·폴더·권한)을 숨기지 않고, 위험한 값이면 위험도를 코드로 올린다. electron 없음 (테스트에서 그대로)
// 줄마다 사전 키+인자(I18nText)로 만들어 카드에 같이 저장한다 — 화면은 그때 언어로, detail 글자는 한국어로

import type { OfficeMethod } from '../shared/officeApiShape.ts'
import type { Settings } from '../shared/types.ts'
import { parseRoom } from '../shared/chatRooms.ts'
import { SECRETARY_TOOLS, type SecretaryRisk } from '../shared/secretaryTools.ts'
import { SECRETARY_SETTINGS, settingCaution, settingNow } from '../shared/secretarySettings.ts'
import { shopItem, type Zone } from '../shared/economy.ts'
import type { Call, Money } from './secretaryShop.ts'
import { moneyOf } from './secretaryShop.ts'
import { modelDisplayName } from '../shared/modelNames.ts'
import { fmtNumber, LANG_NAMES, LANGS, t, tr, type I18nArg, type I18nText } from '../shared/i18n/index.ts'
import type { TKey } from '../shared/i18n/dict/index.ts'

/** 가구 방향 (화면 기준 — 사무실 화면의 돌리기 표시와 같다) */
const ROT = ['↙', '↖', '↗', '↘']

/** id → 이름 (직원·팀·랩·업무 카드·결재). 모르면 null */
export type NameOf = (id: string) => string | null

/** 설정 이름표 (사전 키 secretary.setting.<키>). 표(SECRETARY_SETTINGS)가 Settings의 모든 키를 적어야 타입 검사를 통과한다 — 새 설정이 카드에 영어 키로 보이지 않게 */
export const SETTING_KEYS = new Set<string>(Object.keys(SECRETARY_SETTINGS))

/** 사전 키 이름: secretary.field.<키> */
const FIELD_KEYS = new Set([
  'name', 'role', 'title', 'detail', 'topic', 'goal', 'cwd', 'provider', 'model', 'avatar', 'systemPrompt', 'approvalMode', 'teamId', 'labId', 'labIds', 'leadId', 'memberIds', 'participantIds', 'assigneeId', 'status', 'rounds', 'color', 'time', 'weekdays', 'instruction', 'enabled', 'staffId', 'label', 'mcpServers', 'skills', 'allowedTools', 'disallowedTools', 'monthlyBudgetUsd', 'manualName', 'input', 'scope', 'body', 'description', 'kind', 'projectDir', 'floor', 'joinLabIds', 'leaveLabIds',
  'isEnabled', 'start', 'end', 'day', 'week', 'month', 'weekday', 'isAi', 'work', 'customers', 'tone', 'teamIds', 'leadTeamId', 'effort', 'memory', 'fast',
])

const ID_FIELDS = new Set(['leadTeamId', 'teamId', 'labId', 'leadId', 'assigneeId', 'staffId', 'id'])
const ID_LIST_FIELDS = new Set(['joinLabIds', 'leaveLabIds', 'labIds', 'memberIds', 'participantIds', 'staffIds', 'taskIds', 'teamIds'])
const APPROVAL_MODES = new Set(['ask', 'acceptEdits'])
const EFFORTS = new Set(['default', 'low', 'medium', 'high', 'xhigh', 'max'])
const MEMORIES = new Set(['short', 'normal', 'long', 'full'])

const L = (key: TKey, params?: Record<string, I18nArg>): I18nText => (params ? { key, params } : { key })
const list = (items: I18nArg[], sep = ', '): I18nArg => (items.length ? { list: items, sep } : L('secretary.v.none'))
const quote = (v: unknown) => `"${String(v)}"`
const fieldLabel = (k: string): I18nArg => (FIELD_KEYS.has(k) ? L(`secretary.field.${k}` as TKey) : k)
const settingLabel = (k: string): I18nArg => (SETTING_KEYS.has(k) ? L(`secretary.setting.${k}` as TKey) : fieldLabel(k))
/** "이름: 값" 한 줄 */
const kv = (label: I18nArg, value: I18nArg) => L('secretary.d.kv', { label, value })

const ref = (v: string) => (/^\$\d+\./.test(v) ? L('secretary.v.ref', { n: v.slice(1).split('.')[0] }) : null)

function idText(v: unknown, nameOf: NameOf): I18nArg {
  if (typeof v !== 'string') return v === null ? L('secretary.v.none') : String(v)
  return ref(v) ?? nameOf(v) ?? v
}

/** 값 하나를 사람이 읽는 글로 (글자는 줄이지 않는다 — 실제로 보내질 문장이므로) */
function valueText(key: string, v: unknown, nameOf: NameOf): I18nArg {
  if (ID_FIELDS.has(key)) return idText(v, nameOf)
  if (ID_LIST_FIELDS.has(key) && Array.isArray(v)) return list(v.map((x) => idText(x, nameOf)))
  if (key === 'approvalMode' && typeof v === 'string') return APPROVAL_MODES.has(v) ? L(`secretary.v.approval.${v}` as TKey) : v
  if (key === 'weekdays' && Array.isArray(v)) return { list: v.map((d) => (Number(d) >= 0 && Number(d) <= 6 ? L(`secretary.v.weekday.${Number(d)}` as TKey) : String(d))), sep: '·' }
  if (key === 'effort' && EFFORTS.has(String(v))) return L(`tuning.effort.${v}` as TKey)
  if (key === 'memory' && MEMORIES.has(String(v))) return L(`memory.${v}` as TKey)
  if (key === 'provider' && typeof v === 'string') return v === 'codex' ? 'GPT' : v === 'claude' ? 'Claude' : v
  if (key === 'model' && typeof v === 'string' && v) return v === 'default' ? L('hire.model.default') : modelDisplayName(v)
  if (key === 'cwd' || key === 'projectDir') return v ? String(v) : L('secretary.v.noFolder')
  if (typeof v === 'boolean') return L(v ? 'secretary.v.on' : 'secretary.v.off')
  if (typeof v === 'string') return v === '' ? L('secretary.v.empty') : quote(v)
  if (Array.isArray(v)) return list(v.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))))
  if (v && typeof v === 'object') return { list: Object.entries(v).map(([k, x]) => L('secretary.d.pair', { label: fieldLabel(k), value: valueText(k, x, nameOf) })), sep: ' · ' }
  return String(v)
}

function objectLines(o: Record<string, unknown>, nameOf: NameOf, label: (k: string) => I18nArg = fieldLabel) {
  return Object.entries(o)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => kv(label(k), valueText(k, v, nameOf)))
}

/** 고르는 설정값의 화면 이름 (설정 화면과 같은 사전 키) */
const CHOICE_KEY: Record<string, [string, readonly string[]]> = {
  uiMode: ['settingsPage.uiMode.', ['system', 'light', 'dark']],
  dayNight: ['settingsPage.dayNight.', ['auto', 'day', 'evening', 'night']],
  staffCapture: ['v3set.e.capture.', ['ask', 'auto', 'never']],
  reportStyle: ['v3set.reportStyle.', ['easy', 'expert']],
  quickApproval: ['secretary.v.quickApproval.', ['ask', 'acceptEdits']],
}

/** 설정값 하나를 설정 화면과 같은 말로 */
function settingValue(key: string, v: unknown, nameOf: NameOf): I18nArg {
  const choice = CHOICE_KEY[key]
  if (choice && typeof v === 'string' && choice[1].includes(v)) return L(`${choice[0]}${v}` as TKey)
  if (key === 'language' && typeof v === 'string') return v === 'auto' ? L('settings.language.auto') : (LANGS as readonly string[]).includes(v) ? LANG_NAMES[v as (typeof LANGS)[number]] : v
  if (key === 'internalAi') return valueText('provider', v, nameOf)
  if (key === 'seenHints') return Array.isArray(v) && v.length ? L('secretary.v.hintsSeen', { n: v.length }) : L('secretary.v.hintsAgain')
  if (key === 'defaultCwd') return valueText('cwd', v, nameOf)
  if (key === 'deskPetSize') return `${String(v)}px`
  if (key === 'deskPetOpacity') return `${String(v)}%`
  return valueText(key, v, nameOf)
}

/** 묶음 설정(근무시간·데모데이 등)의 칸 하나 */
function settingField(key: string, field: string, v: unknown, nameOf: NameOf): I18nArg {
  if (key === 'demoDay' && field === 'weekday' && Number(v) >= 0 && Number(v) <= 6) return L(`secretary.v.weekday.${Number(v)}` as TKey)
  if (key === 'tokenBudget' && v === 0) return L('secretary.v.noLimit')
  if ((field === 'time' || field === 'start' || field === 'end') && typeof v === 'string') return v
  return valueText('', v, nameOf)
}

const isGroup = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** 설정 줄: "이름: 지금 → 바꿀 값". 묶음 설정은 바뀌는 칸만. 지금 값을 모르면 바꿀 값만 */
function settingLines(patch: Record<string, unknown>, nameOf: NameOf, now?: Settings): I18nText[] {
  return Object.entries(patch).flatMap(([k, v]) => {
    const cur = now ? settingNow(now, k) : undefined
    if (!isGroup(v)) return [now ? L('secretary.d.change', { label: settingLabel(k), before: settingValue(k, cur, nameOf), after: settingValue(k, v, nameOf) }) : kv(settingLabel(k), settingValue(k, v, nameOf))]
    const label = (f: string) => L('secretary.d.pair', { label: settingLabel(k), value: fieldLabel(f) })
    return Object.entries(v)
      .filter(([f, x]) => !isGroup(cur) || cur[f] !== x)
      .map(([f, x]) => (isGroup(cur) ? L('secretary.d.change', { label: label(f), before: settingField(k, f, cur[f], nameOf), after: settingField(k, f, x, nameOf) }) : kv(label(f), settingField(k, f, x, nameOf))))
  })
}

const furniture = (id: unknown): I18nText => ({ key: `item.${String(id)}.name`, fallback: shopItem(String(id))?.name ?? String(id) })
const coin = (n: number) => L('v3shop.coin', { n: fmtNumber(Math.round(n)) })
const gridSpot = (args: unknown[]) => ({ floor: String(args[1]), x: String(args[2]), y: String(args[3]), rot: ROT[Number(args[4])] ?? String(args[4]) })

/** 확인 카드 단계의 내용: 실제로 실행될 인자를 줄마다 (id는 이름으로) — 사전 키+인자 */
export function describeLines(method: OfficeMethod, args: unknown[], nameOf: NameOf, settings?: Settings, money?: Money): I18nText[] {
  const [a0, a1, a2] = args
  const obj = (v: unknown) => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {})
  const id = (v: unknown) => idText(v, nameOf)
  const lines: I18nText[] = []
  switch (method) {
    case 'instruct':
    case 'interrupt':
    case 'forkExternal':
      lines.push(L('secretary.d.recipient', { who: id(a0) }), L('secretary.d.order', { text: a1 === undefined || a1 === null ? L('secretary.v.stopOnly') : quote(a1) }))
      break
    case 'openFoundFile':
      lines.push(L(a1 === 'reveal' ? 'secretary.d.revealFile' : 'secretary.d.openFile', { target: id(a0) }))
      break
    case 'sendChat': {
      // 실제 인자 순서 (text, attachments, room, mode, replyTo) — 받는 방·방식·답장 대상을 카드에 보인다. 없어진 방은 office.sendChat처럼 전체 방으로
      const [, , room, mode, replyTo] = args
      const where = parseRoom(typeof room === 'string' ? room : null)
      const roomName = where ? nameOf(where.id) : null
      lines.push(
        L('secretary.d.chat', { text: quote(a0) }),
        L('secretary.d.room', { room: !where ? L('secretary.d.roomAll') : roomName ? roomName : L('secretary.d.roomGone') }),
        L(mode === 'now' ? 'secretary.d.sendNow' : mode === 'wait' ? 'secretary.d.sendWait' : 'secretary.d.sendDirect'),
        ...(typeof replyTo === 'number' ? [L('secretary.d.replyTo', { text: nameOf(`chat:${replyTo}`) ?? `#${replyTo}` })] : []),
      )
      break
    }
    case 'decide':
      lines.push(L('secretary.d.approval', { target: id(a0) }), L(a1 ? 'secretary.d.approve' : 'secretary.d.reject'))
      break
    case 'answerQuestion':
      lines.push(L('secretary.d.question', { target: id(a0) }), ...Object.entries(obj(a1)).map(([q, a]) => L('secretary.d.answer', { q, a: quote(a) })))
      break
    case 'reviewPlan':
      lines.push(L('secretary.d.plan', { target: id(a0) }), L(a1 ? 'secretary.d.planApprove' : 'secretary.d.redo'), ...(a2 ? [L('secretary.d.opinion', { text: quote(a2) })] : []))
      break
    case 'updateSettings':
      lines.push(...settingLines(obj(a0), nameOf, settings))
      break
    // 매일 쓰는 조작 (plan-secretary.md 1-4) — 실제로 보낼 글·대상을 숨기지 않는다
    case 'reworkTask':
      lines.push(L('secretary.d.task', { target: id(a0) }), L('secretary.d.fixNote', { text: quote(a1) }))
      break
    case 'requestRevision':
      lines.push(L('secretary.d.approval', { target: id(a0) }), L('secretary.d.fixNote', { text: quote(a1) }))
      break
    case 'moveTaskRequest':
      lines.push(L('secretary.d.request', { text: nameOf(`chat:${a0}`) ?? `#${a0}` }), a1 === 'new' ? L('secretary.d.moveNew') : a1 === 'none' ? L('secretary.d.moveNone') : L('secretary.d.moveTo', { target: id(a1) }))
      break
    case 'waitingAction':
      lines.push(L('secretary.d.recipient', { who: id(a0) }), L('secretary.d.waitingText', { text: nameOf(`waiting:${a0}:${a1}`) ?? String(a1) }), L(a2 === 'now' ? 'secretary.d.waitingNow' : 'secretary.d.waitingCancel'))
      break
    case 'cancelSent': {
      const chatId = obj(a1).chatId
      lines.push(L('secretary.d.recipient', { who: id(a0) }), L('secretary.d.sentText', { text: nameOf(`chat:${chatId}`) ?? `#${chatId}` }), L('secretary.d.sentNote'))
      break
    }
    case 'setAutoFull':
      lines.push(L('secretary.d.autoOff'))
      break
    case 'stopAllWork':
      lines.push(L('secretary.d.stopAll'), L('secretary.d.stopAllAuto'), L('secretary.d.stopAllKeep'))
      break
    case 'closeQuickChat':
      lines.push(L('secretary.d.target', { target: id(a0) }), L('secretary.d.quickKeep'))
      break
    case 'deleteChatGroup':
      lines.push(L('secretary.d.target', { target: id(a0) }), L('secretary.d.roomDeleteNote'))
      break
    case 'ackScheduleResults':
      lines.push(L('secretary.d.ackResults', { list: list(Array.isArray(a0) ? a0.map((x) => nameOf(`run:${x}`) ?? String(x)) : []) }))
      break
    case 'changeEngine':
      lines.push(L('secretary.d.target', { target: id(a0) }), kv(fieldLabel('provider'), valueText('provider', a1, nameOf)), kv(fieldLabel('model'), L('secretary.v.engineDefaultModel')), L('secretary.d.engineNewChat'))
      break
    case 'createTeam':
      lines.push(kv(fieldLabel('name'), quote(a0)), kv(fieldLabel('color'), String(a1)))
      break
    case 'assignTask':
      lines.push(L('secretary.d.task', { target: id(a0) }), L('secretary.d.assignee', { who: id(a1) }))
      break
    case 'trainStaff':
      lines.push(kv(fieldLabel('manualName'), String(a0)), kv(fieldLabel('staffId'), valueText('staffIds', a1, nameOf)))
      break
    case 'trainGroups':
      lines.push(kv(fieldLabel('manualName'), String(a0)), kv(fieldLabel('labIds'), valueText('labIds', a1, nameOf)), kv(fieldLabel('teamId'), valueText('teamIds', a2, nameOf)))
      break
    case 'setRefDocs':
      lines.push(L('secretary.d.target', { target: id(obj(a0).id) }), L('secretary.d.docs', { list: valueText('', a1, nameOf) }))
      break
    case 'saveManual':
      lines.push(...objectLines(obj(a0), nameOf), ...(a1 ? [L('secretary.d.overwrite', { file: String(a1) })] : []))
      break
    case 'deleteManual':
      lines.push(L('secretary.d.deleteFile', { file: String(a0) }))
      break
    case 'endMeeting':
      lines.push(L('secretary.d.meeting', { target: id(a0) }), L(a1 === 'discard' ? 'secretary.d.endDiscard' : 'secretary.d.endSummarize'))
      break
    case 'resolveMeetingOutcome': {
      const kind = (a1 as { kind?: string } | undefined)?.kind
      lines.push(L('secretary.d.meeting', { target: id(a0) }), L(kind === 'plan' ? 'secretary.d.outcomePlan' : kind === 'artifact' ? 'secretary.d.outcomeArtifact' : 'secretary.d.outcomeSkip'))
      break
    }
    case 'answerMeetingDecision':
      lines.push(L('secretary.d.meeting', { target: id(a0) }), L('secretary.d.meetingAnswer', { text: quote(a2) }))
      break
    case 'reviewRun':
      lines.push(L('secretary.d.run', { target: id(a0) }), L(a1 ? 'secretary.d.pass' : 'secretary.d.redo'), ...(a2 ? [L('secretary.d.opinion', { text: quote(a2) })] : []))
      break
    case 'startTasks':
      lines.push(L('secretary.d.task', { target: valueText('taskIds', a0, nameOf) }))
      break
    case 'deleteTasks': {
      const c = obj(a0)
      const scope = [c.teamId ? nameOf(String(c.teamId)) ?? String(c.teamId) : '', c.labId ? nameOf(String(c.labId)) ?? String(c.labId) : ''].filter(Boolean).join(', ')
      // 개수는 카드를 만들 때 앱이 센다 (모델이 적은 값이 아니다) — nameOf('doneCount:…')
      const n = nameOf(`doneCount:${JSON.stringify([c.olderThanDays, c.teamId ?? null, c.labId ?? null])}`)
      lines.push(L('secretary.d.deleteDone', { days: String(c.olderThanDays), scope: scope ? ` (${scope})` : '' }), ...(n ? [L('secretary.d.deleteDoneCount', { n })] : []), L('secretary.d.deleteDoneNote'))
      break
    }
    case 'mergeTasks':
      lines.push(L('secretary.d.keepCard', { target: id(a0) }), L('secretary.d.mergeCards', { list: valueText('taskIds', a1, nameOf) }))
      break
    case 'mergeTeams':
      lines.push(L('secretary.d.removeTeam', { target: id(a0) }), L('secretary.d.intoTeam', { target: id(a1) }))
      break
    // 상점 — 값과 남는 돈을 숨기지 않는다 (plan-secretary.md 2-2)
    case 'buyItem':
      lines.push(
        L('secretary.d.item', { name: furniture(a0) }),
        ...(money
          ? [L(money.isDeal ? 'secretary.d.priceDeal' : 'secretary.d.price', { price: coin(money.price) }), L('secretary.d.moneyLeft', { from: coin(money.from), left: coin(money.left) })]
          : []),
      )
      break
    case 'applySurface':
      lines.push(L('secretary.d.zone', { zone: { key: `zone.${String(a0)}` as TKey, fallback: String(a0 as Zone) } }), L(a1 === 'floor' ? 'secretary.d.floorTo' : 'secretary.d.wallTo', { name: a2 ? furniture(a2) : L('secretary.v.basic') }))
      break
    case 'setGear':
      lines.push(L('secretary.d.recipient', { who: id(a0) }), L(a1 === 'chair' ? 'secretary.d.chairTo' : 'secretary.d.deskTo', { name: a2 ? furniture(a2) : L('secretary.v.basic') }))
      break
    case 'claimMission':
      lines.push(L('secretary.d.mission', { name: nameOf(`mission:${a0}`) ?? String(a0) }))
      break
    case 'setTitle':
      lines.push(L('secretary.d.title', { name: a0 ? (nameOf(`title:${a0}`) ?? String(a0)) : L('secretary.v.none') }))
      break
    // 꾸미기 (서랍에 있는 가구, 또는 같은 카드 앞 단계에서 사는 가구)
    case 'placeGridItem':
      lines.push(L('secretary.d.furniture', { name: furniture(a0) }), L('secretary.d.gridSpot', gridSpot(args)))
      break
    case 'moveGridItem':
      lines.push(L('secretary.d.furniture', { name: id(a0) }), L('secretary.d.gridMove', gridSpot(args)))
      break
    case 'placeItem':
      lines.push(L('secretary.d.furniture', { name: furniture(a0) }), L('secretary.d.placeFirst'))
      break
    case 'storeItem':
      lines.push(L('secretary.d.store', { target: id(a0) }))
      break
    case 'setGridItemOn':
      lines.push(L('secretary.d.prop', { target: id(a0) }), L(a1 ? 'secretary.d.turnOn' : 'secretary.d.turnOff'))
      break
    case 'stowAllGrid':
      lines.push(
        L('secretary.d.scope', { scope: Number(a0) > 0 ? L('secretary.v.floor', { n: String(a0) }) : L('secretary.v.wholeBuilding') }),
        L(a1 ? 'secretary.d.keepDesks' : 'secretary.d.stowDesks'),
        L('secretary.d.stowNote'),
      )
      break
    case 'moveSeatSet':
      lines.push(L('secretary.d.moveSeatSet'))
      break
    case 'restoreGridItems':
      lines.push(L('secretary.d.restore', { n: Array.isArray(a0) ? a0.length : 0 }))
      break
    default: {
      // 첫 인자가 id면 대상 이름, 객체 인자는 칸마다
      for (const [i, a] of args.entries()) {
        if (typeof a === 'string' && i === 0) lines.push(L('secretary.d.target', { target: id(a) }))
        else if (a && typeof a === 'object' && !Array.isArray(a)) lines.push(...objectLines(a as Record<string, unknown>, nameOf))
        else lines.push(L('secretary.d.plain', { value: valueText('', a, nameOf) }))
      }
    }
  }
  return lines
}

/** 카드 detail 글자 (한국어 — 예전 카드·모델에게 보이는 값과 같은 모양) */
export const linesText = (lines: I18nText[]) => lines.map((l) => tr(l, 'ko')).join('\n')

export const describeStep = (method: OfficeMethod, args: unknown[], nameOf: NameOf): string => linesText(describeLines(method, args, nameOf))

const ORDER: SecretaryRisk[] = ['normal', 'caution', 'danger']
const max = (a: SecretaryRisk, b: SecretaryRisk) => (ORDER.indexOf(b) > ORDER.indexOf(a) ? b : a)

/** 단계 위험도: 메서드 기본값 + 인자 값으로 올린다 (자동결재 켜기·권한 넓히기·지침·폴더·지시 문장) */
export function stepRisk(method: OfficeMethod, args: unknown[]): { risk: SecretaryRisk; reason?: string } {
  const base = SECRETARY_TOOLS[method].risk ?? 'normal'
  const [a0, a1] = args
  const o0 = (a0 && typeof a0 === 'object' ? a0 : {}) as Record<string, unknown>
  const o1 = (a1 && typeof a1 === 'object' ? a1 : {}) as Record<string, unknown>
  let reason: string | undefined
  let risk = base
  const up = (why: string) => {
    risk = max(risk, 'caution')
    reason ??= why
  }
  // 설정은 권한이 넓어지거나 돈·모든 직원에 닿을 때만 주의 — 까닭은 설정 표 한 곳에 (secretarySettings)
  if (method === 'updateSettings') {
    const why = settingCaution(o0)
    if (why) up(why)
  }
  if (method === 'buyItem') up(t('secretary.warn.buy'))
  if (method === 'requestRevision') up('결재를 되돌리고 직원에게 다시 하라고 전해요 — 고칠 점을 확인하세요')
  if (method === 'faultRestart') up('고장 표시를 지우고 못 끝낸 일을 다시 맡겨요')
  if (method === 'faultReleaseBrowserLock') up('그 직원이 쓰던 브라우저가 닫힐 수 있어요')
  if (method === 'waitingAction') up(args[2] === 'now' ? '하던 일을 멈추고 이 말을 먼저 전해요' : '기다리던 메시지를 보내지 않아요')
  if (method === 'cancelSent') up('이미 시작한 일이면 하던 일이 멈춰요')
  if (method === 'setAutoFull') up('이제부터 결재를 하나씩 직접 승인해야 해요')
  if (method === 'stopAllWork') up('일하는 직원이 모두 멈추고, 멈춘 일은 다시 맡겨야 이어져요')
  if (method === 'closeQuickChat') up('하던 일이 있으면 멈춰요')
  if (method === 'updateStaff' && o1.memory === 'full') up('대화를 오래 기억해 AI 사용량이 늘 수 있어요')
  if (method === 'openFoundFile') up(a1 === 'reveal' ? 'PC에서 파인더(탐색기)가 열려요' : 'PC에서 그 파일이 열려요')
  if (method === 'changeEngine') up('이전 대화 맥락이 이어지지 않고 새로 시작돼요')
  if (method === 'setTrust') up('직원이 묻지 않고 하는 일이 바뀌어요')
  if (method === 'setEquipment') up('직원이 쓸 수 있는 도구·결재 없이 쓰는 도구가 바뀌어요')
  // 자동결재가 기다리게 한 명령도 이 카드 한 번으로 승인되므로 (Round 2 B3)
  if (method === 'decide' && a1 === true) up('직원이 기다리는 결재를 대표 대신 승인해요 — 승인할 명령을 확인하세요')
  if (method === 'answerQuestion') up('직원 질문에 대표 대신 답해요 — 답을 확인하세요')
  if ((method === 'hire' ? o0 : method === 'recruitExternal' ? o1 : {}).approvalMode === 'acceptEdits') up('파일 수정을 결재 없이 하는 직원이에요')
  if (method === 'hire' && (o0.systemPrompt || o0.cwd)) up('업무 지침·작업 폴더가 정해져요')
  if (method === 'updateStaff' && ('systemPrompt' in o1 || 'cwd' in o1)) up('업무 지침이나 작업 폴더가 바뀌어요')
  if (['instruct', 'interrupt', 'forkExternal', 'sendChat', 'saveSchedule', 'runScheduleNow', 'startRun', 'assignTask', 'startTasks'].includes(method)) up('직원에게 지시가 나가요 — 지시 문장을 확인하세요')
  return { risk, reason }
}

export const maxRisk = (risks: SecretaryRisk[]) => risks.reduce(max, 'normal' as SecretaryRisk)

/** 직원에게 일이 나가 AI 사용량이 드는 변경 */
const WORK_METHODS = new Set<string>(['instruct', 'forkExternal', 'sendChat', 'saveSchedule', 'runScheduleNow', 'releasePlanHold', 'releasePlanHoldItem', 'startRun', 'reviewRun', 'retryRun', 'assignTask', 'startTasks', 'startMeeting', 'reviewPlan', 'resumePlan', 'trainStaff', 'trainGroups', 'chatReservationAction', 'reworkTask', 'requestRevision', 'faultRestart', 'moveTaskRequest'])

/** 직원에게 일이 나가는 호출인가 — createTask도 담당(assigneeId)과 start가 있으면 바로 맡겨(= assignTask) 일이 나간다 */
function sendsWork(c: { method: string; args?: unknown[] }): boolean {
  if (WORK_METHODS.has(c.method)) return true
  if (c.method === 'waitingAction') return c.args?.[2] === 'now'
  if (c.method !== 'createTask') return false
  const a0 = c.args?.[0]
  const o = (a0 && typeof a0 === 'object' ? a0 : {}) as Record<string, unknown>
  return Boolean(o.assigneeId && o.start)
}

/**
 * 확인 카드 '바뀌는 것' 목록: 메서드별 건수(묶음은 항목으로 펼쳐 센다) + AI 사용 여부 또는 '돈·밖으로 보내기 없음'.
 * 사는 단계가 있으면 카드 전체에서 쓰는 돈과 남는 돈. 밖으로 보내는 메서드는 비서가 쓸 수 없다(SECRETARY_TOOLS exclude) — 직원 일은 따로 결재
 */
export function cardImpact(calls: { method: string; args?: unknown[] }[], funds = 0): I18nText[] {
  const counts = new Map<string, number>()
  for (const c of calls) counts.set(c.method, (counts.get(c.method) ?? 0) + 1)
  const lines = [...counts].map(([m, n]) => L('secretary.impact.count', { label: { key: `secretary.tool.${m}` as TKey, fallback: SECRETARY_TOOLS[m as OfficeMethod]?.label ?? m }, n }))
  const spent = calls.reduce((sum, c) => sum + (moneyOf(0, c.method, c.args ?? [])?.price ?? 0), 0)
  if (spent) lines.push(L('secretary.impact.spend', { total: coin(spent), left: coin(funds - spent) }))
  if (calls.some(sendsWork)) lines.push(L('secretary.impact.aiWork'))
  else if (calls.some((c) => c.method === 'claimMission')) lines.push(L('secretary.impact.earn'))
  else if (!spent) lines.push(L('secretary.impact.noMoney'))
  return lines
}
