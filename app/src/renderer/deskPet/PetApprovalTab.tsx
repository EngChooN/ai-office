import { useEffect, useRef, useState } from "react";
import { BellIcon, CircleCheckIcon, CircleHelpIcon, PartyPopperIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { isReducedMotion } from "@/lib/reducedMotion";
import type { PetCard } from "@shared/deskPet";
import { t } from "@shared/i18n";
import { titleOf } from "./parts/common";
import { SETTLED_LABEL, type ApprovalActions } from "./parts/hooks";
import { ApprovalCard } from "./parts/ApprovalCard";
import { DoneCard } from "./parts/FeedRow";

// 결재 탭 (시안 mix.html #M data-pane="ok"): 결재·질문·끝난 일을 카드 더미로 — 맨 위 한 장만 보이고 뒤에 두 장까지 겹쳐 보인다
// 더미 순서·'나중에'는 shared/deskPet.ts buildDeck·deferCard. 승인·반려·답하기는 예전 결재 카드(ApprovalCard) 그대로
// 처리돼 더미에서 빠진 카드는 FLY_MS 동안 날아가는 그림만 남긴다(움직임 줄이기면 바로 사라짐). 처리 결과 문구는 카드 위 한 줄(settled — SETTLED_MS 동안)

/** 카드가 날아가는(처리)·아래로 내려가는(나중에) 시간 — index.css .pet-deck-fly 애니메이션 길이와 같다 */
const FLY_MS = 350;

const KIND = {
  approval: { icon: BellIcon, label: "deskPet.deck.approval", tone: "text-primary" },
  question: { icon: CircleHelpIcon, label: "deskPet.deck.question", tone: "text-(--wait)" },
  done: { icon: CircleCheckIcon, label: "deskPet.deck.done", tone: "text-(--ok)" },
} as const;

export function PetApprovalTab({
  isActive,
  deck,
  actions,
  hasStaff,
  onLater,
  onDismiss,
}: {
  isActive: boolean;
  deck: PetCard[];
  actions: ApprovalActions;
  hasStaff: (id: string) => boolean;
  /** '나중에' — 더미 맨 아래로 */
  onLater: (key: string) => void;
  /** 끝난 일 '확인' — 창 안에서만 숨긴다 (앱의 읽음은 그대로) */
  onDismiss: (key: string) => void;
}) {
  const top = deck[0];
  const rootRef = useRef<HTMLDivElement>(null);

  // 맨 위 카드가 바뀌면: 이전 맨 위가 더미에서 빠졌으면 옆으로 날아가고(gone), 아직 있으면(나중에) 아래로 내려간다
  const [leaving, setLeaving] = useState<{ card: PetCard; how: "gone" | "later" } | null>(null);
  const prevTop = useRef<PetCard | undefined>(top);
  useEffect(() => {
    const before = prevTop.current;
    prevTop.current = top;
    if (!before || before.key === top?.key) return;
    // 카드가 빠지며 안에 있던 포커스를 잃었으면 새 맨 위 카드로 옮긴다 (키보드로 이어서 처리)
    if (isActive && (!document.activeElement || document.activeElement === document.body))
      rootRef.current?.querySelector<HTMLElement>("[data-deck-top]")?.focus();
    if (!isActive || isReducedMotion()) {
      setLeaving(null);
      return;
    }
    setLeaving({ card: before, how: deck.some((c) => c.key === before.key) ? "later" : "gone" });
    const timer = setTimeout(() => setLeaving(null), FLY_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [top?.key]);

  // 방금 처리한 결재 결과 한 줄 (가장 최근 것) — 더미 맨 위를 차지하지 않게 카드 위에 따로
  const settled = actions.shown.filter((a) => actions.settledOf.has(a.id)).at(-1);
  const settledKind = settled && actions.settledOf.get(settled.id)?.kind;

  return (
    <div
      ref={rootRef}
      id="pet-tab-approvals"
      role="tabpanel"
      aria-label={t("deskPet.tab.approvals")}
      hidden={!isActive}
      className={cn("absolute inset-0", isActive ? "block" : "hidden")}
    >
      <div data-pet-scroll className="h-full overflow-x-hidden overflow-y-auto">
        <div data-pet-content className="flex min-h-full min-w-0 flex-col gap-2 px-4 pt-[calc(var(--head-h,0px)+12px)] pb-[calc(var(--tabs-h,0px)+20px)]">
          {deck.length > 0 && (
            <div className="flex flex-wrap items-baseline justify-between gap-x-2">
              <b className="tabular-nums">{t("deskPet.deck.left", { n: deck.length })}</b>
              <span className="text-muted-foreground text-xs">{t("deskPet.deck.hint")}</span>
            </div>
          )}
          {settled && settledKind && (
            <p className="text-muted-foreground m-0 truncate text-xs">
              {titleOf(settled)} · {t(SETTLED_LABEL[settledKind])}
            </p>
          )}
          <div className={cn("pet-deck relative isolate", !top && "!mb-0 flex flex-1 flex-col")}>
            {/* 뒤에 겹친 카드 (두 장까지) — 장수만 보여 주는 그림 */}
            {deck.length > 2 && <span aria-hidden data-slot="card" data-depth="2" className="pet-deck-sheet rounded-(--r-in)" />}
            {deck.length > 1 && <span aria-hidden data-slot="card" data-depth="1" className="pet-deck-sheet rounded-(--r-in)" />}
            {top ? (
              <DeckCard
                key={top.key}
                card={top}
                isTop
                canDefer={deck.length > 1}
                actions={actions}
                hasStaff={hasStaff}
                onLater={onLater}
                onDismiss={onDismiss}
              />
            ) : (
              // 결재 없음: 위 머리~아래 탭바 사이 정가운데 — 부모가 남은 높이를 채운다. 안쪽 여백은 위 12·아래 20(탭바가 떠 있는 간격 포함)이라 8px 내려 보이는 영역 가운데에 맞춘다
              <div className="flex flex-1 translate-y-2 flex-col items-center justify-center gap-1.5 text-center">
                <PartyPopperIcon aria-hidden className="text-primary size-8" />
                <b className="text-[15px]">{t("deskPet.deck.emptyTitle")}</b>
                <span className="text-muted-foreground text-xs">{t("deskPet.deck.emptyHint")}</span>
              </div>
            )}
            {leaving && (
              <div aria-hidden inert className="pet-deck-fly" data-how={leaving.how}>
                <DeckCard
                  card={leaving.card}
                  canDefer={false}
                  actions={actions}
                  hasStaff={hasStaff}
                  onLater={onLater}
                  onDismiss={onDismiss}
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** 더미 한 장: 종류 줄(결재·질문·끝난 일) + 예전 카드(ApprovalCard·DoneCard) + 나중에 / 확인 */
function DeckCard({
  card,
  isTop,
  canDefer,
  actions,
  hasStaff,
  onLater,
  onDismiss,
}: {
  card: PetCard;
  isTop?: boolean;
  canDefer: boolean;
  actions: ApprovalActions;
  hasStaff: (id: string) => boolean;
  onLater: (key: string) => void;
  onDismiss: (key: string) => void;
}) {
  const kind = KIND[card.kind];
  const Icon = kind.icon;
  const isBusy = card.kind !== "done" && actions.states[card.key]?.kind === "busy";
  return (
    <div
      data-slot="card"
      data-deck-top={isTop || undefined}
      tabIndex={isTop ? -1 : undefined}
      className="pet-deck-card focus-visible:outline-(--focus) relative flex min-w-0 flex-col gap-2 rounded-(--r-in) border border-(--line) bg-(--surface) p-4 shadow-(--shadow-card) outline-none focus-visible:outline-2 focus-visible:outline-solid"
    >
      <p className={cn("m-0 flex items-center gap-1.5 text-xs font-bold", kind.tone)}>
        <Icon aria-hidden className="size-3.5" />
        {t(kind.label)}
      </p>
      {card.kind === "done" ? (
        <DoneCard
          staffId={card.staffId}
          staffName={card.staffName}
          summary={card.summary}
          canOpen={hasStaff(card.staffId)}
        />
      ) : (
        <ApprovalCard approval={card.approval} actions={actions} />
      )}
      {(canDefer || card.kind === "done") && (
        <div className="flex justify-end gap-2 border-t border-(--line) pt-2">
          {canDefer && (
            <Button size="sm" variant="ghost" disabled={isBusy} onClick={() => onLater(card.key)}>
              {t("deskPet.deck.later")}
            </Button>
          )}
          {card.kind === "done" && (
            <Button size="sm" variant="secondary" onClick={() => onDismiss(card.key)}>
              {t("deskPet.deck.ok")}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
