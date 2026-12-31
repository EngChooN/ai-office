// '새로워진 점' 2.0 창: 여덟 항목의 바로 갈 곳·업무 모드, 목록으로 돌아올 자리, 4개 언어 글과 사진 — npm test
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { test } from 'node:test'
import { revealScroll, WHATS_NEW_ITEMS, whatsNewPlace } from '../src/renderer/lib/whatsNew20.ts'
import { closeWhatsNew, openWhatsNew, openWhatsNewAgain, useWhatsNewStore } from '../src/renderer/features/whatsNewStore.ts'
import dict from '../src/shared/i18n/dict/whatsNew20.ts'

const LANGS = ['ko', 'en', 'ja', 'zh'] as const
const SHOTS_DIR = new URL('../src/renderer/features/whatsNewShots/', import.meta.url)
const words = dict as Record<string, Record<string, string>>

test('바로 가기: 여덟 항목이 문구 문서의 표대로 열린다', () => {
  assert.deepEqual(WHATS_NEW_ITEMS.map((x) => whatsNewPlace(x, false).go), ['map', 'chat', 'chat', 'memo', 'gallery', 'examples', 'examples', 'schedule'])
})

test('업무 모드: 1번만 오늘의 업무로 바뀌고 나머지는 같다', () => {
  assert.deepEqual(whatsNewPlace(WHATS_NEW_ITEMS[0], true), { go: 'today', goKey: 'wn20.design.goWork', whereKey: 'wn20.design.whereWork' })
  for (const item of WHATS_NEW_ITEMS.slice(1)) assert.deepEqual(whatsNewPlace(item, true), whatsNewPlace(item, false))
})

test('목록으로 돌아올 때: 떠난 자리를 지키고, 마지막에 본 줄이 가려지면 그 줄이 다 보일 만큼만 움직인다', () => {
  const row = (i: number) => ({ viewHeight: 600, rowTop: i * 130, rowHeight: 120 })
  assert.equal(revealScroll({ from: 40, ...row(2) }), 40, '이미 보이면 그대로')
  assert.equal(revealScroll({ from: 0, ...row(6) }), 6 * 130 + 120 + 8 - 600, '아래로 가려짐')
  assert.equal(revealScroll({ from: 300, ...row(1) }), 130 - 8, '위로 가려짐')
  assert.equal(revealScroll({ from: 50, ...row(0) }), 0, '맨 위보다 올라가지 않는다')
})

test('열림 상태: 다시 보기는 따로 표시되고, 열 때마다 처음부터, 닫혀도 종류는 그대로', () => {
  openWhatsNewAgain('2.0')
  const first = useWhatsNewStore.getState()
  assert.deepEqual([first.isOpen, first.isReplay, first.edition], [true, true, '2.0'])
  closeWhatsNew()
  assert.deepEqual([useWhatsNewStore.getState().isOpen, useWhatsNewStore.getState().isReplay], [false, true], '닫히는 동안 모양이 바뀌지 않게')
  openWhatsNew()
  const second = useWhatsNewStore.getState()
  assert.deepEqual([second.isOpen, second.isReplay], [true, false])
  assert.ok(second.openSeq > first.openSeq)
})

test('다시 보기는 본 버전을 적지 않는다', () => {
  const src = readFileSync(new URL('../src/renderer/features/WhatsNew.tsx', import.meta.url), 'utf8')
  assert.match(src, /if \(!isReplay\) writeSeen\(\)/)
  assert.doesNotMatch(readFileSync(new URL('../src/renderer/features/WhatsNew20.tsx', import.meta.url), 'utf8'), /localStorage/)
})

test('글: 항목마다 제목·설명·비교·할 일 4개·위치·버튼·사진 설명이 4개 언어로 있다', () => {
  for (const { key } of WHATS_NEW_ITEMS)
    for (const part of ['title', 'desc', 'was', 'now', 'do1', 'do2', 'do3', 'do4', 'where', 'go', 'altPc', 'altPhone'])
      for (const lang of LANGS) assert.ok(words[`wn20.${key}.${part}`]?.[lang], `${key}.${part}.${lang}`)
  for (const [key, entry] of Object.entries(words)) for (const lang of ['en', 'ja', 'zh']) assert.doesNotMatch(entry[lang], /[가-힣]/, `${key}.${lang}`)
})

test('사진: 여덟 항목 × 큰 사진(PC·폰)·작은 사진 × 4개 언어가 꼭 맞게 있고, 전체 5MB 안이다', () => {
  const want = WHATS_NEW_ITEMS.flatMap(({ shot }) => ['pc', 'phone', 'thumb'].flatMap((size) => LANGS.map((lang) => `${shot}-${size}.${lang}.webp`)))
  const have = readdirSync(SHOTS_DIR).filter((f) => !f.startsWith('.'))
  assert.deepEqual(have.sort(), want.sort())
  assert.ok(have.reduce((n, f) => n + statSync(new URL(f, SHOTS_DIR)).size, 0) < 5 * 1024 * 1024)
})

test('폰: 초점이 옮겨진 뒤 입력칸으로 스크롤하는 장치가 이 창에서는 쉰다 (읽던 자리가 제목으로 되돌아가지 않게)', () => {
  assert.match(readFileSync(new URL('../src/renderer/features/WhatsNew20.tsx', import.meta.url), 'utf8'), /data-own-scroll/)
  assert.match(readFileSync(new URL('../src/renderer/mobile/install.ts', import.meta.url), 'utf8'), /closest\('\[role="dialog"\]'\) && !el\.closest\('\[data-own-scroll\]'\)/)
})
