// 다른 PC 창(remote.html)·휴대폰 화면(mobile.html)이 빈 화면 없이 뜨는지 — 앱의 진입 파일을 그대로 묶어 숨은 전자 창에 띄운다.
// 두 화면은 window.office를 실행 중에 채운다(install.ts). 불러오는 순간 그 값을 읽는 파일이 끼면 채우기 전에 죽어 창 전체가 빈다 (2.0 QA)
import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { electronPath, open, wait, type MemoPage } from './memoEditor/launch.mts'
import { buildScreen } from './memoEditor/viteScreen.mts'

declare const window: { office?: { platform: string }; bootErrors?: string[]; bootSent?: string[] }

const electron = electronPath()
const skip = electron ? false : '전자 실행 파일이 없어요 (node_modules/electron/dist) — node node_modules/electron/install.js 로 받으면 돌아가요'

const openBoot = (shell: 'remote' | 'mobile') =>
  open(electron!, {
    build: (dir) => buildScreen(dir, `scripts/remoteBoot/${shell}.ts`, { __OFFICE_SHELL__: JSON.stringify(shell), __MEMO_PHONE_WRITE__: 'false', __OFFICE_FILE_BASE__: '""' }),
    isReady: () => document.readyState === 'complete' && Boolean(window.bootErrors),
  })

for (const { name, shell, platform } of [
  { name: '다른 PC 창', shell: 'remote', platform: 'win32' },
  { name: '휴대폰 화면', shell: 'mobile', platform: 'android' },
] as const)
  describe(`${name} 켜기`, { skip }, () => {
    let page: MemoPage
    before(async () => { page = await openBoot(shell) }, { timeout: 120_000 })
    after(() => page?.close())

    it('오류 없이 준비를 마치고 첫 화면을 그린다', async () => {
      const state = () => page.evaluate(() => ({ errors: window.bootErrors!, platform: window.office?.platform, ready: window.bootSent!.some((s) => s.includes('"ready"')), drawn: document.getElementById('root')!.childElementCount > 0 }))
      let s = await state()
      for (let i = 0; i < 100 && !s.errors.length && !s.drawn; i++) { await wait(50); s = await state() }
      assert.deepEqual(s, { errors: [], platform, ready: true, drawn: true })
    })
  })
