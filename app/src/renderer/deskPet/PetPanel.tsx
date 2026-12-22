import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  BellIcon,
  BriefcaseIcon,
  EllipsisIcon,
  MessageCircleIcon,
  XIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { EXIT_MS, useExit } from "@/lib/motion";
import { trayPlace } from "@/lib/platform";
import { cn } from "@/lib/utils";
import { useOffice } from "@/store";
import { isStoppable, StopButton } from "@/features/StopControls";
import { SecretaryFace } from "@/features/secretary/SecretaryFace";
import { EMPTY_SECRETARY } from "@shared/types";
import {
  buildDeck,
  deferCard,
  findPetTarget,
  petApprovals,
  petTabBadge,
  petTargets,
  petWorkingCount,
  petWorkingNames,
  pruneLater,
  shouldJumpToApprovals,
  type PetOpenTarget,
  type PetTab,
  type PetTarget,
} from "@shared/deskPet";
import { t } from "@shared/i18n";
import { newDone, open, pet } from "./parts/common";
import { useApprovalActions, useAutoLog, useChat } from "./parts/hooks";
import { PetAskTab } from "./PetAskTab";
import { PetWorkTab } from "./PetWorkTab";
import { PetApprovalTab } from "./PetApprovalTab";

// 펼침 창 (시안 docs/design-refresh/secretary-window/mix.html #M · 설계 docs/audit/pet-panel-tabs-design-park.md): 폭 360
//   머리줄(비서 · 상태 한 줄 · 자동 승인 · 일하는 중 N · ⋯ 메뉴(캐릭터 숨기기 / AI Office 열기) · 닫기)
//   → 탭 화면 하나 → 아래 탭바(묻기 · 맡기기 · 결재 [n])
// 이 파일은 껍데기: 탭을 바꿔도 끊기면 안 되는 상태(결재 처리 중·완료 4초 표시·단체방 글·자동결재 기록·카드 더미)를 여기서 한 번 만들어 내린다.
// 탭 화면은 모두 마운트한 채 숨김(hidden)으로 바꿔 쓰던 글·스크롤이 남는다. 창 높이는 보이는 탭 내용으로 잰다
// 떠 있는 유리(12-12, 대화방과 같은 방식): 탭 화면이 창 전체(위~아래)를 쓰고 머리줄·탭바(묻기 탭은 입력 묶음도)가 그 위에 떠 있다.
//   구분선·띠 없이 대화가 머리·탭바 뒤로 그대로 지나간다. 머리·탭바 높이를 --head-h·--tabs-h로 재서 탭 화면이 첫·끝 내용을 그만큼 비운다
// 탭 화면: PetAskTab(비서) · PetWorkTab(직원·대화방) · PetApprovalTab(결재 카드 더미). 부품(결재 카드·피드 줄·상태 훅)은 ./parts

/** 입력칸에 글을 쓰는 중인지 — 이때는 새 결재가 와도 결재 탭으로 옮기지 않는다 */
const isTypingNow = () => {
  const el = document.activeElement;
  return (
    (el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement) &&
    el.value.trim() !== ""
  );
};

