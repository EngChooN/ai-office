// 비서창 캡처용 렌더러 서버 설정 — 앱 설정(app/vite.renderer.config.mts)을 그대로 쓰고
// 포트(5191)와 의존성 캐시 폴더만 바꾼다. node_modules가 메인 저장소로 링크돼 있어서
// 기본 캐시(node_modules/.vite)를 쓰면 메인 저장소의 5173 서버 캐시를 덮어쓰기 때문.
import path from 'node:path'
import base from '../../../../../app/vite.renderer.config.mts'

const appDir = path.resolve(import.meta.dirname, '../../../../../app')

export default {
  ...base,
  root: appDir,
  cacheDir: '/tmp/ao-sec-vite-cache',
  server: { ...base.server, port: 5191, strictPort: true },
}
