import fs from 'node:fs'
import path from 'node:path'

/** 로그인 정보 파일 자리 (맥 · 윈도우와 새 크롬) */
const COOKIE_FILES = [path.join('Default', 'Cookies'), path.join('Default', 'Network', 'Cookies')]
const COPY_SUFFIX = '.before-inside'

/**
 * 앱 안 브라우저로 처음 여는 로그인 폴더면 로그인 정보 파일을 같은 자리에 한 번만 복사해 둔다.
 * 크롬은 풀지 못하는 쿠키를 지워 버린다 — 새 방식이 잘못돼도 원래 로그인을 되찾을 수 있게. 크롬을 켜기 전에 부른다
 */
export function keepCookieCopy(profile: string) {
  for (const file of COOKIE_FILES) {
    const from = path.join(profile, file)
    try {
      fs.copyFileSync(from, from + COPY_SUFFIX, fs.constants.COPYFILE_EXCL)
    } catch {
      // 아직 로그인한 적이 없거나 이미 복사해 둠
    }
  }
}