export function PetPanel() {
  const secretary = useOffice((s) => s.secretary ?? EMPTY_SECRETARY);
  const isAuto = useOffice((s) => s.autoApprove.isActive);
  const isLoaded = useOffice((s) => s.isLoaded);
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
  const [tab, setTab] = useState<PetTab>("ask");
  // 맡기기 탭 상대: 고른 적 없거나 그 사이 없어졌으면 첫 직원(직원이 없으면 전체 방)
  const [workTarget, setWorkTarget] = useState<PetTarget | null>(null);
  const workOption = useMemo(() => {
    const found = workTarget && findPetTarget(workTarget, targets);
    return found && found.target.kind !== "secretary"
      ? found
      : (targets.staff[0] ?? targets.rooms[0]);
  }, [workTarget, targets]);
  const workingCount = petWorkingCount(staff);
  // 창을 열 때마다 올라가는 번호 — 대화 끝(최근 메시지)으로 다시 내려간다
  const [shownCount, setShownCount] = useState(0);
  const [isMenuOpen, setMenuOpen] = useState(false);

  const autoLog = useAutoLog();
  const actions = useApprovalActions(approvals);
  const { chat, reload: reloadChat } = useChat(staff, shownCount);
  const done = useMemo(() => newDone(chat, staff), [chat, staff]);

  // 결재 카드 더미: '나중에'(later)·끝난 일 '확인'(dismissed)은 창 안 상태로만 — 앱의 읽음·결재는 바꾸지 않는다
  const [later, setLater] = useState<string[]>([]);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const deck = useMemo(
    () => buildDeck(approvals, done.filter((d) => !dismissed.includes(d.key)), later),
    [approvals, done, dismissed, later],
  );
  useEffect(() => {
    setLater((l) => pruneLater(l, deck));
    setDismissed((l) => {
      const kept = l.filter((k) => done.some((d) => d.key === k));
      return kept.length === l.length ? l : kept;
    });
  }, [deck, done]);
  const onLater = useCallback((key: string) => setLater((l) => deferCard(l, key)), []);
  const onDismiss = useCallback((key: string) => setDismissed((l) => [...l, key]), []);

  // 새 결재·질문이 오면 결재 탭으로 (입력 중이거나 이미 결재 탭이면 그대로). 스냅샷을 처음 받기 전은 기준만 잡는다
  const tabRef = useRef(tab);
  tabRef.current = tab;
  const prevKeys = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!isLoaded) return;
    if (
      shouldJumpToApprovals({
        prevKeys: prevKeys.current,
        next: deck,
        tab: tabRef.current,
        isTyping: isTypingNow(),
      })
    )
      setTab("approvals");
    prevKeys.current = new Set(deck.map((c) => c.key));
  }, [deck, isLoaded]);

  /** 보이는 탭의 입력칸(결재 탭은 맨 위 카드)에 포커스 */
  const focusTab = useCallback((which: PetTab) => {
    const panel = document.getElementById(`pet-tab-${which}`);
    (
      panel?.querySelector<HTMLElement>(".pet-composer textarea") ??
      panel?.querySelector<HTMLElement>("[data-deck-top]")
    )?.focus();
  }, []);
  useEffect(() => {
    // 열 때마다 입력창에 바로 적을 수 있게
    const off = pet().onPanelShown(() => {
      setShownCount((n) => n + 1);
      setMenuOpen(false);
      focusTab(tabRef.current);
    });
    return off;
  }, [focusTab]);
  // 창 높이를 내용에 맞춘다(시안 desktop pet-panel) — 머리·탭바 + 보이는 탭의 스크롤 칸 안 내용. 최대를 넘으면 main이 자르고 안에서 스크롤
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = rootRef.current;
    const panel = document.getElementById(`pet-tab-${tab}`);
    const scrollEl = panel?.querySelector<HTMLElement>("[data-pet-scroll]");
    const content = panel?.querySelector<HTMLElement>("[data-pet-content]");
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
  }, [tab]);
  // 떠 있는 머리줄·탭바 높이 → --head-h·--tabs-h (탭 화면 위·아래 여백, 묻기 탭 입력 묶음 위치)
  const headRef = useRef<HTMLElement>(null);
  const tabsRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const root = rootRef.current;
    const head = headRef.current;
    const tabs = tabsRef.current;
    if (!root || !head || !tabs) return;
    const set = () => {
      root.style.setProperty("--head-h", `${head.offsetHeight}px`);
      root.style.setProperty("--tabs-h", `${tabs.offsetHeight}px`);
    };
    set();
    const ro = new ResizeObserver(set);
    ro.observe(head);
    ro.observe(tabs);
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

  // 상태 한 줄: 예전 입력칸 아래 비서 상태(busyLine)와 같은 규칙 + 쉬면 '기다리는 중'
  const stateLine = secretary.isBusy
    ? secretary.activity || t("deskPet.thinking")
    : t("deskPet.state.waiting");
  const openTarget: PetOpenTarget =
    tab === "ask"
      ? { kind: "secretary" }
      : tab === "work" && workOption.target.kind === "staff"
        ? { kind: "staff", staffId: workOption.target.staffId }
        : { kind: "app" };
  // [중지]: 묻기 탭은 답하는 비서, 맡기기 탭은 고른 직원이 일하는 중일 때
  const workStaffId = workOption.target.kind === "staff" ? workOption.target.staffId : null;
  const workStaff = tab === "work" ? staff.find((s) => s.id === workStaffId) : undefined;
  const stopTarget = tab === "ask" ? (secretary.isBusy ? "secretary" : null) : workStaff && isStoppable(workStaff) ? workStaff.id : null;
  const workingNames = petWorkingNames(staff);
  const hasStaff = useCallback((id: string) => staff.some((s) => s.id === id), [staff]);
  const badge = petTabBadge(deck);

  return (
    <div ref={rootRef} className={cn("pet-panel text-foreground relative flex h-screen flex-col overflow-hidden text-sm leading-5", pet().hasGlass ? "pet-panel-glass" : "bg-(--surface) rounded-(--r-card) border border-(--line)")}>
      {/* 머리줄 뒤 얇은 흐림: 이름·상태 글자가 읽힐 만큼만 — 대화는 그대로 비친다 */}
      <div aria-hidden className="pet-fade-t" />
      <header ref={headRef} className="absolute inset-x-0 top-0 z-20 flex items-center gap-2 px-4 py-2.5 [-webkit-app-region:drag]">
        <SecretaryFace className="size-7 shrink-0" />
        <span className="mr-auto flex min-w-0 items-baseline gap-1.5">
          <b className="shrink-0 text-[15px]">{t("secretary.name")}</b>
          <span className="text-muted-foreground truncate text-xs" role="status" title={stateLine}>
            · {stateLine}
          </span>
        </span>
        {stopTarget && (
          <StopButton
            key={stopTarget}
            className="[-webkit-app-region:no-drag]"
            onStop={() => (stopTarget === "secretary" ? window.office.secretaryStop() : window.office.interrupt(stopTarget))}
          />
        )}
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
        <HeaderMenu
          isOpen={isMenuOpen}
          setOpen={setMenuOpen}
          onOpenApp={() => open(openTarget)}
        />
        <Button
          size="icon"
          variant="ghost"
          className="glass-field lgx-bare size-8 shrink-0 [-webkit-app-region:no-drag]"
          aria-label={t("deskPet.close")}
          onClick={() => pet().closePanel()}
        >
          <XIcon />
        </Button>
      </header>

      <PetAskTab
        isActive={tab === "ask"}
        shownCount={shownCount}
        chat={chat}
        autoLog={autoLog}
        actions={actions}
        hasStaff={hasStaff}
        reloadChat={reloadChat}
      />
      <PetWorkTab
        isActive={tab === "work"}
        shownCount={shownCount}
        targets={targets}
        option={workOption}
        onPick={setWorkTarget}
        staff={staff}
        chat={chat}
        reloadChat={reloadChat}
        actions={actions}
        hasStaff={hasStaff}
      />
      <PetApprovalTab
        isActive={tab === "approvals"}
        deck={deck}
        actions={actions}
        hasStaff={hasStaff}
        onLater={onLater}
        onDismiss={onDismiss}
      />
      <span className="sr-only" aria-live="polite">
        {actions.announce}
      </span>

      {/* 탭바는 창 아래·양옆 가장자리에서 조금 띄우고, 칸마다 아이콘 아래에 글자를 둔다. 알약 둘레는 뒤 대화를 누를 수 있게 비운다 */}
      <nav ref={tabsRef} className="pet-tabs pointer-events-none absolute inset-x-0 bottom-0 z-20 px-14 pt-2 pb-4 [&>*]:pointer-events-auto">
        <Segmented
          role="tablist"
          block
          itemClassName="h-auto flex-col gap-0.5 py-1.5 text-xs phone:h-auto phone:text-xs"
          value={tab}
          onValueChange={setTab}
          aria-label={t("deskPet.tab.list")}
          options={[
            {
              value: "ask",
              controls: "pet-tab-ask",
              label: (
                <>
                  <MessageCircleIcon aria-hidden className="size-5" />
                  {t("deskPet.tab.ask")}
                </>
              ),
            },
            {
              value: "work",
              controls: "pet-tab-work",
              label: (
                <>
                  <BriefcaseIcon aria-hidden className="size-5" />
                  {t("deskPet.tab.work")}
                </>
              ),
            },
            {
              value: "approvals",
              controls: "pet-tab-approvals",
              ariaLabel: badge ? t("deskPet.tab.approvalsCount", { n: badge }) : undefined,
              label: (
                <>
                  <span className="relative">
                    <BellIcon aria-hidden className="size-5" />
                    {badge > 0 && (
                      <span aria-hidden className="pet-tab-count absolute -top-1.5 left-3.5 rounded-full">
                        {badge}
                      </span>
                    )}
                  </span>
                  {t("deskPet.tab.approvals")}
                </>
              ),
            },
          ]}
        />
      </nav>
    </div>
  );
}

