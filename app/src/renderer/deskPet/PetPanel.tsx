import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDownIcon, XIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { JumpToBottom, useStickToBottom } from "@/components/stick-to-bottom";
import { cn } from "@/lib/utils";
import { trayPlace } from "@/lib/platform";
import { useOffice } from "@/store";
import { SecretaryComposer } from "@/features/secretary/SecretaryChat";
import { SecretaryFace } from "@/features/secretary/SecretaryFace";
import { EMPTY_SECRETARY } from "@shared/types";
import {
  doneFromChat,
  findPetTarget,
  mergeFeed,
  PET_SECRETARY,
  petApprovals,
  petTargetKey,
  petTargets,
  petWorkingCount,
  petWorkingNames,
  recentAuto,
  roomFeed,
  staffFeed,
  type PetFeedItem,
  type PetOpenTarget,
  type PetTarget,
} from "@shared/deskPet";
import { t } from "@shared/i18n";
import { DONE_ROWS, RECENT_MAX, newDone, open, optionName, pet } from "./parts/common";
import { useApprovalActions, useAutoLog, useChat, useStaffLogs } from "./parts/hooks";
import { ApprovalCard } from "./parts/ApprovalCard";
import { DoneRow } from "./parts/DoneRow";
import { FeedRow } from "./parts/FeedRow";
import { TargetPicker } from "./parts/TargetPicker";

// 펼침 창 (시안 report/a/desktop.js 'pet-panel', dev-plan desktop ③): 폭 360 · 위에서 아래로
//   머리(비서 · 자동 승인 배지) → 확인 필요(줄마다 영향 한 줄 + 반려/승인 — 승인은 보조색) → 새로 끝난 일 n건 + 결과 열기
//   → '누구에게 말할까요?' 고르기 + 입력 + 보내기 → '최근 대화' 접기 → 캐릭터 숨기기 / AI Office 열기
// 최근 대화는 상대의 메시지와 완료·자동 승인 기록을 시간순으로 섞는다 (섞는 규칙은 shared/deskPet.ts mergeFeed·staffFeed·roomFeed·doneFromChat)
// 직원·대화방에는 앱과 같은 처리 함수(instruct·sendChat)로 보내 기록이 앱에도 남는다. 바꾸는 일(비서 확인 카드)은 앱의 비서 화면으로 넘긴다.
// 결재 승인·반려와 직원 질문 답하기는 여기서 바로 (pet:decide·pet:answer — 너무 길거나 복잡한 질문은 fitsPetPanel로 걸러 앱에서 열기)
// 부품(결재 카드·피드 줄·상대 고르기·상태 훅)은 ./parts에 있다

