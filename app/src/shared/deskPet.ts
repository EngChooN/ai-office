// 바탕화면 비서: 캐릭터 창·작은 창이 함께 쓰는 순수 규칙 — 위치 보정, 끌기/클릭 구분, 말풍선 우선순위, 표정
// 디자인: docs/design/desktop-secretary/README.md · 테스트: scripts/deskPet.test.mts

import type { Approval, Staff } from "./types.ts";
import { LINK_FOCUS_PREFIX, VIEW_FOCUS_PREFIX } from "./types.ts";
import { isShownWorking } from "./delegation.ts";

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** 캐릭터 키(px) 설정 범위. 그림(renderer/deskPet/sprites, 200×510)을 이 높이로 줄여 그린다 */
export const PET_SIZE_RANGE = {
  min: 80,
  max: 160,
  step: 8,
  default: 112,
} as const;
/** 캐릭터 투명도(%) 설정 범위 */
export const PET_OPACITY_RANGE = {
  min: 40,
  max: 100,
  step: 10,
  default: 100,
} as const;
/** 112px일 때 캐릭터 폭 (그림 40×102 → 112×40/102 반올림) */
const DEFAULT_CHAR_WIDTH = 44;
/** 말풍선 최대 폭 */
export const BUBBLE_MAX = 240;
/** 캐릭터 위 말풍선·배지 자리 */
const BUBBLE_SPACE = 128;
/** 창 아래쪽과 캐릭터 사이 */
const CHAR_BOTTOM = 4;
/** 작은 창 크기 — 앱 화면을 휴대폰 배치로 띄우는 폭과 높이 */
export const PANEL_SIZE = { width: 412, height: 780 } as const;
/** 화면 가장자리·캐릭터와 띄우는 거리 */
export const SCREEN_MARGIN = 12;
/** 놓은 곳이 화면 가장자리에서 이만큼(px) 안이면 가장자리에 붙인다 */
export const SNAP_DISTANCE = 40;
/** 이만큼(px) 넘게 움직이면 클릭이 아니라 끌기 */
export const DRAG_THRESHOLD = 5;

const clamp = (v: number, min: number, max: number) =>
  Math.min(Math.max(v, min), Math.max(min, max));

/** 설정값을 범위·단계에 맞춘다 (예전 설정·잘못된 값은 기본값) */
export const petSize = (v: unknown) =>
  typeof v === "number" && Number.isFinite(v)
    ? clamp(
        Math.round(v / PET_SIZE_RANGE.step) * PET_SIZE_RANGE.step,
        PET_SIZE_RANGE.min,
        PET_SIZE_RANGE.max,
      )
    : PET_SIZE_RANGE.default;
export const petOpacity = (v: unknown) =>
  typeof v === "number" && Number.isFinite(v)
    ? clamp(Math.round(v), PET_OPACITY_RANGE.min, PET_OPACITY_RANGE.max)
    : PET_OPACITY_RANGE.default;

/** 캐릭터가 창의 어느 쪽에 서는지 — 화면 가장자리에 붙어도 말풍선이 창 안(=화면 안)에 남도록 가까운 가장자리 쪽에 선다 */
export type PetAlign = "left" | "right";

export interface PetLayout {
  /** 112px 기준 배율 (머리 위 도트 말풍선·작업 점 크기와 위치) */
  scale: number;
  /** 캐릭터 그림 크기 */
  char: { width: number; height: number };
  /** 캐릭터 창 크기 */
  window: { width: number; height: number };
  /** 캐릭터 옆 장식(배지·작업 점)이 삐져나오는 폭 — 캐릭터와 창 옆 가장자리 사이 */
  pad: number;
}

/** 캐릭터 키 하나로 그림·창·장식 크기를 정한다 */
export function petLayout(size: number): PetLayout {
  const height = petSize(size);
  const scale = height / PET_SIZE_RANGE.default;
  // 112px일 때 44px이 되게 112 기준 비율로 — 원본 비율(40/102)과 0.2% 차이
  const char = {
    width: Math.round((height * DEFAULT_CHAR_WIDTH) / PET_SIZE_RANGE.default),
    height,
  };
  const pad = Math.ceil(16 * scale);
  return {
    scale,
    char,
    pad,
    window: {
      width: Math.max(BUBBLE_MAX + 20, char.width + pad * 2),
      height: height + BUBBLE_SPACE,
    },
  };
}

