// 2.1 새 사무실 안내: 항목마다 4개 언어 글과 사진이 꼭 맞게 있는지, 첫 장면 상태 — npm test
import assert from 'node:assert/strict'
import { readdirSync, statSync } from 'node:fs'
import { test } from 'node:test'
import { endWhatsNewIntro, openWhatsNew, useWhatsNewStore } from '../src/renderer/features/whatsNewStore.ts'
import { FUN_21, FUN_PICKS_21, ITEMS_21, shotName } from '../src/renderer/lib/whatsNew21.ts'
import dict from '../src/shared/i18n/dict/whatsNew21.ts'

const LANGS = ['ko', 'en', 'ja', 'zh'] as const
const SHOTS_DIR = new URL('../src/renderer/features/whatsNew21Shots/', import.meta.url)
const words = dict as Record<string, Record<string, string>>

test('글: 다섯 항목과 열두 재미의 글이 4개 언어로 있고, 다른 언어에 한글이 없다', () => {
  const keys = [...ITEMS_21.flatMap(({ key, points }) => ['tag', 'title', 'desc', 'go', ...points].map((x) => `wn21.${key}.${x}`)), ...FUN_21.flatMap((k) => [`wn21.${k}`, `wn21.${k}.d`])]
  for (const key of keys) for (const lang of LANGS) assert.ok(words[key]?.[lang], `${key}.${lang}`)
  for (const [key, entry] of Object.entries(words)) for (const lang of ['en', 'ja', 'zh']) assert.doesNotMatch(entry[lang], /[가-힣]/, `${key}.${lang}`)
  const chips = LANGS.map((lang) => words['wn21.fun.chips'][lang].split('|').length)
  assert.deepEqual(chips, [8, 8, 8, 8])
  assert.ok(FUN_PICKS_21.every((k) => FUN_21.includes(k)))
})

test('사진: 쓰는 것만 있고, 전체 2MB 안이다', () => {
  const want = new Set([...ITEMS_21.map((x) => x.key), ...FUN_21, 'before', 'after'].flatMap((key) => LANGS.map((lang) => `${shotName(key, lang)}.webp`)))
  const have = readdirSync(SHOTS_DIR).filter((f) => !f.startsWith('.'))
  assert.deepEqual(have.sort(), [...want].sort())
  assert.ok(have.reduce((n, f) => n + statSync(new URL(f, SHOTS_DIR)).size, 0) < 2 * 1024 * 1024)
})

test('첫 장면: [달라진 점 보기]를 누르면 창은 열린 채 첫 장면만 끝난다', () => {
  openWhatsNew(true)
  assert.deepEqual([useWhatsNewStore.getState().isOpen, useWhatsNewStore.getState().isIntro], [true, true])
  endWhatsNewIntro()
  assert.deepEqual([useWhatsNewStore.getState().isOpen, useWhatsNewStore.getState().isIntro], [true, false])
})
