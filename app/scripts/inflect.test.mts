import assert from 'node:assert/strict'
import test from 'node:test'
import { finalSound, inflect } from '../src/shared/i18n/inflect.ts'
import { DICT } from '../src/shared/i18n/dict/index.ts'
import { fill, setLang, t } from '../src/shared/i18n/index.ts'
import { ledgerLabel } from '../src/shared/ledgerText.ts'
import { shopItem } from '../src/shared/economy.ts'
import { isLoadFailure } from '../src/renderer/lib/loadFailure.ts'

const ko = (text: string, name: string | number) => fill(inflect(text, { name }, 'ko'), { name })

test('조사: 받침에 맞게 하나만 남는다', () => {
  assert.equal(ko('{name}이(가) 와요', '이리드'), '이리드가 와요')
  assert.equal(ko('{name}이(가) 와요', '최가독'), '최가독이 와요')
  assert.equal(ko('{name}을(를) 샀어요', '한지 등'), '한지 등을 샀어요')
  assert.equal(ko('{name}은(는)', '한리뷰'), '한리뷰는')
  assert.equal(ko('{name}와(과)', '강백엔'), '강백엔과')
  assert.equal(ko('{name}와(과)', '이디자'), '이디자와')
  assert.equal(ko('{name}(으)로', '서울'), '서울로') // ㄹ 받침
  assert.equal(ko('{name}(으)로', '기획팀'), '기획팀으로')
})
test('조사: 단체방 빈 화면 안내는 리더 이름 받침에 맞춘다', () => {
  assert.match(t('talk.hello.descLead', { name: '서기획' }, 'ko'), /^리더 서기획이 기획안으로/)
  assert.match(t('talk.hello.descLead', { name: '이리드' }, 'ko'), /^리더 이리드가 기획안으로/)
})
test('조사: 따옴표·괄호·숫자 끝도 소리로 고르고, 읽는 법을 모르는 영문은 묶음 그대로', () => {
  assert.equal(ko('"{name}"을(를) 지워요', '메모'), '"메모"를 지워요')
  assert.equal(ko('{name}이(가)', '보고서(최종)'), '보고서(최종)이')
  assert.equal(ko('{name}이(가)', '직원 3'), '직원 3이')
  assert.equal(ko('{name}이(가)', 2), '2가')
  assert.equal(ko('{name}을(를)', 'src/a.ts'), 'src/a.ts을(를)')
  assert.equal(finalSound('🙂'), null)
})
test('조사: 사전의 한국어 묶음은 모두 {값} 바로 뒤에 있어 고를 수 있다', () => {
  const left = Object.entries(DICT).filter(([, d]) => {
    const vars = Object.fromEntries([...d.ko.matchAll(/\{(\w+)\}/g)].map((m) => [m[1], '가']))
    return /이\(가\)|을\(를\)|은\(는\)|와\(과\)|\(으\)로/.test(inflect(d.ko, vars, 'ko'))
  })
  assert.deepEqual(left.map(([k]) => k), [])
})
test('영어: 하나면 단수, 여럿이면 복수', () => {
  const en = (text: string, n: number | string) => fill(inflect(text, { n }, 'en'), { n })
  assert.equal(en('{n} people', 1), '1 person')
  assert.equal(en('{n} people', 2), '2 people')
  assert.equal(en('{n} steps', 1), '1 step')
  assert.equal(en('{n} steps', 3), '3 steps')
  assert.equal(en('{n} teams/projects', 1), '1 teams/projects')
  assert.equal(en('! {n} problem(s)', 1), '! 1 problem')
  assert.equal(en('! {n} problem(s)', '12'), '! 12 problems')
  assert.equal(en('**{n} thing(s) need your decision**', 1), '**1 thing needs your decision**')
  assert.equal(en('{n} more approval request(s) are waiting.', 2), '2 more approval requests are waiting.')
  setLang('en')
  assert.equal(t('org.memberCount', { n: 1 }), '1 person')
  assert.equal(t('v3org.sub', { teams: 1, labs: 1 }), '1 team · 1 project')
  assert.equal(t('v3org.sub', { teams: 2, labs: 3 }), '2 teams · 3 projects')
  assert.equal(t('wk.pv.title', { n: 1 }), '1 result · open it first')
  assert.equal(t('wk.pv.title', { n: 2 }), '2 results · open them first')
  assert.equal(t('wk.fresh.desc', { n: 1 }), '1 result is in Reports & results.')
  assert.equal(t('wk.fresh.desc', { n: 2 }), '2 results are in Reports & results.')
  assert.equal(t('wk.wait.reviewN', { n: 1 }), 'Result review · 1 result')
  assert.equal(t('v3org.meta.results', { n: 1 }), '1 result')
  assert.equal(t('v3org.aside.endedLine', { date: 'Dec 24', n: 1 }), '✓ Ended Dec 24 · 1 result')
  assert.equal(t('gallery.demo.head', { n: 1, people: 2 }), 'Demo day — 1 result from 2 staff')
  setLang('ko')
})
test('코인 내역: 저장된 한국어 글을 지금 언어로, 모르는 글은 그대로', () => {
  setLang('en')
  const lamp = shopItem('hanji-lamp')!.name
  assert.equal(ledgerLabel({ kind: 'purchase', label: '구매: 한지 등 (특가)' }), `Bought: ${lamp} (deal)`)
  assert.equal(ledgerLabel({ kind: 'levelup', label: 'Lv.4 작은 사무실 달성 보상' }), 'Reward for reaching Lv.4 Small Office')
  assert.equal(ledgerLabel({ kind: 'bonus', label: '세트 완성: 🌿 정원 세트' }), 'Set complete: 🌿 Garden set')
  assert.equal(ledgerLabel({ kind: 'bonus', label: '업무 완료: 배너 만들기' }), 'Task done: 배너 만들기')
  assert.equal(ledgerLabel({ kind: 'bonus', label: '연습 완료: 회의 열기' }), 'Practice complete: Hold a meeting')
  assert.equal(ledgerLabel({ kind: 'refund', label: '예전 환불' }), '예전 환불')
  setLang('ko')
  // 영어로 쓸 때 산 물건도 한국어 화면에서는 한국어 이름, 한국어 글은 저장된 그대로
  assert.equal(ledgerLabel({ kind: 'purchase', label: '구매: Hanji lamp' }), '구매: 한지 등')
  assert.equal(ledgerLabel({ kind: 'levelup', label: 'Lv.4 작은 사무실 달성 보상' }), 'Lv.4 작은 사무실 달성 보상')
})
test('화면 파일을 받지 못한 오류와 그리다 난 오류를 구분한다', () => {
  assert.equal(isLoadFailure(new TypeError('Failed to fetch dynamically imported module: http://x/a.js')), true)
  assert.equal(isLoadFailure(new TypeError('Importing a module script failed.')), true)
  assert.equal(isLoadFailure(new Error('Objects are not valid as a React child')), false)
})
