// 다른 PC 창(remote.html)·휴대폰 화면(mobile.html)이 빈 화면 없이 뜨는지 — 앱의 진입 파일을 그대로 묶어 숨은 전자 창에 띄운다.
// 두 화면은 window.office를 실행 중에 채운다(install.ts). 불러오는 순간 그 값을 읽는 파일이 끼면 채우기 전에 죽어 창 전체가 빈다 (2.0 QA)
import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { electronPath, open, wait, type MemoPage } from './memoEditor/launch.mts'

declare const window: { office?: { platform: string }; bootErrors?: string[]; bootSent?: string[] }

const APP = join(import.meta.dirname, '..')
const electron = electronPath()
const skip = electron ? false : '전자 실행 파일이 없어요 (node_modules/electron/dist) — node node_modules/electron/install.js 로 받으면 돌아가요'

const openBoot = (shell: 'remote' | 'mobile') =>
  open(electron!, {
    async build(dir) {
      const [{ build }, { default: react }, { default: tailwind }] = await Promise.all([import('vite'), import('@vitejs/plugin-react'), import('@tailwindcss/vite')])
      process.env.NODE_ENV = 'production' // 시험 실행기가 넣은 'test'로는 리액트가 개발용으로 묶인다
      await build({
        configFile: false, root: APP, publicDir: false, logLevel: 'error', plugins: [react(), tailwind()],
        resolve: { alias: { '@shared': join(APP, 'src/shared'), '@': join(APP, 'src/renderer') } },
        worker: { format: 'es' },
        define: { 'process.env.NODE_ENV': '"production"', __OFFICE_SHELL__: JSON.stringify(shell), __MEMO_PHONE_WRITE__: 'false', __OFFICE_FILE_BASE__: '""' },
        build: { outDir: dir, emptyOutDir: false, minify: false, cssCodeSplit: false, rolldownOptions: { output: { codeSplitting: false } }, lib: { entry: join(APP, `scripts/remoteBoot/${shell}.ts`), formats: ['es'], fileName: () => 'page.js', cssFileName: 'page' } },
      })
      // 파일로 연 화면은 모듈 파일을 못 읽어 글로 넣는다
      const js = readFileSync(join(dir, 'page.js'), 'utf8').replaceAll('</script', '<\\/script')
      writeFileSync(join(dir, 'page.html'), `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="page.css"><div id="root"></div><script type="module">${js}</script>`)
    },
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