/** 창 안 캐릭터 그림의 화면 좌표 (펼침 창은 창이 아니라 캐릭터 옆에 붙인다) */
export function petCharRect(win: Rect, size: number, align: PetAlign): Rect {
  const { char, pad } = petLayout(size);
  return {
    ...char,
    x: align === "left" ? win.x + pad : win.x + win.width - pad - char.width,
    y: win.y + win.height - CHAR_BOTTOM - char.height,
  };
}

/** 창이 화면 왼쪽·오른쪽 중 어느 쪽에 가까운지 — 서는 쪽을 모를 때(서는 쪽 없이 저장된 예전 위치)만 쓴다 */
export const petAlignFor = (win: Rect, area: Rect): PetAlign =>
  win.x + win.width / 2 < area.x + area.width / 2 ? "left" : "right";

/** 누른 곳에서 움직인 거리가 끌기인지 */
export const isDragMove = (dx: number, dy: number) =>
  Math.hypot(dx, dy) > DRAG_THRESHOLD;

/** 창이 화면 사용 가능 영역 밖으로 나가지 않게 위치를 보정한다 (모니터를 뺐거나 해상도가 바뀐 경우 포함) */
export function clampToArea(bounds: Rect, area: Rect): Rect {
  return {
    ...bounds,
    x: Math.round(clamp(bounds.x, area.x, area.x + area.width - bounds.width)),
    y: Math.round(
      clamp(bounds.y, area.y, area.y + area.height - bounds.height),
    ),
  };
}

/** 처음 띄울 캐릭터 위치(=다시 불러오기 위치): 화면 오른쪽 아래 */
export function defaultPetBounds(area: Rect, size: number): Rect {
  const { window } = petLayout(size);
  return {
    ...window,
    x: area.x + area.width - window.width - SCREEN_MARGIN,
    y: area.y + area.height - window.height - SCREEN_MARGIN,
  };
}

/** 크기를 바꾸면 캐릭터가 선 쪽 가장자리와 아래쪽을 그대로 두고 창을 다시 잰다 (화면 밖으로 나가지 않게) */
export function resizePet(
  win: Rect,
  area: Rect,
  size: number,
  align: PetAlign,
): Rect {
  const { window } = petLayout(size);
  const x = align === "left" ? win.x : win.x + win.width - window.width;
  return clampToArea(
    { ...window, x, y: win.y + win.height - window.height },
    area,
  );
}

/**
 * 놓은 뒤 위치: 서는 쪽이 바뀌면 캐릭터가 제자리에 있게 창을 옮기고, 화면 안으로 넣은 뒤, 가장자리에 가까우면 붙인다.
 * 서는 쪽은 창이 아니라 캐릭터(지금 보이는 자리)의 가운데로 정한다 — 창 가운데로 정하면 창을 옮긴 뒤 다시 잴 때
 * 서는 쪽이 되돌아가 캐릭터가 튄다. 그래서 돌려준 align을 창 위치에서 다시 계산하지 말고 그대로 써야 한다
 */
export function settlePet(
  win: Rect,
  area: Rect,
  size: number,
  prevAlign: PetAlign,
): { bounds: Rect; align: PetAlign } {
  const char = petCharRect(win, size, prevAlign);
  const align: PetAlign =
    char.x + char.width / 2 < area.x + area.width / 2 ? "left" : "right";
  const shift =
    petCharRect(win, size, prevAlign).x - petCharRect(win, size, align).x;
  const b = clampToArea({ ...win, x: win.x + shift }, area);
  const right = area.x + area.width - b.width;
  const bottom = area.y + area.height - b.height;
  const x =
    b.x - area.x <= SNAP_DISTANCE
      ? area.x
      : right - b.x <= SNAP_DISTANCE
        ? right
        : b.x;
  const y =
    b.y - area.y <= SNAP_DISTANCE
      ? area.y
      : bottom - b.y <= SNAP_DISTANCE
        ? bottom
        : b.y;
  return { bounds: { ...b, x, y }, align };
}

