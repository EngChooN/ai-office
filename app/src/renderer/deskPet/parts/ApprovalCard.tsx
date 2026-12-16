import { useState } from "react";
import { EllipsisIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useOffice } from "@/store";
import { QuestionBox } from "@/features/QuestionBox";
import { WaitReasonLine } from "@/features/WaitReasonLine";
import { ImpactList, approvalImpactItems } from "@/features/staffPanel/parts";
import { hasSendText } from "@shared/approvalEffectUi";
import { alwaysApproveOffer } from "@shared/approvalRules";
import { canPetStopWork, fitsPetPanel, type PetApproval } from "@shared/deskPet";
import { t } from "@shared/i18n";
import { open, pet, titleOf } from "./common";
import { SETTLED_LABEL, type ApprovalActions, type ItemState } from "./hooks";

/** 확인 필요 한 줄 (시안 .desktop-pq): '이름 · 제목' · 영향 한 줄(돈·밖으로 보내기·파일 — 결재함과 같은 계산) + [반려] [승인(보조색)].
 * 여기서 답할 수 있는 짧은 질문은 그 자리에서 답하고, 긴 질문은 앱에서 연다 */
export function ApprovalCard({
  approval: a,
  actions,
}: {
  approval: PetApproval;
  actions: ApprovalActions;
}) {
  const done = actions.settledOf.get(a.id);
  const state: ItemState | undefined = actions.states[a.id];
  const title = titleOf(a);
  const isInline = !done && !!a.questions?.length && fitsPetPanel(a.questions);
  return (
    <div
      data-approval={a.id}
      tabIndex={-1}
      className="focus-visible:outline-(--focus) flex min-w-0 flex-col gap-1.5 border-t border-(--line) py-2 outline-none first:border-t-0 first:pt-0 focus-visible:outline-2 focus-visible:outline-solid"
    >
      <div className="flex items-start gap-1">
        <b className="min-w-0 flex-1 [overflow-wrap:anywhere]">{title}</b>
        {!done && <ApprovalMenu approval={a} actions={actions} />}
      </div>
      {/* 요청자 줄: 결재 탭·결재함과 같은 문구 */}
      {a.requestedBy && (
        <p className="text-muted-foreground m-0 truncate text-xs">
          {t("approval.requestedBy", { name: a.requestedBy })}
        </p>
      )}
      {isInline && <WaitReasonLine reason={a.waitReason} />}
      {done ? (
        <span className="text-muted-foreground text-xs font-medium">
          {t(SETTLED_LABEL[done.kind])}
        </span>
      ) : isInline ? (
        // 처리 중에는 통째로 막아 두 번 보내지 않게 (fieldset disabled는 안의 버튼·입력칸을 모두 끈다)
        <fieldset
          disabled={state?.kind === "busy"}
          aria-busy={state?.kind === "busy"}
          className="flex min-w-0 flex-col gap-2"
        >
          <QuestionBox
            approval={a}
            isCompact
            onAnswer={(answers) =>
              void actions.run(a, () => pet().answer(a.id, answers), "answered")
            }
            onSkip={() =>
              void actions.run(a, () => pet().skip(a.id), "skipped")
            }
          />
          {state?.kind === "busy" && (
            <span className="text-muted-foreground text-xs">
              {t("deskPet.busy")}
            </span>
          )}
          {state?.kind === "error" && (
            <span className="text-destructive text-xs">
              {t("deskPet.failed")}
            </span>
          )}
        </fieldset>
      ) : a.questions?.length ? (
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground flex-1 text-xs">
            {t("deskPet.question")}
          </span>
          <Button
            size="sm"
            variant="secondary"
            aria-label={t("deskPet.openOf", { title })}
            onClick={() => open({ kind: "staff", staffId: a.staffId, tab: "approvals" })}
          >
            {t("deskPet.openApp")}
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <ImpactList items={approvalImpactItems(a)} className="min-w-0 flex-[1_1_160px]" />
          <span className="ml-auto flex gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={state?.kind === "busy"}
              aria-label={t("deskPet.rejectOf", { title })}
              onClick={() => void actions.decide(a, false)}
            >
              {t("deskPet.reject")}
            </Button>
            {/* 승인은 보조색 (대표 결정: 줄마다 되풀이되는 파란 버튼은 보조로). 보낼 글이 있으면 여기서 전문을 못 읽으니 앱에서 연다 */}
            {hasSendText(a) ? (
              <Button
                size="sm"
                variant="secondary"
                disabled={state?.kind === "busy"}
                aria-label={t("deskPet.openOf", { title })}
                onClick={() => open({ kind: "staff", staffId: a.staffId, tab: "approvals" })}
              >
                {t("deskPet.openApp")}
              </Button>
            ) : (
              <Button
                size="sm"
                variant="secondary"
                disabled={state?.kind === "busy"}
                aria-label={t("deskPet.approveOf", { title })}
                onClick={() => void actions.decide(a, true)}
              >
                {state?.kind === "busy" ? t("deskPet.busy") : t("deskPet.approve")}
              </Button>
            )}
          </span>
          {state?.kind === "error" && (
            <p className="text-destructive m-0 w-full text-xs">
              {t("deskPet.failed")}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/** 결재 카드 ⋯ 메뉴: 앞으로 자동 승인(본 창과 같은 판단 — 없거나 읽을 보낼 글이 있으면 뺀다) · 일 멈추기 · 앱에서 열기. 확인 창은 main이 띄운다 */
export function ApprovalMenu({
  approval: a,
  actions,
}: {
  approval: PetApproval;
  actions: ApprovalActions;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const offer = alwaysApproveOffer(a, false);
  const isBusy = actions.states[a.id]?.kind === "busy";
  const canStop = useOffice((s) => canPetStopWork(s.staff, a.staffId));
  const pick = (fn: () => void) => () => {
    setIsOpen(false);
    fn();
  };
  const items = [
    ...(offer && !a.questions?.length && !hasSendText(a)
      ? [
          {
            key: "always",
            label: t(offer.kind === "browser" ? "browserAuto.button" : "rule.button"),
            onClick: () =>
              void actions.run(a, () => pet().approveAlways(a.id), "approved"),
          },
        ]
      : []),
    ...(canStop
      ? [
          {
            key: "stop",
            label: t("question.interrupt"),
            onClick: () => void pet().stopWork(a.staffId),
          },
        ]
      : []),
    {
      key: "open",
      label: t("deskPet.openApp"),
      onClick: () => open({ kind: "staff", staffId: a.staffId, tab: "approvals" }),
    },
  ];
  return (
    <div className="relative shrink-0">
      <Button
        size="icon"
        variant="ghost"
        className="size-7"
        disabled={isBusy}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label={t("deskPet.cardMenu")}
        onClick={() => setIsOpen((v) => !v)}
      >
        <EllipsisIcon />
      </Button>
      {isOpen && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setIsOpen(false)} />
          <div
            role="menu"
            className="glass-menu text-popover-foreground absolute top-full right-0 z-20 mt-1 flex min-w-40 flex-col rounded-(--r-menu) p-1.5"
          >
            {items.map((x) => (
              <button
                key={x.key}
                type="button"
                role="menuitem"
                onClick={pick(x.onClick)}
                className="hover:bg-accent rounded-(--r-menu-item) px-2 py-1.5 text-left text-xs"
              >
                {x.label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
