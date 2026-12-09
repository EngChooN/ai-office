import { useMemo, useState } from "react";
import { CircleCheckIcon, ClipboardListIcon, HourglassIcon } from "lucide-react";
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
  recentAuto,
  type PetFeedItem,
} from "@shared/deskPet";
import { t } from "@shared/i18n";
import { RECENT_MAX } from "./parts/common";
import type { ApprovalActions } from "./parts/hooks";
import { FeedRow } from "./parts/FeedRow";
import { PetComposer } from "./parts/PetComposer";

// 묻기 탭 (시안 mix.html #M data-pane="ask"): 비서 대화 피드(+ 최근 완료·자동 승인 기록) → 빠른 질문 칩 3개 → 입력칸
// 피드 섞는 규칙은 예전 '최근 대화'(비서 상대)와 같다 — shared/deskPet.ts mergeFeed·doneFromChat·recentAuto

/** 빠른 질문 칩: 누르면 그 문장을 비서에게 바로 보낸다 */
const QUICK = [
  { key: "summary", icon: ClipboardListIcon, label: "deskPet.ask.summary", text: "deskPet.ask.summaryText" },
  { key: "who", icon: HourglassIcon, label: "deskPet.ask.who", text: "deskPet.ask.whoText" },
  { key: "done", icon: CircleCheckIcon, label: "deskPet.ask.done", text: "deskPet.ask.doneText" },
] as const;

export function PetAskTab({
  isActive,
  shownCount,
  chat,
  autoLog,
  actions,
  hasStaff,
}: {
  isActive: boolean;
  shownCount: number;
  chat: ChatMessage[];
  autoLog: AutoHandled[];
  actions: ApprovalActions;
  hasStaff: (id: string) => boolean;
}) {
  const messagesOf = useOffice((s) => (s.secretary ?? EMPTY_SECRETARY).messages);
  const staff = useOffice((s) => s.staff);
  const [isQuickFailed, setQuickFailed] = useState(false);

  const feed = useMemo<PetFeedItem[]>(() => {
    const now = Date.now();
    const messages: PetFeedItem[] = messagesOf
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
  }, [messagesOf, autoLog, chat, staff]);

  // 숨어 있던 탭을 다시 보이면(또는 창을 다시 열면) 최근 말로 내려간다
  const scroll = useStickToBottom(feed, (i) => i.key, `${shownCount}:${isActive}`);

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

  return (
    <div
      id="pet-tab-ask"
      role="tabpanel"
      aria-label={t("deskPet.tab.ask")}
      hidden={!isActive}
      className={cn("min-h-0 flex-1 flex-col", isActive ? "flex" : "hidden")}
    >
      <div className="relative flex min-h-0 flex-1 flex-col">
        <div
          ref={scroll.ref}
          onScroll={scroll.onScroll}
          data-pet-scroll
          className="min-h-0 flex-1 overflow-y-auto px-4"
          aria-label={t("deskPet.recent")}
          role="log"
        >
          <div ref={scroll.contentRef} data-pet-content className="flex flex-col gap-3 py-3">
            {feed.length === 0 && (
              <p className="text-muted-foreground m-0">{t("deskPet.empty")}</p>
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
      <div className="flex flex-col gap-2 border-t border-(--line) px-4 pt-2.5 pb-3">
        <div
          role="group"
          aria-label={t("deskPet.ask.chips")}
          className="flex gap-1.5 overflow-x-auto [scrollbar-width:none]"
        >
          {QUICK.map(({ key, icon: Icon, label, text }) => (
            <button
              key={key}
              type="button"
              data-slot="chip"
              onClick={() => ask(t(text))}
              className="focus-visible:outline-(--focus) inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-(--fill) px-3 text-xs font-semibold outline-none hover:bg-(--fill-hover) focus-visible:outline-3 focus-visible:outline-solid"
            >
              <Icon aria-hidden className="text-muted-foreground size-3.5" />
              {t(label)}
            </button>
          ))}
        </div>
        <PetComposer
          placeholder={t("deskPet.placeholder")}
          onSent={() => scroll.scrollToBottom()}
        />
        {isQuickFailed && (
          <p className="text-destructive m-0 text-xs" role="alert">
            {t("deskPet.sendFailed")}
          </p>
        )}
      </div>
    </div>
  );
}
