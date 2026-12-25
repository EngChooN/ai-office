// 앱 화면(react·tailwind)을 시험 쪽 하나로 묶는다 — remoteBoot·quickRetry가 같이 쓴다. 띄우기는 launch.mts의 open
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const APP = join(import.meta.dirname, '../..')

/** entry: app 폴더 기준 진입 파일. defines: 셸 종류처럼 앱 빌드가 넣어 주는 값 */
export async function buildScreen(dir: string, entry: string, defines: Record<string, string>) {
  const [{ build }, { default: react }, { default: tailwind }] = await Promise.all([import('vite'), import('@vitejs/plugin-react'), import('@tailwindcss/vite')])
  process.env.NODE_ENV = 'production' // 시험 실행기가 넣은 'test'로는 리액트가 개발용으로 묶인다
  await build({
    configFile: false, root: APP, publicDir: false, logLevel: 'error', plugins: [react(), tailwind()],
    resolve: { alias: { '@shared': join(APP, 'src/shared'), '@': join(APP, 'src/renderer') } },
    worker: { format: 'es' },
    define: { 'process.env.NODE_ENV': '"production"', ...defines },
    build: { outDir: dir, emptyOutDir: false, minify: false, cssCodeSplit: false, rolldownOptions: { output: { codeSplitting: false } }, lib: { entry: join(APP, entry), formats: ['es'], fileName: () => 'page.js', cssFileName: 'page' } },
  })
  // 파일로 연 화면은 모듈 파일을 못 읽어 글로 넣는다
  const js = readFileSync(join(dir, 'page.js'), 'utf8').replaceAll('</script', '<\\/script')
  writeFileSync(join(dir, 'page.html'), `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="page.css"><div id="root"></div><script type="module">${js}</script>`)
}
