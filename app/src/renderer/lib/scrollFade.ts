// 스크롤 잘림 페이드 (104절, 12-11 대표 A안·24px — 시안 docs/design-refresh/feedback-1211/scroll-fade/scroll-fade.html)
// 스크롤 칸 끝에서 내용이 칼로 자른 듯 끊기지 않게, 숨은 내용이 있는 쪽만 24px 투명해지며 사라진다.
// 칸마다 손대지 않고 여기서 앱 전체의 스크롤 칸(overflow auto 클래스)을 찾아 data-sf="y|x"만 붙인다 —
// 흐림 정도는 index.css ⑪이 스크롤 위치(scroll-timeline)로 그린다. 끝에 닿거나 넘치지 않으면 흐림 0.
// 빼는 칸: 바탕·테두리·흐림이 있는 칸(창·시트 자체가 스크롤 — 판 테두리까지 흐려짐) · 움직임 효과가 걸린 칸(animation을 덮어씀) ·
// 글 입력칸 · 쓰는 곳이 data-sf="off"로 막은 칸. 안에 붙박이 줄·유리·fixed가 있는 칸은 ⑪이 :has로 끈다.

const SCROLLERS = [
  '[class*="overflow-auto"]',
  '[class*="overflow-y-auto"]',
  '[class*="overflow-y-scroll"]',
  '[class*="overflow-x-auto"]',
  '.isl-body',
].join(',')

const seen = new WeakSet<Element>()

function mark(el: HTMLElement) {
  seen.add(el)
  if (el.dataset.sf || el instanceof HTMLTextAreaElement) return
  const cs = getComputedStyle(el)
  if (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' || cs.backgroundImage !== 'none') return
  if (parseFloat(cs.borderTopWidth) || parseFloat(cs.borderBottomWidth) || parseFloat(cs.borderLeftWidth) || parseFloat(cs.borderRightWidth)) return
  if (cs.backdropFilter !== 'none' || cs.animationName !== 'none') return
  // 방향은 클래스로 정한다 — 폰/PC에 따라 스크롤 여부가 바뀌는 칸(md:overflow-y-auto)도 표시해 두면 스크롤할 때만 흐림이 생긴다
  el.dataset.sf = /(^|[\s:])overflow-x-auto/.test(el.className) ? 'x' : 'y'
}

function scan() {
  for (const el of document.querySelectorAll<HTMLElement>(SCROLLERS)) if (!seen.has(el)) mark(el)
}

export function startScrollFade() {
  if (!CSS.supports('animation-timeline: scroll()')) return
  let queued = false
  const queue = () => {
    if (queued) return
    queued = true
    requestAnimationFrame(() => {
      queued = false
      scan()
    })
  }
  new MutationObserver(queue).observe(document.body, { childList: true, subtree: true })
  queue()
}
