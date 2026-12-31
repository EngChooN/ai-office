import type { PetLayout } from "@shared/deskPet";

// 캐릭터 머리 위 말풍선: 결재 대기는 빨간 '!', 작은 창을 닫아 둔 사이 끝난 일은 초록 체크. 앱의 둥근 유리 조각과 같은 둥근 모양이고 크기만 캐릭터를 따른다. 바탕화면 위에 뜨는 것이라 밝기 설정과 상관없이 흰 바탕이다

export type PetBadgeKind = "approval" | "done";

/** 말풍선 40×38 판: 둥근 사각 + 아래 꼬리 */
const FRAME =
  "M14 2h12a12 12 0 0 1 12 12v6a12 12 0 0 1-12 12h-2.4l-2.5 3.6a1.35 1.35 0 0 1-2.2 0L16.4 32H14A12 12 0 0 1 2 20v-6A12 12 0 0 1 14 2z";
const GLYPH: Record<PetBadgeKind, { color: string; path: string }> = {
  approval: { color: "#e5383b", path: "M20 9.5v8.2M20 24.2v.1" },
  done: { color: "#22a559", path: "m13.6 17.4 4.4 4.4 8.6-9" },
};

export function PetBadge({
  kind,
  layout,
  label,
}: {
  kind: PetBadgeKind;
  layout: PetLayout;
  label: string;
}) {
  const width = Math.round(40 * layout.scale);
  const { color, path } = GLYPH[kind];
  return (
    <svg
      role="img"
      aria-label={label}
      width={width}
      height={Math.round(38 * layout.scale)}
      viewBox="0 0 40 38"
      className="pet-badge pointer-events-none absolute overflow-visible"
      style={{ left: Math.round((layout.char.width - width) / 2), bottom: "100%" }}
    >
      <path d={FRAME} fill="#ffffff" stroke="rgba(20,30,50,.12)" strokeWidth={0.75} />
      <path d={path} fill="none" stroke={color} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
