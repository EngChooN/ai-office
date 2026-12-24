import { useMemo, useState } from "react";
import {
  CheckIcon,
  CircleCheckIcon,
  ClipboardListIcon,
  HourglassIcon,
  SparklesIcon,
  UsersIcon,
} from "lucide-react";
import { PopMenu, PopMenuItem } from "@/components/pop-menu";
import { useFloatingFoot } from "@/components/floating-foot";
import { JumpToBottom, useStickToBottom } from "@/components/stick-to-bottom";
import { cn } from "@/lib/utils";
import { useOffice } from "@/store";
import {
  EMPTY_SECRETARY,
  type AutoHandled,
  type ChatMessage,
} from "@shared/types";
import {
  doneFromChat,
  mergeFeed,
  petTargets,
  recentAuto,
  roomFeed,
  type PetFeedItem,
} from "@shared/deskPet";
import { t } from "@shared/i18n";
import { RECENT_MAX, optionName } from "./parts/common";
import type { ApprovalActions } from "./parts/hooks";
import { FeedRow } from "./parts/FeedRow";
import { PetComposer } from "./parts/PetComposer";

// 묻기 탭 (시안 mix.html #M data-pane="ask"): 비서 대화 피드(+ 최근 완료·자동 승인 기록) → 빠른 질문 칩 3개 → 입력칸
// 떠 있는 유리(12-12): 피드가 창 전체를 쓰고, 칩+입력칸 묶음은 탭바(--tabs-h) 위에 떠 있다. 묶음 높이(탭바 자리 포함)는 --foot-h
// 피드 섞는 규칙은 예전 '최근 대화'(비서 상대)와 같다 — shared/deskPet.ts mergeFeed·doneFromChat·recentAuto

/** 빠른 질문 칩: 누르면 그 문장을 비서에게 바로 보낸다 */
const QUICK = [
  {
    key: "summary",
    icon: ClipboardListIcon,
    label: "deskPet.ask.summary",
    text: "deskPet.ask.summaryText",
  },
  {
    key: "who",
    icon: HourglassIcon,
    label: "deskPet.ask.who",
    text: "deskPet.ask.whoText",
  },
  {
    key: "done",
    icon: CircleCheckIcon,
    label: "deskPet.ask.done",
    text: "deskPet.ask.doneText",
  },
] as const;