/** 머리줄 ⋯ 메뉴: 캐릭터 숨기기 · AI Office 열기 (예전 아래 줄 버튼 두 개 — 결재 카드 ⋯ 메뉴와 같은 모양) */
function HeaderMenu({
  isOpen,
  setOpen,
  onOpenApp,
}: {
  isOpen: boolean;
  setOpen: (v: boolean | ((v: boolean) => boolean)) => void;
  onOpenApp: () => void;
}) {
  // 앱 메뉴(PopMenu)와 같은 열림·닫힘 움직임(.mo-menu) — 닫히는 동안은 남겨 두고, 움직임 줄이기면 useExit이 바로 지운다
  const exit = useExit(isOpen, EXIT_MS.menu);
  const pick = (fn: () => void) => () => {
    setOpen(false);
    fn();
  };
  const items = [
    {
      key: "hide",
      label: t("v3desk.pet.hide"),
      title: t("deskPet.hideHint", { place: trayPlace() }),
      onClick: () => pet().hide(),
    },
    { key: "open", label: t("v3desk.pet.openApp"), title: undefined, onClick: onOpenApp },
  ];
  return (
    <div className="relative shrink-0 [-webkit-app-region:no-drag]">
      <Button
        size="icon"
        variant="ghost"
        className="glass-field lgx-bare size-8"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label={t("deskPet.menu")}
        onClick={() => setOpen((v) => !v)}
      >
        <EllipsisIcon />
      </Button>
      {exit.isMounted && (
        <>
          {isOpen && <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />}
          <div
            role="menu"
            data-state={exit.state}
            style={{ transformOrigin: "100% 0" }}
            className="mo-menu glass-menu text-popover-foreground absolute top-full right-0 z-20 mt-1 flex min-w-40 flex-col rounded-(--r-pet-menu) p-1.5"
          >
            {items.map((x) => (
              <button
                key={x.key}
                type="button"
                role="menuitem"
                title={x.title}
                onClick={pick(x.onClick)}
                className="hover:bg-accent rounded-(--r-pet-menu-item) px-2 py-1.5 text-left text-xs"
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
