// 바탕화면 비서(맥 1차): 캐릭터 창·펼침 창이 함께 쓰는 순수 규칙 — 위치 보정, 끌기/클릭 구분, 결재·질문 처리 가능 여부, 말풍선 우선순위
// 디자인: docs/design/desktop-secretary/README.md · 테스트: scripts/deskPet.test.mts

import type { WorkSteps } from "./workSteps.ts";
import { chatSteps, logSteps } from "./stepsView.ts";
import { teammateOf } from "./instructionHead.ts";
import type {
  Approval,
  AutoHandled,
  ChatGroup,
  ChatMessage,
  Lab,
  LogEntry,
  Staff,
  StaffQuestion,
  Team,
} from "./types";
import { APPROVALS_FOCUS_PREFIX, LINK_FOCUS_PREFIX, reportKindOf, SECRETARY_PAGE_FOCUS } from "./types.ts";
import { isCompleteAnswer } from "./questionAnswer.ts";
import { isAwaitingTeam, isShownWorking } from "./delegation.ts";
import { alwaysApproveOffer, type AlwaysApproveOffer } from "./approvalRules.ts";
import {
  groupRoomId,
  groupRoomMembers,
  labRoomId,
  labRoomMembers,
  roomLabs,
  roomMembers,
  roomTeams,
} from "./chatRooms.ts";

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** 캐릭터 키(px) 설정 범위. 그림(renderer/deskPet/sprites, 40×102)을 이 높이로 늘려 그린다 */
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
/** 펼침 창 크기 (높이는 화면이 모자라면 줄인다). 117절(12-11 대표 지시 6번): 슬랙 iOS처럼 세로로 길게 — 내용이 적어도 560 */
export const PANEL_SIZE = {
  width: 400,
  maxHeight: 760,
  minHeight: 560,
} as const;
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

