import { isValidElement, useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react'
import { EXIT_MS } from '@/lib/motion'
import { isReducedMotion } from '@/lib/reducedMotion'

/** 줄 목록(today/parts Row)용 칸: Row는 '바로 앞이 Row일 때' 위 선을 그리므로, 감싼 칸끼리 같은 선을 대신 그린다 (고른 줄 위아래 선은 숨김) */
export const ROW_ITEM_CLASS =
  'relative [&+&]:before:absolute [&+&]:before:top-0 [&+&]:before:right-0 [&+&]:before:left-4 [&+&]:before:z-[1] [&+&]:before:h-px [&+&]:before:bg-(--line) has-[>[aria-current=true]]:before:hidden [&:has(>[aria-current=true])+&]:before:hidden'

type Leaving = { key: string; el: ReactElement; index: number }

/**
 * 카드 목록(업무 보드·결재함·직원 목록)에서 카드가 새로 생기면 6px 아래에서 올라오고, 빠지면 제자리에서 작아지며 사라진다 (29절 16번, index.css .mo-enter·.mo-leave).
 * children은 key가 있는 카드들. 카드마다 grid 한 칸(itemClassName)으로 감싸고, 빠진 카드는 사라지는 동안 마지막 모습으로 원래 자리에 그려 둔다.
 * 처음 그릴 때 있던 카드는 움직이지 않는다. 움직임 줄이기면 바로 바뀐다
 */
export function PresenceList({ children, itemClassName }: { children: ReactNode[]; itemClassName?: string }) {
  const items = children.filter((c): c is ReactElement => isValidElement(c) && c.key !== null)
  const keys = items.map((c) => String(c.key))
  const [initial] = useState(() => new Set(keys))
  const keyLine = keys.join('\n')
  const [prevLine, setPrevLine] = useState(keyLine)
  const [leaving, setLeaving] = useState<Leaving[]>([])
  // 마지막으로 그린 카드들 — 빠진 카드를 그 모습 그대로 잠깐 그린다
  const lastRef = useRef(items)
  useEffect(() => {
    lastRef.current = items
  })
  // 카드 묶음이 바뀌면 빠진 카드를 찾는다 (그리는 중에 앞 목록과 비교 — 바뀐 때만 상태를 바꾼다)
  if (prevLine !== keyLine) {
    setPrevLine(keyLine)
    const now = new Set(keys)
    const gone = isReducedMotion() ? [] : lastRef.current.flatMap((el, index) => (now.has(String(el.key)) ? [] : [{ key: String(el.key), el, index }]))
    setLeaving((old) => [...old.filter((l) => !now.has(l.key) && !gone.some((g) => g.key === l.key)), ...gone])
  }
  useEffect(() => {
    if (!leaving.length) return
    const timer = setTimeout(() => setLeaving([]), EXIT_MS.list)
    return () => clearTimeout(timer)
  }, [leaving])

  const rows: { key: string; el: ReactElement; motion?: string }[] = items.map((el) => ({ key: String(el.key), el, motion: initial.has(String(el.key)) ? undefined : 'mo-enter' }))
  for (const l of [...leaving].sort((a, b) => a.index - b.index)) rows.splice(Math.min(l.index, rows.length), 0, { key: l.key, el: l.el, motion: 'mo-leave' })
  return rows.map((r) => (
    <div key={r.key} aria-hidden={r.motion === 'mo-leave' || undefined} className={[`grid min-w-0`, r.motion, itemClassName].filter(Boolean).join(' ')}>
      {r.el}
    </div>
  ))
}
