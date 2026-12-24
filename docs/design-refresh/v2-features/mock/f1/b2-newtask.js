// query: newtask=1
// f1 B안 장면2: 새 업무 창 안의 "이런 일 시켜 보세요" 칩 줄 — 칩을 누르면 입력칸에 빈칸 있는 문장이 들어감
{
  const { PH, svg } = MK
  const inp = [...document.querySelectorAll('input,textarea')].find((x) => /이번 주/.test(x.placeholder || ''))
  if (inp) {
    const chip = (x, on) => `<span class="mk-pill sm ${on ? 'on' : ''}" style="gap:6px;padding:0 12px 0 6px"><span class="mk-ic" style="background:${x[4]};width:24px;height:24px;border-radius:8px">${svg(x[3], 14)}</span>${x[1]}</span>`
    const row = document.createElement('div'); row.className = 'mk'
    row.innerHTML = `<div style="display:flex;align-items:center;gap:6px;margin:${PH ? '0 0 10px' : '12px 0 0'}"><span style="font-size:13px;font-weight:700;color:var(--text-2)">이런 일 시켜 보세요</span><span style="flex:1"></span><span style="font-size:13px;font-weight:600;color:var(--primary);display:flex;align-items:center">전체 보기${svg('chev', 14)}</span></div>
      <div class="mk-scroll-x" style="margin-top:8px;${PH ? 'margin-right:-24px' : 'flex-wrap:wrap'}">${[EX[0], EX[15], EX[4], EX[6], EX[13]].map((x, i) => chip(x, i === 0)).join('')}</div>`
    const blank = (v, ph) => v ? `<span style="padding:1px 8px;border-radius:8px;background:var(--sel);color:var(--primary);font-weight:700">${v}</span>` : `<span style="padding:1px 8px;border-radius:8px;border:1.5px dashed var(--primary);color:var(--text-3);font-weight:600">${ph}</span>`
    const box = document.createElement('div'); box.className = 'mk'
    box.innerHTML = `<div class="mk-in" style="line-height:1.9;font-size:${PH ? 16 : 15}px;padding:10px 16px;box-shadow:inset 0 0 0 2px var(--focus)">${blank('AI Office')}와 경쟁 서비스 ${blank('', '경쟁사 3곳')}를 가격·강점·약점으로 비교해 표로 정리해 줘.</div>
      <div style="font-size:13px;color:var(--text-2);margin-top:6px;display:flex;gap:6px;align-items:center">${svg('info', 14)}점선 칸을 눌러 채워 주세요. 글은 자유롭게 고쳐도 돼요.</div>`
    const wrap = inp.parentElement
    inp.style.display = 'none'
    wrap.insertBefore(box, inp)
    if (PH) { const lab = wrap.previousElementSibling && /무엇을/.test(wrap.previousElementSibling.textContent) ? wrap.previousElementSibling : wrap; lab.parentElement.insertBefore(row, lab) }
    else wrap.parentElement.insertBefore(row, wrap.nextSibling)
  }
}
