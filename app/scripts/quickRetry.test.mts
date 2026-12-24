// 빠른 대화에서 멈춘 말의 '다시 보내기'가 그 대화 입력칸에 글을 넣는지 — 받는 칸이 없으면 반응이 없고, 글은 다음에 여는 단체방 입력칸으로 샌다 (2.0 QA)
import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { electronPath, open, wait, type MemoPage } from './memoEditor/launch.mts'
import { buildScreen } from './memoEditor/viteScreen.mts'
import type { QuickRetry } from './quickRetry/page.tsx'

declare const window: { quickRetry: QuickRetry }

const electron = electronPath()
const skip = electron ? false : '전자 실행 파일이 없어요 (node_modules/electron/dist) — node node_modules/electron/install.js 로 받으면 돌아가요'

describe('빠른 대화 다시 보내기', { skip }, () => {
  let page: MemoPage
  before(async () => {
    page = await open(electron!, {
      build: (dir) => buildScreen(dir, 'scripts/quickRetry/page.tsx', { __OFFICE_SHELL__: '"desktop"', __MEMO_PHONE_WRITE__: 'false', __OFFICE_FILE_BASE__: '""' }),
      isReady: () => document.readyState === 'complete' && Boolean(window.quickRetry),
    })
  }, { timeout: 120_000 })
  after(() => page?.close())

  it('누르면 같은 대화 입력칸에 글이 들어가고 커서가 간다', async () => {
    const press = () => page.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((x) => x.innerText === '다시 보내기')
      b?.click()
      return Boolean(b)
    })
    let isPressed = false
    for (let i = 0; i < 60 && !(isPressed = await press()); i++) await wait(50)
    assert.ok(isPressed, `단추가 없음: ${await page.evaluate(() => document.body.innerText)}\n${page.errors.join('\n')}`)
    await wait(200)
    assert.deepEqual(await page.evaluate(() => window.quickRetry.state()), { input: ['보고서를 PDF로 만들어 줘'], isFocused: true, group: '', left: null })
  })
})
