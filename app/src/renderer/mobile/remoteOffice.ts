// 원격 OfficeApi 어댑터: window.office와 같은 모양을 셸 메시지(POST /v2/call 등)로 만든다
// 메서드는 OFFICE_METHODS 목록으로 전부 자동 연결한다 — OfficeApi에 메서드가 생기면 따로 손대지 않아도 폰에서 불린다
// PC 전용 동작(pc_only)은 화면 코드를 고치지 않고 여기서 대신한다 (경로 입력·휴대폰에 저장·"PC에서 열어 주세요" 안내)
// DOM·React를 쓰지 않는다 — 시트·안내·확인창은 handlers로 받는다 (scripts/mobile.test.mts)
// 회사 레벨 11 이상(아이소 사무실)은 ready features 'iso-office'로 알리고, 셸이 그 값을 /v2/call·/v2/events 헤더로 싣는다.
// PC가 아는지는 연결될 때마다 hello로 확인한다 — 예전 PC(404·능력 없음)면 칸 배치를 보내지 않는다 (docs/specs/office-iso-tech.md 4-3절)

import { OFFICE_EVENTS, OFFICE_METHODS, type OfficeEvent, type OfficeMethod } from '../../shared/officeApiShape.ts'
import { artifactDocument, artifactKindOf, withCspMeta } from '../../shared/artifact.ts'
import { createLoadCache } from '../lib/loadCache.ts'
import type { AiProvider, ArtifactInfo, ArtifactRef, ArtifactVersionInfo, ArtifactView, Attachment, LogEntry, OfficeApi, UploadFile } from '../../shared/types.ts'
import type { PackResult } from '../../shared/staffPack.ts'
import type { Bridge, BridgeError } from './bridge.ts'
import { t, type TKey } from '../../shared/i18n/index.ts'

/** 원격 호출 실패 — 데스크톱 IPC가 던지는 자리(Promise reject)와 같아서 화면의 오류 처리가 그대로 동작한다 */
export class RemoteCallError extends Error {
  status: number
  code: string
  method: string
  alternative?: string
  reason?: string

  constructor(method: string, e: BridgeError) {
    super(e.message || e.code)
    this.name = 'RemoteCallError'
    this.status = e.status
    this.code = e.code
    this.method = method
    if (e.alternative) this.alternative = e.alternative
    if (e.reason) this.reason = e.reason
  }
}

export interface RemoteHandlers {
  /** 경로 입력 시트 (pickFolder·pickFiles 대신). 취소면 null */
  enterPath(kind: 'folder' | 'files'): Promise<string | string[] | null>
  /** 화면 아래 한 줄 안내 ("PC에서 열어 주세요" 등) */
  notice(message: string): void
  /** 연결이 끊기는 설정 변경 확인 (셸이 window.confirm을 네이티브 창으로 보여 준다) */
  confirm(message: string): boolean | Promise<boolean>
  /** 휴대폰에 맞춘 안내를 바꿔 쓸 화면(다른 PC 창)만 — 없는 것은 휴대폰 문구 그대로 */
  pcOnlyText?: Partial<Record<keyof typeof PC_ONLY_TEXT, TKey>>
  /** PC 알림 클릭(focus)을 화면에 넘길지 — 폰 배치에서는 화면이 갑자기 바뀌지 않게 넘기지 않는다 */
  shouldDeliverFocus?(): boolean
  /** PC가 아이소 사무실을 아는지 판정됐을 때 (hello 응답·칸 배치 404) — true면 hello 전에 줄어 온 스냅샷을 다시 읽는다 */
  pcChecked?(isoOffice: boolean): void
}