export function PetPanel() {
  const secretary = useOffice((s) => s.secretary ?? EMPTY_SECRETARY);
  const isAuto = useOffice((s) => s.autoApprove.isActive);
  const staff = useOffice((s) => s.staff);
  const teams = useOffice((s) => s.teams);
  const labs = useOffice((s) => s.labs);
  const chatGroups = useOffice((s) => s.chatGroups);
  const approvals = useMemo(() => petApprovals(staff), [staff]);
  const targets = useMemo(
    // 빠른 대화 임시 직원은 말 걸 상대 목록에 넣지 않는다
    () => petTargets({ staff: staff.filter((x) => !x.isQuick), teams, labs, chatGroups }),
    [staff, teams, labs, chatGroups],
  );
  const [target, setTarget] = useState<PetTarget>(PET_SECRETARY);
  const option = findPetTarget(target, targets);
  const current = option.target;
  const currentKey = petTargetKey(current);
  const currentStaff =
    current.kind === "staff"
      ? staff.find((s) => s.id === current.staffId)
      : undefined;
  const workingCount = petWorkingCount(staff);
  // 창을 열 때마다 올라가는 번호 — 대화 끝(최근 메시지)으로 다시 내려간다
  const [shownCount, setShownCount] = useState(0);
  const [isPickerOpen, setPickerOpen] = useState(false);
  const [isRecentOpen, setRecentOpen] = useState(false);

  const autoLog = useAutoLog();
  const actions = useApprovalActions(approvals);
  const { chat, reload: reloadChat } = useChat(staff, shownCount);
  const { logs, reload: reloadLogs } = useStaffLogs(
    currentStaff?.id,
    `${currentStaff?.status}:${currentStaff?.unreadReports ?? 0}:${currentStaff?.approvals.length ?? 0}:${shownCount}`,
    currentStaff?.status === "working",
  );
  const done = useMemo(() => newDone(chat, staff), [chat, staff]);

  useEffect(() => {
    // 열 때마다 입력창에 바로 적을 수 있게
    const off = pet().onPanelShown(() => {
      setShownCount((n) => n + 1);
      setPickerOpen(false);
      document
        .querySelector<HTMLTextAreaElement>(".pet-composer textarea")
        ?.focus();
    });
    return off;
  }, []);
  // 창 높이를 내용에 맞춘다(시안 desktop pet-panel) — 머리·아래 줄 + 스크롤 칸 안 내용. 최대를 넘으면 main이 자르고 안에서 스크롤
  const rootRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = rootRef.current;
    const scrollEl = scrollRef.current;
    const content = contentRef.current;
    if (!root || !scrollEl || !content) return;
    let last = 0;
    const report = () => {
      const want = root.offsetHeight - scrollEl.clientHeight + content.offsetHeight;
      if (Math.abs(want - last) < 2) return;
      last = want;
      pet().setPanelHeight(want);
    };
    const ro = new ResizeObserver(report);
    ro.observe(root);
    ro.observe(content);
    report();
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      pet().closePanel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // 최근 대화: 상대의 메시지 (+ 비서는 최근 완료·자동 승인 기록). 결재·질문은 위 '확인 필요'에 모아 두어 여기 섞지 않는다
  const feed = useMemo<PetFeedItem[]>(() => {
    if (current.kind === "staff")
      return staffFeed(logs, currentStaff?.name ?? "", RECENT_MAX * 2);
    if (current.kind === "room")
      return roomFeed(
        chat,
        current.room,
        (id) =>
          staff.find((s) => s.id === id)?.name ?? t("common.formerStaff"),
        RECENT_MAX * 2,
      );
    const now = Date.now();
    const messages: PetFeedItem[] = secretary.messages
      .slice(-RECENT_MAX)
      .map((m) => ({
        kind: "message",
        key: `sec:${m.id}`,
        at: m.ts,
        isMine: m.role === "me",
        text: m.text,
        isMarkdown: m.role !== "me",
        isError: m.isError,
        hasCard: !!m.card || !!m.approvalIds,
        secretaryMsgId: m.role === "me" ? m.id : undefined,
      }));
    const autos: PetFeedItem[] = recentAuto(autoLog, now).map((h) => ({
      kind: "auto",
      key: `auto:${h.id}`,
      at: h.at,
      handled: h,
    }));
    return mergeFeed(messages, doneFromChat(chat, staff, now), autos);
  }, [current, currentStaff?.name, logs, chat, staff, secretary.messages, autoLog]);

  const scroll = useStickToBottom(
    feed,
    (i) => i.key,
    `${currentKey}:${shownCount}:${isRecentOpen}`,
  );

  const pick = (next: PetTarget) => {
    setTarget(next);
    setPickerOpen(false);
    requestAnimationFrame(() =>
      document
        .querySelector<HTMLTextAreaElement>(".pet-composer textarea")
        ?.focus(),
    );
  };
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

  const name = optionName(option);
  const placeholder =
    current.kind === "secretary"
      ? t("deskPet.placeholder")
      : current.kind === "staff"
        ? t("deskPet.placeholderStaff", { name })
        : t("deskPet.placeholderRoom", { name });
  const busyLine =
    current.kind === "secretary"
      ? secretary.isBusy
        ? secretary.activity || t("deskPet.thinking")
        : ""
      : currentStaff?.status === "working"
        ? `${currentStaff.name} · ${currentStaff.activity || t("deskPet.workingNow")}`
        : "";
  const openTarget: PetOpenTarget =
    current.kind === "secretary"
      ? { kind: "secretary" }
      : current.kind === "staff"
        ? { kind: "staff", staffId: current.staffId }
        : { kind: "app" };
  const workingNames = petWorkingNames(staff);
  const hasStaff = (id: string) => staff.some((s) => s.id === id);
  const section = "flex min-w-0 flex-col gap-2 border-b border-(--line) px-4 py-3";
  const heading = "m-0 flex flex-wrap items-center justify-between gap-2 text-sm leading-5 font-semibold";

  return (
    <div ref={rootRef} className="pet-panel bg-(--surface) text-foreground relative flex h-screen flex-col text-sm leading-5">
      <header className="flex items-center gap-2 border-b border-(--line) px-4 py-2.5 [-webkit-app-region:drag]">
        <SecretaryFace className="size-7 shrink-0" />
        <b className="mr-auto truncate text-[15px]">{t("secretary.name")}</b>
        {isAuto && (
          <Badge variant="info" title={t("deskPet.autoOnHint")}>
            {t("v3desk.pet.autoOn")}
          </Badge>
        )}
        {workingCount > 0 && (
          <Badge variant="neutral" title={workingNames.join(", ")}>
            {t("v3desk.pet.working", { n: workingCount })}
          </Badge>
        )}
        <Button
          size="icon"
          variant="ghost"
          className="glass-field size-8 shrink-0 [-webkit-app-region:no-drag]"
          aria-label={t("deskPet.close")}
          onClick={() => pet().closePanel()}
        >
          <XIcon />
        </Button>
      </header>

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto">
        <div ref={contentRef}>
        {actions.shown.length > 0 && (
          <section className={section} aria-label={t("v3desk.pet.need")}>
            <h3 className={heading}>
              <span>
                {t("v3desk.pet.need")}{" "}
                <span className="text-primary tabular-nums">{approvals.length}</span>
              </span>
            </h3>
            <div className="flex flex-col">
              {actions.shown.map((a) => (
                <ApprovalCard key={a.id} approval={a} actions={actions} />
              ))}
            </div>
          </section>
        )}

        {done.length > 0 && (
          <section className={section}>
            <h3 className={heading}>
              <span>{t("v3desk.pet.doneHead", { n: done.length })}</span>
              <Button
                size="sm"
                variant="secondary"
                className="[-webkit-app-region:no-drag]"
                disabled={!hasStaff(done[0].staffId)}
                onClick={() => open({ kind: "staff", staffId: done[0].staffId })}
              >
                {t("v3desk.pet.openResults")}
              </Button>
            </h3>
            {done.slice(0, DONE_ROWS).map((d) => (
              <DoneRow key={d.key} item={d} canOpen={hasStaff(d.staffId)} />
            ))}
          </section>
        )}

        <section className={cn(section, "relative")}>
          <h3 className={heading}>
            <span>{t("v3desk.pet.who")}</span>
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={isPickerOpen}
              aria-label={t("deskPet.pickTarget", { name })}
              title={name}
              onClick={() => setPickerOpen((v) => !v)}
              className="focus-visible:outline-(--focus) flex min-h-9 max-w-[60%] min-w-26 items-center justify-between gap-2 rounded-full bg-(--fill) px-4 text-sm font-semibold outline-none hover:bg-(--fill-hover) focus-visible:outline-3 focus-visible:outline-solid"
            >
              <span className="min-w-0 truncate">{name}</span>
              <ChevronDownIcon className="text-muted-foreground size-4 shrink-0" />
            </button>
          </h3>
          {isPickerOpen && (
            <TargetPicker
              targets={targets}
              currentKey={currentKey}
              staff={staff}
              onPick={pick}
              onClose={() => setPickerOpen(false)}
            />
          )}
          <p className="text-muted-foreground m-0 text-xs leading-[18px]">{t("v3desk.pet.whoHint")}</p>
          {/* 보내기는 아이콘 원 대신 '✈ 보내기' 알약 (시안 desktop-pet-panel: 파란 주 버튼). 입력창은 비서 화면과 같은 것이라 여기서만 모양을 바꾼다 */}
          <div
            className="pet-composer [&_.items-end>button:last-child]:w-auto [&_.items-end>button:last-child]:px-4 [&_.items-end>button:last-child]:after:content-(--send-label)"
            style={{ "--send-label": JSON.stringify(t("secretary.send")) } as React.CSSProperties}
          >
            <SecretaryComposer
              key={currentKey}
              placeholder={placeholder}
              onSubmit={send}
              onSent={() => {
                // 보낸 뒤 답이 보이게 최근 대화를 펼친다
                setRecentOpen(true);
                scroll.scrollToBottom();
              }}
            />
          </div>
          {busyLine && (
            <p className="text-muted-foreground m-0 text-xs" role="status">{busyLine}</p>
          )}
          <details
            open={isRecentOpen}
            onToggle={(e) => setRecentOpen(e.currentTarget.open)}
            className="group min-w-0"
          >
            <summary className="text-muted-foreground flex min-h-9 cursor-pointer list-none items-center gap-2 text-[13px] font-semibold [&::-webkit-details-marker]:hidden">
              <span className="text-foreground inline-flex h-[22px] shrink-0 items-center rounded-full bg-(--fill) px-2.5 text-xs">
                {t("v3desk.pet.recent")}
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
                      {current.kind === "secretary"
                        ? t("deskPet.empty")
                        : current.kind === "staff"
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
        </section>
        </div>
      </div>
      <span className="sr-only" aria-live="polite">
        {actions.announce}
      </span>

      <footer className="flex items-center justify-between gap-2 px-4 py-2.5">
        <Button
          variant="ghost"
          size="sm"
          title={t("deskPet.hideHint", { place: trayPlace() })}
          onClick={() => pet().hide()}
        >
          {t("v3desk.pet.hide")}
        </Button>
        <Button variant="secondary" size="sm" onClick={() => open(openTarget)}>
          {t("v3desk.pet.openApp")}
        </Button>
      </footer>
    </div>
  );
}
