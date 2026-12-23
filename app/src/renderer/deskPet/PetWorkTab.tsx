import { useMemo, useState } from "react";
import { ChevronDownIcon, MessagesSquareIcon } from "lucide-react";
import { JumpToBottom, useStickToBottom } from "@/components/stick-to-bottom";
import { cn } from "@/lib/utils";
import { isShownWorking } from "@shared/delegation";
import type { ChatMessage, Staff } from "@shared/types";
import {
  petTargetKey,
  petWorkingStaff,
  roomFeed,
  staffFeed,
  type PetFeedItem,
  type PetTarget,
  type PetTargetOption,
  type petTargets,
} from "@shared/deskPet";
import { t } from "@shared/i18n";
import { Face } from "@/features/today/parts";
import { RECENT_MAX, optionName } from "./parts/common";
import { useStaffLogs, type ApprovalActions } from "./parts/hooks";
import { FeedRow } from "./parts/FeedRow";
import { PetComposer } from "./parts/PetComposer";

// 맡기기 탭 (시안 mix.html #M data-pane="work"): 직원 얼굴 격자 + '대화방' 줄에서 상대를 고르고 → 입력칸 → '지금 하는 일' 목록
//   → 고른 직원·방의 '최근 대화'(접이식 — 예전 펼침 창의 상대별 최근 대화를 그대로 둔다)
// 비서는 묻기 탭에서. 보내기는 예전과 같은 처리 함수(instruct·sendChat)라 기록이 앱에도 남는다

/** 얼굴 옆 상태 점: 앱 대시보드 직원 줄과 같은 색 규칙 */
const dotClass = (s: Staff) =>
  isShownWorking(s)
    ? "bg-(--ok)"
    : s.status === "error"
      ? "bg-(--err)"
      : s.status === "waiting" || s.approvals.length
        ? "bg-(--wait)"
        : "bg-(--status-idle)";

