// 화면 조각을 PNG로 내려받는다 — 지금 스타일을 함께 담은 SVG로 그려 캔버스에 옮긴다 (그림은 data URL이어야 한다)
const SCALE = 2
const cssText = () =>
  [...document.styleSheets]
    .flatMap((sheet) => {
      try {
        return [...sheet.cssRules].filter((r) => !(r instanceof CSSFontFaceRule)).map((r) => r.cssText)
      } catch {
        return [] // 다른 곳에서 온 스타일은 읽을 수 없다
      }
    })
    .join('\n')

export async function saveNode(node: HTMLElement, fileName: string): Promise<void> {
  const [w, h] = [node.offsetWidth, node.scrollHeight]
  const body = document.createElement('div')
  body.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml')
  body.style.cssText = `width:${w}px;font-family:${getComputedStyle(node).fontFamily.replaceAll('"', "'")};line-height:1.5;letter-spacing:-.2px`
  const style = document.createElement('style')
  style.textContent = `${cssText()}\n*{animation:none!important;transition:none!important}`
  body.append(style, node.cloneNode(true))
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><foreignObject width="100%" height="100%">${new XMLSerializer().serializeToString(body)}</foreignObject></svg>`
  const image = new Image()
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = w * SCALE
  canvas.height = h * SCALE
  const pen = canvas.getContext('2d')
  if (!pen) throw new Error('no canvas')
  pen.scale(SCALE, SCALE)
  pen.drawImage(image, 0, 0)
  const link = document.createElement('a')
  link.href = canvas.toDataURL('image/png')
  link.download = fileName
  link.click()
}
