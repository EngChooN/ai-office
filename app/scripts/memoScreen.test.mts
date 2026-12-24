// 메모 화면을 실제로 띄워 보는 시험 (memo.md 9-17): 끊긴 동안 막는 단추 · 들어오자마자 연 노트 · 앱 뒤쪽이 예전 것일 때의 안내.
// 화면은 앱 코드 그대로이고 앱 뒤쪽만 가짜다 (memoScreen/fakeOffice.ts)
import { after, before, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { electronPath, wait } from './memoEditor/launch.mts'
import { openScreen, type MemoScreen } from './memoScreen/screen.mts'

const electron = electronPath()
const skip = electron ? false : '전자 실행 파일이 없어요 (node_modules/electron/dist) — node node_modules/electron/install.js 로 받으면 돌아가요'
const RETRY = '다시 시도'

describe('메모 화면 — 휴대폰', { skip }, () => {
  let s: MemoScreen
  before(async () => { s = await openScreen(electron!, 'mobile') }, { timeout: 120_000 })
  after(() => s?.close())
  beforeEach(async () => { await s.fresh(); await s.connect(true) })

  const openFirst = async () => { await s.enter(); await s.has('[data-memo-note=n1]'); await s.openNote('n1'); await s.has('[data-memo-status=stopped]') }
  const openInfo = async (state: string) => { await s.evaluate((x) => (document.querySelector(`[data-memo-status=${x}] button`) as HTMLElement).click(), state); await s.has('[role=dialog]') }

  it('끊긴 동안 글 옆 [다시 시도]를 막고, 보기만 하는 단추는 둔다. 이어지면 저절로 풀린다', async () => {
    await openFirst()
    assert.deepEqual(await s.buttons(RETRY), [true])
    await s.connect(false)
    assert.deepEqual(await s.buttons(RETRY), [false])
    await s.tap(RETRY)
    assert.equal(await s.called('assignTask'), 0)
    assert.deepEqual([await s.buttons('보고 보기'), await s.buttons('업무 보기')], [[true], [true]])
    await s.connect(true)
    assert.deepEqual(await s.buttons(RETRY), [true])
    await s.tap(RETRY)
    assert.equal(await s.called('assignTask'), 1)
  })

  for (const { name, state, label, method } of [
    { name: '[다시 시도]', state: 'stopped', label: RETRY, method: 'assignTask' },
    { name: '[표시 떼기]', state: 'done', label: '표시 떼기', method: 'memoUnmark' },
    { name: '[지금 보내기]', state: 'working', label: '지금 보내기', method: 'memoSendEdit' },
  ])
    it(`끊긴 동안 자세히 창의 ${name}를 막고 까닭을 알린다`, async () => {
      await openFirst()
      await openInfo(state)
      const inDialog = () => s.dialogButtons(label)
      const press = () => s.dialogTap(label)
      assert.deepEqual(await inDialog(), [true])
      await s.connect(false)
      assert.deepEqual(await inDialog(), [false])
      await s.sees('PC와 연결되면 누를 수 있어요')
      await press()
      assert.equal(await s.called(method), 0)
      if (state === 'working') assert.deepEqual(await s.buttons('업무 보기'), [true, true], '글 옆과 창 안의 [업무 보기]는 그대로')
      await s.connect(true)
      assert.deepEqual(await inDialog(), [true])
      await press()
      assert.equal(await s.called(method), 1)
    })

  it('끊긴 동안 [업무 보기]로 연 업무 카드의 [다시 시도]도 막는다', async () => {
    await openFirst()
    await s.connect(false)
    await s.evaluate(() => ([...document.querySelectorAll<HTMLButtonElement>('[data-memo-status=working] button')].find((b) => b.innerText.includes('업무 보기'))!).click())
    await s.has('[role=dialog]')
    assert.deepEqual(await s.dialogButtons(RETRY), [false])
    await s.dialogTap(RETRY)
    assert.equal(await s.called('assignTask'), 0)
    await s.connect(true)
    await s.dialogTap(RETRY)
    assert.equal(await s.called('assignTask'), 1)
  })

  it('목록을 읽는 사이 연 노트를 닫지 않는다 — 본문이 먼저 온 때', async () => {
    await s.enter(); await s.has('[data-memo-note=n1]'); await s.leave()
    await s.hold('memoList')
    await s.enter(); await s.has('[data-memo-note=n2]')
    await s.openNote('n2'); await s.has('[data-memo-scroll]')
    await s.release('memoList'); await wait(200)
    assert.equal(await s.noteShown(), '둘째 노트')
  })

  it('목록을 읽는 사이 연 노트를 닫지 않는다 — 본문이 아직 안 온 때', async () => {
    await s.enter(); await s.has('[data-memo-note=n1]'); await s.leave()
    await s.hold('memoList'); await s.hold('memoGet')
    await s.enter(); await s.has('[data-memo-note=n2]')
    await s.openNote('n2'); await wait(50)
    await s.release('memoList'); await wait(200)
    await s.release('memoGet'); await s.has('[data-memo-scroll]')
    assert.equal(await s.noteShown(), '둘째 노트')
  })

  it('지난번에 보던 노트가 있어도 목록부터 보인다', async () => {
    await s.fresh('n2'); await s.hold('memoList')
    await s.enter(); await wait(100)
    assert.equal(await s.evaluate(() => document.querySelector('[data-phone-room]') !== null), false, '읽는 동안에도 목록 자리')
    await s.release('memoList'); await s.has('[data-memo-note=n2]'); await wait(100)
    assert.equal(await s.noteShown(), null)
  })

  it('연결한 PC가 예전 앱이면 업데이트하라고 안내한다 — 목록과 본문', async () => {
    await s.fail('memoList', 'unknown_method')
    await s.enter(); await s.sees('PC 앱을 업데이트해 주세요')
    await s.fail('memoList', null)
    await s.tap(RETRY); await s.has('[data-memo-note=n1]')
    await s.fail('memoGet', 'unknown_method')
    await s.openNote('n1'); await s.sees('PC 앱을 업데이트해 주세요')
  })

  it('보통 실패는 예전 앱 안내와 섞이지 않는다', async () => {
    await s.fail('memoList', 'down')
    await s.enter(); await s.sees('메모를 불러오지 못했어요')
    assert.doesNotMatch(await s.text(), /업데이트|껐다 켜/)
    assert.deepEqual(await s.buttons(RETRY), [true])
  })

  it('끊긴 뒤 목록으로 나가도 마지막으로 본 노트는 다시 열어 읽는다 (3-11)', async () => {
    await openFirst()
    await s.connect(false); await s.fail('memoGet', 'down'); await s.fail('memoList', 'down')
    await s.evaluate(() => (document.querySelector('button[aria-label="메모 목록으로"]') as HTMLElement).click())
    await s.has('[data-memo-note=n1]'); await wait(100)
    await s.openNote('n1'); await s.has('[data-memo-scroll]')
    assert.equal(await s.noteShown(), '첫째 노트')
    assert.deepEqual(await s.buttons(RETRY), [false])
  })
})

describe('메모 화면 — PC', { skip }, () => {
  let s: MemoScreen
  before(async () => { s = await openScreen(electron!, 'desktop') }, { timeout: 120_000 })
  after(() => s?.close())
  beforeEach(() => s.fresh())

  it('들어오면 지난번에 보던 노트를 연다', async () => {
    await s.fresh('n2')
    await s.enter(); await s.has('[data-memo-scroll]')
    assert.equal(await s.noteShown(), '둘째 노트')
  })

  it('목록을 읽는 사이 다른 노트를 누르면 그 노트가 남는다', async () => {
    await s.enter(); await s.has('[data-memo-scroll]'); await s.leave(); await s.hold('memoList')
    await s.enter(); await s.openNote('n2'); await wait(100)
    await s.release('memoList'); await wait(200)
    assert.equal(await s.noteShown(), '둘째 노트')
  })

  it('켜져 있는 앱 뒤쪽이 예전 것이면 껐다 켜라고 안내한다 — 목록과 본문', async () => {
    await s.fail('memoList', 'handler')
    await s.enter(); await s.sees('앱을 완전히 껐다 켜면 열려요')
    assert.deepEqual(await s.buttons(RETRY), [], '눌러도 안 풀리는 단추는 두지 않는다')
    await s.fresh(); await s.fail('memoGet', 'handler')
    await s.enter(); await s.sees('앱을 완전히 껐다 켜면 열려요')
    assert.deepEqual(await s.buttons(RETRY), [])
  })
})
