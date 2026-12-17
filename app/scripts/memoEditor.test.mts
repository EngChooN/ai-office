// 메모 편집기를 진짜 크롬(숨은 전자 창)에서 움직여 보는 시험: 줄 번호 · 한글 조합 · 저장 모양 왕복.
// 창은 이 파일에서 한 번만 띄운다. 실제 한글 입력기가 아니라 CDP로 조합을 흉내 낸 것이다.
import { after, before, describe, it } from 'node:test'
import { electronPath, open, type MemoPage } from './memoEditor/launch.mts'
import { lineIdCases } from './memoEditor/lineIdCases.mts'
import { imeCases } from './memoEditor/imeCases.mts'
import { roundTripCases } from './memoEditor/roundTripCases.mts'

/** 시험 하나. 글을 돌려주면 결과에 관찰 내용으로 남긴다 */
export type Check = (name: string, fn: () => string | void | Promise<string | void>) => void

const electron = electronPath()

describe('메모 편집기', { skip: electron ? false : '전자 실행 파일이 없어요 (node_modules/electron/dist) — node node_modules/electron/install.js 로 받으면 돌아가요' }, () => {
  let page: MemoPage | undefined
  before(async () => { page = await open(electron!) }, { timeout: 60_000 })
  after(() => page?.close())

  const check: Check = (name, fn) => { it(name, { timeout: 60_000 }, async (t) => { const note = await fn(); if (note) t.diagnostic(note) }) }
  const get = () => page!
  describe('줄 번호', () => lineIdCases(get, check))
  describe('한글 조합', () => imeCases(get, check))
  describe('저장 모양', () => roundTripCases(get, check))
})
