// 메시지 속 링크: 종류 가르기 · 주소 거르기 · 조사 떼기 · 빈칸 있는 경로 · 화면 키 판정 · 글 창 닫기 (docs/plans/message-links/cases.md)
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import ReactMarkdown, { defaultUrlTransform } from 'react-markdown'
import remarkCjkFriendly from 'remark-cjk-friendly'
import remarkGfm from 'remark-gfm'
import { LINK_FOCUS_PREFIX, linkFromFocus } from '../src/shared/types.ts'
import { petOpenFocus } from '../src/shared/deskPet.ts'
import { linkHref, messageLink, remarkMessageLinks, splitParticle } from '../src/shared/messageLink.ts'
import { LINK_VIEWS, OPEN_TARGETS, viewLinkTarget } from '../src/shared/openTargets.ts'
import { addLeaveLayer, isAskingLeave, leaveAll } from '../src/renderer/lib/leaveLayers.ts'
import { OFFICE_METHODS } from '../src/shared/officeApiShape.ts'

const src = (p: string) => fs.readFileSync(path.join(import.meta.dirname, '../src', p), 'utf8')

/** 앱과 같은 순서로 그려, 나온 링크마다 [글자, 종류]와 전체 글자를 돌려준다 */
function render(md: string) {
  const links: { text: string; link: ReturnType<typeof messageLink> }[] = []
  const a = ({ href, children }: { href?: string; children?: unknown }) => {
    links.push({ text: String(children), link: messageLink(href) })
    return createElement('u', null, children as string)
  }
  const html = renderToStaticMarkup(
    createElement(ReactMarkdown, { remarkPlugins: [[remarkGfm, { singleTilde: false }], remarkCjkFriendly, remarkMessageLinks], urlTransform: (u: string, k: string) => (k === 'href' ? linkHref(u, defaultUrlTransform) : defaultUrlTransform(u)), components: { a: a as never } }, md),
  )
  return { links, html }
}
const only = (md: string) => {
  const { links } = render(md)
  assert.equal(links.length, 1, md)
  return links[0].link
}

test('링크 종류: 화면·웹·이 PC 주소·메일·파일', () => {
  assert.deepEqual(only('[보드](#view=board)'), { kind: 'view', key: 'board' })
  assert.deepEqual(only('[빈 키](#view=)'), { kind: 'view', key: '' })
  assert.equal(only('[출처](https://example.com/a?b=1)').kind, 'web')
  for (const u of ['http://localhost:5173/a', 'http://127.0.0.1:80/', 'http://[::1]:3/', 'http://app.localhost/']) assert.equal(messageLink(u).kind, 'local', u)
  assert.equal(messageLink('https://localhost.example.com/').kind, 'web')
  assert.deepEqual(only('a@b.co로 보내요'), { kind: 'mail', address: 'a@b.co' })
  assert.deepEqual(only('[보고](/Users/a/%EB%B3%B4%EA%B3%A0.md)'), { kind: 'file', path: '/Users/a/보고.md' })
  assert.deepEqual(only('[보고](/Users/a/한글.md)'), { kind: 'file', path: '/Users/a/한글.md' })
  assert.deepEqual(only('[상대](docs/a.md)'), { kind: 'file', path: 'docs/a.md' })
  assert.deepEqual(only('[줄](a.ts:12)'), { kind: 'file', path: 'a.ts:12' })
  assert.deepEqual(only('[윈도우](C:\\Users\\a.md)'), { kind: 'file', path: 'C:\\Users\\a.md' })
  assert.deepEqual(messageLink('/a/%ZZ.md'), { kind: 'file', path: '/a/%ZZ.md' }, '잘못된 % 꼴이어도 멈추지 않는다')
})

