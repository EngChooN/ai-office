import { roomOfBrowser } from '../../../shared/browserView.ts'
import { quickStaffIdOf } from '../../../shared/quickChat.ts'

// 브라우저 그림 위에 표시하기: 자리 계산 · 그리기 · 붙일 입력칸 고르기

export type MarkTool = 'arrow' | 'pen' | 'box' | 'text'

/** 그림 안 비율(0~1) — 칸 크기가 바뀌어도 같은 곳에 남는다 */
export interface MarkPoint {
  x: number
  y: number
}

/** 화살표·네모는 두 점(시작·끝), 연필은 지나온 점, 글자는 놓은 자리 하나 */
export interface Mark {
  tool: MarkTool
  points: MarkPoint[]
  text?: string
}

/** 굵기·글자 크기 (화면 px). 그림에는 unit(화면 1px이 그림의 몇 px인지)을 곱해 그린다 */
const LINE = 3.5
const EDGE = 2
export const TEXT_SIZE = 18
/** 어느 사이트 위에서도 보이게 앱 테마와 상관없이 흰 테두리를 두른 빨강 */
export const MARK_COLOR = '#e5342b'

/** 누른 자리 → 그림 안 비율. 그림 밖은 가장자리로 */
export function ratioIn(box: { left: number; top: number; width: number; height: number }, e: { clientX: number; clientY: number }): MarkPoint {
  const clamp = (v: number) => Math.min(1, Math.max(0, v))
  return { x: clamp((e.clientX - box.left) / box.width), y: clamp((e.clientY - box.top) / box.height) }
}

/** 화살촉 두 끝. 짧은 화살표에서는 촉도 줄인다 */
export function arrowHead(from: MarkPoint, to: MarkPoint, size: number): [MarkPoint, MarkPoint] {
  const angle = Math.atan2(to.y - from.y, to.x - from.x)
  const length = Math.min(size, Math.hypot(to.x - from.x, to.y - from.y) * 0.6)
  const side = (turn: number) => ({ x: to.x - length * Math.cos(angle + turn), y: to.y - length * Math.sin(angle + turn) })
  return [side(Math.PI / 6), side(-Math.PI / 6)]
}

/** 글자가 그림 밖으로 잘리지 않게: 왼쪽으로 당기고, 그래도 길면 줄인다 */
export function fitText(x: number, textWidth: number, width: number, pad: number) {
  const scale = Math.min(1, (width - pad * 2) / textWidth)
  return { scale, x: Math.max(pad, Math.min(x, width - pad - textWidth * scale)) }
}

export function drawMarks(ctx: CanvasRenderingContext2D, marks: Mark[], unit: number, fontFamily: string) {
  const { width, height } = ctx.canvas
  ctx.lineCap = ctx.lineJoin = 'round'
  ctx.textBaseline = 'middle'
  for (const { tool, points, text = '' } of marks) {
    const [first, ...rest] = points.map((p) => ({ x: p.x * width, y: p.y * height }))
    const last = rest.at(-1) ?? first
    if (tool === 'text') {
      const font = (scale: number) => (ctx.font = `600 ${TEXT_SIZE * unit * scale}px ${fontFamily}`)
      font(1)
      const fit = fitText(first.x, ctx.measureText(text).width, width, EDGE * unit)
      font(fit.scale)
      const half = (TEXT_SIZE * unit * fit.scale) / 2 + EDGE * unit
      const y = Math.max(half, Math.min(first.y, height - half))
      ctx.strokeStyle = '#fff'
      ctx.lineWidth = EDGE * 2 * unit
      ctx.strokeText(text, fit.x, y)
      ctx.fillStyle = MARK_COLOR
      ctx.fillText(text, fit.x, y)
      continue
    }
    ctx.beginPath()
    if (tool === 'box') ctx.rect(first.x, first.y, last.x - first.x, last.y - first.y)
    else {
      ctx.moveTo(first.x, first.y)
      // 점 하나만 찍은 연필도 보이게 제자리 선을 긋는다
      for (const p of rest.length ? rest : [first]) ctx.lineTo(p.x, p.y)
    }
    if (tool === 'arrow') {
      const [a, b] = arrowHead(first, last, 16 * unit)
      ctx.moveTo(a.x, a.y)
      ctx.lineTo(last.x, last.y)
      ctx.lineTo(b.x, b.y)
    }
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = (LINE + EDGE * 2) * unit
    ctx.stroke()
    ctx.strokeStyle = MARK_COLOR
    ctx.lineWidth = LINE * unit
    ctx.stroke()
  }
}

/** 표시한 그림·고른 요소를 넣을 입력칸 (key 뒤에 :draft·:files). 방 브라우저면 그 방(업무 대화방이 열려 있으면 그 업무). 직원 것은 여럿이 있는 방에 붙이면 그 직원이 못 받을 수 있어, 1:1 방이 아니면 직원 패널에 붙인다 */
export function markTarget(staffId: string, now: { selectedId: string | null; view: string; chatRoom: string | null }, threadId: string | null = null): { place: 'panel' | 'room'; key: string } {
  const room = roomOfBrowser(staffId)
  if (room !== null) return { place: 'room', key: threadId ? `chat:task:${threadId}` : `chat:${room || 'all'}` }
  const isInRoom = now.selectedId !== staffId && now.view === 'chat' && quickStaffIdOf(now.chatRoom) === staffId
  return isInRoom ? { place: 'room', key: `chat:${now.chatRoom}` } : { place: 'panel', key: `staff:${staffId}` }
}