/** PC 전용 동작 안내 문구의 사전 키 (docs/specs/android-pc-layout.md 6절) — 언어를 바꿔도 맞게 쓰는 곳에서 t()로 푼다 */
export const PC_ONLY_TEXT = {
  generic: 'mobile.pcOnly.generic',
  resumeInTerminal: 'mobile.pcOnly.resumeInTerminal',
  openCodexLogin: 'mobile.pcOnly.openCodexLogin',
  openClaudeLogin: 'mobile.pcOnly.openClaudeLogin',
  remoteQr: 'mobile.pcOnly.remoteQr',
  saved: 'mobile.pcOnly.saved',
} as const satisfies Record<string, TKey>

/** 화면이 그릴 수 있다고 PC에 알리는 능력 (ready features → 셸이 헤더 X-Office-Capabilities로) */
export const SCREEN_CAPABILITIES = ['iso-office'] as const
/** hello로만 묻는 능력: PC가 휴대폰의 자율 진행·N시간 자동결재 켜기를 아는지 (헤더에는 싣지 않는다) */
export const REMOTE_AUTONOMY = 'remote-autonomy'
/** PC가 예전 버전이라 칸 배치를 못 할 때 */
export const pcUpdateText = () => t('shell.pcUpdate')
/** PC가 예전 버전이라 가구 말고 다른 기능(마켓 채용·엔진 바꾸기 등)을 못 할 때 */
export const pcUpdateFeatureText = () => t('shell.pcUpdateFeature')
/** 칸 배치 메서드 — 예전 PC(iso-office 모름)에는 보내지 않는다 */
const GRID_METHODS = new Set<OfficeMethod>(['placeGridItem', 'moveGridItem', 'setGridItemOn', 'stowAllGrid', 'restoreGridItems', 'moveSeatSet'])

/** 연결이 끊기는 호출의 확인 문구 (배치안 7-2절) — 언어가 바뀌어도 맞게 부를 때마다 사전에서 읽는다 */
const CONFIRM_KEY: Partial<Record<OfficeMethod, TKey>> = {
  regenerateRemoteQr: 'remote.confirm.regenerateQr',
  setRemoteEnabled: 'remote.confirm.setEnabled',
}
const confirmText = (method: OfficeMethod, fallback: string) => {
  const key = CONFIRM_KEY[method]
  return key ? t(key) : fallback
}

const EVENT_NAME: Record<OfficeEvent, string> = { onSnapshot: 'snapshot', onLog: 'log', onDraft: 'draft', onApprovalRecord: 'approvalRecord', onChat: 'chat', onFocus: 'focus', onRemoteStatus: 'remoteStatus', onGalleryChanged: 'galleryChanged', onMemoChanged: 'memoChanged' }

/** JSON으로 보낼 인자: 끝에 붙은 undefined는 빼고(PC가 남는 인자를 거절), 중간 undefined는 null */
export function normalizeArgs(args: unknown[]): unknown[] {
  let end = args.length
  while (end > 0 && args[end - 1] === undefined) end--
  return args.slice(0, end).map((a) => (a === undefined ? null : a))
}

/** 예전 PC 스냅샷 맞추기: 칸 배치(shop.grid)를 모르는 PC는 그 필드를 보내지 않는다 — 화면은 늘 배열로 읽으므로(서랍 개수·놓은 가구 목록) 빈 배열로 채운다 */
export function fillOldSnapshot<T>(snap: T): T {
  const shop = (snap as { shop?: { grid?: unknown } } | null)?.shop
  if (!shop || typeof shop !== 'object' || Array.isArray(shop.grid)) return snap
  return { ...snap, shop: { ...shop, grid: [] } }
}

/** 내려받기 실패 안내: 5MB 넘음과 그 밖(파일 없음·연결 끊김)을 나눈다 */
const downloadFailText = (e: BridgeError) => t(e.code === 'payload_too_large' ? 'artifact.downloadTooBig' : 'artifact.downloadFailed')
/** 결과물 받기(/v2/artifacts)를 모르는 예전 PC(1.4.5 전)는 모르는 주소라 not_found로 답한다 — 없는 결과물은 file_not_found */
const isOldPcArtifact = (e: BridgeError) => e.code === 'not_found'

