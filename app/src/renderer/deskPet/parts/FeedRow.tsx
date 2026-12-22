import { ChevronRightIcon, CircleCheckIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Markdown } from "@/components/markdown";
import { cn } from "@/lib/utils";
import {
  QueuedBadge,
  useQueuePosition,
} from "@/features/secretary/QueuedBadge";
import { StepsCard } from "@/features/StepsCard";
import { CancelButton } from "@/features/StopControls";
import { useOffice } from "@/store";
import { DeliveryLine, ReplyQuote } from "@/features/ChatExtras";
import type { AutoHandled, ChatMessage } from "@shared/types";
import type { PetFeedItem } from "@shared/deskPet";
import { toolDisplayName } from "@shared/computerTools";
import { maskSecrets } from "@shared/redact";
import { t, trOr } from "@shared/i18n";
import { open } from "./common";
import type { ApprovalActions } from "./hooks";
import { ApprovalCard } from "./ApprovalCard";

export function FeedRow({
  item,
  actions,
  hasStaff,
}: {
  item: PetFeedItem;
  actions: ApprovalActions;
  hasStaff: (id: string) => boolean;
}) {
  const isQueued =
    useQueuePosition(
      item.kind === "message" ? (item.secretaryMsgId ?? -1) : -1,
    ) > 0;
  const isAnswering = useOffice(
    (s) =>
      item.kind === "message" &&
      item.secretaryMsgId !== undefined &&
      s.secretary?.answering === item.secretaryMsgId,
  );
  switch (item.kind) {
    case "message":
      if (item.steps) return <StepsCard steps={item.steps} />;
      return (
        <div
          className={cn(
            "flex max-w-[90%] flex-col gap-0.5",
            item.isMine ? "self-end" : "self-start",
          )}
        >
          {item.author && (
            <span className="text-muted-foreground px-1 text-xs">
              {item.author}
            </span>
          )}
          <div
            className={cn(
              "pet-bubble rounded-xl px-3 py-2",
              item.isMine ? "bubble-me bg-primary text-primary-foreground dark:bg-(--sel) dark:text-foreground" : "bg-muted",
              item.isError && "text-destructive",
              (isQueued || item.isCanceled) && "opacity-60",
            )}
          >
            {item.chat?.replyTo && (
              <ReplyQuote
                reply={item.chat.replyTo}
                isMe={item.isMine}
                isStatic
              />
            )}
            {item.isMarkdown ? (
              <Markdown>{item.text}</Markdown>
            ) : (
              <p className="break-words whitespace-pre-wrap">{item.text}</p>
            )}
            {item.hasCard && (
              <div className="mt-2 flex flex-col items-start gap-1.5 border-t pt-2">
                <span className="text-muted-foreground text-xs">
                  {t("deskPet.cardInApp")}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => open({ kind: "secretary" })}
                >
                  {t("deskPet.openApp")}
                </Button>
              </div>
            )}
          </div>
          {item.chat && <ChatMarks message={item.chat} />}
          {isQueued && item.secretaryMsgId !== undefined && (
            <QueuedBadge msgId={item.secretaryMsgId} />
          )}
          {isAnswering && item.secretaryMsgId !== undefined && (
            <CancelButton
              isStarted
              className="self-end"
              onCancel={() =>
                window.office.secretaryCancelAsk(item.secretaryMsgId!)
              }
            />
          )}
          {(item.isCanceled || item.isStopped) && (
            <span className="text-muted-foreground self-end px-1 text-xs">
              {t(item.isCanceled ? "sent.canceled" : "sent.stopped")}
            </span>
          )}
        </div>
      );
    case "approval":
      return <ApprovalCard approval={item.approval} actions={actions} />;
    case "done":
      return (
        <DoneCard
          staffId={item.staffId}
          staffName={item.staffName}
          summary={item.summary}
          canOpen={hasStaff(item.staffId)}
        />
      );
    case "auto":
      return <AutoCard handled={item.handled} />;
  }
}

/** 대화방 글 아래 작은 표시: 첨부 이름 · 👍 · 처리 상태(본 창 DeliveryLine — 누르는 링크는 빼고). 본 창 말풍선은 좁은 창에 맞지 않아 가져오지 않는다 */
function ChatMarks({ message: m }: { message: ChatMessage }) {
  const files = m.attachments ?? [];
  return (
    <>
      {(files.length > 0 || m.reaction) && (
        <span className="text-muted-foreground flex flex-wrap gap-x-2 px-1 text-[11px]">
          {files.map((f) => (
            <span key={f.id} className="max-w-48 truncate">
              📎 {f.name}
            </span>
          ))}
          {m.reaction && <span>👍</span>}
        </span>
      )}
      <DeliveryLine message={m} isStatic />
    </>
  );
}

/** 완료 카드: "○○ 완료" · 결과 요약 한 줄 · 결과 열기(앱의 그 직원 대화 — 보고 원문과 결과물이 있는 곳) */
export function DoneCard({
  staffId,
  staffName,
  summary,
  canOpen,
}: {
  staffId: string;
  staffName: string;
  summary: string;
  canOpen: boolean;
}) {
  const title = t("deskPet.doneTitle", { name: staffName });
  return (
    <div className="pet-card bg-card flex flex-col gap-1.5 rounded-xl border px-3 py-2.5">
      <p className="flex items-center gap-1.5 text-[14px] font-semibold">
        <CircleCheckIcon
          className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400"
          aria-hidden
        />
        <span className="min-w-0 truncate">{title}</span>
      </p>
      <p
        className={cn(
          "line-clamp-2 break-words",
          !summary && "text-muted-foreground",
        )}
      >
        {summary || t("deskPet.doneNoSummary")}
      </p>
      <Button
        size="sm"
        variant="secondary"
        className="justify-between"
        disabled={!canOpen}
        aria-label={t("deskPet.openResultOf", { name: staffName })}
        onClick={() => open({ kind: "staff", staffId })}
      >
        {canOpen ? t("deskPet.openResult") : t("deskPet.cannotOpen")}
        <ChevronRightIcon />
      </Button>
    </div>
  );
}

export function AutoCard({ handled: h }: { handled: AutoHandled }) {
  return (
    <div className="bg-muted/50 flex flex-col gap-0.5 rounded-lg border border-dashed px-3 py-2 text-xs">
      <span className="text-muted-foreground font-medium">{autoLabel(h)}</span>
      <span className="line-clamp-2 break-words">
        {h.staffName} ·{" "}
        {h.kind === "answer" ? "" : `${toolDisplayName(h.toolName)} `}
        {maskSecrets(trOr(h.summaryI18n, h.summary))}
      </span>
    </div>
  );
}

function autoLabel(h: AutoHandled) {
  return h.kind === "answer"
    ? t("autoApprove.answered")
    : h.kind === "skipped"
      ? t("autonomy.skipped")
      : h.kind === "plan"
        ? t("autonomy.planApproved")
        : t("deskPet.autoApproved");
}