/** 작은 창 위치: 캐릭터 옆(왼쪽 우선, 모자라면 오른쪽), 캐릭터 아래쪽에 맞춘다. 화면이 낮으면 높이를 줄인다 */
export function placePanel(pet: Rect, area: Rect): Rect {
  const height = Math.min(PANEL_SIZE.height, area.height - SCREEN_MARGIN * 2);
  const width = PANEL_SIZE.width;
  const leftX = pet.x - width - SCREEN_MARGIN;
  const rightX = pet.x + pet.width + SCREEN_MARGIN;
  const fitsLeft = leftX >= area.x + SCREEN_MARGIN;
  const fitsRight = rightX + width <= area.x + area.width - SCREEN_MARGIN;
  // 양쪽 다 모자라면(좁은 화면) 넓은 쪽에 두고 화면 안으로 민다
  const x = fitsLeft
    ? leftX
    : fitsRight
      ? rightX
      : pet.x - area.x > area.x + area.width - (pet.x + pet.width)
        ? leftX
        : rightX;
  const y = pet.y + pet.height - height;
  const inner = {
    x: area.x + SCREEN_MARGIN,
    y: area.y + SCREEN_MARGIN,
    width: area.width - SCREEN_MARGIN * 2,
    height: area.height - SCREEN_MARGIN * 2,
  };
  return clampToArea({ x, y, width, height }, inner);
}

/** 이벤트를 한꺼번에 걸고, 돌려준 함수로 한꺼번에 뗀다 (화면·전원 이벤트를 켤 때 걸고 끌 때 빠짐없이 떼려고) */
export interface EventSource {
  on(event: string, fn: () => void): unknown;
  off(event: string, fn: () => void): unknown;
}
export function listenAll(
  pairs: ReadonlyArray<readonly [EventSource, readonly string[]]>,
  fn: () => void,
): () => void {
  for (const [src, events] of pairs) for (const ev of events) src.on(ev, fn);
  return () => {
    for (const [src, events] of pairs) for (const ev of events) src.off(ev, fn);
  };
}
/** 캐릭터 위치를 다시 맞출 때: 모니터 연결·분리·해상도/배율 변경(screen), 잠자기·잠금에서 돌아옴(powerMonitor) */
export const REFIT_EVENTS = {
  screen: ["display-added", "display-removed", "display-metrics-changed"],
  power: ["resume", "unlock-screen"],
} as const;

export interface PetApproval extends Approval {
  staffName: string;
  staffRole: string;
}

/** 대기 중인 결재 (오래된 것부터). 고용 직원 것만 — 외부 직원 질문은 원래 창에서 답한다 */
export function petApprovals(staff: Staff[]): PetApproval[] {
  return staff
    .filter((s) => s.kind === "hired")
    .flatMap((s) =>
      s.approvals.map((a) => ({ ...a, staffName: s.name, staffRole: s.role })),
    )
    .sort((a, b) => a.createdAt - b.createdAt);
}

/** 큰 창에서 열 곳: 앱 창만 앞으로 · 작은 창에서 보던 화면 · 글 속 화면 링크(#view=키) */
export type PetOpenTarget =
  { kind: "app" } | { kind: "view"; view: string } | { kind: "link"; key: string };

/** 열 곳 → 본 창에 보내는 onFocus 값 (앱 첫 화면이면 없음) */
export const petOpenFocus = (target: PetOpenTarget): string | undefined =>
  target.kind === "link" ? `${LINK_FOCUS_PREFIX}${target.key}` : target.kind === "view" ? `${VIEW_FOCUS_PREFIX}${target.view}` : undefined;

/** 캐릭터 창 preload가 주는 통로 (window.officePet) */
export interface OfficePetApi {
  /** 캐릭터·말풍선 위에 마우스가 있으면 true — 나머지 투명한 곳은 클릭이 뒤 창으로 지나간다 */
  setInteractive(isOn: boolean): void;
  dragStart(): void;
  /** 누른 곳에서 움직인 화면 거리 */
  dragMove(dx: number, dy: number): void;
  dragEnd(): void;
  togglePanel(): void;
  /** 옆 작은 창이 열리고 닫힐 때 (완료 배지 읽음 처리) */
  onPanelVisible(cb: (isVisible: boolean) => void): () => void;
  onAlign(cb: (align: PetAlign) => void): () => void;
}

