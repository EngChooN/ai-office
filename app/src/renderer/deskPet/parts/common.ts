import { doneFromChat, type PetApproval, type PetFeedItem, type PetOpenTarget, type PetTargetOption } from "@shared/deskPet";
import type { ChatMessage, LogEntry, Staff } from "@shared/types";
import { t } from "@shared/i18n";
import { approvalHeadline } from "@shared/approvalEffect";

// 펼침 창 부품들이 함께 쓰는 통로·상수·작은 계산 (PetPanel.tsx에서 옮김)

export const pet = () => window.officePet!;
export const open = (target: PetOpenTarget) => pet().openApp(target);
export const RECENT_MAX = 20;
export const NO_LOGS: LogEntry[] = [];
/** 직원이 일하는 동안 대화를 다시 읽는 간격 (중간 답도 보이게) */
export const STAFF_REFRESH_MS = 4000;
/** '새로 끝난 일'에 줄로 보여 줄 수 (나머지는 건수로만) */
export const DONE_ROWS = 3;

export const titleOf = (a: PetApproval) =>
  `${a.staffName} · ${approvalHeadline(a)}`;
export const optionName = (o: PetTargetOption) =>
  o.target.kind === "secretary"
    ? t("secretary.name")
    : o.target.kind === "room" && !o.target.room
      ? t("chat.room.all")
      : o.name;

export type PetDone = Extract<PetFeedItem, { kind: "done" }>;

/** 새로 끝난 일: 최근 하루 보고 중 아직 앱에서 안 읽은 직원 것 (안 읽은 보고 수 — main이 보고마다 올리고 앱에서 열면 지운다). 새것이 앞 */
export function newDone(chat: ChatMessage[], staff: Staff[]): PetDone[] {
  const unread = new Set(
    staff.filter((s) => (s.unreadReports ?? 0) > 0).map((s) => s.id),
  );
  if (!unread.size) return [];
  return doneFromChat(chat, staff, Date.now())
    .flatMap((i) => (i.kind === "done" && unread.has(i.staffId) ? [i] : []))
    .reverse();
}
