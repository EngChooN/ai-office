import type * as T from 'three'

/** 판에 쓰는 말 — 언어 설정을 따르게 밖에서 넣는다 */
export interface ModelWords {
  today: string
  inbox: string
  memo: string
  org: string
  cost: string
  settings: string
  month(m: number): string
  poster: readonly [string, string]
}
/** 관절 자세 (빠진 관절은 기본 자세로 돌아간다) */
export type Pose = Record<string, number | undefined>
/** 도형을 한 덩어리로 모으는 통 */
export interface BitsLike {
  add(g: T.BufferGeometry, color: string, x?: number, y?: number, z?: number, o?: { rx?: number; ry?: number; rz?: number; s?: number | number[] }): this
  geo(): T.BufferGeometry
  mesh(): T.Mesh
}
export interface Models {
  mat: T.MeshLambertMaterial
  glow: T.MeshLambertMaterial
  skins: T.MeshLambertMaterial[]
  SKIN: Record<string, { base: string; trim: string }>
  WEAR: Record<'style' | 'fit' | 'bot' | 'shoes' | 'hat' | 'face', [string, string][]>
  ART: Record<string, unknown>
  Bits: new () => BitsLike
  build: Record<string, (...args: any[]) => T.Object3D>
  plant: Record<string, (...args: any[]) => BitsLike>
  facadeWall(skin: string, length: number, height: number, seed: number, o?: { awning?: boolean }): T.Group
  parapet(skin: string, length: number): T.Mesh
  /** key가 null이면 모아 두지 않는 그림 — 치울 때 재질과 그림을 직접 버린다 */
  board(key: string | null, w: number, h: number, draw: (c: CanvasRenderingContext2D, W: number, H: number) => void, isLit?: 0 | 1): T.Mesh
  seeded(seed: number): () => number
  person(o: Record<string, unknown>): T.Group
  sit(g: T.Group): void
  /** 순간 이동처럼 보이지 않게 짧게 미끄러져 옮긴다 */
  shift(g: T.Group, x: number, y: number, z: number, ry?: number): void
  drive(g: T.Group, dt: number, pose: Pose, speed?: number): void
  walkAt(phase: number, over?: Pose | null, gait?: Gait): Pose
  WALK_LEN: number
  motionAt(name: string, t: number): Pose | null
  PLAY: Record<string, [unknown[], number, ...unknown[]]>
  hand(g: T.Group, what: 'paper' | 'bat' | 'book' | 'mug' | null): void
  REST: Pose
  SEAT: Pose
}
export interface Gait {
  a: number
  m: number
  l: number
  s: number
  v: number
}
export function makeModels(words: ModelWords): Models