export function PetWorkTab({
  isActive,
  shownCount,
  targets,
  option,
  onPick,
  staff,
  chat,
  reloadChat,
  actions,
  hasStaff,
}: {
  isActive: boolean;
  shownCount: number;
  targets: ReturnType<typeof petTargets>;
  /** 지금 고른 상대 (직원 또는 대화방 — 고른 적 없으면 첫 직원) */
  option: PetTargetOption;
  onPick: (t: PetTarget) => void;
  staff: Staff[];
  chat: ChatMessage[];
  reloadChat: () => void;
  actions: ApprovalActions;
  hasStaff: (id: string) => boolean;
}) {
  const current = option.target;
  const currentKey = petTargetKey(current);
  const currentStaff =
    current.kind === "staff"
      ? staff.find((s) => s.id === current.staffId)
      : undefined;
  const [isRecentOpen, setRecentOpen] = useState(false);
  const { logs, reload: reloadLogs } = useStaffLogs(
    currentStaff?.id,
    `${currentStaff?.status}:${currentStaff?.unreadReports ?? 0}:${currentStaff?.approvals.length ?? 0}:${shownCount}`,
    currentStaff?.status === "working",
  );

  // 최근 대화: 고른 직원의 오늘 기록 또는 대화방 글. 결재·질문은 결재 탭 더미에 모아 두어 여기 섞지 않는다
  const feed = useMemo<PetFeedItem[]>(() => {
    if (current.kind === "staff")
      return staffFeed(logs, currentStaff?.name ?? "", RECENT_MAX * 2, currentStaff);
    if (current.kind === "room")
      return roomFeed(
        chat,
        current.room,
        (id) =>
          staff.find((s) => s.id === id)?.name ?? t("common.formerStaff"),
        RECENT_MAX * 2,
        staff,
      );
    return [];
  }, [current, currentStaff, logs, chat, staff]);

  const scroll = useStickToBottom(
    feed,
    (i) => i.key,
    `${currentKey}:${shownCount}:${isRecentOpen}:${isActive}`,
  );

  const send = useMemo(() => {
    // 실패는 입력창(SecretaryComposer)이 받아 쓴 내용을 되돌리고 안내한다
    if (current.kind === "staff")
      return (text: string) =>
        window.office.instruct(current.staffId, text).finally(reloadLogs);
    if (current.kind === "room")
      return (text: string) =>
        // 직원 한 명에게 보낼 때처럼 일하는 직원에게는 하던 일이 끝나면 전한다 (끼어들기는 앱 대화방에서)
        window.office
          .sendChat(text, undefined, current.room || undefined, "wait")
          .finally(reloadChat);
    return undefined;
  }, [current, reloadLogs, reloadChat]);

  const pick = (next: PetTarget) => {
    onPick(next);
    requestAnimationFrame(() =>
      document
        .querySelector<HTMLTextAreaElement>("#pet-tab-work .pet-composer textarea")
        ?.focus(),
    );
  };

  const name = optionName(option);
  const placeholder =
    current.kind === "staff"
      ? t("deskPet.placeholderStaff", { name })
      : t("deskPet.placeholderRoom", { name });
  const busyLine =
    currentStaff?.status === "working"
      ? `${currentStaff.name} · ${currentStaff.activity || t("deskPet.workingNow")}`
      : "";
  const working = petWorkingStaff(staff);
  const label = "text-muted-foreground m-0 text-xs font-semibold";

  return (
    <div
      id="pet-tab-work"
      role="tabpanel"
      aria-label={t("deskPet.tab.work")}
      hidden={!isActive}
      className={cn("absolute inset-0", isActive ? "block" : "hidden")}
    >
      <div data-pet-scroll className="h-full overflow-y-auto">
        <div data-pet-content className="flex min-w-0 flex-col gap-2.5 px-4 pt-[calc(var(--head-h,0px)+12px)] pb-[calc(var(--tabs-h,0px)+12px)]">
          <p className={label}>{t("deskPet.work.who")}</p>
          {targets.staff.length > 0 ? (
            <div
              role="group"
              aria-label={t("deskPet.groupStaff")}
              className="grid grid-cols-4 gap-1.5"
            >
              {targets.staff.map((o) => {
                const key = petTargetKey(o.target);
                const s = staff.find(
                  (x) => o.target.kind === "staff" && x.id === o.target.staffId,
                );
                const isOn = key === currentKey;
                const status = s ? t(`status.${s.status}`) : "";
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={isOn}
                    aria-label={`${o.name} · ${status}`}
                    title={`${o.name} · ${s?.role ?? ""} · ${status}`}
                    onClick={() => pick(o.target)}
                    className={cn(
                      "focus-visible:outline-(--focus) flex min-w-0 flex-col items-center gap-1 rounded-(--r-in) border border-(--line) bg-(--surface) px-1 py-2 text-xs outline-none hover:bg-(--fill) focus-visible:outline-3 focus-visible:outline-solid",
                      isOn && "border-primary ring-primary/30 font-semibold ring-2",
                    )}
                  >
                    <span className="relative">
                      <Face staff={s} size={28} />
                      {s && (
                        <span
                          aria-hidden
                          className={cn(
                            "absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full ring-2 ring-(--surface)",
                            dotClass(s),
                          )}
                        />
                      )}
                    </span>
                    <span className="w-full truncate text-center">{o.name}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="text-muted-foreground m-0 text-xs">{t("deskPet.work.noStaff")}</p>
          )}
          {/* 대화방 줄: 예전 상대 고르기(TargetPicker)의 '대화방' 묶음 — 같은 petTargets().rooms */}
          <div
            role="group"
            aria-label={t("deskPet.work.rooms")}
            className="-mx-4 flex items-center gap-1.5 overflow-x-auto px-4 [scrollbar-width:none]"
          >
            <span className={cn(label, "flex shrink-0 items-center gap-1")}>
              <MessagesSquareIcon aria-hidden className="size-3.5" />
              {t("deskPet.work.rooms")}
            </span>
            {targets.rooms.map((o) => {
              const key = petTargetKey(o.target);
              const isOn = key === currentKey;
              return (
                <button
                  key={key}
                  type="button"
                  data-slot="chip"
                  aria-pressed={isOn}
                  onClick={() => pick(o.target)}
                  className={cn(
                    "focus-visible:outline-(--focus) inline-flex h-7 max-w-40 shrink-0 items-center rounded-full px-3 text-xs outline-none focus-visible:outline-3 focus-visible:outline-solid",
                    isOn
                      ? "bg-(--sel) text-(--primary-press) font-semibold"
                      : "bg-(--fill) hover:bg-(--fill-hover)",
                  )}
                >
                  <span className="truncate">{optionName(o)}</span>
                </button>
              );
            })}
          </div>
          <PetComposer
            key={currentKey}
            placeholder={placeholder}
            onSubmit={send}
            onSent={() => {
              // 보낸 뒤 답이 보이게 최근 대화를 펼친다
              setRecentOpen(true);
              scroll.scrollToBottom();
            }}
          />
          {busyLine && (
            <p className="text-muted-foreground m-0 text-xs" role="status">{busyLine}</p>
          )}

          <section aria-label={t("deskPet.work.now")} className="flex flex-col gap-1.5 pt-1">
            <h3 className={label}>{t("deskPet.work.now")}</h3>
            {working.length === 0 ? (
              <p className="text-muted-foreground m-0 text-xs">{t("deskPet.work.nowEmpty")}</p>
            ) : (
              working.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => pick({ kind: "staff", staffId: s.id })}
                  className="focus-visible:outline-(--focus) flex min-w-0 items-center gap-2 rounded-(--r-in) border border-(--line) bg-(--surface) px-3 py-2 text-left outline-none hover:bg-(--fill) focus-visible:outline-3 focus-visible:outline-solid"
                >
                  <Face staff={s} size={20} />
                  <span className="min-w-0 flex-1 truncate">
                    <b className="font-semibold">{s.name}</b> · {s.activity || t("deskPet.workingNow")}
                  </span>
                </button>
              ))
            )}
          </section>

          <details
            open={isRecentOpen}
            onToggle={(e) => setRecentOpen(e.currentTarget.open)}
            className="group min-w-0"
          >
            <summary className="text-muted-foreground flex min-h-9 cursor-pointer list-none items-center gap-2 text-[13px] font-semibold [&::-webkit-details-marker]:hidden">
              <span className="text-foreground inline-flex h-[22px] min-w-0 items-center rounded-full bg-(--fill) px-2.5 text-xs">
                <span className="truncate">
                  {t("v3desk.pet.recent")} · {name}
                </span>
              </span>
              <ChevronDownIcon
                aria-hidden
                className="ml-auto size-4 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none"
              />
            </summary>
            <div className="relative">
              <div
                ref={scroll.ref}
                onScroll={scroll.onScroll}
                className="max-h-64 overflow-y-auto"
                aria-label={t("deskPet.recent")}
                role="log"
              >
                <div ref={scroll.contentRef} className="flex flex-col gap-3 py-2">
                  {feed.length === 0 && (
                    <p className="text-muted-foreground m-0">
                      {current.kind === "staff"
                        ? t("deskPet.emptyStaff", { name })
                        : t("deskPet.emptyRoom")}
                    </p>
                  )}
                  {feed.map((item) => (
                    <FeedRow key={item.key} item={item} actions={actions} hasStaff={hasStaff} />
                  ))}
                </div>
              </div>
              <JumpToBottom
                isNear={scroll.isNear}
                unread={scroll.unread}
                onClick={() => scroll.scrollToBottom(true)}
              />
            </div>
          </details>
        </div>
      </div>
    </div>
  );
}
