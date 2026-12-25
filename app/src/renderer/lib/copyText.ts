/** 글을 클립보드에 — 보안 연결이 아닌 원격 화면처럼 clipboard API가 없거나 막히면 숨긴 입력칸으로 복사한다. 성공하면 true */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.opacity = '0'
    // 창(Dialog)이 열려 있으면 그 안에 둔다 — 밖에 두면 창이 초점을 도로 가져가 복사할 글이 풀린다
    const host = document.activeElement?.closest('[role=dialog]') ?? document.body
    host.appendChild(area)
    area.select()
    const ok = document.execCommand('copy')
    area.remove()
    return ok
  }
}