/** 캐릭터를 누르면 옆에 뜨는 작은 창(휴대폰 배치 앱 화면)의 창 조작 (window.officePocket) */
export interface OfficePocketApi {
  close(): void;
  /** 캐릭터 숨기기 (설정을 끈다 — 트레이·설정에서 다시 불러온다) */
  hidePet(): void;
  openApp(target: PetOpenTarget): void;
}

/** 캐릭터 움직임 (확정 그림 한 장에 CSS transform — renderer/index.css .pet-motion).
 * 평소엔 숨쉬기(발밑 기준 아주 작은 들썩임)를 되풀이하고, 가끔 동작(두리번 'look'·폴짝 'hop')이나 결재 알림('alert' 폴짝 두 번)이 그 자리를 잠깐 대신한다.
 * 시간 값은 디자인 README 동작 제안표를 따르되 숨쉬기는 대표 지시(2~3초)에 맞춰 2.4초 — 가끔 동작 15~30초 간격, 결재 알림은 폴짝(0.35초) 두 번.
 * 동작 시간은 여기 한 곳에서 정하고 CSS 변수로 넘긴다 (petMotionVars → index.css .pet-motion) */
export type PetAct = "look" | "hop" | "alert";
export const PET_MOTION = {
  breatheMs: 2400,
  lookMs: 900,
  hopMs: 400,
  alertHopMs: 350,
  alertHops: 2,
  idleMinMs: 15_000,
  idleMaxMs: 30_000,
} as const;
/** .pet-motion에 줄 CSS 변수 (동작 시간) */
export const petMotionVars = () => ({
  "--pet-breathe": `${PET_MOTION.breatheMs}ms`,
  "--pet-look": `${PET_MOTION.lookMs}ms`,
  "--pet-hop": `${PET_MOTION.hopMs}ms`,
  "--pet-alert-hop": `${PET_MOTION.alertHopMs}ms`,
  "--pet-alert-hops": String(PET_MOTION.alertHops),
});

/** 평소 동작 (docs/design-refresh/secretary-char/handoff.md, 대표 선택 A안): 표정이 '평소'일 때만 idle-0~7 그림을 차례로 바꿔 숨쉰다.
 * 그동안 CSS 숨쉬기·따로 도는 깜빡임은 끈다 (겹치면 두 번 들썩인다). 깜빡임은 그림(idle-3·4) 안에 들어 있어
 * 숨쉬기 바퀴를 blinkEvery 바퀴 지나면 깜빡이는 바퀴를 한 번 돈다. [그림 번호, ms] */
export const PET_IDLE_ANIM = {
  breathe: [[0, 400], [1, 400], [2, 400], [5, 400], [6, 400], [7, 400]],
  blink: [[0, 400], [1, 400], [2, 300], [3, 120], [4, 120], [5, 300], [6, 400], [7, 400]],
  /** 숨쉬기 바퀴를 몇 바퀴 돈 뒤 깜빡이는지 (최소·최대 — 사이에서 무작위) */
  blinkEvery: [1, 2],
} as const satisfies {
  breathe: readonly (readonly [number, number])[];
  blink: readonly (readonly [number, number])[];
  blinkEvery: readonly [number, number];
};
/** 다음 깜빡임 전까지 숨쉬기 바퀴 수 (r: 0 이상 1 미만 난수) — 두세 바퀴에 한 번 깜빡인다 */
export const idleBlinkGap = (r: number) => {
  const [min, max] = PET_IDLE_ANIM.blinkEvery;
  return min + Math.floor(r * (max - min + 1));
};

/** 다음 가끔 동작까지 기다릴 시간 (r: 0 이상 1 미만 난수) */
export const nextIdleDelay = (r: number) =>
  PET_MOTION.idleMinMs + r * (PET_MOTION.idleMaxMs - PET_MOTION.idleMinMs);
