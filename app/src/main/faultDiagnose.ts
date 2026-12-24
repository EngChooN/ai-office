// 고장 도우미: 연결 점검 (인터넷 → 직원 프로그램 → 로그인 → 짧은 시험 실행 → 브라우저 잠금). 외부 의존은 deps로 받는다

export type CheckId = 'internet' | 'binary' | 'login' | 'trial' | 'browserLock'
export interface CheckStep {
  id: CheckId
  ok: boolean
  /** 실패 이유·참고 (개발 정보. 비밀은 호출한 쪽이 넘기기 전에 가린다) */
  detail: string
}

export interface ConnectionCheckDeps {
  /** 인터넷이 되는지 (실패하면 던지거나 false) */
  fetchOk: () => Promise<boolean>
  /** 직원 프로그램 실행 파일 경로. 없으면 null */
  findBinary: () => string | null | Promise<string | null>
  /** 로그인 상태 */
  loginStatus: () => Promise<{ ok: boolean; detail?: string }>
  /** 짧은 시험 실행 1회 */
  trialRun: () => Promise<{ ok: boolean; detail?: string }>
  /** 브라우저 잠금 보유 직원 이름과 쉬는지. 아무도 안 잡았으면 null */
  lockHolder: () => { staffId: string; name: string; idle: boolean } | null
  /** 한 단계 끝날 때마다 */
  onStep?: (s: CheckStep) => void
  /** 단계 하나가 이 시간(ms)보다 걸리면 실패로 본다. 기본 20초 */
  timeoutMs?: number
}

async function guard<T>(p: () => T | Promise<T>, ms: number): Promise<{ ok: true; v: T } | { ok: false; err: string }> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const v = await Promise.race([
      Promise.resolve().then(p),
      new Promise<never>((_, rej) => {
        timer = setTimeout(() => rej(new Error('timeout')), ms)
      }),
    ])
    return { ok: true, v }
  } catch (e) {
    return { ok: false, err: e instanceof Error ? e.message : String(e) }
  } finally {
    if (timer) clearTimeout(timer)
  }
}

/** 순서대로 점검하며 단계마다 콜백으로 알리고 전체 결과를 돌려준다. 인터넷이 없으면 이어지는 단계는 건너뛰지 않고 실패로 채운다(화면이 "점검할 수 없어요"를 띄운다) */
export async function runConnectionCheck(deps: ConnectionCheckDeps): Promise<CheckStep[]> {
  const ms = deps.timeoutMs ?? 20000
  const out: CheckStep[] = []
  const push = (s: CheckStep) => {
    out.push(s)
    try {
      deps.onStep?.(s)
    } catch {
      /* 화면 콜백 오류가 점검을 멈추지 않게 */
    }
  }

  const net = await guard(deps.fetchOk, ms)
  const netOk = net.ok && net.v !== false
  push({ id: 'internet', ok: netOk, detail: net.ok ? (net.v ? '' : 'no response') : net.err })

  const bin = await guard(deps.findBinary, ms)
  push({ id: 'binary', ok: bin.ok && !!bin.v, detail: bin.ok ? (bin.v ? String(bin.v) : 'not found') : bin.err })

  const login = await guard(deps.loginStatus, ms)
  push({ id: 'login', ok: login.ok && login.v.ok, detail: login.ok ? (login.v.detail ?? '') : login.err })

  // 인터넷이 없거나 프로그램·로그인이 안 되면 시험 실행은 해도 소용없으니 해 보지 않고 실패로 적는다 (서버 한도 아끼기)
  if (!netOk || !out[1].ok || !out[2].ok) {
    push({ id: 'trial', ok: false, detail: 'skipped' })
  } else {
    const trial = await guard(deps.trialRun, ms)
    push({ id: 'trial', ok: trial.ok && trial.v.ok, detail: trial.ok ? (trial.v.detail ?? '') : trial.err })
  }

  const lock = await guard(deps.lockHolder, ms)
  if (!lock.ok) push({ id: 'browserLock', ok: false, detail: lock.err })
  else if (!lock.v) push({ id: 'browserLock', ok: true, detail: '' })
  else push({ id: 'browserLock', ok: false, detail: `${lock.v.name}${lock.v.idle ? ' (idle)' : ''}` })
  return out
}
