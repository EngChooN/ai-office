import * as React from 'react'
import { cn } from '@/lib/utils'

/** 층(86절, docs/design-refresh/glass-audit-1210 code-inventory §6) — 부품이 '어디에 놓였는지'를 알고 재질을 고른다.
 *  content = 내용층(카드·목록·본문 폼): 평면. 기본값.
 *  float   = 내용 위에 떠 있는 조작층(머리 버튼 줄·맨 아래로·폰 안내 줄): 흐림 있는 B안 유리 — index.css 머리 유리 규칙이 [data-layer-root='float'] 안을 칠한다.
 *  plate   = 유리 판 위(모달 아래 버튼 줄·떠 있는 아래 줄): '유리 위 유리 금지'라 흐림 없이 질감만 — index.css ⑦ --mat-plate-* 한 세트.
 *  부품(Button·Input·Chip·Segmented)은 useLayer()를 읽어 data-layer만 단다. 재질은 CSS가 입힌다. 쓰는 곳이 layer로 덮어쓸 수 있다 */
type Layer = 'content' | 'float' | 'plate'

const LayerContext = React.createContext<Layer>('content')

function useLayer(own?: Layer): Layer {
  const ctx = React.useContext(LayerContext)
  return own ?? ctx
}

/** data-layer 값 — 내용층은 속성을 달지 않는다(지금 화면과 같게) */
function layerAttr(layer: Layer): Layer | undefined {
  return layer === 'content' ? undefined : layer
}

/** DOM 없이 층만 바꾼다 — 창 판(DialogContent)·메뉴 판이 바깥(머리 막대 등)의 층을 끊을 때, 떠 있는 줄 안을 plate로 둘 때 */
function LayerProvider({ value, children }: { value: Layer; children: React.ReactNode }) {
  return <LayerContext.Provider value={value}>{children}</LayerContext.Provider>
}

/** 떠 있는 조작층 틀 — 안의 버튼·입력칸이 B안 유리가 된다 (index.css 머리 유리 규칙의 [data-layer-root='float']) */
function FloatLayer({ className, children, ...props }: React.ComponentProps<'div'>) {
  return (
    <div data-layer-root="float" className={cn(className)} {...props}>
      <LayerContext.Provider value="float">{children}</LayerContext.Provider>
    </div>
  )
}

export { FloatLayer, LayerProvider, layerAttr, useLayer, type Layer }
