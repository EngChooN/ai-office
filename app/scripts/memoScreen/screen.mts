// 앱의 메모 화면(MemoPage)을 숨은 전자 창에 띄운다. 창을 띄우고 조작하는 길은 메모 편집기 시험과 같다 (memoEditor/launch.mts)
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { open, wait } from '../memoEditor/launch.mts'
import type { Memo } from './page.tsx'

declare const window: { memo: Memo } & Record<string, any>

const HERE = import.meta.dirname
const APP = join(HERE, '../..')

export async function openScreen(electron: string, shell: 'mobile' | 'desktop') {
  const page = await open(electron, {
    async build(dir) {
      const [{ build }, { default: react }, { default: tailwind }] = await Promise.all([import('vite'), import('@vitejs/plugin-react'), import('@tailwindcss/vite')])
      process.env.NODE_ENV = 'production' // 시험 실행기가 넣은 'test'로는 리액트가 개발용으로 묶인다
      await build({
        configFile: false, root: APP, publicDir: false, logLevel: 'error', plugins: [react(), tailwind()],
        resolve: { alias: { '@shared': join(APP, 'src/shared'), '@': join(APP, 'src/renderer') } },
        worker: { format: 'es' },
        define: { 'process.env.NODE_ENV': '"production"', __OFFICE_SHELL__: JSON.stringify(shell) },
        build: { outDir: dir, emptyOutDir: false, minify: false, cssCodeSplit: false, rolldownOptions: { output: { codeSplitting: false } }, lib: { entry: join(HERE, 'page.tsx'), formats: ['es'], fileName: () => 'page.js', cssFileName: 'page' } },
      })
      // 파일로 연 화면은 모듈 파일을 못 읽어 글로 넣는다
      const js = readFileSync(join(dir, 'page.js'), 'utf8').replaceAll('</script', '<\\/script')
      writeFileSync(join(dir, 'page.html'), readFileSync(join(HERE, 'page.html'), 'utf8').replace('/* page.js */', () => js))
    },
    isReady: () => document.readyState === 'complete' && Boolean(window.memo),
  })
  if (shell === 'mobile') await page.send('Emulation.setDeviceMetricsOverride', { width: 360, height: 780, deviceScaleFactor: 2, mobile: true })
  const { evaluate } = page
  const text = () => evaluate(() => document.body.innerText)
  const until = async (what: string, isDone: () => Promise<boolean>) => {
    for (let i = 0; !(await isDone()); i++) {
      if (i > 60) throw new Error(`3초 안에 안 됨: ${what}\n--- 화면 ---\n${await text()}\n${page.errors.join('\n')}`)
      await wait(50)
    }
  }
  return {
    ...page, text,
    /** 처음 켠 상태로 (기억한 노트도 지운다) */
    async fresh(openId: string | null = null) {
      await evaluate((id) => { localStorage.clear(); if (id) localStorage.setItem('office.memo.open', id) }, openId)
      await page.reload()
    },
    enter: () => evaluate(() => window.memo.enter()),
    leave: () => evaluate(() => window.memo.leave()),
    connect: (isOpen: boolean) => evaluate((v) => window.memo.connect(v), isOpen),
    hold: (m: string) => evaluate((x) => window.memo.fake.hold(x), m),
    release: (m: string) => evaluate((x) => window.memo.fake.release(x), m),
    fail: (m: string, how: 'handler' | 'unknown_method' | 'down' | null) => evaluate((x, h) => window.memo.fake.fail(x, h), m, how),
    called: (m: string) => evaluate((x) => window.memo.fake.calls.filter((c) => c.method === x).length, m),
    sees: (s: string) => until(`'${s}'가 보임`, async () => (await text()).includes(s)),
    has: (sel: string) => until(`${sel}가 있음`, () => evaluate((s) => Boolean(document.querySelector(s)), sel)),
    /** 이 글이 든 보이는 단추들이 눌리는지 */
    buttons: (label: string) => evaluate((l) => [...document.querySelectorAll('button')].filter((b) => b.innerText.includes(l) && b.offsetWidth).map((b) => !b.disabled), label),
    /** 이 글이 든 단추를 누른다 (막힌 단추는 눌러도 아무 일이 없다) */
    tap: (label: string) => evaluate((l) => {
      const b = [...document.querySelectorAll('button')].find((x) => x.innerText.includes(l) && x.offsetWidth)
      if (!b) throw new Error(`단추가 없음: ${l}`)
      b.click()
    }, label),
    openNote: (id: string) => evaluate((x) => (document.querySelector(`[data-memo-note=${x}]`) as HTMLElement).click(), id),
    /** 떠 있는 창 안에서 — 이 글이 든 단추들이 눌리는지 / 누르기 */
    dialogButtons: (label: string) => evaluate((l) => [...document.querySelectorAll<HTMLButtonElement>('[role=dialog] button')].filter((b) => b.innerText.includes(l)).map((b) => !b.matches(':disabled')), label),
    dialogTap: (label: string) => evaluate((l) => [...document.querySelectorAll<HTMLButtonElement>('[role=dialog] button')].find((b) => b.innerText.includes(l))!.click(), label),
    noteShown: () => evaluate(() => (document.querySelector('[data-memo-scroll] input') as HTMLInputElement | null)?.value ?? null),
  }
}
export type MemoScreen = Awaited<ReturnType<typeof openScreen>>
