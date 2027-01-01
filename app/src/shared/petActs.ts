// 바탕화면 비서의 동작 그림 고르기 (대표 선택 12-30): 평소 동작 6 · 상황 반응 · 마우스 반응. 그림은 scripts/art3d/acts.js 각본으로 찍는다
// 여기는 "무엇을 언제 보일지"만 정한다 — 그리기는 renderer/deskPet/usePetClip.ts · PetClip.tsx. 테스트: scripts/petActs.test.mts
import type { PetAlign, PetFace, Rect, PetLayout } from "./deskPet.ts";
import type { Staff } from "./types.ts";

/** 평소 동작: 커피 · 기지개 · 서류 넘기기 · 머리 넘기기 · 시계 보기 · 메모 */
export type PetIdleClip = "sip" | "stretch" | "papers" | "hair" | "watch" | "memo";
/** 한 번 하고 끝나는 반응: 결재 옴(손 흔들기) · 일 끝남(박수) · 문제 생김(놀람) · 놓음(착지) */
export type PetReactClip = "wave" | "clap" | "oops" | "land";
/** 상태가 이어지는 동안 되풀이: 답 쓰는 중(타자) · 끌리는 중(버둥거림) */
export type PetLoopClip = "type" | "dangle";
export type PetClipName = PetIdleClip | PetReactClip | PetLoopClip;

/** 다음 평소 동작까지 (끝난 때부터) — 사이에는 숨쉬며 가만히 서 있는다 */
export const CLIP_GAP = { minMs: 10_000, maxMs: 20_000 } as const;
export const nextClipDelay = (r: number) => CLIP_GAP.minMs + r * (CLIP_GAP.maxMs - CLIP_GAP.minMs);

/** 표정마다 할 수 있는 평소 동작. 직원이 일하는 동안(집중)은 일하는 모습만, 조는 중·생각 중·잠깐 표정에는 하지 않는다 */
const IDLE_CLIPS: Partial<Record<PetFace, readonly PetIdleClip[]>> = {
  idle: ["sip", "stretch", "papers", "hair", "watch", "memo"],
  focused: ["papers", "memo", "sip", "watch"],
};
/** 평소 동작 고르기 (r: 0 이상 1 미만 난수) — 방금 한 동작은 바로 되풀이하지 않는다 */
export function pickIdleClip(face: PetFace, prev: PetClipName | null, r: number): PetIdleClip | null {
  const list = (IDLE_CLIPS[face] ?? []).filter((c) => c !== prev);
  return list[Math.floor(r * list.length)] ?? null;
}

/** 겹치면 큰 쪽이 이긴다: 끌기 > 착지 > 결재 > 문제 > 박수 > 답 쓰는 중 > 평소 동작 */
const RANK: Record<PetClipName, number> = {
  sip: 0, stretch: 0, papers: 0, hair: 0, watch: 0, memo: 0,
  type: 1, clap: 2, oops: 3, wave: 4, land: 5, dangle: 6,
};
/** 하던 한 번짜리 동작에 새 동작이 왔을 때: 더 급한 것만 끼어든다 (같은 반응이 연달아 오면 하던 것을 마저 한다) */
export const mergeClip = <T extends PetClipName>(cur: T | null, next: T): T =>
  cur !== null && RANK[next] <= RANK[cur] ? cur : next;
/** 지금 보일 동작 */
export function currentClip(s: {
  isDragging: boolean;
  isTyping: boolean;
  once: PetIdleClip | PetReactClip | null;
}): PetClipName | null {
  if (s.isDragging) return "dangle";
  if (s.isTyping && (s.once === null || RANK[s.once] < RANK.type)) return "type";
  return s.once;
}

/** 새로 문제가 생긴 고용 직원이 있는지 (상태가 '오류'로 바뀐 순간). 처음 받은 스냅샷(prev null)은 기준만 잡는다 */
export function newTrouble(prev: ReadonlySet<string> | null, staff: Staff[]): { ids: Set<string>; isNew: boolean } {
  const ids = new Set(staff.filter((s) => s.kind === "hired" && s.status === "error").map((s) => s.id));
  return { ids, isNew: prev !== null && [...ids].some((id) => !prev.has(id)) };
}

/** 마우스 쳐다보기: 머리에서 rangePx 안에 오면 보고, 마우스가 stillMs 동안 가만히 있으면 앞을 본다 */
export const PET_GAZE = { rangePx: 280, stillMs: 2500, pollMs: 100, cols: 5, rows: 3 } as const;
export interface PetCursor {
  dx: number;
  dy: number;
}
/** 머리 가운데에서 마우스까지의 거리(px). 멀면 null */
export function petCursor(char: Rect, point: { x: number; y: number }): PetCursor | null {
  const dx = Math.round(point.x - (char.x + char.width / 2));
  const dy = Math.round(point.y - (char.y + char.height * 0.2));
  return Math.hypot(dx, dy) <= PET_GAZE.rangePx ? { dx, dy } : null;
}
const step = (v: number, edges: readonly number[]) => edges.filter((e) => v >= e).length;
/** 쳐다보는 그림 칸 (왼쪽 위부터 0). 기본 그림은 오른쪽을 비스듬히 본다 — 뒤집혀 서 있으면(align right) 좌우를 바꿔 고른다 */
export function gazeCell(c: PetCursor, align: PetAlign, layout: Pick<PetLayout, "scale">): number {
  const x = ((align === "right" ? -c.dx : c.dx) / layout.scale) | 0;
  const y = (c.dy / layout.scale) | 0;
  return step(y, [-35, 45]) * PET_GAZE.cols + step(x, [-70, -12, 40, 110]);
}
