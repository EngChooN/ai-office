import type { Pt } from './iso/exteriorArt.ts'

// 사무실 외관 화면(새 그림 동네, exteriorBlocks)의 카메라와 누르기 판정 — DOM 없이 돌아가는 부분만 (scripts/exteriorHit.test.mts가 node로 바로 읽는다).
// 좌표는 논리 px(아트 px). 화면 px → 논리 px 변환도 여기서 한다

/** 판 둘레에 최소로 남기는 여백 (논리 px) */
const MARGIN = 24

/** 판(w×h)과 둘레 여백이 화면에 다 보이는 배율 (실수 — 정수로 내리면 창 비율에 따라 건물이 크게·작게 튄다) */
export const fitScale = (frame: { w: number; h: number }, hostW: number, hostH: number) => Math.min(hostW / (frame.w + MARGIN * 2), hostH / (frame.h + MARGIN * 2))

/** 캔버스 한 변의 최대 크기 (기기 px). 넘으면 K를 줄이고 남는 확대는 점 그대로 늘린다 */
export const MAX_CANVAS_SIDE = 4096

/**
 * 캔버스를 그림의 몇 배(정수 K)로 그릴지 — 화면 배율(기기 px / 논리 px)을 올림한 값. 그 뒤 화면 크기로는 부드럽게 줄인다.
 * 소수점 오차로 3.0000001이 4가 되지 않게 조금 깎고, 캔버스 한 변이 MAX_CANVAS_SIDE를 넘지 않게 한다
 */
export const sharpScale = (devicePxPerArtPx: number, W: number, H: number) =>
  Math.max(1, Math.min(Math.ceil(devicePxPerArtPx - 1e-3), Math.floor(MAX_CANVAS_SIDE / Math.max(W, H, 1))))

/** 화면 가운데가 보는 논리 px와 배율 */
export interface DioramaCamera {
  x: number
  y: number
  zoom: number
}

/** 확대·축소 범위(처음 배율의 0.6~4배, 건물 안과 같다)를 지키고, 거리 밖으로 너무 나가지 않게 맞춘다.
 * 배율은 창을 덮으려고 키우지 않는다 — 세로로 긴 창에서 확 당겨졌다. 거리보다 넓은 쪽은 가운데에 두고 둘레는 바탕색 */
export function clampCamera(cam: DioramaCamera, fit: number, W: number, H: number, hostW: number, hostH: number): DioramaCamera {
  const zoom = Math.min(fit * 4, Math.max(fit * 0.6, cam.zoom))
  const halfW = hostW / 2 / zoom
  const halfH = hostH / 2 / zoom
  // 거리가 창보다 크면 거리 밖이 안 보이게, 작으면 거리가 창 밖으로 안 나가게 (처음 자리 구도는 그대로)
  const within = (v: number, size: number, half: number) => Math.min(Math.max(half, size - half), Math.max(Math.min(half, size - half), v))
  return { x: within(cam.x, W, halfW), y: within(cam.y, H, halfH), zoom }
}

/** 화면 점(sx, sy — 화면 왼쪽 위 기준)을 그 자리에 둔 채 배율만 바꾼다 */
export function zoomCameraAt(cam: DioramaCamera, zoom: number, sx: number, sy: number, hostW: number, hostH: number): DioramaCamera {
  const dx = sx - hostW / 2
  const dy = sy - hostH / 2
  return { zoom, x: cam.x + dx / cam.zoom - dx / zoom, y: cam.y + dy / cam.zoom - dy / zoom }
}

/** 화면 px(clientX·Y) → 논리 px. 캔버스가 실제로 그려진 사각형(getBoundingClientRect) 기준이라
 * 배율·CSS 변형·화면보다 커서 잘린 부분이 있어도 맞는다 */
export function toLogical(rect: { left: number; top: number; width: number; height: number }, clientX: number, clientY: number, W: number, H: number): Pt {
  return [((clientX - rect.left) * W) / rect.width, ((clientY - rect.top) * H) / rect.height]
}

/** 화면 px의 점이 내 사무실 위인가 (마우스 올림·누르기 공통) */
export const isOnOffice = (layout: { W: number; H: number; hit: (x: number, y: number) => boolean }, rect: { left: number; top: number; width: number; height: number }, clientX: number, clientY: number) =>
  rect.width > 0 && rect.height > 0 && layout.hit(...toLogical(rect, clientX, clientY, layout.W, layout.H))
