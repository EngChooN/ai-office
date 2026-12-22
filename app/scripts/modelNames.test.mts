import assert from 'node:assert/strict'
import { test } from 'node:test'
import { codexTierModel } from '../src/main/ai/aiSelect.ts'
import { codexDots } from '../src/main/ai/codexPricing.ts'
import { classifyCodex } from '../src/main/ai/providerStatus.ts'
import { claudeModelLabel, claudeModelName, codexFamily, codexModelName, dotsOfPrice, modelDisplayName, splitCodexModels } from '../src/shared/modelNames.ts'
import { parseCodexModelArg } from '../src/shared/slashCommands.ts'

const NEW9 = ['gpt-6.3-astra', 'gpt-6.2-astra', 'gpt-6.2-sol', 'gpt-6.1-terra', 'gpt-6.1-sol', 'gpt-6-astra', 'gpt-6-sol', 'gpt-6-luna', 'gpt-5.6-luna']

test('이름 규칙: 클로드 버전·코덱스 GPT 이름·모르는 모양은 그대로', () => {
  assert.equal(claudeModelName('opus'), 'Opus 5.6')
  assert.equal(claudeModelName('fable'), 'Fable 5.2')
  assert.equal(claudeModelName('default'), 'default')
  assert.equal(modelDisplayName('sonnet'), 'Sonnet 5.6')
  assert.equal(modelDisplayName('gpt-6.2-sol'), 'GPT-6.2 Sol')
  assert.equal(codexModelName('gpt-6.3-astra'), 'GPT-6.3 Astra')
  assert.equal(codexModelName('gpt-6-luna'), 'GPT-6 Luna')
  assert.equal(codexModelName('o3'), 'o3')
  assert.equal(codexFamily('gpt-6.2-sol'), 'sol')
  assert.equal(codexFamily('gpt-7-nova'), null)
})

test('클로드가 알려 준 이름: haiku에만, 이름+숫자 모양일 때만. 버전 고정(fable·opus·sonnet)·default와 못 받은 때는 적어 둔 이름', () => {
  const infos = [
    { id: 'default', displayName: 'Default (recommended)' },
    { id: 'fable', displayName: 'Fable 6' },
    { id: 'opus', displayName: 'Opus 5.5' },
    { id: 'sonnet', displayName: 'Sonnet 5.5' },
    { id: 'haiku', displayName: 'Haiku 5.7' },
  ]
  assert.equal(claudeModelLabel('opus', infos), 'Opus 5.6')
  assert.equal(claudeModelLabel('sonnet', infos), 'Sonnet 5.6')
  assert.equal(claudeModelLabel('haiku', infos), 'Haiku 5.7')
  assert.equal(claudeModelLabel('haiku', [{ id: 'haiku', displayName: 'Haiku (fast)' }]), 'Haiku 5.5')
  assert.equal(claudeModelLabel('fable', infos), 'Fable 5.2')
  assert.equal(claudeModelLabel('default', infos), 'default')
  assert.equal(claudeModelLabel('opus'), 'Opus 5.6')
})

test('세대 나누기: 새 9종은 지금 4 + 이전 5, 순서는 계열·버전', () => {
  const { current, previous } = splitCodexModels(NEW9, 'gpt-6.3-astra')
  assert.deepEqual(current, ['gpt-6.3-astra', 'gpt-6.2-sol', 'gpt-6.1-terra', 'gpt-6-luna'])
  assert.deepEqual(previous, ['gpt-6.2-astra', 'gpt-6-astra', 'gpt-6.1-sol', 'gpt-6-sol', 'gpt-5.6-luna'])
})

test('세대 나누기: 모르는 계열·기본 모델은 항상 지금 세대, 옛 6종 목록은 이전 2종', () => {
  assert.deepEqual(splitCodexModels(['gpt-7-nova', 'gpt-6-sol', 'gpt-6.1-sol'], 'gpt-6-sol').current, ['gpt-6.1-sol', 'gpt-6-sol', 'gpt-7-nova'])
  const old6 = ['gpt-6.1-terra', 'gpt-6.1-sol', 'gpt-6-astra', 'gpt-6-sol', 'gpt-6-luna', 'gpt-5.6-luna']
  assert.deepEqual(splitCodexModels(old6, 'gpt-6.1-terra').previous, ['gpt-6-sol', 'gpt-5.6-luna'])
})

test('사용량 점: 단가 합 경계와 표에 없는 모델', () => {
  assert.deepEqual([2.9, 3, 9.9, 10, 20, 40].map(dotsOfPrice), [1, 2, 2, 3, 4, 5])
  assert.equal(codexDots('gpt-6.3-astra'), 5)
  assert.equal(codexDots('gpt-6.2-sol'), 3)
  assert.equal(codexDots('gpt-6.1-terra'), 2)
  assert.equal(codexDots('gpt-6-luna'), 1)
  assert.equal(codexDots('gpt-6.2-astra'), 5)
  assert.equal(codexDots('gpt-6-astra'), 5)
  assert.equal(codexDots('gpt-6-sol'), 3)
  assert.equal(codexDots('gpt-9-unknown'), null)
})

test('모델 목록: 표시 이름·설명·기본 여부·점이 화면용 상태에 실린다', () => {
  const s = classifyCodex(
    { account: { type: 'chatgpt', email: 'a@b.c', planType: 'pro' } },
    { data: [{ id: 'gpt-6.3-astra', displayName: 'GPT-6.3-Astra', description: 'top', isDefault: true }, { id: 'gpt-6.2-sol', displayName: 'GPT-6.2-Sol', description: 'fast' }, { id: 'x', hidden: true }] },
  )
  assert.deepEqual(s.models, ['gpt-6.3-astra', 'gpt-6.2-sol'])
  assert.deepEqual(s.modelInfos, [
    { id: 'gpt-6.3-astra', displayName: 'GPT-6.3-Astra', description: 'top', isDefault: true },
    { id: 'gpt-6.2-sol', displayName: 'GPT-6.2-Sol', description: 'fast', isDefault: false },
  ])
  assert.deepEqual(s.modelDots, { 'gpt-6.3-astra': 5, 'gpt-6.2-sol': 3 })
})

test('속 작업 standard: 기본이 비싸면 지금 세대 Terra, 없으면 Sol, 싸면 기본 그대로', () => {
  assert.equal(codexTierModel('standard', NEW9, 'gpt-6.3-astra'), 'gpt-6.1-terra')
  assert.equal(codexTierModel('standard', ['gpt-6.3-astra', 'gpt-6.2-sol', 'gpt-6-luna'], 'gpt-6.3-astra'), 'gpt-6.2-sol')
  assert.equal(codexTierModel('standard', ['gpt-6.3-astra'], 'gpt-6.3-astra'), 'gpt-6.3-astra')
  assert.equal(codexTierModel('standard', ['gpt-6.1-terra', 'gpt-6.1-sol'], 'gpt-6.1-terra'), 'gpt-6.1-terra')
  assert.equal(codexTierModel('standard', ['gpt-9-new'], 'gpt-9-new'), 'gpt-9-new')
})

test('/model(GPT): 대소문자 무관·gpt- 생략, 목록 밖 값은 거절', () => {
  assert.equal(parseCodexModelArg('6.3-Astra', NEW9), 'gpt-6.3-astra')
  assert.equal(parseCodexModelArg('GPT-6.2-SOL', NEW9), 'gpt-6.2-sol')
  assert.equal(parseCodexModelArg('default', NEW9), 'default')
  assert.equal(parseCodexModelArg('opus', NEW9), null)
  assert.equal(parseCodexModelArg('', NEW9), null)
})
