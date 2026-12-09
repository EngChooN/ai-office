// 직접 추가한 연결 도구(MCP) 목록의 암호화 저장 — 접속 키(헤더·환경 변수 값)가 평문으로 DB에 남지 않게 한다
// electron 없이 돌아 단위 테스트한다: 실제 보관함(safeStorage)은 호출하는 쪽이 SecretBox로 넘긴다

/** 운영체제 보관함 (맥 키체인·윈도우 DPAPI). 쓸 수 없으면 available()이 false */
export interface SecretBox {
  available(): boolean
  encrypt(text: string): Buffer
  decrypt(data: Buffer): string
}

/** 암호화한 값의 머리표 — 이게 없으면 예전 평문 JSON이다 */
export const ENC_PREFIX = 'enc1:'

export type SecretLog = (msg: string) => void

/** 저장할 문자열: 보관함을 쓸 수 있으면 암호화, 아니면 지금까지처럼 평문 (키를 잃지 않는 쪽 우선) */
export function sealMcpRaw(json: string, box: SecretBox, log: SecretLog): string {
  if (!box.available()) {
    log('연결 도구 접속 키: 운영체제 보관함을 쓸 수 없어 암호화하지 않고 저장합니다')
    return json
  }
  try {
    return ENC_PREFIX + box.encrypt(json).toString('base64')
  } catch (e) {
    log(`연결 도구 접속 키: 암호화 실패, 평문으로 저장합니다 (${e instanceof Error ? e.message : String(e)})`)
    return json
  }
}

/** 보관함을 못 써서 새 접속 키를 안전하게 저장할 수 없을 때 — 평문으로 대신 저장하지 않는다 */
export class SecretVaultError extends Error {
  readonly code = 'vault_unavailable'
  constructor(message: string) {
    super(message)
    this.name = 'SecretVaultError'
  }
}

/** 새 서비스 키용: 암호화할 수 없으면 평문으로 저장하지 않고 멈춘다 (기존 sealMcpRaw 동작은 그대로) */
export function sealMcpRawStrict(json: string, box: SecretBox, log: SecretLog): string {
  if (!box.available()) {
    log('서비스 접속 키: 운영체제 보관함을 쓸 수 없어 저장을 멈춥니다')
    throw new SecretVaultError('vault-unavailable')
  }
  try {
    return ENC_PREFIX + box.encrypt(json).toString('base64')
  } catch (e) {
    log(`서비스 접속 키: 암호화 실패, 저장을 멈춥니다 (${e instanceof Error ? e.message : String(e)})`)
    throw new SecretVaultError('encrypt-failed')
  }
}

/** 읽은 문자열 → JSON. 평문이면 그대로, 암호화돼 있는데 못 풀면 null (이때 저장소는 건드리지 않는다) */
export function openMcpRaw(raw: string | null, box: SecretBox, log: SecretLog): string | null {
  if (!raw || !raw.startsWith(ENC_PREFIX)) return raw
  if (!box.available()) {
    log('연결 도구 접속 키: 암호화된 목록인데 운영체제 보관함을 쓸 수 없어 읽지 못했습니다')
    return null
  }
  try {
    return box.decrypt(Buffer.from(raw.slice(ENC_PREFIX.length), 'base64'))
  } catch (e) {
    log(`연결 도구 접속 키: 복호화 실패 — 다른 사용자·PC로 옮겼거나 보관함이 바뀐 것으로 추정 (${e instanceof Error ? e.message : String(e)})`)
    return null
  }
}

/** 시작할 때 한 번: 평문으로 저장돼 있으면 암호화해 되쓴다. 이미 암호화됐거나 보관함이 없으면 아무것도 안 한다 (되풀이해도 안전) */
export function migrateMcpRaw(raw: string | null, box: SecretBox, log: SecretLog): string | null {
  if (!raw || raw.startsWith(ENC_PREFIX) || !box.available()) return null
  let sealed: string
  try {
    sealed = ENC_PREFIX + box.encrypt(raw).toString('base64')
    // 되돌려 읽어 같은지 확인한 뒤에만 교체 — 틀리면 평문을 지키는 게 먼저
    if (box.decrypt(Buffer.from(sealed.slice(ENC_PREFIX.length), 'base64')) !== raw) throw new Error('verify mismatch')
  } catch (e) {
    log(`연결 도구 접속 키: 옮기기 실패, 평문 유지 (${e instanceof Error ? e.message : String(e)})`)
    return null
  }
  log('연결 도구 접속 키: 평문 저장분을 암호화해 옮겼습니다')
  return sealed
}

/** 저장으로 덮어쓰기 직전: 지금 저장된 목록이 암호화돼 있는데 못 풀면 그 원본(암호문)을 돌려준다 — 호출하는 쪽이 백업 칸에 둔다. 풀 수 있거나 평문이면 null */
export function rawToBackUp(current: string | null, box: SecretBox, log: SecretLog): string | null {
  if (!current || !current.startsWith(ENC_PREFIX)) return null
  if (openMcpRaw(current, box, () => {}) !== null) return null
  log('연결 도구 접속 키: 풀 수 없는 암호화 목록을 덮어쓰기 전에 백업합니다')
  return current
}
