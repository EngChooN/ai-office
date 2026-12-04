// 업데이트 확인 — GitHub Release를 앱을 켤 때 한 번, 그 뒤 1시간마다 읽는다.
// 창에 다시 포커스가 오거나 잠자기에서 깨어나면 마지막 확인 뒤 30분이 지났을 때 다시 읽는다 (잠자기로 타이머가 밀려도 따라잡게).
// 자동 확인 실패(오프라인·조회 제한 403)는 조용히 넘기고, 설정의 [지금 확인]만 실패를 알린다.
// 화면과는 사무실 API(OfficeApi·원격 v2) 밖의 update:* 채널로 주고받는다 — PC 앱 자신의 업데이트라 휴대폰에서 부를 일이 없다
import { app, ipcMain, powerMonitor, shell, type BrowserWindow } from 'electron'
import { loadSkippedUpdate, saveSkippedUpdate } from './db'
import { getLang, onLangChange } from '../shared/i18n/index.ts'
import { assetTargetFor, parseNewsList, parseRelease, RELEASE_API_URL, RELEASES_API_URL, shouldNotify, shouldRecheck, summarizeNotes, UPDATE_CHECK_INTERVAL_MS, IDLE_INSTALL, type InstallStatus, type ReleaseInfo, type UpdateNews, type UpdateStatus } from '../shared/updateCheck.ts'
import { promises as fs } from 'node:fs'
import { canInstallHere, InstallCanceled, InstallFailure, isWinZipInstall, launchReplacer, prepareInstall, stagingDir } from './appInstall'

const FETCH_TIMEOUT_MS = 15_000