/** 가끔 동작 고르기: 두리번이나 폴짝 반반 */
export const pickIdleAct = (r: number): PetAct => (r < 0.5 ? "look" : "hop");
/** 동작이 겹칠 때: 결재 알림이 이기고, 다른 동작 중에 온 가끔 동작은 버린다 (결재 두 건이 연달아 와도 알림은 한 번) */
export const mergeAct = (cur: PetAct | null, next: PetAct): PetAct =>
  next === "alert" ? "alert" : (cur ?? next);
/** 움직여도 되는지 — 움직임 줄이기·창이 안 보임·끄는 중이면 모두 멈춘다 */
export const canPetMove = (s: {
  isReduced: boolean;
  isHidden: boolean;
  isDragging: boolean;
}) => !s.isReduced && !s.isHidden && !s.isDragging;

/** 캐릭터 표정 (얼굴만 바꾼 그림 — docs/design/desktop-secretary/face-sprites.py). 움직임이 아니라서 움직임 줄이기에서도 바뀐다.
 * 잠깐 나오는 표정(놀람·기쁨·걱정)은 끝나는 시각을, 계속되는 표정(생각 중·집중·졸림)은 지금 상태를 보고 고른다 */
export type PetFace =
  | "idle"
  | "surprised"
  | "worried"
  | "happy"
  | "thinking"
  | "focused"
  | "sleepy";
/** 잠깐 나오는 표정의 시간, 조용하면 조는 데 걸리는 시간 */
export const PET_FACE = {
  surprisedMs: 1500,
  happyMs: 1500,
  worriedMs: 3000,
  sleepyMs: 10 * 60_000,
} as const;
export type PetFlashFace = "surprised" | "happy" | "worried";
export const FLASH_MS: Record<PetFlashFace, number> = {
  surprised: PET_FACE.surprisedMs,
  happy: PET_FACE.happyMs,
  worried: PET_FACE.worriedMs,
};

export interface PetFaceState {
  now: number;
  /** 잠깐 나오는 표정마다 끝나는 시각 (없으면 0) */
  until: Record<PetFlashFace, number>;
  /** 비서가 대답을 만드는 중 */
  isThinking: boolean;
  /** 직원이 일하는 중 */
  isWorking: boolean;
  hasApproval: boolean;
  /** 마지막으로 무슨 일이 있었던 시각 (결재·대답·직원 작업·사용자 조작) */
  quietSince: number;
}

/** 겹치면 놀람 → 걱정 → 기쁨 → 생각 중 → 집중 → 졸림 → 평소 순으로 하나만 */
export function pickFace(s: PetFaceState): PetFace {
  for (const face of ["surprised", "worried", "happy"] as const)
    if (s.until[face] > s.now) return face;
  if (s.isThinking) return "thinking";
  if (s.isWorking) return "focused";
  if (!s.hasApproval && s.now - s.quietSince >= PET_FACE.sleepyMs)
    return "sleepy";
  return "idle";
}

/** 표정이 저절로 바뀔 다음 시각 (잠깐 표정이 끝나거나 졸기 시작할 때). 없으면 null — 이때 한 번 다시 고른다 */
export function nextFaceChange(s: PetFaceState): number | null {
  const times = Object.values(s.until).filter((t) => t > s.now);
  if (!s.isThinking && !s.isWorking && !s.hasApproval) {
    const sleepAt = s.quietSince + PET_FACE.sleepyMs;
    if (sleepAt > s.now) times.push(sleepAt);
  }
  return times.length ? Math.min(...times) : null;
} // 막힘(blocked)도 못 한 것이라 걱정

/** 말풍선 하나: 대답 중 → 새 결재 → 업무 완료 → 직원 업무 순 (결재 배지는 따로 늘 보인다) */
export type PetBubble =
  | { kind: "thinking" }
  | { kind: "reply"; text: string; isError: boolean }
  | { kind: "approval"; count: number; title: string }
  | { kind: "done"; staffName: string; count: number }
  | { kind: "working"; count: number }
  | null;