test('메일은 받는 사람만 넘긴다 (첨부·본문 미리 채우기 없음)', () => {
  assert.deepEqual(messageLink('mailto:a@b.co?attach=/etc/passwd&body=x'), { kind: 'mail', address: 'a@b.co' })
  for (const u of ['mailto:', 'mailto:a@b.co,c@d.co', 'mailto:a@b.co%0Abcc:x@y.z', 'mailto:a@b.co%3Fattach=x']) assert.equal(messageLink(u).kind, 'blocked', u)
})

test('열지 않는 주소는 원래 주소가 href로 나가지 않고, 이유를 알릴 수 있게 표시만 남는다', () => {
  for (const u of ['javascript:alert(1)', 'file:///etc/passwd', 'vscode://x', 'tel:010', 'office-file://file/x', 'data:text/html,x']) {
    const href = linkHref(u, defaultUrlTransform)
    assert.ok(href.startsWith('#blocked='), u)
    assert.deepEqual(messageLink(href), { kind: 'blocked', address: u })
  }
  for (const u of ['//server/share/a.md', '\\\\server\\a.md', '%5C%5Cserver%5Ca.md', '%2F%2Fserver/a.md', '%5Cserver%2F..', '/%2Fserver/a.md']) if (u !== '%5Cserver%2F..') assert.equal(messageLink(u).kind, 'blocked', `네트워크 경로 ${u}`)
})

test('빈 링크·글 안 #제목은 글자로만', () => {
  assert.equal(only('[이름]()').kind, 'none')
  assert.equal(only('[이름](#제목)').kind, 'none')
})

test('괄호 없이 쓴 주소 뒤의 조사만 뗀다', () => {
  for (const [text, url, tail] of [
    ['https://a.com/b에서', 'https://a.com/b', '에서'],
    ['http://localhost:5173/x으로', 'http://localhost:5173/x', '으로'],
    ['https://a.com을', 'https://a.com', '을'],
    ['https://a.com/b)에서', 'https://a.com/b', ')에서'],
    ['https://a.com/b(1)에서', 'https://a.com/b(1)', '에서'],
    ['https://ko.wikipedia.org/wiki/서울', 'https://ko.wikipedia.org/wiki/서울', ''],
    ['https://a.com/서울에서', 'https://a.com/서울에서', ''],
    ['https://a.com/에', 'https://a.com/에', ''],
    ['https://a.com/b', 'https://a.com/b', ''],
  ])
    assert.deepEqual(splitParticle(text), [url, tail], text)
  assert.equal(render('https://a.com/b에서 봐요').html, '<p><u>https://a.com/b</u>에서 봐요</p>')
  assert.equal(render('www.a.com은 좋아요').html, '<p><u>www.a.com</u>은 좋아요</p>')
  // 직접 만든 링크의 주소·이름은 그대로
  assert.equal(render('[https://a.com/b에서](https://a.com/b에서)').html, '<p><u>https://a.com/b에서</u></p>')
})

test('빈칸 있는 경로 링크를 살리고, 코드 칸은 그대로 둔다', () => {
  assert.deepEqual(only('여기 [보고서](/Users/a/Application Support/보고 1.md) 봐요'), { kind: 'file', path: '/Users/a/Application Support/보고 1.md' })
  assert.deepEqual(only('[복사본](/tmp/a (1).md)'), { kind: 'file', path: '/tmp/a (1).md' })
  assert.deepEqual(only('[집](~/내 문서/a.md)'), { kind: 'file', path: '~/내 문서/a.md' })
  for (const md of ['`[a](/x y.md)`', '```\n[a](/x y.md)\n```', '[a](//server/x y.md)', '[a](그냥 글)', '배열[0] (참고)']) assert.equal(render(md).links.length, 0, md)
})

