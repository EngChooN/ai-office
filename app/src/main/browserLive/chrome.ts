import { spawn, type ChildProcess } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import type { Readable, Writable } from 'node:stream'
import type { CdpMsg } from './mux.ts'

// 직원 브라우저로 쓸 크롬을 앱이 직접 띄운다. 조종 통로는 네트워크 포트가 아니라 앱과 크롬 사이의 파이프(fd 3·4)라
// 같은 PC의 다른 프로그램이 붙을 수 없다. 앱이 꺼지면 파이프가 끊겨 크롬도 스스로 끝난다

/** 이 PC에 깔린 크롬 실행 파일 (없으면 null → 예전 방식으로 연다) */
export function findChrome(platform: NodeJS.Platform = process.platform, env: NodeJS.ProcessEnv = process.env, exists: (p: string) => boolean = fs.existsSync): string | null {
  const candidates =
    platform === 'darwin'
      ? ['/Applications', path.join(os.homedir(), 'Applications')].map((d) => `${d}/Google Chrome.app/Contents/MacOS/Google Chrome`)
      : platform === 'win32'
        ? [env.LOCALAPPDATA, env.PROGRAMFILES, env['PROGRAMFILES(X86)']].filter((d): d is string => Boolean(d)).map((d) => path.win32.join(d, 'Google', 'Chrome', 'Application', 'chrome.exe'))
        : ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/opt/google/chrome/chrome']
  return candidates.find((p) => exists(p)) ?? null
}

/**
 * 크롬 실행 인자. 로그인 폴더는 지금까지 Playwright가 만들어 써 왔으므로 비밀번호 저장 방식(password-store·mock-keychain)이 같아야 한다
 * — 다르면 크롬이 저장된 쿠키를 풀지 못해 로그인이 모두 풀린다. 이 둘은 지우지 않는다.
 * 숨긴 크롬은 2배 화면으로 켠다: 중계 그림은 페이지에 따로 준 배율을 무시하므로, 처음부터 2배라야 글자가 또렷하다
 */
export function chromeArgs(profile: string, isHeadless: boolean): string[] {
  return [
    '--password-store=basic',
    '--use-mock-keychain',
    '--no-first-run',
    '--no-default-browser-check',
    '--no-service-autorun',
    '--disable-field-trial-config',
    '--disable-background-networking',
    '--disable-background-timer-throttling',
    '--disable-backgrounding-occluded-windows',
    '--disable-renderer-backgrounding',
    '--disable-back-forward-cache',
    '--disable-breakpad',
    '--disable-client-side-phishing-detection',
    '--disable-component-extensions-with-background-pages',
    '--disable-component-update',
    '--disable-default-apps',
    '--disable-extensions',
    '--disable-hang-monitor',
    '--disable-ipc-flooding-protection',
    '--disable-popup-blocking',
    '--disable-prompt-on-repost',
    '--disable-search-engine-choice-screen',
    '--disable-features=AvoidUnnecessaryBeforeUnloadCheckSync,DestroyProfileOnBrowserClose,DialMediaRouteProvider,GlobalMediaControls,HttpsUpgrades,LensOverlay,MediaRouter,PaintHolding,ThirdPartyStoragePartitioning,Translate,AutoDeElevate,OptimizationHints',
    '--allow-pre-commit-input',
    '--force-color-profile=srgb',
    '--metrics-recording-only',
    '--export-tagged-pdf',
    ...(isHeadless ? ['--headless=new', '--mute-audio', '--window-size=1280,900', '--force-device-scale-factor=2'] : []),
    `--user-data-dir=${profile}`,
    '--remote-debugging-pipe',
    'about:blank',
  ]
}

export interface Chrome {
  send(msg: CdpMsg): void
  /** 창을 닫고 쿠키를 디스크에 남긴 뒤 끝낸다. 5초 안에 안 끝나면 강제로. isInLine은 나눠 쓰는 크롬만 본다 (share.ts) */
  close(isInLine?: boolean): Promise<void>
  /** 앱을 끌 때: 기다리지 않고 끝내라고만 한다 */
  drop(): void
}

export function launchChrome(o: { exe: string; profile: string; isHeadless: boolean; env?: NodeJS.ProcessEnv; onMessage: (msg: CdpMsg) => void; onExit: () => void }): Chrome {
  const child: ChildProcess = spawn(o.exe, chromeArgs(o.profile, o.isHeadless), { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'], env: o.env ?? process.env })
  const out = child.stdio[3] as Writable
  const input = child.stdio[4] as Readable
  let isGone = false
  const exited = new Promise<void>((resolve) => {
    const done = () => {
      if (isGone) return
      isGone = true
      resolve()
      o.onExit()
    }
    child.once('exit', done)
    child.once('error', done)
  })
  // 끝나는 순간의 쓰기 실패는 exit가 알린다
  out.on('error', () => {})
  input.on('error', () => {})
  // 메시지는 \0로 나뉜다. 화면 그림이 커서 여러 조각으로 오므로 조각을 모았다가 끝에서 한 번만 잇는다
  let parts: Buffer[] = []
  input.on('data', (chunk: Buffer) => {
    let from = 0
    for (let at = chunk.indexOf(0); at >= 0; at = chunk.indexOf(0, from)) {
      parts.push(chunk.subarray(from, at))
      const text = Buffer.concat(parts).toString('utf8')
      parts = []
      from = at + 1
      if (text) o.onMessage(JSON.parse(text) as CdpMsg)
    }
    if (from < chunk.length) parts.push(chunk.subarray(from))
  })
  const send = (msg: CdpMsg) => {
    if (!isGone && out.writable) out.write(`${JSON.stringify(msg)}\0`)
  }
  const askClose = () => send({ id: -1, method: 'Browser.close' })
  return {
    send,
    drop: askClose,
    async close() {
      if (isGone) return
      askClose()
      const timer = setTimeout(() => child.kill('SIGKILL'), 5000)
      await exited
      clearTimeout(timer)
    },
  }
}