export function pickBubble(s: {
  isBusy: boolean;
  /** 방금 끝난 비서 답 (보여 줄 시간이 지나면 null) */
  reply: { text: string; isError: boolean } | null;
  /** 새 결재 문구를 보여 줘야 하면 그 제목 */
  newApproval: { count: number; title: string } | null;
  /** 방금 일을 끝낸 직원 (보여 줄 시간이 지나면 null) — count는 한꺼번에 끝낸 인원 */
  done?: { staffName: string; count: number } | null;
  workingCount: number;
  /** 직원 업무 말풍선을 보여 줄 때인지 (5초 뒤 접는다) */
  isWorkShown: boolean;
}): PetBubble {
  if (s.isBusy) return { kind: "thinking" };
  if (s.reply) return { kind: "reply", ...s.reply };
  if (s.newApproval) return { kind: "approval", ...s.newApproval };
  if (s.done) return { kind: "done", ...s.done };
  if (s.workingCount > 0 && s.isWorkShown)
    return { kind: "working", count: s.workingCount };
  return null;
}

// ── 캐릭터 반응 (docs/design-refresh/secretary-window/mix.html "비서 동작 — 새 그림 없이 넣는 것") ──────────────
// 새 그림 없이 지금 표정 7종에 몸짓(CSS)과 머리 옆 표시(renderer/deskPet/PetFx.tsx)를 더한다. 표정 고르기(pickFace)는 그대로 두고 표정마다 짝을 정한다
// 만지기(머리 쓰다듬기 → 하트) · 끌기(대롱대롱) · 결재 더미 · 오랜만에 켜면 인사도 여기서 판단만 하고, 그리기는 PetCharacter·PetFx·index.css가 맡는다

/** 머리 옆 표시 기호 ('dots'는 말줄임표 점 세 개, 'zz'는 졸음 글자) */
export type PetFxGlyph = "spark" | "drop" | "bang" | "dots" | "zz";
/** 몸짓 (index.css .pet-motion[data-fx] — 움직일 수 있을 때만) */
export type PetFxMotion = "jump" | "shake" | "bounce" | "sway";
/** 표정 → 표시·몸짓. 기쁨 ✦+점프, 걱정 💧+흔들기, 놀람 !+통통, 생각 중 …, 졸림 zZ+살랑살랑, 평소·집중은 없음(일하는 중은 표정으로만) */
export const PET_FX: Record<
  PetFace,
  { glyph: PetFxGlyph | null; motion: PetFxMotion | null }
> = {
  idle: { glyph: null, motion: null },
  happy: { glyph: "spark", motion: "jump" },
  worried: { glyph: "drop", motion: "shake" },
  surprised: { glyph: "bang", motion: "bounce" },
  thinking: { glyph: "dots", motion: null },
  focused: { glyph: null, motion: null },
  sleepy: { glyph: "zz", motion: "sway" },
};

/** 쓰다듬기: 머리 위(캐릭터 위쪽 headRatio)를 windowMs 안에 좌우로 turns번 방향을 바꿔 문지르면 하트. jitterPx보다 작은 떨림은 방향 바꿈으로 세지 않는다 */
export const PET_RUB = {
  headRatio: 0.35,
  windowMs: 1200,
  turns: 3,
  jitterPx: 4,
  heartMs: 1200,
} as const;
export interface RubSample {
  x: number;
  t: number;
}
/** 마지막 표본에서 windowMs 안의 좌우 방향 바꿈 횟수. 한 방향으로 jitterPx 넘게 움직여야 그 방향으로 친다 */
export function countRubs(samples: readonly RubSample[]): number {
  if (!samples.length) return 0;
  const from = samples[samples.length - 1].t - PET_RUB.windowMs;
  let dir = 0;
  let edge: number | null = null;
  let turns = 0;
  for (const s of samples) {
    if (s.t < from) continue;
    if (edge === null) {
      edge = s.x;
      continue;
    }
    const d = s.x - edge;
    if (dir === 0) {
      if (Math.abs(d) >= PET_RUB.jitterPx) {
        dir = Math.sign(d);
        edge = s.x;
      }
    } else if (d * dir > 0) edge = s.x; // 같은 쪽으로 더 갔으면 끝점만 옮긴다
    else if (-d * dir >= PET_RUB.jitterPx) {
      turns++;
      dir = -dir;
      edge = s.x;
    }
  }
  return turns;
}
export const isRubbing = (samples: readonly RubSample[]) =>
  countRubs(samples) >= PET_RUB.turns;