export function PetAskTab({
  isActive,
  shownCount,
  chat,
  autoLog,
  actions,
  hasStaff,
  reloadChat,
}: {
  isActive: boolean;
  shownCount: number;
  chat: ChatMessage[];
  autoLog: AutoHandled[];
  actions: ApprovalActions;
  hasStaff: (id: string) => boolean;
  reloadChat: () => void;
}) {
  const messagesOf = useOffice(
    (s) => (s.secretary ?? EMPTY_SECRETARY).messages,
  );
  const staff = useOffice((s) => s.staff);
  const teams = useOffice((s) => s.teams);
  const labs = useOffice((s) => s.labs);
  const chatGroups = useOffice((s) => s.chatGroups);
  const [isQuickFailed, setQuickFailed] = useState(false);
  // 받는 곳: null이면 비서, 아니면 팀·랩·단체방 id. 전체 방은 맡기기 탭에서 고른다
  const [toRoom, setToRoom] = useState<string | null>(null);
  const rooms = useMemo(
    () =>
      petTargets({
        staff: staff.filter((x) => !x.isQuick),
        teams,
        labs,
        chatGroups,
      }).rooms.filter((o) => o.target.kind === "room" && o.target.room),
    [staff, teams, labs, chatGroups],
  );
  // 고른 방이 그 사이 없어졌으면 비서로 돌아간다
  const toOption =
    toRoom === null
      ? undefined
      : rooms.find((o) => o.target.kind === "room" && o.target.room === toRoom);
  const room =
    toOption && toOption.target.kind === "room" ? toOption.target.room : null;
  const toName = toOption ? optionName(toOption) : t("secretary.name");

  const feed = useMemo<PetFeedItem[]>(() => {
    const now = Date.now();
    if (room !== null)
      return roomFeed(
        chat,
        room,
        (id) => staff.find((x) => x.id === id)?.name ?? t("common.formerStaff"),
        RECENT_MAX * 2,
        staff,
      );
    const messages: PetFeedItem[] = messagesOf.slice(-RECENT_MAX).map((m) => ({
      kind: "message",
      key: `sec:${m.id}`,
      at: m.ts,
      isMine: m.role === "me",
      text: m.text,
      isMarkdown: m.role !== "me",
      isError: m.isError,
      hasCard: !!m.card || !!m.approvalIds,
      secretaryMsgId: m.role === "me" ? m.id : undefined,
      isCanceled: m.isCanceled,
      isStopped: !!m.stopped,
      steps: m.steps,
    }));
    const autos: PetFeedItem[] = recentAuto(autoLog, now).map((h) => ({
      kind: "auto",
      key: `auto:${h.id}`,
      at: h.at,
      handled: h,
    }));
    return mergeFeed(messages, doneFromChat(chat, staff, now), autos);
  }, [messagesOf, autoLog, chat, staff, room]);

  // 숨어 있던 탭을 다시 보이면(또는 창을 다시 열면) 최근 말로 내려간다
  const scroll = useStickToBottom(
    feed,
    (i) => i.key,
    `${shownCount}:${isActive}:${room ?? ""}`,
  );
  const foot = useFloatingFoot();

  // 칩은 입력칸을 거치지 않고 비서에게 바로 묻는다 — 기다리는 줄이 꽉 찼거나 너무 잦으면 main이 받지 않으니 안내만 한다
  const ask = (text: string) => {
    setQuickFailed(false);
    void window.office
      .secretaryAsk(text)
      .then((r) => {
        if (r && !r.ok) setQuickFailed(true);
        else scroll.scrollToBottom(true);
      })
      .catch(() => setQuickFailed(true));
  };

  // 단체방에는 맡기기 탭과 같은 전송 함수(sendChat)로 보낸다 — 본창 그 방에 올라가고 답도 같은 글에서 보인다
  const sendToRoom = useMemo(
    () =>
      room === null
        ? undefined
        : (text: string) =>
            window.office
              .sendChat(text, undefined, room, "wait")
              .finally(reloadChat),
    [room, reloadChat],
  );

  return (
    <div
      ref={foot.boxRef}
      id="pet-tab-ask"
      role="tabpanel"
      aria-label={t("deskPet.tab.ask")}
      hidden={!isActive}
      className={cn("absolute inset-0", isActive ? "block" : "hidden")}
    >
      <div
        ref={scroll.ref}
        onScroll={scroll.onScroll}
        data-pet-scroll
        className="h-full overflow-y-auto px-4"
        aria-label={t("deskPet.recent")}
        role="log"
      >
        <div
          ref={scroll.contentRef}
          data-pet-content
          className="flex flex-col gap-3 pt-[calc(var(--head-h,0px)+12px)] pb-[calc(var(--foot-h,0px)+12px)]"
        >
          {feed.length === 0 && (
            <p className="text-muted-foreground m-0">
              {room === null
                ? t("deskPet.empty")
                : t("deskPet.ask.emptyRoom", { name: toName })}
            </p>
          )}
          {feed.map((item) => (
            <FeedRow
              key={item.key}
              item={item}
              actions={actions}
              hasStaff={hasStaff}
            />
          ))}
        </div>
      </div>
      {/* 띠 없이 떠 있는 묶음 — 아래 여백에 탭바 자리를 넣어 --foot-h 하나로 ↓ 버튼·마지막 글 여백을 맞춘다. 버튼 사이 빈 곳은 뒤 대화를 누를 수 있게 */}
      <div
        ref={foot.footRef}
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-col gap-2 px-4 pt-2.5 pb-[calc(var(--tabs-h,0px)+12px)] [&>*]:pointer-events-auto"
      >
        <div className="flex items-center gap-1.5">
          {/* 받는 곳 고르기: 입력칸 옆 작은 유리 팝업 버튼. 좁으면 아이콘만 보이고 이름은 숨는다 */}
          <PopMenu
            icon={
              room === null ? (
                <SparklesIcon aria-hidden />
              ) : (
                <UsersIcon aria-hidden />
              )
            }
            label={t("deskPet.ask.to", { name: toName })}
            buttonVariant="secondary"
            buttonClassName="lgx-bare rounded-full border"
            menuWidth={220}
          >
            {(close) => (
              <>
                <PopMenuItem
                  icon={<SparklesIcon aria-hidden />}
                  onClick={() => {
                    setToRoom(null);
                    close();
                  }}
                >
                  <span className="flex-1">{t("secretary.name")}</span>
                  {room === null && <CheckIcon aria-hidden />}
                </PopMenuItem>
                {rooms.map((o) => {
                  const id = o.target.kind === "room" ? o.target.room : "";
                  return (
                    <PopMenuItem
                      key={id}
                      icon={<UsersIcon aria-hidden />}
                      onClick={() => {
                        setToRoom(id);
                        close();
                      }}
                    >
                      <span className="flex-1 truncate">{optionName(o)}</span>
                      {room === id && <CheckIcon aria-hidden />}
                    </PopMenuItem>
                  );
                })}
              </>
            )}
          </PopMenu>
          {room !== null && (
            <span className="text-muted-foreground min-w-0 shrink truncate text-xs font-semibold max-[320px]:hidden">
              {toName}
            </span>
          )}
          {room === null && (
            <div
              role="group"
              aria-label={t("deskPet.ask.chips")}
              className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto [scrollbar-width:none]"
            >
              {QUICK.map(({ key, icon: Icon, label, text }) => (
                <button
                  key={key}
                  type="button"
                  data-slot="chip"
                  onClick={() => ask(t(text))}
                  className="focus-visible:outline-(--focus) inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-(--fill) px-3 text-xs font-semibold outline-none hover:bg-(--fill-hover) focus-visible:outline-3 focus-visible:outline-solid"
                >
                  <Icon
                    aria-hidden
                    className="text-muted-foreground size-3.5"
                  />
                  {t(label)}
                </button>
              ))}
            </div>
          )}
        </div>
        <PetComposer
          placeholder={
            room === null
              ? t("deskPet.placeholder")
              : t("deskPet.placeholderRoom", { name: toName })
          }
          onSubmit={sendToRoom}
          onSent={() => scroll.scrollToBottom()}
        />
        {isQuickFailed && (
          <p className="text-destructive m-0 text-xs" role="alert">
            {t("deskPet.sendFailed")}
          </p>
        )}
      </div>
      <JumpToBottom
        isNear={scroll.isNear}
        unread={scroll.unread}
        onClick={() => scroll.scrollToBottom(true)}
      />
    </div>
  );
}
