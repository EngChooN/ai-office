import os from 'node:os'
import path from 'node:path'
import { UI_MODES, UI_SKINS } from '../shared/uiTheme.ts'
import { AUTO_TODAY_UNTIL, todayUntilEndsAt } from '../shared/autoApprove.ts'

// 원격(휴대폰) 호출 중 S 분류(PC 파일·명령에 영향)의 인자 제한 — v2의 허용 필드(V2_FIELDS)가 위험 필드를 뺀 뒤, 빠진 값을 안전한 값으로 채운다

export interface RemoteGuardContext {
  /** 설정의 기본 작업 폴더 (비어 있으면 홈) */
  defaultCwd: string
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

export function restrictRemoteArgs(method: string, args: unknown[], ctx: RemoteGuardContext): unknown[] {
  const cwd = ctx.defaultCwd || os.homedir()
  const patchAt = (i: number, patch: Record<string, unknown>) => args.map((v, n) => (n === i && isObject(v) ? { ...v, ...patch } : v))
  switch (method) {
    // 새 직원: 작업 폴더는 기본 폴더, 승인은 늘 묻기 (파일 수정 자동 승인은 PC에서만)
    case 'hire':
      return patchAt(0, { cwd, approvalMode: 'ask' })
    // 빠른 대화: 작업 폴더는 기본 폴더, 승인은 늘 묻기 (파일 수정 자동 승인은 PC에서만)
    case 'startQuickChat':
      return patchAt(0, { cwd, approvalMode: 'ask' })
    // 기존 외부 세션을 직원으로: 승인은 늘 묻기
    case 'recruitExternal':
      return patchAt(1, { approvalMode: 'ask' })
    // 새 랩: 작업 폴더는 비워 둔다 (폴더는 PC에서 정한다)
    case 'createLab':
      return patchAt(0, { cwd: null })
    // 화면 모드: 휴대폰에서도 바꾼다 — 모르는 값은 버린다 (PC 저장값이 깨지지 않게). 옛 앱이 보낸 색 테마(uiTheme)도 조용히 버린다
    case 'updateSettings':
      return args.map((v, n) => (n === 0 && isObject(v) ? dropBadUi(v) : v))
    default:
      return args
  }
}

function dropBadUi(patch: Record<string, unknown>) {
  const out = { ...patch }
  if (Object.hasOwn(out, 'uiMode') && !(UI_MODES as unknown[]).includes(out.uiMode)) delete out.uiMode
  if (Object.hasOwn(out, 'uiSkin') && !(UI_SKINS as unknown[]).includes(out.uiSkin)) delete out.uiSkin
  delete out.uiTheme
  return out
}

/**
 * 원격에서 자동결재는 끄기와 '지금부터 N시간'(최대 12시간, 저절로 꺼짐)만 — 매일 반복하는 시간대는 PC에서만.
 * '오늘 HH:MM까지'도 저절로 꺼지므로, 남은 시간이 12시간 안이면 휴대폰에서도 켤 수 있다
 */
export const REMOTE_AUTO_MAX_HOURS = 12
export const isRemoteAutoAllowed = (plan: { mode: string; hours?: number; until?: string }, now = Date.now()) => {
  if (plan.mode === 'off') return true
  if (plan.mode === 'hours') return typeof plan.hours === 'number' && Number.isFinite(plan.hours) && plan.hours > 0 && plan.hours <= REMOTE_AUTO_MAX_HOURS
  if (plan.mode === 'today') {
    const endsAt = todayUntilEndsAt(now, plan.until ?? AUTO_TODAY_UNTIL)
    return endsAt !== null && endsAt - now <= REMOTE_AUTO_MAX_HOURS * 3600_000
  }
  return false
}

/** "앞으로 항상 승인" 규칙을 원격에서 만들 수 없는 도구 (Bash — 한 번 누른 승인이 모든 명령 허가가 되지 않게) */
export const isRemoteRuleBlocked = (toolName: string) => /^bash$/i.test(toolName.trim())

/** 원격이 새로 만드는 프로젝트 매뉴얼의 폴더: 등록된 랩 폴더이거나, 고치는 매뉴얼이 이미 있는 폴더 */
export function isRemoteManualDirAllowed(dir: string | null | undefined, labDirs: string[], ownDir?: string | null) {
  if (!dir) return false
  const same = (a: string) => path.resolve(a) === path.resolve(dir)
  return labDirs.some(same) || Boolean(ownDir && same(ownDir))
}

/** 원격에서는 프로젝트·랩 폴더 매뉴얼만 만들고 고친다 — 전역(~/.claude/skills) 매뉴얼은 만들기·고치기·프로젝트로 옮기기 모두 PC에서만 */
export const isRemoteManualScopeAllowed = (scope: string, previousScope?: string | null) => scope === 'project' && previousScope !== 'user'

/** 원격에서 지울 수 있는 매뉴얼: 프로젝트·랩 폴더 매뉴얼만 (전역 매뉴얼 삭제는 PC에서만) */
export const isRemoteManualDeleteAllowed = (scope: string) => scope === 'project'

/** 원격(휴대폰)에서 바꿀 수 없는 설정 필드 — v2 허용 필드와 비서 카드 실행이 같이 쓴다 */
// 화면 모드(uiMode)·화면 테마(uiSkin)는 휴대폰에서도 바꾼다 — PC 설정 하나를 같이 쓴다(폰에서 바꾸면 PC 화면도 바뀐다)
// 로그인 시 자동 실행·메뉴 막대는 PC 앱 자체 설정이라 PC에서만
export const REMOTE_BLOCKED_SETTINGS = ['isStaffCaptureOn', 'sharedBrowserLogin', 'isDeskPetOn', 'deskPetSize', 'deskPetOpacity', 'defaultCwd', 'isTrayOn', 'launchAtLogin'] as const

/** 원격(휴대폰)에서는 카드를 만들 때도, PC에서 만든 카드를 [실행]할 때도 막는 동작 — PC 앞에서만 (v2에서도 PC 전용 P) */
export const REMOTE_BLOCKED_METHODS = ['openFoundFile'] as const

/** 설정 바꾸기 인자에서 원격이 막은 필드 이름들 */
export function remoteBlockedSettingKeys(args: unknown[]): string[] {
  const patch = args[0]
  return typeof patch === 'object' && patch !== null ? REMOTE_BLOCKED_SETTINGS.filter((k) => Object.hasOwn(patch, k)) : []
}