/** 결재가 이만큼 쌓이면 발밑에 서류 더미 */
export const PET_PILE = { min: 4, maxSheets: 5 } as const;
export const showsPile = (n: number) => n >= PET_PILE.min;
/** 서류 장수: 4건이면 2장, 한 건마다 한 장씩, 최대 5장 */
export const pileSheets = (n: number) =>
  showsPile(n) ? Math.min(n - 2, PET_PILE.maxSheets) : 0;

/** 오랜만에 켜면 인사: 마지막으로 쓴 때(localStorage)부터 gapMs 넘게 지났으면 말풍선 인사 + 기쁨 */
export const PET_GREETING = {
  gapMs: 6 * 60 * 60_000,
  storageKey: "deskPet.lastUsedAt",
} as const;
/** 기록이 없으면(처음 켬·저장 못 함) 인사하지 않는다 — 처음 쓰는 사람에게 '다시 왔네요' 인사는 어색하고, 기록부터 남긴다.
 * 시계가 뒤로 간 경우(last가 now보다 뒤)도 인사하지 않는다 */
export const needsGreeting = (last: number | null, now: number) =>
  last !== null && Number.isFinite(last) && now - last >= PET_GREETING.gapMs;
/** 인사 문구: 시각에 맞춰 아침(5~11시)·오후(12~17시)·저녁 — '좋은 아침이에요'가 밤에 나오지 않게 */
export type PetGreeting = "morning" | "afternoon" | "evening";
export const greetingFor = (hour: number): PetGreeting =>
  hour >= 5 && hour < 12 ? "morning" : hour >= 12 && hour < 18 ? "afternoon" : "evening";

/** 지금 일하는(맡긴 일을 기다리는 포함) 고용 직원 수 (머리줄 "작업 중 N명" · 캐릭터 업무 말풍선) */
const hiredWorking = (staff: Staff[]) => staff.filter((s) => s.kind === "hired" && isShownWorking(s));
/** '작업 중 N명' — 지금 일하는 고용 직원만 (칩에 마우스를 올리면 보이는 이름 목록과 같은 기준) */
export const petWorkingCount = (staff: Staff[]) => hiredWorking(staff).length;

/** 완료 카드 요약 한 줄: 보고의 첫 글 줄에서 마크다운 기호를 걷어 내고 자른다 */
export const DONE_SUMMARY_MAX = 80;
export function summaryLine(text: string): string {
  const line =
    text
      .split("\n")
      .map((l) =>
        l
          .replace(/^\s*(#{1,6}\s+|>\s*|[-*+]\s+|\d+\.\s+)/, "")
          .replace(/[*_`~]/g, "")
          .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
          .trim(),
      )
      .find((l) => l && !/^[-=|:\s]+$/.test(l)) ?? "";
  const chars = [...line];
  return chars.length > DONE_SUMMARY_MAX
    ? `${chars.slice(0, DONE_SUMMARY_MAX).join("")}…`
    : line;
}

/** 캐릭터 창 완료 알림: 직원의 안 읽은 보고 수(main이 보고마다 올린다)가 늘어난 직원. 처음 받은 스냅샷(prev null)은 기준만 잡는다 */
export function newReports(
  prev: ReadonlyMap<string, number> | null,
  staff: Staff[],
): {
  counts: Map<string, number>;
  done: { staffId: string; staffName: string }[];
} {
  const hired = staff.filter((s) => s.kind === "hired");
  const counts = new Map(hired.map((s) => [s.id, s.unreadReports ?? 0]));
  if (!prev) return { counts, done: [] };
  return {
    counts,
    done: hired
      .filter((s) => (s.unreadReports ?? 0) > (prev.get(s.id) ?? 0))
      .map((s) => ({ staffId: s.id, staffName: s.name })),
  };
}
