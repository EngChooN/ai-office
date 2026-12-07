// 49절 '이 방의 업무' 기록 공용 문구 — 요청 목록·반영 표시 (시안 room-history/a.html). 같은 키가 다른 파일에 있으면 테스트가 잡는다
export default {
  'rh.req.title': { ko: '요청 목록', en: 'Requests', ja: '依頼リスト', zh: '请求列表' },
  'rh.req.doneOf': { ko: '{total}개 중 {done}개 반영', en: '{done} of {total} applied', ja: '{total}件中{done}件反映', zh: '{total} 条中已反映 {done} 条' },
  'rh.req.kind.initial': { ko: '처음 요청', en: 'First request', ja: '最初の依頼', zh: '最初请求' },
  'rh.req.kind.add': { ko: '＋ 추가 요청', en: '＋ Added request', ja: '＋ 追加依頼', zh: '＋ 追加请求' },
  'rh.req.kind.change': { ko: '✎ 수정 요청', en: '✎ Change request', ja: '✎ 修正依頼', zh: '✎ 修改请求' },
  'rh.req.state.done': { ko: '반영됨', en: 'Applied', ja: '反映済み', zh: '已反映' },
  'rh.req.state.doing': { ko: '하는 중', en: 'In progress', ja: '対応中', zh: '进行中' },
  'rh.req.state.todo': { ko: '아직', en: 'Not yet', ja: 'まだ', zh: '尚未' },
  'rh.req.state.skipped': { ko: '반영 안 함', en: 'Not applied', ja: '反映しない', zh: '未反映' },
  'rh.req.unresolved': { ko: '반영 안 된 요청 {count}', en: '{count} not applied', ja: '未反映の依頼 {count}', zh: '未反映请求 {count}' },
}
