// 앱 창 밖 확인 창·알림 문구 (시안 desktop tray-actions·stop-all·link-open) — electron 없이
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { linkDialog, quickTaskDialog, shortUrl, stopAllDialog, stopAllResult, updateDialog } from '../src/main/desktopText.ts'
import { AUTO_APPROVE_OFF, type OfficeSnapshot, type Staff } from '../src/shared/types.ts'
import { t } from '../src/shared/i18n/index.ts'

const person = (id: string, over: Partial<Staff>): Staff => ({ id, name: id, kind: 'hired', status: 'idle', activity: '', approvals: [], teamId: null, labIds: [], ...over }) as Staff
const snap = (staff: Staff[], autoOn = false) =>
  ({ staff, teams: [], labs: [], settings: {}, autoApprove: autoOn ? { ...AUTO_APPROVE_OFF, config: { mode: 'hours', until: 1 }, isActive: true } : AUTO_APPROVE_OFF }) as unknown as OfficeSnapshot

test('복사한 글로 할 일: 첫 줄 제목, 나머지 내용, 미리보기는 5줄까지 + 담당 안내. 빈 글이면 null', () => {
  assert.equal(quickTaskDialog('  \n  '), null)
  const q = quickTaskDialog('이번 주 매출 표 정리\n지점별 매출을 한 표로 모아 주세요.\n지난주와 비교한 줄도 넣어 주세요.\n')!
  assert.equal(q.title, '이번 주 매출 표 정리')
  assert.equal(q.detail, '지점별 매출을 한 표로 모아 주세요.\n지난주와 비교한 줄도 넣어 주세요.')
  assert.equal(q.message, '복사한 글로 할 일을 만들까요?')
  assert.equal(q.dialogDetail, '제목: 이번 주 매출 표 정리\n\n복사한 내용\n이번 주 매출 표 정리\n지점별 매출을 한 표로 모아 주세요.\n지난주와 비교한 줄도 넣어 주세요.\n\n담당은 업무 보드에서 정해요.')
  const long = quickTaskDialog(Array.from({ length: 9 }, (_, i) => `줄${i}`).join('\n'))!
  assert.match(long.dialogDetail, /줄4…\n\n담당/)
  assert.ok(!long.dialogDetail.includes('줄5'))
})

test('모두 멈추기 확인 창: 멈출 직원 수 점 목록, 자동 승인이 켜져 있을 때만 그 줄', () => {
  const staff = [person('a', { status: 'working' }), person('b', { status: 'waiting' }), person('c', { status: 'netWait' }), person('d', {}), person('e', { kind: 'external', status: 'working' } as Partial<Staff>)]
  const on = stopAllDialog(snap(staff, true))
  assert.equal(on.message, '모든 일을 멈출까요?')
  assert.equal(on.detail, '• 일하는 직원 3명의 일이 모두 멈춰요\n• 자리 비울 때 자동 승인도 꺼져요\n• 끝낸 일·결과물은 그대로예요\n• 멈춘 일은 다시 맡겨야 이어져요')
  assert.ok(!stopAllDialog(snap(staff)).detail.includes('자동 승인'))
  assert.deepEqual(stopAllResult(4, true), { title: '모든 일을 멈췄어요', body: '직원 4명 · 자동 승인 꺼짐' })
  assert.deepEqual(stopAllResult(0, false), { title: '모든 일을 멈췄어요', body: '멈출 일이 없었어요' })
})

test('새 버전 확인 창: 지금 버전 + 다시 열 때 일하는 직원·휴대폰 연결', () => {
  const d = updateDialog('1.11.0', '1.10.1', snap([person('채컬러', { status: 'working' }), person('백서버', { status: 'working' })]), true)
  assert.equal(d.message, '새 버전 1.11.0을 받을까요?')
  assert.equal(d.detail, '지금 쓰는 버전은 1.10.1이에요. 받은 뒤 앱이 다시 열려요.\n\n다시 열 때 이렇게 돼요\n• 일하는 중인 직원 2명(채컬러, 백서버)의 일은 멈춰요 — 끝난 뒤에 받는 걸 권해요\n• 휴대폰 연결 — 다시 열리면 저절로 이어져요')
  assert.match(updateDialog('1.11.0', '1.10.1', snap([]), false).detail, /• 지금 일하는 직원이 없어서 멈추는 일이 없어요$/)
})

test('링크 주소 가운데 생략: 짧으면 그대로, 길면 호스트는 다 보이고 가운데·쿼리를 줄인다', () => {
  assert.equal(shortUrl('https://example.com/a'), 'https://example.com/a')
  assert.equal(shortUrl('https://drive.example.co.kr/share/2027/winter/team/landing-final.html'), 'https://drive.example.co.kr/share/…/landing-final.html')
  assert.equal(shortUrl('https://drive.example.co.kr/share/2027/winter/landing-final.html?token=abcdefghijklmnop'), 'https://drive.example.co.kr/share/…/landing-final.html?…')
  // 사용자 이름으로 속이는 주소도 진짜 호스트가 보인다
  assert.ok(shortUrl(`https://google.com@evil.example/${'x'.repeat(80)}`).startsWith('https://evil.example/'))
  const d = linkDialog('https://example.com/a')
  assert.equal(d.message, '결과물 안의 링크를 열까요?')
  assert.equal(d.detail, 'https://example.com/a\n\n기본 브라우저에서 열려요. 모르는 주소면 열지 마세요.')
})

test('알림 19종 제목은 시안(fill-spec §4-3) 쉬운 말', () => {
  assert.equal(t('notify.attention', { name: '표테스트' }), '표테스트 님이 확인을 기다려요')
  assert.equal(t('notify.question', { name: '류분석' }), '류분석 님이 질문했어요')
  assert.equal(t('notify.approval', { name: '표테스트' }), '허락 요청 · 표테스트')
  assert.equal(t('notify.report', { name: '류분석' }), '류분석 님이 보고를 올렸어요')
  assert.equal(t('notify.processDone'), '매뉴얼대로 다 끝났어요')
  assert.equal(t('notify.remoteChange'), '다른 기기에서 바꿨어요')
  assert.equal(t('notify.stowedTitle'), '가구를 서랍에 넣었어요')
  assert.equal(t('peer.view.askTitle', { name: '집 PC' }), '집 PC에서 이 PC 화면을 보려고 해요')
  assert.equal(t('peer.view.notifyBody'), '눌러서 허락하거나 거절해 주세요')
  assert.equal(t('dataLock.title'), 'AI Office가 이미 켜져 있어요')
})
