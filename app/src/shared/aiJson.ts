/** AI 답에서 JSON 하나를 꺼낸다 (앞뒤 말·코드 블록은 버린다). 못 읽으면 null */
export function jsonOf(text: string): unknown {
  try {
    return JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1))
  } catch {
    return null
  }
}
