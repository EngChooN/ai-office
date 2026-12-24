// 도우미를 기다리는 직원(idle + backgroundWaiting)이 화면 곳곳에서 '일하는 중'으로 보이는지 — pnpm test
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { isShownWorking, shownStatusOf } from '../src/shared/delegation.ts'
import { badgeKindOf, splitStaff, statusCounts } from '../src/renderer/features/staffView.ts'

type S = Parameters<typeof splitStaff>[0][number]
const mk = (id: string, status: S['status'], o: Partial<S> = {}): S => ({ id, name: id, role: '개발자', status, statusSince: 0, awaitingTeam: false, backgroundWaiting: 0, approvals: [], teamId: null, ...o })
const waiter = mk('w', 'idle', { backgroundWaiting: 2 })

test('판정 함수: 도우미 2명 기다리는 idle 직원은 일하는 중', () => {
  assert.equal(isShownWorking(waiter), true)
  assert.equal(shownStatusOf(waiter), 'working')
  assert.equal(isShownWorking(mk('r', 'idle')), false)
})

test('직원 목록·프로필 배지: work, 쉬는 중 칸에 들어가지 않는다', () => {
  assert.equal(badgeKindOf(waiter), 'work')
  assert.equal(statusCounts([waiter, mk('r', 'idle')]).work, 1)
})

test('지도·섬 보기·업데이트 확인: 공용 판정을 쓴다 (소스 확인)', () => {
  const src = (p: string) => readFileSync(new URL(`../src/renderer/${p}`, import.meta.url), 'utf8')
  const scene = src('map/IsoOfficeScene.ts')
  assert.match(scene, /const isBusy = .*isAwaitingTeam\(s\)/)
  assert.match(scene, /const isAtWork = .*isAwaitingTeam\(s\)/)
  assert.match(scene, /const isRestingStatus = .*!isAwaitingTeam\(s\)/)
  assert.doesNotMatch(scene, /(?:a\.staff|\bs)\.status !== 'idle'/)
  assert.match(src('features/QuickChat.tsx'), /isShownWorking\(s\)\) return 'writing'/)
  assert.match(src('features/island/IslandView.tsx'), /listed\.filter\(isShownWorking\)/)
  assert.match(src('features/AppUpdate.tsx'), /staff\.filter\(isShownWorking\)/)
})