/** 받아 둔 결과물 원문의 상한. 셸은 맡긴 문서를 최근 4개만 들고 있어 주소는 보관할 수 없고, 원문을 두었다가 다시 맡긴다 */
const ARTIFACT_TEXTS_MAX_BYTES = 32 * 1024 * 1024
/** 문자열은 글자마다 최대 2바이트. 못 여는 것(null)도 조금은 차지하는 것으로 센다 */
const textBytes = (text: string | null) => (text?.length ?? 0) * 2 + 200
/** 다시 물어도 같은 답인 실패: 파일이 없거나 너무 크다 */
const isGoneOrTooBig = (e: BridgeError) => e.code === 'file_not_found' || e.code === 'payload_too_large'

export function toBase64(data: ArrayBuffer): string {
  const bytes = new Uint8Array(data)
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(bin)
}

export interface RemoteSession {
  office: OfficeApi
  /** 셸이 resync(이벤트를 놓침)를 알리면 */
  onResync(cb: () => void): () => void
  /** 카드의 작은 그림: 카드가 아는 정보로 원문만 받아 맡긴다. 못 만들면 안내 없이 null */
  previewArtifact(ref: ArtifactRef): Promise<{ url: string } | null>
  /** PC가 아이소 사무실(칸 배치)을 아는지: null = 아직 확인 전 (연결될 때마다 hello로 다시 확인) */
  isoOffice(): boolean | null
}