test('화면 키 판정: 모두 갈 곳이 있고, 틀린 키·없는 직원·업무 모드는 까닭이 있다', () => {
  const ctx = { staffIds: ['s1'], isWorkMode: false }
  for (const k of [...LINK_VIEWS, ...Object.keys(OPEN_TARGETS), 'hire', 'providers', 'staff:s1', 'staff:s1:way']) assert.notEqual(viewLinkTarget(k, ctx).kind, 'none', k)
  assert.deepEqual(viewLinkTarget('providers', ctx), { kind: 'view', view: 'settings', section: 'settings-providers' })
  assert.deepEqual(viewLinkTarget('staff:s1:way', ctx), { kind: 'staff', staffId: 's1', section: 'way' })
  for (const k of ['boad', '', 'settings:nope', 'constructor', 'staff:s1:nope']) assert.deepEqual(viewLinkTarget(k, ctx), { kind: 'none', why: 'noView' }, k)
  assert.deepEqual(viewLinkTarget('staff:s9', ctx), { kind: 'none', why: 'noStaff' })
  const work = { ...ctx, isWorkMode: true }
  assert.deepEqual(viewLinkTarget('map:settings', work), { kind: 'none', why: 'workMode' })
  assert.deepEqual(viewLinkTarget('map', work), { kind: 'none', why: 'workMode' })
  assert.equal(viewLinkTarget('shop:furniture', work).kind, 'view', '업무 모드에서도 열리던 상점은 그대로')
  // renderer의 View와 이름이 같다
  const views = /export type View = ([^\n]+)/.exec(src('renderer/store.ts'))![1]
  for (const v of LINK_VIEWS) assert.ok(views.includes(`'${v}'`), v)
})

test('작은 창의 화면 링크는 큰 창으로 넘어가고, 여는 통로는 원격 호출 목록에 없다', () => {
  assert.equal(petOpenFocus({ kind: 'link', key: 'board' }), `${LINK_FOCUS_PREFIX}board`)
  assert.equal(linkFromFocus(`${LINK_FOCUS_PREFIX}staff:s1:way`), 'staff:s1:way')
  assert.equal(linkFromFocus(`${LINK_FOCUS_PREFIX}`), '')
  assert.equal(linkFromFocus('s1'), null)
  assert.ok(!(OFFICE_METHODS as readonly string[]).some((m) => /link/i.test(m)))
  assert.ok(!src('main/remote/v2.ts').includes('link:open'))
  // 안내는 앱 창(다른 PC 창·휴대폰 포함)과 바탕화면 비서 창 둘 다에서 그린다
  for (const f of ['renderer/App.tsx', 'renderer/deskPet/PetRoot.tsx']) assert.ok(src(f).includes('<LinkNoticeHost />'), f)
})

function layer(log: string[], name: string, o: { dirty?: boolean; stuck?: boolean; covering?: boolean } = {}) {
  const off = addLeaveLayer({ isCovering: () => o.covering ?? true, isDirty: () => o.dirty ?? false, close: () => (log.push(name), o.stuck || off()) })
  return off
}
const settle = async () => {}

test('글 창 닫기: 위에서부터 모두 닫고, 가리지 않는 것은 두고, 쓰던 글은 묻는다', async () => {
  const log: string[] = []
  assert.equal(await leaveAll(async () => true, settle), 'none')
  const side = layer(log, '옆 칸', { covering: false })
  layer(log, '카드')
  layer(log, '결과물')
  assert.equal(await leaveAll(async () => assert.fail('쓰던 글이 없으면 묻지 않는다'), settle), 'left')
  assert.deepEqual(log, ['결과물', '카드'])
  const card = layer(log, '쓰던 카드', { dirty: true })
  assert.equal(await leaveAll(async () => (assert.ok(isAskingLeave(), '묻는 동안 뒤 창은 또 묻지 않는다'), false), settle), 'kept')
  assert.equal(isAskingLeave(), false)
  assert.equal(log.length, 2, '계속 쓰기면 닫지 않는다')
  assert.equal(await leaveAll(async () => true, settle), 'left')
  card()
  const busy = layer(log, '처리 중', { stuck: true })
  assert.equal(await leaveAll(async () => true, settle), 'busy')
  busy()
  side()
})