/** 펼침 창 위치: 캐릭터 옆(왼쪽 우선, 모자라면 오른쪽), 캐릭터 아래쪽에 맞춘다. 높이는 내용 높이(want, 없으면 최대)를 최소~최대 안에서 쓰고, 화면이 모자라면 줄이고 안에서 스크롤한다 */
export function placePanel(pet: Rect, area: Rect, want?: number): Rect {
  const wanted = want && want > 0 ? Math.min(PANEL_SIZE.maxHeight, Math.max(PANEL_SIZE.minHeight, Math.ceil(want))) : PANEL_SIZE.maxHeight;
  // 화면이 최소 높이보다 낮아도 여백 안에 들어가게 (최소 높이가 화면을 넘기지 않게)
  const height = Math.min(wanted, area.height - SCREEN_MARGIN * 2);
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

/** 캐릭터 창에서 승인·반려해도 되는지.
 * - 'ok': 지금 대기 중인 평소 결재
 * - 'already': 이미 처리됐거나(다른 화면·휴대폰·자동결재) 없는 결재
 * - 'question': 직원 질문 — 승인/반려 버튼으로 넘어가지 않게 막는다 (질문은 답하기·넘기기 길 petAnswer·petSkipQuestion으로) */
export type PetDecideCheck = "ok" | "already" | "question";

export function checkPetDecide(
  staff: Staff[],
  approvalId: string,
): PetDecideCheck {
  const a = petApprovals(staff).find((x) => x.id === approvalId);
  if (!a) return "already";
  return a.questions?.length ? "question" : "ok";
}

/** 같은 결재를 동시에 두 번 처리하지 않게 막는다 (캐릭터 창 두 번 누름·앱과 동시에 누름) */
export class InFlight {
  private ids = new Set<string>();
  /** 처리를 시작해도 되면 true (이미 처리 중이면 false) */
  begin(id: string) {
    if (this.ids.has(id)) return false;
    this.ids.add(id);
    return true;
  }
  end(id: string) {
    this.ids.delete(id);
  }
}

/** 승인을 막는 까닭의 한국어 문구 (까닭 코드별) — 뒤쪽이 문구를 따로 주지 않았을 때 쓴다 */
export const APPROVAL_BLOCK_MESSAGE: Record<string, string> = {
  recipient_unknown: "받는 사람을 확인하지 못해 허락할 수 없어요. 앱에서 원문을 확인해 주세요.",
  detail_truncated: "받는 사람·첨부나 본문이 너무 길어 전부 확인할 수 없어 허락할 수 없어요. 앱에서 확인해 주세요.",
};
const APPROVAL_BLOCK_DEFAULT = "허락하지 못했어요. 앱에서 확인해 주세요.";

/** 뒤쪽이 승인을 막았음 (결재는 대기로 남는다) — 'already'(이미 처리됨)와 구분해 까닭을 전달한다 */
export type PetBlocked = { kind: "blocked"; reason: string; message: string };
export const isPetBlocked = (r: unknown): r is PetBlocked =>
  typeof r === "object" && r !== null && (r as { kind?: unknown }).kind === "blocked";

/** decide가 던진 오류가 승인 차단(BlockedError·원격 422 blocked)이면 PetBlocked, 아니면 null */
export function petBlockedOf(e: unknown): PetBlocked | null {
  if (typeof e !== "object" || e === null) return null;
  const { code, reason, message } = e as { code?: unknown; reason?: unknown; message?: unknown };
  if (code !== "blocked" || typeof reason !== "string") return null;
  const text =
    typeof message === "string" && message.trim()
      ? message.trim()
      : (APPROVAL_BLOCK_MESSAGE[reason] ?? APPROVAL_BLOCK_DEFAULT);
  return { kind: "blocked", reason, message: text };
}

/** 원격이 이미 처리된 결재라고 알린 오류인가 (409 already_decided) */
export function isAlreadyDecidedError(e: unknown): boolean {
  return typeof e === "object" && e !== null && (e as { code?: unknown }).code === "already_decided";
}

export type PetDecideResult = "done" | "already" | "question" | "busy" | PetBlocked;

/** 캐릭터 창 결재 처리: 확인 → 중복 막기 → 앱과 같은 처리 함수(decide)로 처리 */
export async function petDecide(
  deps: {
    staff: () => Staff[];
    decide: (approvalId: string, allow: boolean) => boolean | Promise<boolean>;
    inFlight: InFlight;
  },
  approvalId: string,
  allow: boolean,
): Promise<PetDecideResult> {
  const check = checkPetDecide(deps.staff(), approvalId);
  if (check !== "ok") return check;
  if (!deps.inFlight.begin(approvalId)) return "busy";
  try {
    return (await deps.decide(approvalId, allow)) ? "done" : "already";
  } catch (e) {
    // 막힌 결재의 허락: '이미 처리됨'이 아니라 막힘+까닭으로 (결재는 대기로 남는다). 다른 오류는 그대로 던진다
    const blocked = petBlockedOf(e);
    if (blocked) return blocked;
    // 다른 PC를 보는 중 이미 처리된 결재(원격 409 already_decided)는 로컬 false와 같이 '이미 처리됨'
    if (isAlreadyDecidedError(e)) return "already";
    throw e;
  } finally {
    deps.inFlight.end(approvalId);
  }
}

export type PetAlwaysResult = PetDecideResult | "none" | "cancelled";

/**
 * ⋯ 메뉴 "앞으로 자동 승인"(브라우저 결재는 '브라우저 자동 허용'): 판단은 본 창과 같은 alwaysApproveOffer(펼침 창은 이 PC 화면이라 원격 아님),
 * 확인은 main 확인 창(confirm) — 펼침 창의 window.confirm 대신. 확인하는 사이 다른 곳에서 처리됐으면 'already'
 */
export async function petApproveAlways(
  deps: {
    staff: () => Staff[];
    approveAlways: (approvalId: string) => boolean | Promise<boolean>;
    confirm: (offer: AlwaysApproveOffer, staffName: string) => Promise<boolean>;
    inFlight: InFlight;
  },
  approvalId: string,
): Promise<PetAlwaysResult> {
  const check = checkPetDecide(deps.staff(), approvalId);
  if (check !== "ok") return check;
  const a = petApprovals(deps.staff()).find((x) => x.id === approvalId)!;
  const offer = alwaysApproveOffer(a, false);
  if (!offer) return "none";
  if (!deps.inFlight.begin(approvalId)) return "busy";
  try {
    if (!(await deps.confirm(offer, a.staffName))) return "cancelled";
    if (checkPetDecide(deps.staff(), approvalId) !== "ok") return "already";
    return (await deps.approveAlways(approvalId)) ? "done" : "already";
  } finally {
    deps.inFlight.end(approvalId);
  }
}

export type PetStopResult = "done" | "already" | "cancelled";

/** "일 멈추기"를 보여 줄 직원: 일하는 중(결재·인터넷 대기 포함)인 고용 직원만. 쉬는 직원에게는 멈출 일이 없다 (한리뷰) */
export const canPetStopWork = (staff: Staff[], staffId: string) =>
  staff.some(
    (s) =>
      s.id === staffId &&
      s.kind === "hired" &&
      (s.status === "working" || s.status === "waiting" || s.status === "netWait"),
  );

/** ⋯ 메뉴 "일 멈추기": 일하는 고용 직원만, main 확인 창을 거쳐 앱과 같은 interrupt로 (업무 카드는 할 일로 돌아간다) */
export async function petStopWork(
  deps: {
    staff: () => Staff[];
    interrupt: (staffId: string) => void | Promise<void>;
    confirm: () => Promise<boolean>;
  },
  staffId: string,
): Promise<PetStopResult> {
  if (!canPetStopWork(deps.staff(), staffId)) return "already";
  if (!(await deps.confirm())) return "cancelled";
  if (!canPetStopWork(deps.staff(), staffId)) return "already";
  await deps.interrupt(staffId);
  return "done";
}

/** 펼침 창(폭 340px)에서 바로 답하기에 알맞은 질문인지. 하나라도 넘으면 '앱에서 열기'로 넘긴다.
 * 결재 칸은 펼침 창 높이의 45%(약 230px)라 질문 3개부터는 스크롤 안에서 길을 잃고, 글 폭(약 284px)에 한글 한 줄 약 22자라 질문은 5줄·이름 2줄·설명 4줄까지 */
export const PET_QUESTION_LIMIT = {
  maxQuestions: 2,
  minOptions: 2,
  maxOptions: 4,
  question: 120,
  label: 40,
  description: 80,
  total: 600,
} as const;
/** 한글·이모지를 글자 단위로 센다 */
const charCount = (s: string) => [...s].length;

export function fitsPetPanel(questions: StaffQuestion[]): boolean {
  const L = PET_QUESTION_LIMIT;
  if (!questions.length || questions.length > L.maxQuestions) return false;
  let total = 0;
  for (const q of questions) {
    if (
      q.options.length < L.minOptions ||
      q.options.length > L.maxOptions ||
      charCount(q.question) > L.question
    )
      return false;
    if (
      q.options.some(
        (o) =>
          charCount(o.label) > L.label ||
          charCount(o.description) > L.description,
      )
    )
      return false;
    total +=
      charCount(q.question) +
      q.options.reduce(
        (n, o) => n + charCount(o.label) + charCount(o.description),
        0,
      );
  }
  return total <= L.total;
}

/** 캐릭터 창에서 질문을 답하거나 넘겨도 되는지 (승인·반려 길인 checkPetDecide와 따로 — 평소 결재가 답하기 길로 승인되지 않게).
 * - 'ok': 펼침 창에 알맞은 대기 중인 질문
 * - 'already': 이미 처리됐거나 없는 질문 · 'notQuestion': 평소 결재 · 'tooComplex': 앱에서 답할 질문 · 'invalid': 답이 질문과 맞지 않음(답하기만) */
export type PetAnswerCheck =
  "ok" | "already" | "notQuestion" | "tooComplex" | "invalid";

/** 넘기기 자격: 펼침 창에 알맞은 대기 중인 질문인지 (답은 보지 않는다) */
export function checkPetQuestion(
  staff: Staff[],
  approvalId: string,
): Exclude<PetAnswerCheck, "invalid"> {
  const a = petApprovals(staff).find((x) => x.id === approvalId);
  if (!a) return "already";
  if (!a.questions?.length) return "notQuestion";
  return fitsPetPanel(a.questions) ? "ok" : "tooComplex";
}

/** 답하기 자격: 넘기기 자격에 더해 답이 질문마다 빈칸 없이 꼭 맞아야 한다 — 답이 없거나(undefined) 비어도 'invalid'.
 * 처리 함수(answerQuestion)가 질문 대기를 풀기 전에 여기서 거른다 */
export function checkPetAnswer(
  staff: Staff[],
  approvalId: string,
  answers: unknown,
): PetAnswerCheck {
  const check = checkPetQuestion(staff, approvalId);
  if (check !== "ok") return check;
  const questions = petApprovals(staff).find(
    (x) => x.id === approvalId,
  )!.questions!;
  return isCompleteAnswer(questions, answers) ? "ok" : "invalid";
}

export type PetAnswerResult = "done" | "busy" | Exclude<PetAnswerCheck, "ok">;

/** 확인 → 중복 막기(결재와 같은 InFlight) → 앱과 같은 처리 함수 */
async function runQuestion(
  inFlight: InFlight,
  approvalId: string,
  check: PetAnswerCheck,
  fn: () => boolean | Promise<boolean>,
): Promise<PetAnswerResult> {
  if (check !== "ok") return check;
  if (!inFlight.begin(approvalId)) return "busy";
  try {
    return (await fn()) ? "done" : "already";
  } finally {
    inFlight.end(approvalId);
  }
}

/** 캐릭터 창에서 질문에 답한다 — 앱과 같은 answerQuestion으로 */
export function petAnswer(
  deps: {
    staff: () => Staff[];
    answerQuestion: (
      approvalId: string,
      answers: Record<string, string>,
    ) => boolean | Promise<boolean>;
    inFlight: InFlight;
  },
  approvalId: string,
  answers: unknown,
): Promise<PetAnswerResult> {
  return runQuestion(
    deps.inFlight,
    approvalId,
    checkPetAnswer(deps.staff(), approvalId, answers),
    () => deps.answerQuestion(approvalId, answers as Record<string, string>),
  );
}

/** 캐릭터 창에서 질문을 넘긴다(답 없이 알아서 판단) — 앱의 "넘기기"와 같은 decide(id, false)로 */
export function petSkipQuestion(
  deps: {
    staff: () => Staff[];
    decide: (approvalId: string, allow: boolean) => boolean | Promise<boolean>;
    inFlight: InFlight;
  },
  approvalId: string,
): Promise<PetAnswerResult> {
  return runQuestion(
    deps.inFlight,
    approvalId,
    checkPetQuestion(deps.staff(), approvalId),
    () => deps.decide(approvalId, false),
  );
}

/** 펼침 창 결재 목록에서 목록을 떠난 항목을 잠시 남겨 둔다.
 * - approved·rejected·answered·skipped: 이 창에서 내가 처리 (petDecide·petAnswer·petSkipQuestion 'done')
 * - elsewhere: 다른 곳(앱·휴대폰·트레이)에서 처리됐거나 취소돼 목록에서 빠짐, 또는 눌렀더니 이미 처리됨('already')
 * 자동결재가 대신 처리한 건은 결재 목록에 오르지 않으므로(main/office.ts autoDecide) 기존 기록(autoApproveLog)에서 따로 읽는다 — recentAuto */
export type PetSettledKind =
  "approved" | "rejected" | "answered" | "skipped" | "elsewhere";
export interface PetSettled {
  approval: PetApproval;
  kind: PetSettledKind;
  /** 이 시각이 지나면 목록에서 뺀다 */
  until: number;
}
/** 처리 결과를 남겨 두는 시간 */
export const SETTLED_MS = 4000;
/** 한꺼번에 남겨 두는 최대 수 (몰려서 빠져도 목록이 끝없이 길어지지 않게) */
const SETTLED_MAX = 10;

export const pruneSettled = (list: PetSettled[], now: number) =>
  list.filter((s) => s.until > now).slice(-SETTLED_MAX);

/** 내 처리 결과를 남긴다 (같은 결재는 한 번만) */
export const addSettled = (
  list: PetSettled[],
  approval: PetApproval,
  kind: PetSettledKind,
  now: number,
) =>
  pruneSettled(
    [
      ...list.filter((s) => s.approval.id !== approval.id),
      { approval, kind, until: now + SETTLED_MS },
    ],
    now,
  );

/** 새 스냅샷에서 목록을 떠난 결재를 "다른 곳에서 처리됨"으로 남긴다.
 * 내가 처리하는 중(busy)인 결재는 결과(petDecide)가 정한다 — 스냅샷이 결과보다 먼저 와도 내 결재가 다른 곳 처리로 보이지 않게 */
export function settleVanished(
  list: PetSettled[],
  prev: PetApproval[],
  next: PetApproval[],
  busy: ReadonlySet<string>,
  now: number,
): PetSettled[] {
  const ids = new Set(next.map((a) => a.id));
  const known = new Set(list.map((s) => s.approval.id));
  const vanished = prev.filter(
    (a) => !ids.has(a.id) && !busy.has(a.id) && !known.has(a.id),
  );
  return pruneSettled(
    [
      ...list,
      ...vanished.map((approval) => ({
        approval,
        kind: "elsewhere" as const,
        until: now + SETTLED_MS,
      })),
    ],
    now,
  );
}

/** 펼침 창에 보이는 자동결재 처리 기록: 최근 것부터 몇 건만 */
export const AUTO_RECENT_MS = 10 * 60_000;
const AUTO_RECENT_MAX = 5;
export const recentAuto = (log: AutoHandled[], now: number) =>
  log
    .filter((h) => h.at > now - AUTO_RECENT_MS)
    .sort((a, b) => b.at - a.at)
    .slice(0, AUTO_RECENT_MAX);

/** 펼침 창의 "앱에서 열기"가 갈 곳: 비서 화면 · 직원 창(결재 카드에서는 결재 탭) · 앱 첫 화면 · 글 속 화면 링크(#view=키) */
export type PetOpenTarget =
  { kind: "secretary" } | { kind: "staff"; staffId: string; tab?: "approvals" } | { kind: "app" } | { kind: "link"; key: string };

/** 열 곳 → 본 창에 보내는 onFocus 값 (앱 첫 화면이면 없음) */
export const petOpenFocus = (target: PetOpenTarget): string | undefined => {
  if (target.kind === "secretary") return SECRETARY_PAGE_FOCUS;
  if (target.kind === "link") return `${LINK_FOCUS_PREFIX}${target.key}`;
  if (target.kind !== "staff") return undefined;
  return target.tab === "approvals" ? `${APPROVALS_FOCUS_PREFIX}${target.staffId}` : target.staffId;
};

/** 캐릭터 창·펼침 창 preload가 주는 통로 (window.officePet). 사무실 API는 읽기·비서에게 말하기만 window.office로 준다 */
export interface OfficePetApi {
  /** 이 창이 캐릭터('pet')인지 펼침 창('panel')인지 */
  view: "pet" | "panel";
  /** 펼침 창이 운영체제 유리 창인지 (main/petPlatform petPanelGlass) — 그러면 판을 반투명으로 칠해 바탕화면이 비친다 */
  hasGlass: boolean;
  /** 캐릭터·말풍선 위에 마우스가 있으면 true — 나머지 투명한 곳은 클릭이 뒤 창으로 지나간다 */
  setInteractive(isOn: boolean): void;
  dragStart(): void;
  /** 누른 곳에서 움직인 화면 거리 */
  dragMove(dx: number, dy: number): void;
  dragEnd(): void;
  togglePanel(): void;
  closePanel(): void;
  /** 펼침 창 내용이 바라는 높이(px) — 창을 내용에 맞춰 줄인다 (최소~최대 안) */
  setPanelHeight(height: number): void;
  openApp(target: PetOpenTarget): void;
  decide(approvalId: string, allow: boolean): Promise<PetDecideResult>;
  /** 질문에 답하기·넘기기 (펼침 창에 알맞은 질문만 — checkPetAnswer·checkPetQuestion) */
  answer(
    approvalId: string,
    answers: Record<string, string>,
  ): Promise<PetAnswerResult>;
  skip(approvalId: string): Promise<PetAnswerResult>;
  /** ⋯ 메뉴: 앞으로 자동 승인(확인 창은 main) · 그 직원 일 멈추기 */
  approveAlways(approvalId: string): Promise<PetAlwaysResult>;
  stopWork(staffId: string): Promise<PetStopResult>;
  /** 캐릭터 숨기기 (설정의 "바탕화면 비서 캐릭터 보이기"를 끈다 — 트레이·설정에서 다시 불러온다) */
  hide(): void;
  /** 펼침 창이 보일 때마다 (입력창에 포커스를 준다) */
  onPanelShown(cb: () => void): () => void;
  /** 펼침 창이 열리고 닫힐 때마다 (캐릭터 창이 받는다 — 창을 보고 있는 동안 끝난 일은 ✓ 배지에 쌓지 않는다) */
  onPanelVisible(cb: (isVisible: boolean) => void): () => void;
  /** 캐릭터가 창의 어느 쪽에 서는지 (옮기거나 화면이 바뀔 때마다) */
  onAlign(cb: (align: PetAlign) => void): () => void;
  /** 펼침 창에서 결재·질문을 처리한 결과 표정 (캐릭터 창이 받는다 — outcomeFace) */
  onFace(cb: (face: PetFlashFace) => void): () => void;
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
}

/** 펼침 창 처리 결과 → 캐릭터 표정: 해내면 기쁨, 못 하면 걱정. 이미 처리됨·다른 곳에서 처리 중은 실패가 아니라서 표정 없음 */
export const outcomeFace = (
  r: PetDecideResult | PetAnswerResult,
): PetFlashFace | null =>
  r === "done" ? "happy" : r === "busy" || r === "already" ? null : "worried"; // 막힘(blocked)도 못 한 것이라 걱정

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

// ── 펼침 창 대화 흐름 (docs/design/desktop-secretary/README.md "대화 흐름·윈도우 배치 추가 시안") ──────────────
// 상대(비서·직원·대화방)를 고르고, 그 상대의 메시지와 결재·질문·완료 카드를 시간순으로 한 줄에 섞는다

/** 펼침 창에서 말을 거는 상대. room ''은 전체 방, 팀 id는 팀 방, 'lab:<랩 id>'는 랩 방 (shared/chatRooms.ts) */
export type PetTarget =
  | { kind: "secretary" }
  | { kind: "staff"; staffId: string }
  | { kind: "room"; room: string };
export const PET_SECRETARY: PetTarget = { kind: "secretary" };
export const petTargetKey = (t: PetTarget) =>
  t.kind === "secretary"
    ? "secretary"
    : t.kind === "staff"
      ? `staff:${t.staffId}`
      : `room:${t.room}`;

export interface PetTargetOption {
  target: PetTarget;
  /** 전체 방은 이름이 없다 — 화면이 번역한 이름을 쓴다 */
  name: string;
  /** 대화방이면 참여 직원 id (그 방 직원의 결재를 함께 보여 준다) */
  memberIds?: string[];
}

/** 고를 수 있는 상대: 비서 → 고용 직원 → 대화방(전체 방 · 팀 방 · 랩 방 · 여러 팀·프로젝트 단체방 — 앱 단체방 탭과 같은 순서) */
export function petTargets(s: { staff: Staff[]; teams: Team[]; labs: Lab[]; chatGroups?: ChatGroup[] }): {
  secretary: PetTargetOption;
  staff: PetTargetOption[];
  rooms: PetTargetOption[];
} {
  const hired = s.staff.filter((x) => x.kind === "hired");
  const rooms: PetTargetOption[] = [
    {
      target: { kind: "room", room: "" },
      name: "",
      memberIds: hired.map((x) => x.id),
    },
    ...roomTeams(s.teams).map((tm) => ({
      target: { kind: "room", room: tm.id } as PetTarget,
      name: tm.name,
      memberIds: roomMembers(tm, hired).map((x) => x.id),
    })),
    ...roomLabs(s.labs).map((lb) => ({
      target: { kind: "room", room: labRoomId(lb.id) } as PetTarget,
      name: lb.name,
      memberIds: labRoomMembers(lb, hired).map((x) => x.id),
    })),
    ...(s.chatGroups ?? []).map((g) => ({
      target: { kind: "room", room: groupRoomId(g.id) } as PetTarget,
      name: g.name,
      memberIds: groupRoomMembers(
        {
          teams: roomTeams(s.teams).filter((tm) => g.teamIds.includes(tm.id)),
          labs: roomLabs(s.labs).filter((lb) => g.labIds.includes(lb.id)),
        },
        hired,
      ).map((x) => x.id),
    })),
  ];
  return {
    secretary: { target: PET_SECRETARY, name: "" },
    staff: hired.map((x) => ({
      target: { kind: "staff", staffId: x.id },
      name: x.name,
    })),
    rooms,
  };
}

/** 지금 상대를 목록에서 찾는다 — 그 사이 직원을 내보냈거나 방이 없어졌으면 비서로 돌아간다 */
export function findPetTarget(
  target: PetTarget,
  list: ReturnType<typeof petTargets>,
): PetTargetOption {
  const key = petTargetKey(target);
  return (
    [...list.staff, ...list.rooms].find(
      (o) => petTargetKey(o.target) === key,
    ) ?? list.secretary
  );
}

/** 지금 일하는(맡긴 일을 기다리는 포함) 고용 직원 수 (머리줄 "작업 중 N명" · 캐릭터 업무 말풍선) */
const hiredWorking = (staff: Staff[]) => staff.filter((s) => s.kind === "hired" && isShownWorking(s));
/** '작업 중 N명' — 지금 일하는 고용 직원만 (칩에 마우스를 올리면 보이는 이름 목록과 같은 기준) */
export const petWorkingCount = (staff: Staff[]) => hiredWorking(staff).length;
export const petWorkingNames = (staff: Staff[]) => hiredWorking(staff).map((s) => s.name);
/** 맡긴 일(팀원 일·백그라운드 작업)을 기다리는 직원 수 — '작업 중 N명'에도 들어간다 */
export const petAwaitingCount = (staff: Staff[]) =>
  staff.filter((s) => s.kind === "hired" && isAwaitingTeam(s)).length;

/** 대화 흐름 한 줄. at(발생 시각)으로 줄 세운다 */
export type PetFeedItem =
  | {
      kind: "message";
      key: string;
      at: number;
      isMine: boolean;
      author?: string;
      text: string;
      isMarkdown: boolean;
      isError?: boolean;
      hasCard?: boolean;
      /** 대화방 글이면 원본 — 답장 인용·처리 상태·반응·첨부를 본 창과 같은 데이터로 그린다 */
      chat?: ChatMessage;
      /** 비서에게 보낸 내 질문의 메시지 id — 차례를 기다리는 동안 '차례 기다림 · n번째'를 붙인다 */
      secretaryMsgId?: number;
      /** 취소한 말 · 단계 카드 */
      isCanceled?: boolean;
      /** 비서에게 끼어들어 답을 멈춘 질문 */
      isStopped?: boolean;
      steps?: WorkSteps;
    }
  | { kind: "approval"; key: string; at: number; approval: PetApproval }
  | {
      kind: "done";
      key: string;
      at: number;
      staffId: string;
      staffName: string;
      summary: string;
    }
  | { kind: "auto"; key: string; at: number; handled: AutoHandled };

/** 시간순으로 섞는다 (같은 시각이면 넣은 순서 그대로) */
export const mergeFeed = (...lists: PetFeedItem[][]) =>
  lists
    .flat()
    .map((item, i) => ({ item, i }))
    .sort((a, b) => a.item.at - b.item.at || a.i - b.i)
    .map((x) => x.item);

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

/** 비서 대화에 섞을 완료 카드: 직원이 올린 완료 보고(단체방 글 중 reportKindOf 'final' — 중간 보고·답은 뺀다). 인사·중간 글·첨부는 빼고 최근 것만 */
export const DONE_RECENT_MS = 24 * 60 * 60_000;
const DONE_RECENT_MAX = 5;
export function doneFromChat(
  chat: ChatMessage[],
  staff: Staff[],
  now: number,
): PetFeedItem[] {
  const hired = new Map(
    staff.filter((s) => s.kind === "hired").map((s) => [s.id, s]),
  );
  return chat
    .filter(
      (m) =>
        reportKindOf(m) === "final" &&
        !m.approval &&
        hired.has(m.from) &&
        m.ts > now - DONE_RECENT_MS,
    )
    .slice(-DONE_RECENT_MAX)
    .map((m) => ({
      kind: "done",
      key: `done:chat:${m.id}`,
      at: m.ts,
      staffId: m.from,
      staffName: hired.get(m.from)!.name,
      summary: summaryLine(m.text),
    }));
}

/** 직원 대화: 지시·답은 말풍선, 업무가 끝난 기록(result)은 바로 앞 답을 요약한 완료 카드 */
export function staffFeed(
  logs: LogEntry[],
  staffName: string,
  max: number,
  staff?: Pick<Staff, "id" | "liveSteps">,
): PetFeedItem[] {
  const out: PetFeedItem[] = [];
  let lastReply = "";
  // 단계 카드는 앱의 직원 패널과 같은 규칙으로 (일마다 최신 하나, 진행 중이면 맨 아래)
  const { rows, live } = staff ? logSteps(logs, staff) : { rows: logs, live: null };
  for (const l of live ? [...rows, live] : rows) {
    if (l.steps)
      out.push({ kind: "message", key: `log:${l.id}`, at: l.ts, isMine: false, text: l.text, isMarkdown: false, steps: l.steps });
    else if (l.type === "instruction") {
      // 다른 팀원이 보낸 지시·도움 요청은 내 말이 아니다 — 직원 창처럼 상대 쪽에 이름을 붙인다
      const teammate = teammateOf(l.text);
      out.push({
        kind: "message",
        key: `log:${l.id}`,
        at: l.ts,
        isMine: !teammate,
        ...(teammate ? { author: teammate } : {}),
        text: l.text,
        isMarkdown: false,
        isCanceled: l.isCanceled,
      });
    } else if (l.type === "reply") {
      lastReply = l.text;
      out.push({
        kind: "message",
        key: `log:${l.id}`,
        at: l.ts,
        isMine: false,
        text: l.text,
        isMarkdown: true,
      });
    } else if (l.type === "result") {
      out.push({
        kind: "done",
        key: `done:log:${l.id}`,
        at: l.ts,
        staffId: l.staffId,
        staffName,
        summary: summaryLine(lastReply),
      });
      lastReply = "";
    }
  }
  return out.slice(-max);
}

/** 대화방 글: 내 글은 오른쪽, 직원 글은 이름과 함께. 결재 메시지는 결재 카드가 대신 보여 준다 */
export function roomFeed(
  chat: ChatMessage[],
  room: string,
  nameOf: (id: string) => string,
  max: number,
  staff: readonly Pick<Staff, "id" | "liveSteps">[] = [],
): PetFeedItem[] {
  const { rows, live } = chatSteps(
    chat.filter((m) => (m.room ?? "") === room && !m.approval),
    staff,
    { room },
    (m) => m,
    (m, ts) => ({ ...m, ts }),
    (m) => m.ts,
  );
  return [...rows, ...live]
    .slice(-max)
    .map((m) => ({
      kind: "message",
      key: `chat:${m.id}`,
      at: m.ts,
      isMine: m.from === "me",
      author: m.from === "me" ? undefined : nameOf(m.from),
      text: m.text,
      isMarkdown: m.from !== "me",
      chat: m,
      steps: m.steps,
    }));
}

/** 상대에 맞는 결재: 비서는 전부, 직원은 그 직원 것, 대화방은 방 참여 직원 것 */
export function targetApprovals(
  option: PetTargetOption,
  approvals: PetApproval[],
): PetApproval[] {
  const t = option.target;
  if (t.kind === "secretary") return approvals;
  if (t.kind === "staff")
    return approvals.filter((a) => a.staffId === t.staffId);
  const ids = new Set(option.memberIds ?? []);
  return approvals.filter((a) => ids.has(a.staffId));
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

// ── 펼침 창 탭·카드 더미 (docs/audit/pet-panel-tabs-design-park.md §3 · 시안 docs/design-refresh/secretary-window/mix.html) ──────────────
// 펼침 창을 아래 탭 3개(묻기·맡기기·결재)로 나누고, 결재 탭은 결재·질문·끝난 일을 카드 더미로 한 장씩 보여 준다.
// '나중에'·'확인'은 창 안 상태(React)로만 두고 서버·저장소에는 쓰지 않는다 — 창을 다시 그리면 원래 순서

/** 펼침 창 아래 탭 */
export type PetTab = "ask" | "work" | "approvals";
export const PET_TABS: readonly PetTab[] = ["ask", "work", "approvals"];

/** 더미 한 장: 결재(승인·반려) · 질문(답하기) — 키는 결재 id, 끝난 일 — 키는 완료 줄 key */
export type PetCard =
  | { kind: "approval" | "question"; key: string; at: number; approval: PetApproval }
  | Extract<PetFeedItem, { kind: "done" }>;

/** 더미 순서: 결재·질문은 오래된 순, 끝난 일은 그 뒤(오래된 순). '나중에' 누른 카드(later, 누른 순)는 맨 아래로 */
export function buildDeck(
  approvals: readonly PetApproval[],
  dones: readonly Extract<PetFeedItem, { kind: "done" }>[],
  later: readonly string[],
): PetCard[] {
  const byAt = <T extends { at: number }>(list: T[]) =>
    list
      .map((x, i) => ({ x, i }))
      .sort((a, b) => a.x.at - b.x.at || a.i - b.i)
      .map((v) => v.x);
  const cards: PetCard[] = [
    ...byAt(
      approvals.map((a) => ({
        kind: a.questions?.length ? ("question" as const) : ("approval" as const),
        key: a.id,
        at: a.createdAt,
        approval: a,
      })),
    ),
    ...byAt([...dones]),
  ];
  const rank = new Map(later.map((k, i) => [k, i]));
  return [
    ...cards.filter((c) => !rank.has(c.key)),
    ...cards
      .filter((c) => rank.has(c.key))
      .sort((a, b) => rank.get(a.key)! - rank.get(b.key)!),
  ];
}

/** '나중에': later 맨 뒤에 넣는다 (이미 있으면 빼고 다시 맨 뒤 — 더미 맨 아래로) */
export const deferCard = (later: readonly string[], key: string): string[] => [
  ...later.filter((k) => k !== key),
  key,
];

/** 더미에서 사라진(처리된) 카드 key를 later에서 뺀다. 그대로면 같은 배열을 돌려준다(React 상태가 다시 그리지 않게) */
export function pruneLater(
  later: string[],
  deck: readonly PetCard[],
): string[] {
  const keys = new Set(deck.map((c) => c.key));
  const kept = later.filter((k) => keys.has(k));
  return kept.length === later.length ? later : kept;
}

/** 결재 탭으로 저절로 옮길지: 새 결재·질문이 생겼고(끝난 일만 새로 온 건 아님), 입력칸에 쓰는 중이 아니며, 이미 결재 탭이 아닐 때.
 * prevKeys가 null이면 처음 받은 것 — 기준만 잡고 옮기지 않는다 */
export function shouldJumpToApprovals(s: {
  prevKeys: ReadonlySet<string> | null;
  next: readonly PetCard[];
  tab: PetTab;
  isTyping: boolean;
}): boolean {
  if (!s.prevKeys || s.tab === "approvals" || s.isTyping) return false;
  return s.next.some((c) => c.kind !== "done" && !s.prevKeys!.has(c.key));
}

/** 결재 탭 배지 숫자 = 더미 장수(결재 + 질문 + 끝난 일). 0이면 배지를 숨긴다 */
export const petTabBadge = (deck: readonly PetCard[]) => deck.length;

/** '지금 하는 일' 목록: 지금 일하는 고용 직원 (머리줄 '일하는 중 N'과 같은 기준) */
export const petWorkingStaff = (staff: Staff[]) => hiredWorking(staff);