export function createRemoteOffice(bridge: Bridge, h: RemoteHandlers): RemoteSession {
  const pcOnly = (key: keyof typeof PC_ONLY_TEXT) => t(h.pcOnlyText?.[key] ?? PC_ONLY_TEXT[key])
  const call = async (method: OfficeMethod | 'hello', args: unknown[], confirm = false): Promise<unknown> => {
    try {
      return await bridge.request({ type: 'call', method, args: normalizeArgs(args), ...(confirm ? { confirm: true } : {}) })
    } catch (raw) {
      const e = raw as BridgeError
      if (e.code === 'confirm_required' && !confirm) {
        if (await h.confirm(confirmText(method as OfficeMethod, e.message))) return call(method, args, true)
        throw new RemoteCallError(method, { status: 0, code: 'confirm_cancelled', message: t('mobile.cancelled') })
      }
      // PC만 할 수 있는 기능을 서버가 막았으면(어댑터가 모르는 새 기능 포함) 안내를 띄운다
      if (e.code === 'pc_only') h.notice(pcOnly('generic'))
      throw new RemoteCallError(method, e)
    }
  }

  // PC가 iso-office를 아는지 (hello는 상태를 남기지 않는 확인용 — 능력 판정은 셸이 싣는 헤더로 요청마다)
  let isoOffice: boolean | null = null
  // PC가 휴대폰의 자율 진행·N시간 자동결재를 아는지: null = 확인 전 (그때는 그냥 보낸다)
  let pcAutonomy: boolean | null = null
  let helloSeq = 0
  const setIsoOffice = (v: boolean) => {
    isoOffice = v
    h.pcChecked?.(v)
  }
  const checkPc = async () => {
    const seq = ++helloSeq
    try {
      const r = (await call('hello', [{ capabilities: [...SCREEN_CAPABILITIES, REMOTE_AUTONOMY] }])) as { capabilities?: unknown } | null
      if (seq !== helloSeq) return
      const caps = Array.isArray(r?.capabilities) ? r.capabilities : []
      pcAutonomy = caps.includes(REMOTE_AUTONOMY)
      setIsoOffice(caps.includes('iso-office'))
    } catch (raw) {
      // 예전 PC는 hello를 모른다(404 unknown_method). 연결 실패 같은 다른 오류는 판단을 미룬다
      if (seq === helloSeq && (raw as RemoteCallError).code === 'unknown_method') {
        pcAutonomy = false
        setIsoOffice(false)
      }
    }
  }
  const gridCall = (method: OfficeMethod) => async (...args: unknown[]) => {
    const refuse = () => {
      h.notice(pcUpdateText())
      return new RemoteCallError(method, { status: 0, code: 'pc_update_required', message: pcUpdateText() })
    }
    if (isoOffice === false) throw refuse()
    try {
      return await call(method, args)
    } catch (e) {
      if ((e as RemoteCallError).code !== 'unknown_method') throw e
      setIsoOffice(false)
      throw refuse()
    }
  }

  // 예전 PC는 휴대폰의 자율 진행·N시간 자동결재 켜기를 모른다 — 알 수 없는 오류(또는 조용히 평소 업무로) 대신 "PC를 업데이트해 주세요"
  const autonomyCall = (method: OfficeMethod, isTurningOn: (args: unknown[]) => boolean) => async (...args: unknown[]) => {
    if (pcAutonomy === false && isTurningOn(args)) {
      h.notice(pcUpdateFeatureText())
      throw new RemoteCallError(method, { status: 0, code: 'pc_update_required', message: pcUpdateFeatureText() })
    }
    return call(method, args)
  }
  const flag = (v: unknown, key: string) => typeof v === 'object' && v !== null && (v as Record<string, unknown>)[key]

  /** 예전 PC면 "PC를 업데이트해 주세요"로 바꾼다 (파일이 없다고 잘못 알리지 않게) */
  const artifactError = (method: OfficeMethod, e: BridgeError) => {
    if (!isOldPcArtifact(e)) return new RemoteCallError(method, e)
    h.notice(pcUpdateFeatureText())
    return new RemoteCallError(method, { status: 0, code: 'pc_update_required', message: pcUpdateFeatureText() })
  }
  // 결과물 원문: 같은 결과물의 같은 버전은 내용이 바뀌지 않는다. null = 미리보기로는 열 수 없는 것
  const artifactTexts = createLoadCache<string | null>(ARTIFACT_TEXTS_MAX_BYTES, textBytes)
  const textKey = (id: string, version: number) => `${id}@${version}`
  // 결과물 받기를 모르는 예전 PC인지 — 알고 나면 미리보기는 묻지 않는다. 다시 연결되면 처음부터
  let isArtifactPcOld = false
  // 연결 `open`마다 1씩 는다 — 요청 중 다시 연결되면 이전 연결의 늦은 답이 새 연결의 상태를 바꾸지 못하게
  let connectionEpoch = 0
  const readArtifact = async (id: string, version: number): Promise<string> => {
    const epoch = connectionEpoch
    try {
      const { text } = (await bridge.request({ type: 'read', fileId: id, version })) as { text: string }
      if (epoch === connectionEpoch) isArtifactPcOld = false
      return text
    } catch (e) {
      if (isOldPcArtifact(e as BridgeError)) {
        // 이전 연결의 실패는 새 PC에 해당하지 않는다 — 새 연결에서 다시 읽는다
        if (epoch !== connectionEpoch) return readArtifact(id, version)
        isArtifactPcOld = true
      }
      throw e
    }
  }
  const stageArtifact = async (kind: ArtifactRef['kind'], text: string, title: string) => (await bridge.request({ type: 'view', html: withCspMeta(artifactDocument(kind, text, title)) })) as { url: string }

  const previewArtifact = async (ref: ArtifactRef): Promise<{ url: string } | null> => {
    const key = textKey(ref.id, ref.version)
    if (isArtifactPcOld && !artifactTexts.get(key)) return null
    try {
      const text = await artifactTexts.load(key, () =>
        readArtifact(ref.id, ref.version).catch((e: BridgeError) => {
          if (isGoneOrTooBig(e)) return null
          throw e
        }),
      )
      return text === null ? null : await stageArtifact(ref.kind, text, ref.title)
    } catch (e) {
      if (isOldPcArtifact(e as BridgeError)) return null
      throw new RemoteCallError('artifactOpen', e as BridgeError)
    }
  }
  /** 원격 화면의 결과물 크게 보기: 목록·버전은 평소 호출로, 원본은 read로 받아 문서로 만든 뒤 셸에 맡겨(view) 받은 전용 주소를 격리 틀에 연다 */
  const openArtifact = async (id: string, version?: number): Promise<ArtifactView | null> => {
    const latest = ((await call('artifactList', [])) as ArtifactInfo[]).find((a) => a.id === id)
    if (!latest) return null
    const versions = (await call('artifactVersions', [id])) as ArtifactVersionInfo[]
    const shown = version === undefined ? versions.at(-1) : versions.find((v) => v.version === version)
    const kind = shown && artifactKindOf(shown.name)
    if (!shown || !kind) return null
    const key = textKey(id, shown.version)
    let text = (await artifactTexts.get(key)?.catch(() => null)) ?? null
    if (text === null) {
      text = await readArtifact(id, shown.version).catch((e: BridgeError) => {
        throw artifactError('artifactOpen', e)
      })
      artifactTexts.put(key, text)
    }
    const { url } = await stageArtifact(kind, text, latest.title).catch((e: BridgeError) => {
      throw new RemoteCallError('artifactOpen', e)
    })
    return { id, title: latest.title, kind, version: shown.version, name: shown.name, size: shown.size, url, source: text, versions }
  }
  const downloadArtifact = async (id: string, version?: number) => {
    await bridge.request({ type: 'download', fileId: id, name: '', kind: 'artifact', ...(version ? { version } : {}) }).catch((e: BridgeError) => {
      if (!isOldPcArtifact(e)) h.notice(downloadFailText(e))
      throw artifactError('artifactOpenExternal', e)
    })
    h.notice(pcOnly('saved'))
  }

  // PC 전용 동작은 서버에 보내지 않고 같은 모양의 값을 돌려준다 (서버도 같은 것을 422 pc_only로 막는다)
  const overrides: Partial<Record<OfficeMethod, (...args: never[]) => Promise<unknown>>> = {
    saveAttachments: async (files: UploadFile[]) => {
      const saved: Attachment[] = []
      for (const f of files) {
        const a = (await bridge.request({ type: 'upload', name: f.name, mime: f.mime, base64: toBase64(f.data) }).catch((e: BridgeError) => {
          throw new RemoteCallError('saveAttachments', e)
        })) as Omit<Attachment, 'path'>
        // 폰에는 PC 경로가 오지 않는다 (화면은 id로만 그림을 부른다)
        saved.push({ ...a, path: '' })
      }
      return saved
    },
    openAttachment: async (id: string) => {
      await bridge.request({ type: 'download', fileId: id, name: '' }).catch((e: BridgeError) => {
        h.notice(downloadFailText(e))
        throw new RemoteCallError('openAttachment', e)
      })
      h.notice(pcOnly('saved'))
    },
    // 원격 화면의 '밖에서 열기'·'폴더에서 보기'는 의미가 없어 내려받기로 바꾼다 (화면은 같은 메서드를 부른다)
    artifactOpen: openArtifact,
    artifactOpenExternal: downloadArtifact,
    artifactReveal: downloadArtifact,
    pickFolder: async () => {
      const v = await h.enterPath('folder')
      return typeof v === 'string' && v.trim() ? v.trim() : null
    },
    pickFiles: async () => {
      const v = await h.enterPath('files')
      return Array.isArray(v) ? v : []
    },
    // 기존 오류 문구 자리(resumeError)에 그대로 보인다
    resumeInTerminal: async () => t(PC_ONLY_TEXT.resumeInTerminal),
    openClaudeLogin: async () => h.notice(t(PC_ONLY_TEXT.openClaudeLogin)),
    openCodexLogin: async () => {
      h.notice(t(PC_ONLY_TEXT.openCodexLogin))
      return ''
    },
    remoteQr: async () => {
      h.notice(t(PC_ONLY_TEXT.remoteQr))
      return null
    },
    ...Object.fromEntries([...GRID_METHODS].map((m) => [m, gridCall(m)])),
    // 예전 PC는 마켓 채용을 모른다(404 unknown_method) — 같은 모양의 실패 결과로 "PC를 업데이트해 주세요"를 보여 준다
    hireMarket: async (id: string, provider?: AiProvider): Promise<PackResult> => {
      try {
        return (await call('hireMarket', [id, provider])) as PackResult
      } catch (e) {
        if ((e as RemoteCallError).code !== 'unknown_method') throw e
        return { ok: false, message: pcUpdateFeatureText(), staffIds: [] }
      }
    },
    // 예전 PC는 끝 시각을 모른다(400 invalid_args) — 시작 시각만 보내고 끝 시각 뒤는 여기서 뺀다 (보고서의 지난 날짜)
    timeline: async (since: number, until?: number): Promise<LogEntry[]> => {
      try {
        return (await call('timeline', [since, until])) as LogEntry[]
      } catch (e) {
        if ((e as RemoteCallError).code !== 'invalid_args' || until === undefined) throw e
        return ((await call('timeline', [since])) as LogEntry[]).filter((l) => l.ts < until)
      }
    },
    snapshot: async (...args: unknown[]) => fillOldSnapshot(await call('snapshot', args)),
    // 서버는 처리된 결재의 결과를 비워(null) 돌려주고 이미 처리된 건 409로 막는다 — 화면이 PC처럼 true로 받게 한다
    decide: async (...args: unknown[]) => (await call('decide', args)) !== false,
    answerQuestion: async (...args: unknown[]) => (await call('answerQuestion', args)) !== false,
    reviewPlan: async (...args: unknown[]) => (await call('reviewPlan', args)) !== false,
    instruct: autonomyCall('instruct', (a) => Boolean(flag(a[3], 'isAutonomous'))),
    createTask: autonomyCall('createTask', (a) => Boolean(flag(a[0], 'isAutonomous'))),
    updateTask: autonomyCall('updateTask', (a) => flag(a[1], 'isAutonomous') === true),
  }

  const listeners = new Map<string, Set<(payload: unknown) => void>>()
  const resyncs = new Set<() => void>()
  bridge.on((msg) => {
    // 연결될 때마다(처음·재연결) PC를 다시 확인한다 — 그사이 PC가 업데이트됐거나 다른 PC일 수 있다
    if (msg.type === 'connection' && msg.state === 'open') {
      isArtifactPcOld = false
      connectionEpoch++
      return void checkPc()
    }
    if (msg.type === 'resync') {
      void checkPc()
      return resyncs.forEach((cb) => cb())
    }
    if (msg.type !== 'event') return
    if (msg.name === 'focus' && h.shouldDeliverFocus && !h.shouldDeliverFocus()) return
    const data = msg.name === 'snapshot' ? fillOldSnapshot(msg.data) : msg.data
    listeners.get(msg.name)?.forEach((cb) => cb(data))
  })
  const subscribe = (name: string) => (cb: (payload: unknown) => void) => {
    const set = listeners.get(name) ?? new Set()
    listeners.set(name, set)
    set.add(cb)
    return () => void set.delete(cb)
  }

  const office = {
    platform: 'android',
    osVersion: '',
    ...Object.fromEntries(OFFICE_METHODS.map((m) => [m, overrides[m] ?? ((...args: unknown[]) => call(m, args))])),
    ...Object.fromEntries(OFFICE_EVENTS.map((e) => [e, subscribe(EVENT_NAME[e])])),
  } as unknown as OfficeApi

  return {
    office,
    onResync: (cb) => {
      resyncs.add(cb)
      return () => void resyncs.delete(cb)
    },
    previewArtifact,
    isoOffice: () => isoOffice,
  }
}
