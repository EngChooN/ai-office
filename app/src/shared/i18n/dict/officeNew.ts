// 새 사무실(실험 스위치 뒤) 목록 이름 — shared/officeNew/catalog/*.json의 nameKey
import type { Entry } from './index.ts'

export default {
  'office.item.partition_fabric_low': { ko: '낮은 천 파티션', en: 'Low fabric partition', ja: '低い布パーティション', zh: '矮布隔板' },
  'office.item.partition_glass_low': { ko: '낮은 유리 파티션', en: 'Low glass partition', ja: '低いガラスパーティション', zh: '矮玻璃隔板' },
  'office.item.partition_wood_tall': { ko: '높은 나무 파티션', en: 'Tall wood partition', ja: '高い木のパーティション', zh: '高木隔板' },
  'office.item.partition_white_tall': { ko: '높은 흰 파티션', en: 'Tall white partition', ja: '高い白いパーティション', zh: '高白隔板' },
  'office.part.body_ribbon': { ko: '기본 몸', en: 'Basic body', ja: '基本の体', zh: '基础身体' },
  'office.part.hair_ribbon': { ko: '단발머리', en: 'Bob hair', ja: 'ボブヘア', zh: '短发' },
  'office.part.top_ribbon': { ko: '기본 윗옷', en: 'Basic top', ja: '基本のトップス', zh: '基础上衣' },
  'office.part.bottoms_ribbon': { ko: '기본 하의', en: 'Basic bottoms', ja: '基本のボトムス', zh: '基础下装' },
  'office.part.shoes_ribbon': { ko: '기본 신발', en: 'Basic shoes', ja: '基本の靴', zh: '基础鞋子' },
  'office.part.head_ribbon': { ko: '리본', en: 'Ribbon', ja: 'リボン', zh: '蝴蝶结' },
  'office.part.head_beret': { ko: '베레모', en: 'Beret', ja: 'ベレー帽', zh: '贝雷帽' },
} satisfies Record<string, Entry>