async function fetchGithubJson(url: string): Promise<unknown> {
  const res = await fetch(url, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': `ClaudeOffice/${app.getVersion()}` },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  })
  if (!res.ok) throw new Error(`release check ${res.status}`)
  return res.json()
}

/** 최신 Release를 읽는다. 실패하면 throw */
async function fetchLatestRelease(): Promise<ReleaseInfo> {
  const release = parseRelease(await fetchGithubJson(RELEASE_API_URL), assetTargetFor(process.platform, process.arch))
  if (!release) throw new Error('release check: unexpected response')
  return release
}

export class UpdateChecker {
  private release: ReleaseInfo | null = null
  private state: UpdateStatus['state'] = 'idle'
  private checkedAt: number | null = null
  /** 마지막으로 확인을 시도한 때 (실패 포함) — 포커스·깨어남 때 다시 확인할지 판단한다 */
  private attemptedAt: number | null = null
  private skippedVersion = loadSkippedUpdate()
  private inflight: Promise<UpdateStatus> | null = null
  private install: InstallStatus = IDLE_INSTALL
  private isInstalling = false
  /** 진행 중인 앱 안 설치를 멈추는 손잡이 ([취소]) */
  private installAbort: AbortController | null = null
  private timer: NodeJS.Timeout | null = null
  private offLang: (() => void) | null = null
  /** 새 버전 소식용 Release 목록 원문 — 어느 최신 버전 때 읽었는지와 함께. 읽기 성공한 것만 둔다 */
  private newsList: { latest: string; json: unknown } | null = null
  private isNewsLoading = false
  /** 언어별로 한 번만 풀어 둔다 (상태는 설치 진행률마다 다시 보낸다) */
  private newsCache: { key: string; news: UpdateNews } | null = null

  constructor(private readonly onChange: (status: UpdateStatus) => void) {}

  start() {
    void this.check(false)
    this.timer = setInterval(() => void this.check(false), UPDATE_CHECK_INTERVAL_MS)
    app.on('browser-window-focus', this.recheck)
    powerMonitor.on('resume', this.recheck)
    // 바뀐 점 요약은 앱 언어 섹션이라, 언어를 바꾸면 다시 보낸다
    this.offLang = onLangChange(() => this.emit())
  }

  stop() {
    if (this.timer) clearInterval(this.timer)
    this.timer = null
    app.off('browser-window-focus', this.recheck)
    powerMonitor.off('resume', this.recheck)
    this.offLang?.()
    this.offLang = null
  }

  status(): UpdateStatus {
    return {
      current: app.getVersion(),
      state: this.state,
      latest: this.release && this.state === 'available' ? { version: this.release.version, notes: summarizeNotes(this.release.body, getLang()) } : null,
      skippedVersion: this.skippedVersion,
      checkedAt: this.checkedAt,
      canInstall: this.state === 'available' && !!this.release && canInstallHere(this.release.asset),
      isWinZip: isWinZipInstall(),
      install: this.install,
      news: this.state === 'available' ? this.news() : null,
    }
  }

  private news(): UpdateNews | null {
    const list = this.newsList
    if (!list || list.latest !== this.release?.version) return null
    const lang = getLang()
    const key = `${list.latest}:${lang}`
    if (this.newsCache?.key !== key) this.newsCache = { key, news: parseNewsList(list.json, app.getVersion(), list.latest, lang) }
    return this.newsCache.news
  }

  /** 새 버전이 보이면 그 버전까지의 소식을 한 번 읽는다. 실패는 조용히 — 다음 확인 때 다시 */
  private async loadNews(latest: string) {
    if (this.newsList?.latest === latest || this.isNewsLoading) return
    this.isNewsLoading = true
    try {
      const json = await fetchGithubJson(RELEASES_API_URL)
      // 읽는 동안 더 새 버전이 나왔으면 버린다 (finally가 새 버전으로 다시 읽는다)
      if (this.release?.version !== latest) return
      this.newsList = { latest, json }
      this.emit()
    } catch {
      // 소식이 없어도 업데이트 안내·설치는 그대로
    } finally {
      this.isNewsLoading = false
      const now = this.release?.version
      if (now && now !== latest && this.state === 'available') void this.loadNews(now)
    }
  }

  /** 창 포커스·잠자기 해제: 마지막 확인 뒤 충분히 지났으면 자동 확인 (실패는 조용히) */
  private recheck = () => {
    if (shouldRecheck(this.attemptedAt, Date.now())) void this.check(false)
  }

  /** 확인이 겹치면 진행 중인 것을 같이 기다린다 */
  check(isManual: boolean): Promise<UpdateStatus> {
    this.inflight ??= this.run(isManual).finally(() => (this.inflight = null))
    return this.inflight
  }

  private async run(isManual: boolean) {
    const before = this.state
    this.attemptedAt = Date.now()
    this.setState('checking')
    try {
      const release = await fetchLatestRelease()
      this.release = release
      this.checkedAt = Date.now()
      // 건너뛴 버전이어도 설정 화면에는 새 버전으로 보여 준다 (알림·배지만 renderer가 shouldNotify로 거른다)
      this.setState(shouldNotify(release.version, app.getVersion(), null) ? 'available' : 'upToDate')
      if (this.state === 'available') void this.loadNews(release.version)
    } catch {
      this.setState(isManual ? 'failed' : before === 'checking' ? 'idle' : before)
    }
    return this.status()
  }

  /** [나중에]: 그 버전은 다시 알리지 않는다 */
  skip(version: string) {
    this.skippedVersion = version
    saveSkippedUpdate(version)
    this.emit()
    return this.status()
  }

  /** 이 기기용 설치 파일(없으면 Release 페이지)을 기본 브라우저로 연다 */
  async openDownload() {
    if (this.state !== 'available' || !this.release) return
    await shell.openExternal(this.release.downloadUrl ?? this.release.pageUrl)
  }

  /** 앱 안에서 내려받아 설치하고 다시 연다. 성공하면 앱이 꺼진다. 이 기기에서 못 하면 Release 페이지 다운로드로 대신한다 */
  async installNow(): Promise<UpdateStatus> {
    const release = this.release
    if (this.state !== 'available' || !release || this.isInstalling) return this.status()
    if (!canInstallHere(release.asset)) {
      await this.openDownload()
      return this.status()
    }
    this.isInstalling = true
    const abort = new AbortController()
    this.installAbort = abort
    const totalBytes = release.asset?.size ?? null
    this.setInstall({ phase: 'downloading', progress: 0, receivedBytes: 0, totalBytes, installError: null, isCanceled: false })
    try {
      const plan = await prepareInstall(
        release,
        (phase, p) => {
          if (abort.signal.aborted) return
          this.setInstall({ phase, progress: p ? p.pct : null, receivedBytes: p ? p.receivedBytes : this.install.receivedBytes, totalBytes: p ? p.totalBytes : this.install.totalBytes, installError: null, isCanceled: false })
        },
        abort.signal,
      )
      if (abort.signal.aborted) throw new InstallCanceled()
      // 여기부터는 멈출 수 없다 (바꿔 끼우기를 띄운다)
      this.installAbort = null
      // 바꿔 끼우기(맥)·설치 파일 실행(윈도우)은 별도 프로세스가 한다 — 띄운 뒤 응답을 먼저 보내고 끈다
      await launchReplacer(plan)
      setImmediate(() => app.quit())
    } catch (e) {
      if (e instanceof InstallCanceled || abort.signal.aborted) {
        await fs.rm(stagingDir(release.version), { recursive: true, force: true }).catch(() => {})
        this.setInstall({ ...IDLE_INSTALL, isCanceled: true })
      } else {
        const installError = e instanceof InstallFailure ? e.code : 'prepare'
        this.setInstall({ phase: 'failed', progress: null, receivedBytes: this.install.receivedBytes, totalBytes: this.install.totalBytes, installError, isCanceled: false })
      }
      // 상태를 다 정한 뒤에 내린다 (cancelInstall이 이 값을 보고 취소된 상태를 돌려준다)
      this.isInstalling = false
    } finally {
      if (this.installAbort === abort) this.installAbort = null
    }
    return this.status()
  }

  /** [취소]: 진행 중인 내려받기·검사를 멈춘다. 임시 파일 정리와 상태 되돌리기는 installNow가 끝나며 한다. 이미 바꿔 끼우기를 띄웠으면 못 멈춘다 */
  async cancelInstall(): Promise<UpdateStatus> {
    const abort = this.installAbort
    if (!abort || abort.signal.aborted) return this.status()
    abort.abort()
    // installNow가 정리를 끝낼 때까지 잠깐 기다려 취소된 상태를 돌려준다
    const until = Date.now() + 5_000
    while (this.isInstalling && Date.now() < until) await new Promise((r) => setTimeout(r, 50))
    return this.status()
  }

  private setInstall(install: InstallStatus) {
    this.install = install
    this.emit()
  }

  private setState(state: UpdateStatus['state']) {
    this.state = state
    this.emit()
  }

  private emit() {
    this.onChange(this.status())
  }
}

/** update:* 채널 연결 — 상태가 바뀌면 창에 update:onStatus로 보낸다 */
export function registerUpdates(getWin: () => BrowserWindow | null, onChange?: (status: UpdateStatus) => void) {
  const checker = new UpdateChecker((status) => {
    getWin()?.webContents.send('update:onStatus', status)
    onChange?.(status)
  })
  ipcMain.handle('update:status', () => checker.status())
  ipcMain.handle('update:check', () => checker.check(true))
  ipcMain.handle('update:download', () => checker.openDownload())
  ipcMain.handle('update:install', () => checker.installNow())
  ipcMain.handle('update:cancelInstall', () => checker.cancelInstall())
  ipcMain.handle('update:skip', (_e, version: unknown) => (typeof version === 'string' ? checker.skip(version) : checker.status()))
  return checker
}
